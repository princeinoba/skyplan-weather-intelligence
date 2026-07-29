import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOCATION, DEFAULT_LOCATIONS } from "../src/content/locations.mjs";
import { createDemoAirQualityRaw, createDemoForecastRaw } from "../src/content/demo-weather.mjs";
import { describeWeatherCode, uvCategory, aqiCategory, windDirectionLabel } from "../src/lib/weather-codes.mjs";

test("default location catalogue contains six unique Canadian cities", () => {
  assert.equal(DEFAULT_LOCATIONS.length, 6);
  assert.equal(new Set(DEFAULT_LOCATIONS.map(item => item.id)).size, 6);
  assert.ok(DEFAULT_LOCATIONS.every(item => item.country === "Canada"));
  assert.equal(DEFAULT_LOCATION.name, "Ottawa");
});

test("default locations contain valid coordinates and timezones", () => {
  for (const location of DEFAULT_LOCATIONS) {
    assert.ok(location.latitude >= -90 && location.latitude <= 90);
    assert.ok(location.longitude >= -180 && location.longitude <= 180);
    assert.match(location.timezone, /^[A-Za-z_]+\/[A-Za-z_]+$/);
  }
});

test("demo forecast exposes current, hourly, and ten-day data", () => {
  const raw = createDemoForecastRaw();
  assert.equal(raw.current.weather_code, 2);
  assert.equal(raw.hourly.time.length, 60);
  assert.equal(raw.daily.time.length, 10);
  assert.equal(raw.daily.weather_code.length, 10);
});

test("demo air quality includes bounded public metrics", () => {
  const raw = createDemoAirQualityRaw();
  assert.equal(raw.current.us_aqi, 42);
  assert.ok(raw.current.pm2_5 > 0);
  assert.ok(raw.current.uv_index >= 0);
});

test("weather codes distinguish day and night icons", () => {
  assert.equal(describeWeatherCode(0, true).icon, "clear-day");
  assert.equal(describeWeatherCode(0, false).icon, "clear-night");
  assert.equal(describeWeatherCode(61, true).label, "Rain");
  assert.equal(describeWeatherCode(95, true).severity, 4);
});

test("UV categories use standard bounded ranges", () => {
  assert.equal(uvCategory(2).label, "Low");
  assert.equal(uvCategory(3).label, "Moderate");
  assert.equal(uvCategory(6).label, "High");
  assert.equal(uvCategory(8).label, "Very high");
  assert.equal(uvCategory(11).label, "Extreme");
});

test("AQI categories return safe guidance without medical certainty", () => {
  assert.equal(aqiCategory(42).label, "Good");
  assert.equal(aqiCategory(80).label, "Moderate");
  assert.equal(aqiCategory(120).label, "Unhealthy for sensitive groups");
  assert.match(aqiCategory(200).guidance, /outdoor exertion|sensitive groups/i);
});

test("wind direction labels are deterministic", () => {
  assert.equal(windDirectionLabel(0), "N");
  assert.equal(windDirectionLabel(90), "E");
  assert.equal(windDirectionLabel(180), "S");
  assert.equal(windDirectionLabel(270), "W");
});

test("demo dates remain valid across the month boundary", () => {
  const raw = createDemoForecastRaw();
  assert.deepEqual(raw.daily.time.slice(0, 4), ["2026-07-29", "2026-07-30", "2026-07-31", "2026-08-01"]);
  assert.ok(raw.daily.time.every(value => Number.isFinite(Date.parse(`${value}T12:00:00Z`))));
});
