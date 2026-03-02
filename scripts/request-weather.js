// scripts/request-weather.js
const { ethers, network } = require("hardhat");
const fs = require("fs");
require("dotenv").config();

async function main() {
  console.log(`\n🌤️  Requesting Weather Data on ${network.name}...\n`);

  // Load deployment data
  const deploymentPath = `./deployments/${network.name}.json`;
  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`Deployment file not found: ${deploymentPath}. Run deploy script first.`);
  }
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

  const [signer] = await ethers.getSigners();
  console.log("Requester:", signer.address);

  // Connect to WeatherOracle contract
  const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
  const weatherOracle = WeatherOracle.attach(deployment.weatherOracle);

  // City to request weather for
  const city = process.env.WEATHER_CITY || "London";
  console.log(`\n📍 Requesting weather for: ${city}`);

  if (network.name === "hardhat" || network.name === "localhost") {
    // For local testing, use fulfillManually
    console.log("🧪 Using manual fulfillment for local testing...\n");

    const requestId = ethers.encodeBytes32String(`weather-${Date.now()}`);
    const temperature = 2150; // 21.50°C
    const description = "Partly Cloudy";

    const tx = await weatherOracle.fulfillManually(
      requestId,
      city,
      temperature,
      description
    );
    const receipt = await tx.wait();
    console.log("✅ Weather report submitted!");
    console.log(`  TX Hash: ${receipt.hash}`);
    console.log(`  Request ID: ${requestId}`);
    console.log(`  City: ${city}`);
    console.log(`  Temperature: ${temperature / 100}°C`);
    console.log(`  Description: ${description}`);

    // Query the stored report
    const report = await weatherOracle.getWeatherReport(requestId);
    console.log("\n📋 Stored Weather Report:");
    console.log(`  City: ${report.city}`);
    console.log(`  Temperature: ${Number(report.temperature) / 100}°C`);
    console.log(`  Description: ${report.description}`);
    console.log(`  Timestamp: ${new Date(Number(report.timestamp) * 1000).toISOString()}`);
    console.log(`  Requester: ${report.requester}`);
    console.log(`  Fulfilled: ${report.fulfilled}`);
  } else {
    // For testnet, use Chainlink request
    console.log("⛓️  Sending Chainlink request...\n");

    // Check LINK balance
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    const linkToken = MockLinkToken.attach(deployment.linkToken);
    const linkBalance = await linkToken.balanceOf(deployment.weatherOracle);
    console.log(`  Contract LINK balance: ${ethers.formatEther(linkBalance)} LINK`);

    if (linkBalance === 0n) {
      console.log("⚠️  Contract has no LINK tokens! Please fund it first.");
      console.log(`  Contract address: ${deployment.weatherOracle}`);
      console.log(`  LINK token: ${deployment.linkToken}`);
      return;
    }

    const tx = await weatherOracle.requestWeather(city);
    const receipt = await tx.wait();
    console.log("✅ Weather request sent!");
    console.log(`  TX Hash: ${receipt.hash}`);

    // Parse events
    const requestEvent = receipt.logs.find((log) => {
      try {
        const parsed = weatherOracle.interface.parseLog(log);
        return parsed && parsed.name === "WeatherRequested";
      } catch {
        return false;
      }
    });

    if (requestEvent) {
      const parsed = weatherOracle.interface.parseLog(requestEvent);
      console.log(`  Request ID: ${parsed.args.requestId}`);
      console.log(`  City: ${parsed.args.city}`);
      console.log(`  Requester: ${parsed.args.requester}`);
    }

    console.log("\n⏳ Waiting for Chainlink oracle to fulfill the request...");
    console.log("  This may take a few minutes on testnet.");
    console.log("  Check the transaction on Etherscan for status.");
  }

  // Show contract stats
  const totalRequests = await weatherOracle.getTotalRequests();
  const totalFulfilled = await weatherOracle.getTotalFulfilled();
  console.log(`\n📊 Contract Stats:`);
  console.log(`  Total Requests: ${totalRequests}`);
  console.log(`  Total Fulfilled: ${totalFulfilled}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Request failed:", error);
    process.exit(1);
  });
