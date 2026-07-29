import { normalizeText, safeNumber, slugify } from "./text-core.mjs";

export function normalizeLocation(value) {
  if (!value || typeof value !== "object") return null;
  const name = normalizeText(value.name, { max: 80, min: 1 });
  const country = normalizeText(value.country, { max: 80 });
  const admin1 = normalizeText(value.admin1, { max: 80 });
  const countryCode = normalizeText(value.countryCode ?? value.country_code, { max: 2 }).toUpperCase();
  const latitude = safeNumber(value.latitude, { minimum: -90, maximum: 90 });
  const longitude = safeNumber(value.longitude, { minimum: -180, maximum: 180 });
  const timezone = normalizeText(value.timezone, { max: 80 }) || "auto";
  const elevation = safeNumber(value.elevation, { minimum: -500, maximum: 9000, fallback: null });
  if (!name || latitude === null || longitude === null) return null;
  const id = normalizeText(value.id, { max: 120 }) || `${slugify(name)}-${countryCode.toLowerCase() || "location"}-${latitude.toFixed(3)}-${longitude.toFixed(3)}`;
  return { id, name, admin1, country, countryCode, latitude, longitude, timezone, elevation };
}

export function locationLabel(location) {
  const normalized = normalizeLocation(location);
  if (!normalized) return "Unknown location";
  return [normalized.name, normalized.admin1, normalized.country].filter(Boolean).join(", ");
}

export function normalizeGeocodingResponse(raw, maximum = 8) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.results)) return [];
  const results = [];
  const seen = new Set();
  for (const item of raw.results) {
    const normalized = normalizeLocation(item);
    if (!normalized) continue;
    const key = `${normalized.name.toLowerCase()}|${normalized.admin1.toLowerCase()}|${normalized.countryCode}|${normalized.latitude.toFixed(3)}|${normalized.longitude.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(normalized);
    if (results.length >= maximum) break;
  }
  return results;
}

export function normalizeSavedLocations(raw, maximum = 8) {
  const values = Array.isArray(raw) ? raw : raw?.items;
  if (!Array.isArray(values)) return [];
  const result = [];
  const seen = new Set();
  for (const value of values) {
    const location = normalizeLocation(value);
    if (!location || seen.has(location.id)) continue;
    seen.add(location.id);
    result.push(location);
    if (result.length >= maximum) break;
  }
  return result;
}
