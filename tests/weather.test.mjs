import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOCATION } from "../src/content/locations.mjs";
import { createDemoAirQualityRaw, createDemoForecastRaw } from "../src/content/demo-weather.mjs";
import { comfortableTemperatureScore, normalizeWeatherReport, weatherReportIsUsable } from "../src/lib/weather-core.mjs";
import { convertForecastFixtureUnits, geocodingURL, getWeatherForLocation, searchLocations } from "../src/server/open-meteo.mjs";

test("metric fixture normalizes into the stable report contract", async () => {
  const report = await getWeatherForLocation(DEFAULT_LOCATION, "metric", { useFixtures: true });
  assert.equal(report.version, 1);
  assert.equal(report.location.name, "Ottawa");
  assert.equal(report.units.system, "metric");
  assert.equal(report.current.temperature, 24);
  assert.equal(report.current.apparentTemperature, 25);
  assert.equal(report.hourly.length, 36);
  assert.equal(report.daily.length, 10);
  assert.equal(report.current.airQuality.label, "Good");
  assert.equal(report.current.uv.label, "Moderate");
  assert.ok(report.insights.summary.includes("Partly cloudy"));
  assert.equal(weatherReportIsUsable(report), true);
});

test("imperial fixture converts temperature, wind, and precipitation", async () => {
  const report = await getWeatherForLocation(DEFAULT_LOCATION, "imperial", { useFixtures: true });
  assert.equal(report.units.temperature, "°F");
  assert.equal(report.units.windSpeed, "mph");
  assert.equal(report.units.precipitation, "in");
  assert.equal(report.current.temperature, 75.2);
  assert.equal(report.current.apparentTemperature, 77);
  assert.equal(report.current.windSpeed, 9.9);
  assert.equal(report.daily[0].temperatureMin, 62.6);
});

test("fixture conversion leaves metric source untouched", () => {
  const raw = createDemoForecastRaw();
  const converted = convertForecastFixtureUnits(raw, "imperial");
  assert.equal(raw.current.temperature_2m, 24);
  assert.equal(converted.current.temperature_2m, 75.2);
  assert.equal(raw.current_units.temperature_2m, "°C");
  assert.equal(converted.current_units.temperature_2m, "°F");
});

test("weather normalization degrades gracefully when air quality is absent", () => {
  const report = normalizeWeatherReport({ forecast: createDemoForecastRaw(), airQuality: null, location: DEFAULT_LOCATION, units: "metric" });
  assert.equal(report.current.airQualityIndex, null);
  assert.equal(report.warnings.length, 1);
  assert.match(report.warnings[0], /Air-quality data was unavailable/);
});

test("weather normalization rejects incomplete provider data", () => {
  assert.throws(() => normalizeWeatherReport({ forecast: {}, location: DEFAULT_LOCATION }), /incomplete/i);
});

test("planning insights include outdoor and travel signals", async () => {
  const report = await getWeatherForLocation(DEFAULT_LOCATION, "metric", { useFixtures: true });
  assert.ok(report.insights.outdoorWindow);
  assert.ok(["lower", "elevated", "high"].includes(report.insights.travelRisk.level));
  assert.ok(report.insights.maxPrecipitationProbability >= 0);
  assert.ok(report.insights.precipitationNext24Hours >= 0);
});



test("travel-risk thresholds stay equivalent across unit systems", () => {
  const rawMetric = createDemoForecastRaw();
  for (let index = 14; index < 20; index += 1) {
    rawMetric.hourly.wind_gusts_10m[index] = 60;
    rawMetric.hourly.wind_speed_10m[index] = 45;
    rawMetric.hourly.visibility[index] = 1500;
  }
  const metric = normalizeWeatherReport({ forecast: rawMetric, airQuality: createDemoAirQualityRaw(), location: DEFAULT_LOCATION, units: "metric" });
  const rawImperial = convertForecastFixtureUnits(rawMetric, "imperial");
  const imperial = normalizeWeatherReport({ forecast: rawImperial, airQuality: createDemoAirQualityRaw(), location: DEFAULT_LOCATION, units: "imperial" });
  assert.equal(metric.insights.travelRisk.level, "high");
  assert.equal(imperial.insights.travelRisk.level, "high");
  assert.deepEqual(metric.insights.travelRisk.factors, imperial.insights.travelRisk.factors);
});

test("comfort scoring centers on 20 C and 68 F", () => {
  assert.equal(comfortableTemperatureScore(20, "metric"), 100);
  assert.equal(comfortableTemperatureScore(68, "imperial"), 100);
  assert.ok(comfortableTemperatureScore(-20, "metric") < 10);
});

test("fixture location search is deterministic and bounded", async () => {
  const results = await searchLocations("ontario", { useFixtures: true, count: 2 });
  assert.equal(results.length, 2);
  assert.ok(results.every(item => item.admin1 === "Ontario"));
});

test("geocoding URL encodes the query and count", () => {
  const url = new URL(geocodingURL("Montréal QC", 4));
  assert.equal(url.hostname, "geocoding-api.open-meteo.com");
  assert.equal(url.searchParams.get("name"), "Montréal QC");
  assert.equal(url.searchParams.get("count"), "4");
});

test("invalid location is rejected before provider access", async () => {
  await assert.rejects(() => getWeatherForLocation({ name: "Nowhere" }, "metric", { useFixtures: true }), /invalid_location/);
});
