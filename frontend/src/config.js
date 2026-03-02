// frontend/src/config.js
// Configuration for the Weather Oracle frontend

// Contract addresses - update after deployment
const CONFIG = {
  // WeatherOracle contract address (update after deployment)
  WEATHER_ORACLE_ADDRESS:
    process.env.REACT_APP_WEATHER_ORACLE_ADDRESS ||
    "0x5FbDB2315678afecb367f032d93F642f64180aa3",

  // Subgraph GraphQL endpoint (update after subgraph deployment)
  SUBGRAPH_URI:
    process.env.REACT_APP_SUBGRAPH_URI ||
    "http://localhost:8000/subgraphs/name/weather-oracle-subgraph",

  // Supported network
  SUPPORTED_CHAIN_ID: parseInt(process.env.REACT_APP_CHAIN_ID || "31337"),

  // Network names mapping
  NETWORK_NAMES: {
    1: "Ethereum Mainnet",
    5: "Goerli Testnet",
    11155111: "Sepolia Testnet",
    31337: "Localhost (Hardhat)",
    80001: "Mumbai Testnet",
    137: "Polygon Mainnet",
  },

  // Block explorer URLs
  EXPLORER_URLS: {
    1: "https://etherscan.io",
    5: "https://goerli.etherscan.io",
    11155111: "https://sepolia.etherscan.io",
    80001: "https://mumbai.polygonscan.com",
    137: "https://polygonscan.com",
  },

  // Polling interval for subgraph queries (in ms)
  POLL_INTERVAL: 10000,
};

export default CONFIG;
