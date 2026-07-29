import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOCATIONS } from "../src/content/locations.mjs";
import { locationLabel, normalizeGeocodingResponse, normalizeLocation, normalizeSavedLocations } from "../src/lib/location-core.mjs";
import { normalizeLastLocation, normalizeSavedState, normalizeUnits, normalizeWeatherCache, STORAGE_KEYS } from "../src/lib/storage-core.mjs";

test("location normalization validates bounds and creates stable IDs", () => {
  const location = normalizeLocation({ name: "Test City", countryCode: "CA", latitude: 45, longitude: -75, timezone: "America/Toronto" });
  assert.match(location.id, /^test-city-ca-/);
  assert.equal(normalizeLocation({ name: "Bad", latitude: 95, longitude: 0 }), null);
});

test("location labels omit missing administrative values", () => {
  assert.equal(locationLabel({ name: "Ottawa", admin1: "Ontario", country: "Canada", latitude: 45, longitude: -75 }), "Ottawa, Ontario, Canada");
});

test("geocoding normalization deduplicates equivalent results", () => {
  const raw = { results: [DEFAULT_LOCATIONS[0], DEFAULT_LOCATIONS[0], DEFAULT_LOCATIONS[1]] };
  assert.equal(normalizeGeocodingResponse(raw).length, 2);
});

test("saved locations deduplicate and cap records", () => {
  const values = [...DEFAULT_LOCATIONS, ...DEFAULT_LOCATIONS, { ...DEFAULT_LOCATIONS[0], id: "another" }, { name: "Invalid" }];
  assert.equal(normalizeSavedLocations(values, 4).length, 4);
});

test("saved state always returns the current schema version", () => {
  const state = normalizeSavedState({ version: 1, items: [DEFAULT_LOCATIONS[0]] });
  assert.equal(state.version, 1);
  assert.equal(state.items.length, 1);
  assert.equal(normalizeSavedState({ version: 99, items: [DEFAULT_LOCATIONS[0]] }).items.length, 0);
});

test("unit normalization defaults to metric", () => {
  assert.equal(normalizeUnits("imperial"), "imperial");
  assert.equal(normalizeUnits("kelvin"), "metric");
});

test("last location accepts versioned and legacy values", () => {
  assert.equal(normalizeLastLocation({ version: 1, location: DEFAULT_LOCATIONS[0] }).id, "ottawa-ca");
  assert.equal(normalizeLastLocation(DEFAULT_LOCATIONS[1]).id, "toronto-ca");
});

test("weather cache reports freshness and offline usability", () => {
  const now = Date.parse("2026-07-29T20:00:00Z");
  const fresh = normalizeWeatherCache({ version: 1, location: DEFAULT_LOCATIONS[0], units: "metric", fetchedAt: "2026-07-29T19:50:00Z", report: { version: 1 } }, now);
  assert.equal(fresh.isFresh, true);
  assert.equal(fresh.isUsableOffline, true);
  const old = normalizeWeatherCache({ version: 1, location: DEFAULT_LOCATIONS[0], units: "metric", fetchedAt: "2026-07-28T18:00:00Z", report: { version: 1 } }, now);
  assert.equal(old.isUsableOffline, false);
});

test("storage keys are scoped to SkyPlan", () => {
  assert.ok(Object.values(STORAGE_KEYS).every(key => key.startsWith("skyplan:")));
});
