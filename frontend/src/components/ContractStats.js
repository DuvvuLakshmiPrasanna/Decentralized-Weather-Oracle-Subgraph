import React, { useState, useEffect, useCallback } from "react";

/**
 * ContractStats Component
 * Displays on-chain statistics from the WeatherOracle contract.
 */
function ContractStats({ contract }) {
  const [stats, setStats] = useState({
    totalRequests: "...",
    totalFulfilled: "...",
    fee: "...",
    owner: "...",
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    if (!contract) return;

    try {
      const [totalRequests, totalFulfilled, fee, owner] = await Promise.all([
        contract.getTotalRequests(),
        contract.getTotalFulfilled(),
        contract.getFee(),
        contract.owner(),
      ]);

      setStats({
        totalRequests: totalRequests.toString(),
        totalFulfilled: totalFulfilled.toString(),
        fee: (parseFloat(fee.toString()) / 1e18).toFixed(2),
        owner: `${owner.slice(0, 6)}...${owner.slice(-4)}`,
      });
    } catch (err) {
      console.error("Failed to fetch contract stats:", err);
      setStats({
        totalRequests: "N/A",
        totalFulfilled: "N/A",
        fee: "N/A",
        owner: "N/A",
      });
    } finally {
      setLoading(false);
    }
  }, [contract]);

  useEffect(() => {
    fetchStats();

    // Auto-refresh stats every 15 seconds
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  if (loading) {
    return (
      <div className="stats-row">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="stat-card">
            <div className="stat-value" style={{ opacity: 0.3 }}>
              ...
            </div>
            <div className="stat-label">Loading</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="stats-row">
      <div className="stat-card">
        <div className="stat-value">{stats.totalRequests}</div>
        <div className="stat-label">Total Requests</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.totalFulfilled}</div>
        <div className="stat-label">Fulfilled</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.fee} LINK</div>
        <div className="stat-label">Request Fee</div>
      </div>
      <div className="stat-card">
        <div className="stat-value" style={{ fontSize: "1rem" }}>
          {stats.owner}
        </div>
        <div className="stat-label">Contract Owner</div>
      </div>
    </div>
  );
}

export default ContractStats;
