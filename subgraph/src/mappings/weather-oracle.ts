import { BigInt, Bytes } from "@graphprotocol/graph-ts";
import {
  WeatherRequested as WeatherRequestedEvent,
  WeatherReported as WeatherReportedEvent,
} from "../../generated/WeatherOracle/WeatherOracle";
import {
  WeatherReport,
  WeatherRequest,
  DailySummary,
  GlobalStats,
} from "../../generated/schema";

// Seconds in a day for daily aggregation
const SECONDS_PER_DAY = 86400;

/**
 * Handles the WeatherRequested event emitted when a user initiates
 * a weather data request through the oracle contract.
 *
 * Creates or updates a WeatherRequest entity and increments global stats.
 */
export function handleWeatherRequested(event: WeatherRequestedEvent): void {
  // Use requestId as the entity ID for idempotent processing
  let id = event.params.requestId;
  let request = WeatherRequest.load(id);

  // Only create if it doesn't already exist (idempotent)
  if (request == null) {
    request = new WeatherRequest(id);
    request.city = event.params.city;
    request.requester = event.params.requester;
    request.fulfilled = false;
    request.requestedAt = event.block.timestamp;
    request.blockNumber = event.block.number;
    request.transactionHash = event.transaction.hash;
    request.save();

    // Update global stats
    let stats = getOrCreateGlobalStats();
    stats.totalRequests = stats.totalRequests + 1;
    stats.save();
  }
}

/**
 * Handles the WeatherReported event emitted when the Chainlink oracle
 * fulfills a weather data request with actual data.
 *
 * Creates a WeatherReport entity, updates the corresponding WeatherRequest,
 * and updates daily summary statistics.
 */
export function handleWeatherReported(event: WeatherReportedEvent): void {
  // Use requestId as the entity ID for idempotent processing
  let id = event.params.requestId;
  let report = WeatherReport.load(id);

  // Only create if it doesn't already exist (idempotent)
  if (report == null) {
    report = new WeatherReport(id);
    report.city = event.params.city;
    report.temperature = event.params.temperature.toI32();
    report.description = event.params.description;
    report.timestamp = event.params.timestamp;
    report.requester = getRequesterFromRequest(id, event.transaction.from);
    report.blockNumber = event.block.number;
    report.transactionHash = event.transaction.hash;
    report.save();

    // Mark the corresponding request as fulfilled
    let request = WeatherRequest.load(id);
    if (request != null) {
      request.fulfilled = true;
      request.save();
    }

    // Update daily summary
    updateDailySummary(event.params.timestamp, event.params.city);

    // Update global stats
    let stats = getOrCreateGlobalStats();
    stats.totalReports = stats.totalReports + 1;
    stats.save();
  }
}

/**
 * Gets the requester address from the corresponding WeatherRequest entity.
 * Falls back to the transaction sender if no request entity exists.
 */
function getRequesterFromRequest(requestId: Bytes, fallback: Bytes): Bytes {
  let request = WeatherRequest.load(requestId);
  if (request != null) {
    return request.requester;
  }
  return fallback;
}

/**
 * Gets or creates the singleton GlobalStats entity.
 * This entity tracks cumulative statistics across the entire protocol.
 */
function getOrCreateGlobalStats(): GlobalStats {
  let stats = GlobalStats.load("1");
  if (stats == null) {
    stats = new GlobalStats("1");
    stats.totalRequests = 0;
    stats.totalReports = 0;
    stats.uniqueCities = 0;
  }
  return stats;
}

/**
 * Updates the DailySummary entity for the given day.
 * Creates a new DailySummary if one doesn't exist for that day.
 * Tracks daily report counts and cities reported.
 */
function updateDailySummary(timestamp: BigInt, city: string): void {
  // Calculate day ID: floor(timestamp / SECONDS_PER_DAY)
  let dayTimestamp = timestamp
    .div(BigInt.fromI32(SECONDS_PER_DAY))
    .times(BigInt.fromI32(SECONDS_PER_DAY));
  let dayId = dayTimestamp.toString();

  let summary = DailySummary.load(dayId);
  if (summary == null) {
    summary = new DailySummary(dayId);
    summary.reportCount = 0;
    summary.cities = [];
    summary.dayTimestamp = dayTimestamp;
  }

  summary.reportCount = summary.reportCount + 1;

  // Add city if not already in the list
  let cities = summary.cities;
  let found = false;
  for (let i = 0; i < cities.length; i++) {
    if (cities[i] == city) {
      found = true;
      break;
    }
  }
  if (!found) {
    cities.push(city);
    summary.cities = cities;
  }

  summary.save();
}
