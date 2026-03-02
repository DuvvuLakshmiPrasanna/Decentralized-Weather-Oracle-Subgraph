import React, { useState } from "react";
import { ethers } from "ethers";
import CONFIG from "../config";

/**
 * WeatherForm Component
 * Allows users to request weather data for a city.
 * Supports both Chainlink requests (testnet) and manual fulfillment (localhost).
 */
function WeatherForm({ contract, account, signer }) {
  const [city, setCity] = useState("");
  const [txStatus, setTxStatus] = useState(null); // 'pending' | 'success' | 'error'
  const [txMessage, setTxMessage] = useState("");
  const [txHash, setTxHash] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mode, setMode] = useState("manual"); // 'chainlink' | 'manual'

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!city.trim()) {
      setTxStatus("error");
      setTxMessage("Please enter a city name");
      return;
    }

    if (!contract || !account) {
      setTxStatus("error");
      setTxMessage("Please connect your wallet first");
      return;
    }

    setIsSubmitting(true);
    setTxStatus("pending");
    setTxMessage(`Requesting weather data for ${city}...`);
    setTxHash("");

    try {
      let tx;

      if (mode === "chainlink") {
        // Use Chainlink requestWeather for testnet
        setTxMessage(`Sending Chainlink request for ${city}...`);
        tx = await contract.requestWeather(city);
      } else {
        // Use manual fulfillment for local testing
        // Generate a pseudo-random requestId
        const requestId = ethers.utils.keccak256(
          ethers.utils.defaultAbiCoder.encode(
            ["string", "address", "uint256"],
            [city, account, Date.now()]
          )
        );

        // Generate pseudo-random weather data for demo
        const temperature = Math.floor(Math.random() * 5000) - 1000; // -10 to 40°C
        const descriptions = [
          "Clear Sky",
          "Partly Cloudy",
          "Overcast",
          "Light Rain",
          "Heavy Rain",
          "Thunderstorm",
          "Snow",
          "Foggy",
          "Windy",
          "Sunny",
        ];
        const description =
          descriptions[Math.floor(Math.random() * descriptions.length)];

        setTxMessage(
          `Submitting weather report: ${city}, ${(temperature / 100).toFixed(
            1
          )}°C, ${description}`
        );

        tx = await contract.fulfillManually(
          requestId,
          city,
          temperature,
          description
        );
      }

      setTxHash(tx.hash);
      setTxMessage("Transaction submitted! Waiting for confirmation...");

      const receipt = await tx.wait();

      setTxStatus("success");
      setTxMessage(
        `Weather data for ${city} successfully recorded on-chain! Gas used: ${receipt.gasUsed.toString()}`
      );
      setCity("");
    } catch (err) {
      console.error("Transaction failed:", err);
      setTxStatus("error");

      if (err.code === "ACTION_REJECTED" || err.code === 4001) {
        setTxMessage("Transaction rejected by user");
      } else if (err.code === "INSUFFICIENT_FUNDS") {
        setTxMessage("Insufficient funds for transaction");
      } else if (err.reason) {
        setTxMessage(`Transaction failed: ${err.reason}`);
      } else if (err.message && err.message.includes("user rejected")) {
        setTxMessage("Transaction rejected by user");
      } else {
        setTxMessage(
          `Transaction failed: ${err.message || "Unknown error"}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const getExplorerUrl = (hash) => {
    const chainId = CONFIG.SUPPORTED_CHAIN_ID;
    const baseUrl = CONFIG.EXPLORER_URLS[chainId];
    if (baseUrl && hash) {
      return `${baseUrl}/tx/${hash}`;
    }
    return null;
  };

  return (
    <div className="card">
      <h2 className="card-title">🌡️ Request Weather Data</h2>

      {/* Mode selector */}
      <div style={{ marginBottom: 16, display: "flex", gap: 8 }}>
        <button
          className={`btn ${mode === "manual" ? "btn-primary" : ""}`}
          style={{
            padding: "8px 16px",
            fontSize: "0.85rem",
            background: mode === "manual" ? "var(--primary)" : "var(--bg-input)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
          onClick={() => setMode("manual")}
        >
          Manual (Local/Demo)
        </button>
        <button
          className={`btn ${mode === "chainlink" ? "btn-primary" : ""}`}
          style={{
            padding: "8px 16px",
            fontSize: "0.85rem",
            background:
              mode === "chainlink" ? "var(--primary)" : "var(--bg-input)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
          onClick={() => setMode("chainlink")}
        >
          Chainlink (Testnet)
        </button>
      </div>

      <form onSubmit={handleSubmit} className="weather-form">
        <div className="form-group">
          <label htmlFor="city">City Name</label>
          <input
            id="city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g., London, New York, Tokyo"
            disabled={isSubmitting}
            autoComplete="off"
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSubmitting || !city.trim()}
        >
          {isSubmitting ? (
            <>
              <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              Submitting...
            </>
          ) : (
            `🌤️ Get Weather`
          )}
        </button>
      </form>

      {/* Transaction Status */}
      {txStatus && (
        <div className={`tx-status ${txStatus}`}>
          <div>
            <div>
              {txStatus === "pending" && "⏳ "}
              {txStatus === "success" && "✅ "}
              {txStatus === "error" && "❌ "}
              {txMessage}
            </div>
            {txHash && (
              <div className="tx-hash" style={{ marginTop: 6 }}>
                TX: {txHash.slice(0, 10)}...{txHash.slice(-8)}
                {getExplorerUrl(txHash) && (
                  <>
                    {" "}
                    <a
                      href={getExplorerUrl(txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "inherit" }}
                    >
                      (View on Explorer ↗)
                    </a>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <p
        style={{
          fontSize: "0.8rem",
          color: "var(--text-muted)",
          marginTop: 12,
        }}
      >
        {mode === "manual"
          ? "Manual mode generates simulated weather data for testing."
          : "Chainlink mode sends a real oracle request (requires LINK tokens)."}
      </p>
    </div>
  );
}

export default WeatherForm;
