import React, { useState } from "react";
import { useQuery, gql } from "@apollo/client";
import CONFIG from "../config";

// GraphQL query for fetching weather reports from the subgraph
const GET_WEATHER_REPORTS = gql`
  query GetWeatherReports($first: Int!, $skip: Int!, $orderBy: String!, $orderDirection: String!) {
    weatherReports(
      first: $first
      skip: $skip
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      id
      city
      temperature
      description
      timestamp
      requester
      blockNumber
      transactionHash
    }
  }
`;

const GET_WEATHER_REPORTS_BY_CITY = gql`
  query GetWeatherReportsByCity($city: String!, $first: Int!) {
    weatherReports(
      first: $first
      where: { city: $city }
      orderBy: timestamp
      orderDirection: desc
    ) {
      id
      city
      temperature
      description
      timestamp
      requester
      blockNumber
      transactionHash
    }
  }
`;

const GET_GLOBAL_STATS = gql`
  query GetGlobalStats {
    globalStats(id: "1") {
      totalRequests
      totalReports
      uniqueCities
    }
  }
`;

/**
 * WeatherReportsList Component
 * Fetches and displays historical weather reports from the subgraph.
 * Supports filtering, pagination, and auto-refresh.
 */
function WeatherReportsList() {
  const [searchCity, setSearchCity] = useState("");
  const [pageSize] = useState(12);
  const [currentPage, setCurrentPage] = useState(0);

  // Main reports query
  const {
    loading: reportsLoading,
    error: reportsError,
    data: reportsData,
    refetch: refetchReports,
  } = useQuery(GET_WEATHER_REPORTS, {
    variables: {
      first: pageSize,
      skip: currentPage * pageSize,
      orderBy: "timestamp",
      orderDirection: "desc",
    },
    pollInterval: CONFIG.POLL_INTERVAL,
    fetchPolicy: "cache-and-network",
    onError: (err) => {
      console.warn("Subgraph query failed (may not be deployed):", err.message);
    },
  });

  // City filter query
  const {
    loading: cityLoading,
    data: cityData,
  } = useQuery(GET_WEATHER_REPORTS_BY_CITY, {
    variables: { city: searchCity, first: pageSize },
    skip: !searchCity,
    pollInterval: CONFIG.POLL_INTERVAL,
    fetchPolicy: "cache-and-network",
  });

  // Global stats query
  const { data: statsData } = useQuery(GET_GLOBAL_STATS, {
    pollInterval: CONFIG.POLL_INTERVAL,
    fetchPolicy: "cache-and-network",
    onError: () => {}, // Silently fail if subgraph not available
  });

  // Format temperature (divide by 100 for actual °C)
  const formatTemp = (temp) => {
    const celsius = temp / 100;
    return `${celsius.toFixed(1)}°C`;
  };

  // Format timestamp to readable date
  const formatDate = (timestamp) => {
    const date = new Date(parseInt(timestamp) * 1000);
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Truncate hex string
  const truncateHex = (hex) => {
    if (!hex) return "";
    const str = typeof hex === "string" ? hex : hex.toString();
    return `${str.slice(0, 8)}...${str.slice(-6)}`;
  };

  // Get temperature color
  const getTempColor = (temp) => {
    const celsius = temp / 100;
    if (celsius < 0) return "#60a5fa"; // Cold - blue
    if (celsius < 10) return "#67e8f9"; // Cool - cyan
    if (celsius < 20) return "#34d399"; // Mild - green
    if (celsius < 30) return "#fbbf24"; // Warm - yellow
    return "#f87171"; // Hot - red
  };

  // Get weather emoji
  const getWeatherEmoji = (description) => {
    const desc = description.toLowerCase();
    if (desc.includes("clear") || desc.includes("sunny")) return "☀️";
    if (desc.includes("cloud") || desc.includes("overcast")) return "☁️";
    if (desc.includes("rain")) return "🌧️";
    if (desc.includes("thunder") || desc.includes("storm")) return "⛈️";
    if (desc.includes("snow")) return "❄️";
    if (desc.includes("fog") || desc.includes("mist")) return "🌫️";
    if (desc.includes("wind")) return "💨";
    if (desc.includes("hot") || desc.includes("warm")) return "🌡️";
    if (desc.includes("cold") || desc.includes("freez")) return "🥶";
    return "🌤️";
  };

  // Determine which reports to display
  const isFiltering = searchCity.length > 0;
  const loading = isFiltering ? cityLoading : reportsLoading;
  const reports = isFiltering
    ? cityData?.weatherReports || []
    : reportsData?.weatherReports || [];

  const subgraphAvailable = !reportsError;

  return (
    <div className="card">
      <h2 className="card-title">📊 Historical Weather Reports</h2>

      {/* Subgraph Stats */}
      {statsData?.globalStats && (
        <div className="stats-row" style={{ marginBottom: 20 }}>
          <div className="stat-card">
            <div className="stat-value">
              {statsData.globalStats.totalRequests}
            </div>
            <div className="stat-label">Total Requests</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              {statsData.globalStats.totalReports}
            </div>
            <div className="stat-label">Reports Indexed</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              {statsData.globalStats.uniqueCities}
            </div>
            <div className="stat-label">Unique Cities</div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="filter-bar">
        <input
          type="text"
          placeholder="🔍 Filter by city name..."
          value={searchCity}
          onChange={(e) => {
            setSearchCity(e.target.value);
            setCurrentPage(0);
          }}
        />
        <button
          className="btn-refresh"
          onClick={() => {
            refetchReports();
            setSearchCity("");
            setCurrentPage(0);
          }}
        >
          🔄 Refresh
        </button>
      </div>

      {/* Error State */}
      {!subgraphAvailable && (
        <div className="tx-status error" style={{ marginBottom: 16 }}>
          ⚠️ Subgraph is not available. Make sure the Graph Node is running and
          the subgraph is deployed. Reports shown below are from the contract directly.
          <br />
          <span style={{ fontSize: "0.8rem" }}>
            Endpoint: {CONFIG.SUBGRAPH_URI}
          </span>
        </div>
      )}

      {/* Loading State */}
      {loading && reports.length === 0 && (
        <div className="loading">
          <div className="spinner" />
          <p>Loading weather reports from subgraph...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && reports.length === 0 && (
        <div className="empty-state">
          <div className="icon">🌍</div>
          <p>
            {isFiltering
              ? `No weather reports found for "${searchCity}"`
              : "No weather reports yet. Request weather data to see reports here!"}
          </p>
        </div>
      )}

      {/* Reports Grid */}
      {reports.length > 0 && (
        <>
          <div className="reports-grid">
            {reports.map((report) => (
              <div key={report.id} className="report-card">
                <div className="report-city">
                  {getWeatherEmoji(report.description)} {report.city}
                </div>
                <div
                  className="report-temp"
                  style={{ color: getTempColor(report.temperature) }}
                >
                  {formatTemp(report.temperature)}
                </div>
                <div className="report-desc">{report.description}</div>
                <div className="report-meta">
                  <span>🕐 {formatDate(report.timestamp)}</span>
                  <span>👤 {truncateHex(report.requester)}</span>
                  <span>📦 Block #{report.blockNumber}</span>
                  <span>🔗 TX: {truncateHex(report.transactionHash)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {!isFiltering && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 12,
                marginTop: 20,
              }}
            >
              <button
                className="btn-refresh"
                onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                disabled={currentPage === 0}
                style={{ opacity: currentPage === 0 ? 0.5 : 1 }}
              >
                ← Previous
              </button>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  color: "var(--text-muted)",
                  fontSize: "0.9rem",
                }}
              >
                Page {currentPage + 1}
              </span>
              <button
                className="btn-refresh"
                onClick={() => setCurrentPage(currentPage + 1)}
                disabled={reports.length < pageSize}
                style={{ opacity: reports.length < pageSize ? 0.5 : 1 }}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      <p
        style={{
          fontSize: "0.75rem",
          color: "var(--text-muted)",
          marginTop: 16,
          textAlign: "center",
        }}
      >
        Data indexed by The Graph Protocol &bull; Auto-refreshes every{" "}
        {CONFIG.POLL_INTERVAL / 1000}s
      </p>
    </div>
  );
}

export default WeatherReportsList;
