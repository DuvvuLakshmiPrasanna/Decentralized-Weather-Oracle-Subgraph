import React, { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { ApolloClient, InMemoryCache, ApolloProvider } from "@apollo/client";
import WeatherOracleABI from "./contracts/WeatherOracleABI";
import WeatherForm from "./components/WeatherForm";
import WeatherReportsList from "./components/WeatherReportsList";
import NetworkStatus from "./components/NetworkStatus";
import ContractStats from "./components/ContractStats";
import CONFIG from "./config";
import "./index.css";

// Initialize Apollo Client for subgraph queries
const apolloClient = new ApolloClient({
  uri: CONFIG.SUBGRAPH_URI,
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          weatherReports: {
            merge(existing = [], incoming) {
              return incoming;
            },
          },
        },
      },
    },
  }),
});

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState(null);

  // Initialize provider from MetaMask
  const initProvider = useCallback(async () => {
    if (typeof window.ethereum !== "undefined") {
      try {
        const web3Provider = new ethers.providers.Web3Provider(window.ethereum);
        setProvider(web3Provider);

        const network = await web3Provider.getNetwork();
        setChainId(network.chainId);

        const accounts = await web3Provider.listAccounts();
        if (accounts.length > 0) {
          const userSigner = web3Provider.getSigner();
          setSigner(userSigner);
          setAccount(accounts[0]);

          const bal = await web3Provider.getBalance(accounts[0]);
          setBalance(ethers.utils.formatEther(bal));

          const weatherContract = new ethers.Contract(
            CONFIG.WEATHER_ORACLE_ADDRESS,
            WeatherOracleABI,
            userSigner
          );
          setContract(weatherContract);
        }
      } catch (err) {
        console.error("Failed to initialize provider:", err);
        setConnectionError("Failed to connect to Ethereum provider");
      }
    }
  }, []);

  useEffect(() => {
    initProvider();

    // Listen for account changes
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts) => {
        if (accounts.length === 0) {
          setAccount(null);
          setSigner(null);
          setContract(null);
          setBalance(null);
        } else {
          initProvider();
        }
      });

      window.ethereum.on("chainChanged", () => {
        window.location.reload();
      });
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeAllListeners("accountsChanged");
        window.ethereum.removeAllListeners("chainChanged");
      }
    };
  }, [initProvider]);

  // Connect wallet handler
  const connectWallet = async () => {
    if (!window.ethereum) {
      setConnectionError(
        "MetaMask is not installed. Please install MetaMask to use this dApp."
      );
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });

      if (accounts.length > 0) {
        const web3Provider = new ethers.providers.Web3Provider(window.ethereum);
        const userSigner = web3Provider.getSigner();
        const network = await web3Provider.getNetwork();
        const bal = await web3Provider.getBalance(accounts[0]);

        setProvider(web3Provider);
        setSigner(userSigner);
        setAccount(accounts[0]);
        setChainId(network.chainId);
        setBalance(ethers.utils.formatEther(bal));

        const weatherContract = new ethers.Contract(
          CONFIG.WEATHER_ORACLE_ADDRESS,
          WeatherOracleABI,
          userSigner
        );
        setContract(weatherContract);
      }
    } catch (err) {
      console.error("Wallet connection failed:", err);
      if (err.code === 4001) {
        setConnectionError("Connection request rejected by user");
      } else {
        setConnectionError("Failed to connect wallet: " + err.message);
      }
    } finally {
      setIsConnecting(false);
    }
  };

  // Truncate address for display
  const truncateAddress = (addr) => {
    if (!addr) return "";
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const networkName =
    CONFIG.NETWORK_NAMES[chainId] || `Unknown (${chainId})`;

  return (
    <ApolloProvider client={apolloClient}>
      <div className="app">
        {/* Header */}
        <header className="header">
          <h1>⛅ Decentralized Weather Oracle</h1>
          <p>
            Fetch real-time weather data on-chain via Chainlink &bull; View
            historical reports indexed by The Graph
          </p>
        </header>

        {/* Wallet Connection */}
        <div className="wallet-section">
          {!account ? (
            <div style={{ textAlign: "center" }}>
              <button
                className="btn btn-connect"
                onClick={connectWallet}
                disabled={isConnecting}
              >
                {isConnecting ? "Connecting..." : "🦊 Connect MetaMask"}
              </button>
              {connectionError && (
                <div className="tx-status error" style={{ marginTop: 12 }}>
                  ❌ {connectionError}
                </div>
              )}
              {!window.ethereum && (
                <p style={{ marginTop: 12, color: "var(--text-muted)", fontSize: '0.9rem' }}>
                  MetaMask not detected.{" "}
                  <a
                    href="https://metamask.io/"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "var(--primary-light)" }}
                  >
                    Install MetaMask
                  </a>
                </p>
              )}
            </div>
          ) : (
            <div className="wallet-info">
              <div>
                <span className="label">Account</span>
                <br />
                <span className="address">{truncateAddress(account)}</span>
              </div>
              <div>
                <span className="label">Balance</span>
                <br />
                <span className="value">
                  {balance ? `${parseFloat(balance).toFixed(4)} ETH` : "..."}
                </span>
              </div>
              <div>
                <span className="network-badge">{networkName}</span>
              </div>
            </div>
          )}
        </div>

        {/* Network Warning */}
        {chainId && chainId !== CONFIG.SUPPORTED_CHAIN_ID && (
          <NetworkStatus chainId={chainId} />
        )}

        {/* Contract Stats */}
        {contract && <ContractStats contract={contract} />}

        {/* Weather Request Form */}
        {contract && (
          <WeatherForm contract={contract} account={account} signer={signer} />
        )}

        {/* Historical Reports from Subgraph */}
        <WeatherReportsList />

        {/* Footer */}
        <footer className="footer">
          <p>
            Decentralized Weather Oracle &bull; Powered by Chainlink &amp; The
            Graph Protocol
          </p>
          <p style={{ marginTop: 4 }}>
            Built by Lakshmi Prasanna Duvvu &bull; {new Date().getFullYear()}
          </p>
        </footer>
      </div>
    </ApolloProvider>
  );
}

export default App;
