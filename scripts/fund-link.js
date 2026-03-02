// scripts/fund-link.js
// Fund the deployed WeatherOracle contract with LINK tokens
const { ethers, network } = require("hardhat");
const fs = require("fs");
require("dotenv").config();

async function main() {
  console.log(`\n💰 Funding WeatherOracle with LINK on ${network.name}...\n`);

  // Load deployment data
  const deploymentPath = `./deployments/${network.name}.json`;
  if (!fs.existsSync(deploymentPath)) {
    throw new Error(
      `Deployment file not found: ${deploymentPath}. Run deploy script first.`
    );
  }
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

  const [signer] = await ethers.getSigners();
  console.log("Funder address:", signer.address);

  const weatherOracleAddress = deployment.weatherOracle;
  const linkTokenAddress = deployment.linkToken;

  console.log("WeatherOracle address:", weatherOracleAddress);
  console.log("LINK Token address:", linkTokenAddress);

  // LINK Token ABI (minimal - just what we need)
  const LINK_ABI = [
    "function balanceOf(address owner) view returns (uint256)",
    "function transfer(address to, uint256 amount) returns (bool)",
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)",
  ];

  const linkToken = new ethers.Contract(linkTokenAddress, LINK_ABI, signer);

  // Check current balances
  const signerBalance = await linkToken.balanceOf(signer.address);
  const contractBalance = await linkToken.balanceOf(weatherOracleAddress);

  console.log(
    `\nSigner LINK balance:   ${ethers.formatEther(signerBalance)} LINK`
  );
  console.log(
    `Contract LINK balance: ${ethers.formatEther(contractBalance)} LINK`
  );

  // Determine amount to fund
  const fundAmount = ethers.parseEther(process.env.FUND_AMOUNT || "5"); // Default 5 LINK

  if (signerBalance < fundAmount) {
    console.log(
      `\n⚠️  Insufficient LINK balance. You have ${ethers.formatEther(
        signerBalance
      )} LINK but need ${ethers.formatEther(fundAmount)} LINK.`
    );
    console.log(
      "   Get LINK tokens from: https://faucets.chain.link/"
    );
    return;
  }

  // Transfer LINK to the contract
  console.log(`\n📤 Transferring ${ethers.formatEther(fundAmount)} LINK to contract...`);
  const tx = await linkToken.transfer(weatherOracleAddress, fundAmount);
  console.log(`   TX Hash: ${tx.hash}`);
  console.log("   Waiting for confirmation...");

  const receipt = await tx.wait();
  console.log(`   ✅ Confirmed in block ${receipt.blockNumber}`);

  // Verify new balances
  const newSignerBalance = await linkToken.balanceOf(signer.address);
  const newContractBalance = await linkToken.balanceOf(weatherOracleAddress);

  console.log("\n📊 Updated Balances:");
  console.log(
    `   Signer LINK:   ${ethers.formatEther(newSignerBalance)} LINK`
  );
  console.log(
    `   Contract LINK: ${ethers.formatEther(newContractBalance)} LINK`
  );

  const fee = deployment.fee
    ? ethers.formatEther(deployment.fee)
    : "0.1";
  const estimatedRequests = Number(newContractBalance) / Number(ethers.parseEther(fee));
  console.log(
    `\n🔮 Estimated requests possible: ~${Math.floor(estimatedRequests)} (at ${fee} LINK/request)`
  );

  console.log("\n✅ Funding complete!\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Funding failed:", error);
    process.exit(1);
  });
