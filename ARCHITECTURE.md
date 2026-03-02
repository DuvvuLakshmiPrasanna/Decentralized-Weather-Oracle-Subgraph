# Architecture Document

## Decentralized Weather Data Oracle & Historical Data Subgraph

### System Architecture Overview

This document details the architectural decisions, design patterns, and implementation strategies used in building the Decentralized Weather Oracle system.

---

## 1. High-Level Architecture

The system follows a **three-tier decentralized architecture**:

```
┌──────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER                        │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────────────────┐  │
│  │   React    │  │  Apollo     │  │  Ethers.js /             │  │
│  │   UI       │  │  Client     │  │  MetaMask Integration    │  │
│  └────────────┘  └─────────────┘  └──────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
                           │                    │
                    GraphQL Queries     Contract Calls (JSON-RPC)
                           │                    │
┌──────────────────────────▼────────────────────▼──────────────────┐
│                        INDEXING LAYER                             │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  The Graph Protocol                                         │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │ │
│  │  │ Graph Node   │  │  PostgreSQL  │  │  IPFS            │  │ │
│  │  │ (Indexer)    │  │  (Storage)   │  │  (Manifest)      │  │ │
│  │  └──────────────┘  └──────────────┘  └──────────────────┘  │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
                           │
                    Event Subscriptions
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                      BLOCKCHAIN LAYER                            │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  WeatherOracle Contract (EVM)                                │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │ │
│  │  │ State        │  │  Events      │  │  Chainlink       │  │ │
│  │  │ Management   │  │  Emission    │  │  Client          │  │ │
│  │  └──────────────┘  └──────────────┘  └──────────────────┘  │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
                           │
                    Chainlink Request/Response
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                      ORACLE LAYER                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  Chainlink   │  │  External    │  │  OpenWeatherMap      │  │
│  │  Node        │  │  Adapter     │  │  API                 │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 2. Smart Contract Design Patterns

### 2.1 Chainlink Client Pattern

The `WeatherOracle` contract extends `ChainlinkClient`, implementing the standard request-response pattern:

- **Request Phase**: `requestWeather()` builds and sends a Chainlink request
- **Response Phase**: `fulfill()` receives data via the oracle callback
- **Security**: `recordChainlinkFulfillment` modifier ensures only the oracle can respond

### 2.2 Confirmed Owner Pattern

Uses Chainlink's `ConfirmedOwner` instead of basic `Ownable` for a two-step ownership transfer process, preventing accidental ownership loss.

### 2.3 Custom Errors

Gas-efficient custom errors replace `require` strings:

```solidity
error WeatherOracle__InsufficientLINK(uint256 required, uint256 available);
error WeatherOracle__InvalidCity();
```

This saves ~50 gas per revert compared to string error messages.

### 2.4 Event-Driven Design

Every significant state change emits an event:

- `WeatherRequested` — When a new request is initiated
- `WeatherReported` — When weather data is fulfilled
- `OracleUpdated`, `JobIdUpdated`, `FeeUpdated` — Admin changes
- `FundsWithdrawn` — LINK token withdrawals

This design is critical for The Graph's indexing capabilities.

### 2.5 Gas Optimization Strategies

1. **Storage cleanup**: Temporary mappings (`requestIdToCity`, `requestIdToRequester`) are deleted after fulfillment for gas refunds
2. **Immutable patterns**: Report data is written once and never modified
3. **Efficient data types**: Using `int256` for temperature (multiplied by 100) instead of string manipulation
4. **Custom errors**: Save gas compared to revert strings

---

## 3. Subgraph Design

### 3.1 Entity Design

- **WeatherReport** (immutable): Stores fulfilled weather data. Marked `@entity(immutable: true)` because fulfill events are final
- **WeatherRequest**: Tracks request lifecycle (pending → fulfilled)
- **DailySummary**: Aggregated daily data for efficient dashboard queries
- **GlobalStats**: Singleton entity for protocol-wide metrics

### 3.2 Idempotent Processing

All event handlers check for existing entities before creation:

```typescript
let report = WeatherReport.load(id);
if (report == null) {
  report = new WeatherReport(id);
  // ... create entity
}
```

This ensures reprocessing the same event doesn't create duplicates.

### 3.3 Indexing Strategy

- Events are indexed by `requestId` (unique per Chainlink request)
- Daily summaries use timestamp-based IDs for efficient time-range queries
- Global stats use a singleton pattern (ID: "1")

---

## 4. Frontend Architecture

### 4.1 State Management

- **Local React State**: Used for wallet connection, form state, and transaction status
- **Apollo Client Cache**: Manages subgraph query results with automatic cache invalidation
- **Polling**: Subgraph queries poll at 10-second intervals for real-time updates

### 4.2 Dual-Mode Operation

The frontend supports two modes:

- **Manual Mode**: For local development, uses `fulfillManually()` with simulated data
- **Chainlink Mode**: For testnet, uses actual Chainlink oracle requests

### 4.3 Error Handling Strategy

- Network errors → Clear user feedback with retry options
- Transaction rejections → Specific messages for MetaMask rejections
- Subgraph unavailability → Graceful degradation with warning banner

---

## 5. Security Analysis

### 5.1 Access Control

- Admin functions restricted via `onlyOwner` modifier
- Oracle callback restricted via `recordChainlinkFulfillment`
- No external calls in vulnerable patterns

### 5.2 Input Validation

- Empty city names rejected
- Zero addresses rejected for admin setters
- Empty job IDs rejected

### 5.3 Economic Security

- LINK balance checked before sending requests
- LINK withdrawal restricted to owner
- Fee updates require owner authorization

---

## 6. Technology Choices

| Technology            | Reason                                                                   |
| --------------------- | ------------------------------------------------------------------------ |
| Hardhat               | Superior testing framework, built-in network, extensive plugin ecosystem |
| ChainlinkClient       | Industry-standard oracle pattern with built-in security                  |
| ConfirmedOwner        | Safer than basic Ownable (two-step transfer)                             |
| The Graph             | Decentralized indexing, GraphQL queries, real-time subscriptions         |
| React + Apollo Client | Standard web3 frontend stack with GraphQL integration                    |
| Ethers.js v5          | Mature, well-documented Ethereum library                                 |
| Docker Compose        | Reproducible local development environment                               |

---

## 7. Potential Improvements

1. **Multi-Oracle Consensus**: Use multiple Chainlink nodes for data verification
2. **Data Caching**: Implement on-chain data caching to reduce duplicate API calls
3. **Governance**: Add DAO-based governance for oracle configuration changes
4. **Price Feed Integration**: Combine weather data with Chainlink price feeds for DeFi applications
5. **Layer 2 Deployment**: Deploy on Arbitrum/Optimism for lower gas costs
6. **IPFS Storage**: Store detailed weather data on IPFS, keep only hashes on-chain
