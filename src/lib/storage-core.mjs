import { normalizeLocation, normalizeSavedLocations } from "./location-core.mjs";

export const STORAGE_KEYS = Object.freeze({
  theme: "skyplan:theme:v1",
  units: "skyplan:units:v1",
  saved: "skyplan:saved:v1",
  lastLocation: "skyplan:last-location:v1",
  weatherCache: "skyplan:weather-cache:v1"
});

export const UNIT_SYSTEMS = Object.freeze(["metric", "imperial"]);

export function normalizeUnits(value) {
  return UNIT_SYSTEMS.includes(value) ? value : "metric";
}

export function normalizeSavedState(value) {
  if (value && typeof value === "object" && !Array.isArray(value) && "version" in value && value.version !== 1) {
    return { version: 1, items: [] };
  }
  const items = normalizeSavedLocations(value?.version === 1 ? value.items : value, 8);
  return { version: 1, items };
}

export function normalizeLastLocation(value) {
  return normalizeLocation(value?.version === 1 ? value.location : value);
}

export function normalizeWeatherCache(value, now = Date.now()) {
  if (!value || typeof value !== "object" || value.version !== 1) return null;
  const location = normalizeLocation(value.location);
  const units = normalizeUnits(value.units);
  const fetchedAt = Date.parse(value.fetchedAt);
  if (!location || !Number.isFinite(fetchedAt) || !value.report || typeof value.report !== "object") return null;
  const ageMs = Math.max(0, now - fetchedAt);
  return {
    version: 1,
    location,
    units,
    fetchedAt: new Date(fetchedAt).toISOString(),
    report: value.report,
    ageMs,
    isFresh: ageMs <= 30 * 60 * 1000,
    isUsableOffline: ageMs <= 24 * 60 * 60 * 1000
  };
}
