// scripts/simulate-weather-reports.js
// Simulates multiple weather reports for demo/testing purposes
const { ethers, network } = require("hardhat");
const fs = require("fs");

const SAMPLE_REPORTS = [
  { city: "London", temperature: 1520, description: "Cool" },
  { city: "New York", temperature: 2250, description: "Mild" },
  { city: "Tokyo", temperature: 2800, description: "Warm" },
  { city: "Sydney", temperature: 3100, description: "Hot" },
  { city: "Moscow", temperature: -500, description: "Freezing" },
  { city: "Dubai", temperature: 3800, description: "Extremely Hot" },
  { city: "Mumbai", temperature: 3200, description: "Hot" },
  { city: "Paris", temperature: 1800, description: "Cool" },
  { city: "Berlin", temperature: 1200, description: "Cool" },
  { city: "Singapore", temperature: 2900, description: "Warm" },
];

async function main() {
  console.log(`\n🌍 Simulating Weather Reports on ${network.name}...\n`);

  const deploymentPath = `./deployments/${network.name}.json`;
  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`Deployment file not found. Run deploy script first.`);
  }
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

  const [signer] = await ethers.getSigners();
  const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
  const weatherOracle = WeatherOracle.attach(deployment.weatherOracle);

  for (let i = 0; i < SAMPLE_REPORTS.length; i++) {
    const { city, temperature, description } = SAMPLE_REPORTS[i];
    const requestId = ethers.encodeBytes32String(`sim-${i}-${Date.now()}`);

    console.log(`  [${i + 1}/${SAMPLE_REPORTS.length}] ${city}: ${temperature / 100}°C - ${description}`);

    const tx = await weatherOracle.fulfillManually(
      requestId,
      city,
      temperature,
      description
    );
    await tx.wait();
  }

  const totalRequests = await weatherOracle.getTotalRequests();
  console.log(`\n✅ ${SAMPLE_REPORTS.length} weather reports simulated successfully!`);
  console.log(`📊 Total Reports: ${totalRequests}\n`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Simulation failed:", error);
    process.exit(1);
  });
