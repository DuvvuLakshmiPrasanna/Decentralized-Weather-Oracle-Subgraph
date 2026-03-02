// scripts/deploy.js
const { ethers, network } = require("hardhat");
require("dotenv").config();

async function main() {
  console.log(`\n🚀 Deploying WeatherOracle to ${network.name}...\n`);

  const [deployer] = await ethers.getSigners();
  console.log("Deployer address:", deployer.address);
  console.log("Deployer balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");

  let linkAddress, oracleAddress, jobId, fee, weatherApiUrl;

  if (network.name === "hardhat" || network.name === "localhost") {
    // Deploy mock contracts for local testing
    console.log("📦 Deploying Mock LINK Token...");
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    const mockLink = await MockLinkToken.deploy();
    await mockLink.waitForDeployment();
    linkAddress = await mockLink.getAddress();
    console.log("  MockLinkToken deployed to:", linkAddress);

    console.log("📦 Deploying Mock Oracle...");
    const MockOracle = await ethers.getContractFactory("MockOracle");
    const mockOracle = await MockOracle.deploy(linkAddress);
    await mockOracle.waitForDeployment();
    oracleAddress = await mockOracle.getAddress();
    console.log("  MockOracle deployed to:", oracleAddress);

    jobId = ethers.encodeBytes32String("test-job-id");
    fee = ethers.parseEther("0.1"); // 0.1 LINK
    weatherApiUrl = "https://api.openweathermap.org/data/2.5/weather";

    // Fund the WeatherOracle with LINK tokens later
  } else if (network.name === "sepolia") {
    // Sepolia Chainlink configuration
    linkAddress = process.env.LINK_TOKEN_ADDRESS || "0x779877A7B0D9E8603169DdbD7836e478b4624789";
    oracleAddress = process.env.CHAINLINK_ORACLE_ADDRESS || "0x6090149792dAAeE9D1D568c9f9a6F6B46AA29eFD";
    jobId = ethers.encodeBytes32String(process.env.CHAINLINK_JOB_ID || "ca98366cc7314957b8c012c72f05aeeb");
    fee = ethers.parseEther(process.env.CHAINLINK_FEE || "0.1");
    weatherApiUrl = process.env.WEATHER_API_URL || "https://api.openweathermap.org/data/2.5/weather";
  } else {
    throw new Error(`Unsupported network: ${network.name}`);
  }

  console.log("\n📦 Deploying WeatherOracle...");
  const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
  const weatherOracle = await WeatherOracle.deploy(
    linkAddress,
    oracleAddress,
    jobId,
    fee,
    weatherApiUrl
  );
  await weatherOracle.waitForDeployment();
  const weatherOracleAddress = await weatherOracle.getAddress();
  console.log("  WeatherOracle deployed to:", weatherOracleAddress);

  // Fund the contract with LINK for local testing
  if (network.name === "hardhat" || network.name === "localhost") {
    console.log("\n💰 Funding WeatherOracle with LINK tokens...");
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    const mockLink = MockLinkToken.attach(linkAddress);
    const fundAmount = ethers.parseEther("10"); // 10 LINK
    await mockLink.transfer(weatherOracleAddress, fundAmount);
    console.log(`  Funded with ${ethers.formatEther(fundAmount)} LINK`);
  }

  // Output deployment info
  console.log("\n✅ Deployment Summary:");
  console.log("====================================");
  console.log(`  Network:        ${network.name}`);
  console.log(`  WeatherOracle:  ${weatherOracleAddress}`);
  console.log(`  LINK Token:     ${linkAddress}`);
  console.log(`  Oracle:         ${oracleAddress}`);
  console.log(`  Job ID:         ${jobId}`);
  console.log(`  Fee:            ${ethers.formatEther(fee)} LINK`);
  console.log(`  Weather API:    ${weatherApiUrl}`);
  console.log("====================================\n");

  // Write deployment addresses to a file for frontend use
  const fs = require("fs");
  const deploymentData = {
    network: network.name,
    chainId: network.config.chainId,
    weatherOracle: weatherOracleAddress,
    linkToken: linkAddress,
    oracle: oracleAddress,
    jobId: jobId,
    fee: fee.toString(),
    weatherApiUrl: weatherApiUrl,
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = "./deployments";
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }
  fs.writeFileSync(
    `${deploymentsDir}/${network.name}.json`,
    JSON.stringify(deploymentData, null, 2)
  );
  console.log(`📁 Deployment data saved to ${deploymentsDir}/${network.name}.json`);

  // Verify on Etherscan for testnet deployments
  if (network.name === "sepolia" && process.env.ETHERSCAN_API_KEY) {
    console.log("\n⏳ Waiting for block confirmations before verification...");
    await weatherOracle.deploymentTransaction().wait(6);

    console.log("🔍 Verifying contract on Etherscan...");
    try {
      await hre.run("verify:verify", {
        address: weatherOracleAddress,
        constructorArguments: [linkAddress, oracleAddress, jobId, fee, weatherApiUrl],
      });
      console.log("✅ Contract verified on Etherscan!");
    } catch (error) {
      console.log("⚠️  Verification failed:", error.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
