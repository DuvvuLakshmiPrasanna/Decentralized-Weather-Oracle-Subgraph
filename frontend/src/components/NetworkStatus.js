import React from "react";
import CONFIG from "../config";

/**
 * NetworkStatus Component
 * Displays a warning when the user is connected to an unsupported network.
 */
function NetworkStatus({ chainId }) {
  const currentNetworkName =
    CONFIG.NETWORK_NAMES[chainId] || `Chain ID: ${chainId}`;
  const supportedNetworkName =
    CONFIG.NETWORK_NAMES[CONFIG.SUPPORTED_CHAIN_ID] ||
    `Chain ID: ${CONFIG.SUPPORTED_CHAIN_ID}`;

  const switchNetwork = async () => {
    if (!window.ethereum) return;

    const targetChainId = `0x${CONFIG.SUPPORTED_CHAIN_ID.toString(16)}`;

    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: targetChainId }],
      });
    } catch (err) {
      // Chain not added to wallet
      if (err.code === 4902) {
        try {
          if (CONFIG.SUPPORTED_CHAIN_ID === 31337) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: targetChainId,
                  chainName: "Localhost (Hardhat)",
                  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
                  rpcUrls: ["http://127.0.0.1:8545"],
                },
              ],
            });
          } else if (CONFIG.SUPPORTED_CHAIN_ID === 11155111) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: targetChainId,
                  chainName: "Sepolia Testnet",
                  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
                  rpcUrls: ["https://rpc.sepolia.org"],
                  blockExplorerUrls: ["https://sepolia.etherscan.io"],
                },
              ],
            });
          }
        } catch (addErr) {
          console.error("Failed to add network:", addErr);
        }
      }
      console.error("Failed to switch network:", err);
    }
  };

  return (
    <div
      className="tx-status error"
      style={{ marginBottom: 20, textAlign: "center" }}
    >
      <div>
        <strong>⚠️ Wrong Network</strong>
        <br />
        You are connected to <strong>{currentNetworkName}</strong>. Please switch
        to <strong>{supportedNetworkName}</strong>.
        <br />
        <button
          className="btn btn-primary"
          style={{ marginTop: 8, padding: "8px 16px", fontSize: "0.85rem" }}
          onClick={switchNetwork}
        >
          Switch Network
        </button>
      </div>
    </div>
  );
}

export default NetworkStatus;
