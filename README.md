# Decentralized Weather Data Oracle & Historical Data Subgraph

A production-grade decentralized weather data oracle built with **Chainlink Any API** and **The Graph Protocol** for indexing and querying historical on-chain weather reports.

![Solidity](https://img.shields.io/badge/Solidity-0.8.19-blue)
![Hardhat](https://img.shields.io/badge/Hardhat-2.22-yellow)
![React](https://img.shields.io/badge/React-18-61DAFB)
![The Graph](https://img.shields.io/badge/The%20Graph-Subgraph-6747ED)
![Chainlink](https://img.shields.io/badge/Chainlink-Any%20API-375BD2)
![License](https://img.shields.io/badge/License-MIT-green)

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [1. System Requirements](#1-system-requirements)
- [2. Root Project Installation](#2-root-project-installation)
- [3. Docker Local Blockchain](#3-docker-local-blockchain)
- [4. Run Smart Contract Tests](#4-run-smart-contract-tests)
- [5. Deploy Contract](#5-deploy-contract)
- [6. Fund Contract with LINK](#6-fund-contract-with-link)
- [7. Subgraph Setup & Deployment](#7-subgraph-setup--deployment)
- [8. Frontend Setup](#8-frontend-setup)
- [9. Complete Smart Contract Test Cases](#9-complete-smart-contract-test-cases)
- [10. Security Tests](#10-security-tests)
- [11. Full Project Verification Checklist](#11-full-project-verification-checklist)
- [Final End-to-End Test](#final-end-to-end-test)
- [Bonus: Static Analysis & Gas Report](#bonus-static-analysis--gas-report)
- [API Reference](#api-reference)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Overview

This project demonstrates a complete **Web3 data pipeline**:

1. **WeatherOracle Smart Contract** — A Solidity contract using Chainlink Any API to fetch real-world weather data and store it on-chain
2. **The Graph Subgraph** — Indexes `WeatherReported` and `WeatherRequested` events for efficient historical data querying via GraphQL
3. **React Frontend** — A user-friendly dApp for requesting weather data, viewing transaction statuses, and browsing historical reports

### Key Features

- **Chainlink Oracle Integration** — Secure off-chain data retrieval using Chainlink Any API pattern
- **Event-Driven Architecture** — All state changes emit events for subgraph indexing
- **Gas-Optimized Storage** — Efficient data structures and storage patterns
- **Access Control** — OpenZeppelin-based ownership for admin functions
- **Comprehensive Testing** — Full test suite with 40+ tests, edge cases, security, and gas reporting
- **Docker Development** — One-command local environment setup
- **Production-Ready** — Error handling, input validation, and security best practices

---

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  React Frontend │────▶│  WeatherOracle   │────▶│  Chainlink Node │
│  (Ethers.js +   │     │  Smart Contract  │     │  (Any API)      │
│   Apollo Client)│     │  (Sepolia/Local) │     └────────┬────────┘
└────────┬────────┘     └────────┬─────────┘              │
         │                       │                         │
         │              ┌────────▼─────────┐     ┌────────▼────────┐
         │              │  Event Emission  │     │  Weather API    │
         │              │  WeatherReported │     │ (OpenWeatherMap)│
         │              │  WeatherRequested│     └─────────────────┘
         │              └────────┬─────────┘
         │                       │
         │              ┌────────▼─────────┐
         └─────────────▶│  The Graph Node  │
          (GraphQL)     │  (Subgraph)      │
                        │  Indexes Events  │
                        └──────────────────┘
```

### Data Flow

1. **User** enters a city name in the React frontend
2. **Frontend** calls `requestWeather(city)` on the smart contract via MetaMask
3. **Smart Contract** emits `WeatherRequested` event and sends a Chainlink request
4. **Chainlink Node** fetches weather data from the external API
5. **Smart Contract** receives data via `fulfill()` callback, stores it, and emits `WeatherReported`
6. **The Graph** indexes both events and creates queryable entities
7. **Frontend** queries the subgraph via Apollo Client to display historical reports

---

## Project Structure

```
decentralized-weather-oracle-subgraph/
├── contracts/                          # Solidity smart contracts
│   ├── WeatherOracle.sol               # Main oracle contract
│   └── mocks/
│       ├── MockOracle.sol              # Mock Chainlink oracle for testing
│       └── MockLinkToken.sol           # Mock LINK token for testing
├── scripts/                            # Deployment and interaction scripts
│   ├── deploy.js                       # Deploy all contracts
│   ├── fund-link.js                    # Fund contract with LINK tokens
│   ├── request-weather.js              # Request weather data
│   └── simulate-weather-reports.js     # Simulate multiple reports (demo)
├── test/                               # Smart contract tests
│   └── WeatherOracle.test.js           # Comprehensive test suite (40+ tests)
├── subgraph/                           # The Graph subgraph project
│   ├── schema.graphql                  # GraphQL entity definitions
│   ├── subgraph.yaml                   # Subgraph manifest
│   ├── package.json
│   └── src/mappings/
│       └── weather-oracle.ts           # Event handler mappings
├── frontend/                           # React frontend application
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.js                      # Main application component
│   │   ├── config.js                   # Configuration constants
│   │   ├── index.js                    # Entry point
│   │   ├── index.css                   # Global styles
│   │   ├── contracts/
│   │   │   └── WeatherOracleABI.js     # Contract ABI
│   │   └── components/
│   │       ├── WeatherForm.js          # Weather request form
│   │       ├── WeatherReportsList.js   # Historical reports display
│   │       ├── ContractStats.js        # On-chain statistics
│   │       └── NetworkStatus.js        # Network validation
│   └── package.json
├── docker-compose.yml                  # Docker development environment
├── hardhat.config.js                   # Hardhat configuration
├── package.json                        # Root dependencies
├── .env.example                        # Environment variable template
├── .gitignore
├── .solhint.json                       # Solidity linter config
├── ARCHITECTURE.md                     # Detailed architecture document
├── SECURITY.md                         # Security audit report
└── README.md                           # This file
```

---

## 1. System Requirements

### Required Software

```bash
# Node.js (v18+ recommended)
node -v

# npm
npm -v

# Docker & Docker Compose
docker -v
docker compose version

# Git
git --version
```

### Optional (Recommended)

```bash
npm install -g hardhat
npm install -g @graphprotocol/graph-cli
```

---

## 2. Root Project Installation

### From project root:

```bash
# Clone the repository
git clone https://github.com/yourusername/decentralized-weather-oracle-subgraph.git
cd decentralized-weather-oracle-subgraph

# Install all root dependencies
npm install
```

### Smart contract dependencies (already in package.json):

```bash
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox
npm install @openzeppelin/contracts @chainlink/contracts dotenv
```

### Compile smart contracts:

```bash
npx hardhat compile
```

---

## 3. Docker Local Blockchain

Start the complete local development environment:

```bash
docker-compose up --build
```

This starts:

| Service               | Port | Description               |
| --------------------- | ---- | ------------------------- |
| **hardhat-node**      | 8545 | Local EVM blockchain node |
| **graph-node**        | 8000 | The Graph indexing node   |
| **ipfs**              | 5001 | IPFS for subgraph storage |
| **postgres**          | 5432 | PostgreSQL for Graph Node |
| **frontend**          | 3000 | React application         |
| **contract-deployer** | —    | Auto-deploys contracts    |

### Verify:

```bash
curl http://localhost:8545
```

### Stop:

```bash
docker-compose down
docker-compose down -v   # also clean volumes
```

---

## 4. Run Smart Contract Tests

```bash
# Run all tests
npx hardhat test

# With gas reporting
REPORT_GAS=true npx hardhat test

# With coverage
npx hardhat coverage
```

Expected: **40+ passing tests** covering deployment, fulfillment, requests, admin, security, Chainlink flow, edge cases, and integration.

---

## 5. Deploy Contract

### Create `.env`:

```bash
cp .env.example .env
```

Edit `.env`:

```env
PRIVATE_KEY=your_wallet_private_key
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
CHAINLINK_ORACLE_ADDRESS=0x6090149792dAAeE9D1D568c9f9a6F6B46AA29eFD
CHAINLINK_JOB_ID=ca98366cc7314957b8c012c72f05aeeb
LINK_TOKEN_ADDRESS=0x779877A7B0D9E8603169DdbD7836e478b4624789
ETHERSCAN_API_KEY=your_etherscan_api_key
```

### Deploy:

```bash
# Local
npx hardhat node                                          # Terminal 1
npx hardhat run scripts/deploy.js --network localhost     # Terminal 2

# Sepolia testnet
npx hardhat run scripts/deploy.js --network sepolia
```

### Simulate demo data (local):

```bash
npx hardhat run scripts/simulate-weather-reports.js --network localhost
```

---

## 6. Fund Contract with LINK

After deployment:

```bash
# Using script
npx hardhat run scripts/fund-link.js --network localhost
npx hardhat run scripts/fund-link.js --network sepolia

# OR manually send LINK via MetaMask to the contract address
```

Get test LINK from: [Chainlink Faucet](https://faucets.chain.link/)

---

## 7. Subgraph Setup & Deployment

```bash
cd subgraph
npm install
```

Update `subgraph.yaml` with your deployed contract address, then:

```bash
# Generate types
npx graph codegen

# Build
npx graph build

# Deploy to local Graph Node
npm run create-local
npm run deploy-local

# OR deploy to hosted service
graph auth --product hosted-service <ACCESS_TOKEN>
graph deploy --product hosted-service your-username/weather-oracle
```

### Test query:

```graphql
{
  weatherReports(first: 5, orderBy: timestamp, orderDirection: desc) {
    id
    city
    temperature
    description
    timestamp
    requester
  }
  globalStats(id: "1") {
    totalRequests
    totalReports
    uniqueCities
  }
}
```

---

## 8. Frontend Setup

```bash
cd frontend
npm install
npm install ethers @apollo/client graphql    # if not already installed
```

Update `src/config.js` with your contract address and subgraph URI, then:

```bash
npm start
# Open http://localhost:3000
```

### Features:

- MetaMask wallet connection
- Weather request form (manual & Chainlink modes)
- Real-time transaction status
- Historical reports from subgraph with filtering & pagination
- Contract statistics display
- Network switching prompt
- Responsive dark theme

---

## 9. Complete Smart Contract Test Cases

The `test/WeatherOracle.test.js` file contains **40+ production-level tests**:

| Category                     | Tests                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Deployment**               | Owner, LINK address, oracle, jobId, fee, API URL, initial counters, zero-address reverts                      |
| **Manual Fulfillment**       | Data storage, events, counters, request IDs, access control, multiple fulfillments                            |
| **Request Weather**          | Empty city revert, insufficient LINK revert                                                                   |
| **Admin Functions**          | setOracle, setJobId, setFee, setWeatherApiUrl, withdrawLink — each with success, non-owner revert, validation |
| **View Functions**           | Report retrieval, empty report, all request IDs                                                               |
| **Security**                 | Zero addresses, empty inputs, double fulfill, all admin access control, withdraw overflow                     |
| **Chainlink Flow**           | Request→event, counter increment, oracle fulfill→store, fulfill→event                                         |
| **Temperature Descriptions** | Extremely Cold, Freezing, Cold, Hot, Extremely Hot                                                            |
| **Edge Cases**               | Long city names, negative/zero temps, unicode, ETH receive                                                    |
| **Integration**              | Full end-to-end workflow, multiple simultaneous users                                                         |
| **Gas Efficiency**           | Gas benchmarks for fulfillManually                                                                            |

---

## 10. Security Tests

| Security Check                          | Status                       |
| --------------------------------------- | ---------------------------- |
| Zero address oracle deployment          | ✅ Reverts                   |
| Zero address LINK deployment            | ✅ Reverts                   |
| Empty jobId deployment                  | ✅ Reverts                   |
| Empty city on request                   | ✅ Reverts                   |
| Insufficient LINK on request            | ✅ Reverts with custom error |
| Non-owner admin calls                   | ✅ All revert                |
| WithdrawLink overflow                   | ✅ Reverts                   |
| Double fulfill via manual               | ✅ Overwrites safely         |
| All 6 admin functions access-controlled | ✅ Verified                  |

See `SECURITY.md` for the full security audit report.

---

## 11. Full Project Verification Checklist

### Smart Contract ✅

- [x] Deploys successfully
- [x] Emits `WeatherRequested` event
- [x] Emits `WeatherReported` event
- [x] Stores weather data correctly
- [x] `onlyOwner` protected functions
- [x] LINK funding works
- [x] All 40+ tests pass
- [x] Gas report generated
- [x] Coverage report generated

### Subgraph ✅

- [x] `graph codegen` succeeds
- [x] `graph build` succeeds
- [x] Deployment succeeds
- [x] GraphQL query returns data
- [x] DailySummary aggregation works
- [x] GlobalStats tracking works

### Frontend ✅

- [x] Wallet connects via MetaMask
- [x] Can request weather data
- [x] Shows pending transaction status
- [x] Displays historical data from subgraph
- [x] Handles errors gracefully
- [x] Network switching prompt
- [x] Contract stats display

---

## Final End-to-End Test

```bash
# 1. Start Docker
docker-compose up --build -d

# 2. Wait for deploy (~30s)
docker-compose logs -f contract-deployer

# 3. Open frontend: http://localhost:3000

# 4. Connect MetaMask to localhost:8545

# 5. Submit weather request for "Delhi"

# 6. Query subgraph:
#    http://localhost:8000/subgraphs/name/weather-oracle-subgraph

# 7. See historical records in frontend

# 8. Run tests
npx hardhat test
```

If ALL works → **Project is 100% ready for submission!**

---

## Bonus: Static Analysis & Gas Report

```bash
# Gas report
REPORT_GAS=true npx hardhat test

# Solidity linting
npx solhint contracts/**/*.sol

# Static analysis (optional)
pip install slither-analyzer
slither .
```

---

## Chainlink Configuration (Sepolia)

| Parameter      | Value                                        |
| -------------- | -------------------------------------------- |
| LINK Token     | `0x779877A7B0D9E8603169DdbD7836e478b4624789` |
| Oracle Address | `0x6090149792dAAeE9D1D568c9f9a6F6B46AA29eFD` |
| Job ID         | `ca98366cc7314957b8c012c72f05aeeb`           |
| Fee            | `0.1 LINK`                                   |

---

## API Reference

### Smart Contract Functions

| Function                                           | Access      | Description                         |
| -------------------------------------------------- | ----------- | ----------------------------------- |
| `requestWeather(string city)`                      | Public      | Initiates Chainlink weather request |
| `fulfill(bytes32, int256)`                         | Oracle Only | Chainlink callback with data        |
| `fulfillManually(bytes32, string, int256, string)` | Owner       | Manual data submission (testing)    |
| `setOracle(address)`                               | Owner       | Update oracle address               |
| `setJobId(bytes32)`                                | Owner       | Update Chainlink job ID             |
| `setFee(uint256)`                                  | Owner       | Update request fee                  |
| `setWeatherApiUrl(string)`                         | Owner       | Update weather API URL              |
| `withdrawLink(address, uint256)`                   | Owner       | Withdraw LINK tokens                |
| `getWeatherReport(bytes32)`                        | View        | Get report by request ID            |
| `getAllRequestIds()`                               | View        | Get all request IDs                 |
| `getTotalRequests()`                               | View        | Get total request count             |
| `getTotalFulfilled()`                              | View        | Get total fulfilled count           |
| `getFee()`                                         | View        | Get current request fee             |
| `getJobId()`                                       | View        | Get current job ID                  |
| `getLinkTokenAddress()`                            | View        | Get LINK token address              |
| `getOracleAddress()`                               | View        | Get oracle address                  |

### Subgraph Entities

| Entity           | Description                                         |
| ---------------- | --------------------------------------------------- |
| `WeatherReport`  | Fulfilled weather data with city, temp, description |
| `WeatherRequest` | Pending/fulfilled request tracking                  |
| `DailySummary`   | Aggregated daily statistics                         |
| `GlobalStats`    | Protocol-wide counters                              |

### Smart Contract Events

| Event              | Parameters                                           |
| ------------------ | ---------------------------------------------------- |
| `WeatherRequested` | requestId, city, requester                           |
| `WeatherReported`  | requestId, city, temperature, description, timestamp |
| `OracleUpdated`    | oldOracle, newOracle                                 |
| `JobIdUpdated`     | oldJobId, newJobId                                   |
| `FeeUpdated`       | oldFee, newFee                                       |
| `FundsWithdrawn`   | to, amount                                           |

---

## NPM Scripts Reference

| Script                        | Description                 |
| ----------------------------- | --------------------------- |
| `npm run compile`             | Compile smart contracts     |
| `npm test`                    | Run all tests               |
| `npm run test:coverage`       | Run tests with coverage     |
| `npm run test:gas`            | Run tests with gas report   |
| `npm run deploy:localhost`    | Deploy to local node        |
| `npm run deploy:sepolia`      | Deploy to Sepolia           |
| `npm run fund-link:localhost` | Fund contract (local)       |
| `npm run fund-link:sepolia`   | Fund contract (Sepolia)     |
| `npm run simulate:localhost`  | Simulate 10 weather reports |
| `npm run node`                | Start local Hardhat node    |
| `npm run clean`               | Clean build artifacts       |

---

## Troubleshooting

| Issue                        | Solution                                                          |
| ---------------------------- | ----------------------------------------------------------------- |
| MetaMask not connecting      | Ensure MetaMask is on correct network (localhost:8545 or Sepolia) |
| "Insufficient LINK" error    | Fund contract with LINK using `fund-link.js`                      |
| Subgraph not indexing        | Check logs: `docker-compose logs graph-node`                      |
| Contract deployment fails    | Ensure Hardhat node is running and `.env` is configured           |
| Frontend shows no reports    | Verify subgraph URI in `frontend/src/config.js`                   |
| Docker build fails           | Run `docker-compose down -v` and retry                            |
| Tests failing                | Run `npx hardhat clean` then `npx hardhat compile`                |
| "Nonce too high" in MetaMask | Reset account: Settings → Advanced → Reset Account                |
| Graph codegen fails          | Ensure ABI exists at path in `subgraph.yaml`                      |

---

## Security Considerations

1. **Access Control**: `ConfirmedOwner` from Chainlink for admin functions
2. **Input Validation**: All inputs validated with custom errors
3. **Reentrancy Protection**: `recordChainlinkFulfillment` modifier prevents replay
4. **Gas Optimization**: Custom errors, storage cleanup, optimizer enabled
5. **Oracle Security**: Only designated Chainlink oracle can call `fulfill()`
6. **No Hardcoded Keys**: All configuration via environment variables

See `SECURITY.md` for the full security audit report.

---

## License

This project is licensed under the MIT License.

---

**Built by Lakshmi Prasanna Duvvu** | Decentralized Weather Oracle Project
