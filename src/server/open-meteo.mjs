import { DEFAULT_LOCATIONS } from "../content/locations.mjs";
import { createDemoAirQualityRaw, createDemoForecastRaw } from "../content/demo-weather.mjs";
import { normalizeGeocodingResponse, normalizeLocation } from "../lib/location-core.mjs";
import { normalizeWeatherReport } from "../lib/weather-core.mjs";

const FORECAST_ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const AIR_ENDPOINT = "https://air-quality-api.open-meteo.com/v1/air-quality";
const GEOCODING_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";

function celsiusToFahrenheit(value) {
  return Number.isFinite(Number(value)) ? Number(((Number(value) * 9) / 5 + 32).toFixed(2)) : value;
}

function kmhToMph(value) {
  return Number.isFinite(Number(value)) ? Number((Number(value) * 0.621371).toFixed(2)) : value;
}

function mmToInches(value) {
  return Number.isFinite(Number(value)) ? Number((Number(value) / 25.4).toFixed(3)) : value;
}

function mapNumbers(values, converter) {
  return Array.isArray(values) ? values.map(converter) : values;
}

export function convertForecastFixtureUnits(rawForecast, units) {
  if (units !== "imperial") return rawForecast;
  const forecast = structuredClone(rawForecast);
  forecast.current.temperature_2m = celsiusToFahrenheit(forecast.current.temperature_2m);
  forecast.current.apparent_temperature = celsiusToFahrenheit(forecast.current.apparent_temperature);
  forecast.current.precipitation = mmToInches(forecast.current.precipitation);
  forecast.current.wind_speed_10m = kmhToMph(forecast.current.wind_speed_10m);
  forecast.current.wind_gusts_10m = kmhToMph(forecast.current.wind_gusts_10m);
  forecast.current_units.temperature_2m = "°F";
  forecast.current_units.apparent_temperature = "°F";
  forecast.current_units.precipitation = "in";
  forecast.current_units.wind_speed_10m = "mph";
  forecast.current_units.wind_gusts_10m = "mph";

  forecast.hourly.temperature_2m = mapNumbers(forecast.hourly.temperature_2m, celsiusToFahrenheit);
  forecast.hourly.apparent_temperature = mapNumbers(forecast.hourly.apparent_temperature, celsiusToFahrenheit);
  forecast.hourly.precipitation = mapNumbers(forecast.hourly.precipitation, mmToInches);
  forecast.hourly.wind_speed_10m = mapNumbers(forecast.hourly.wind_speed_10m, kmhToMph);
  forecast.hourly.wind_gusts_10m = mapNumbers(forecast.hourly.wind_gusts_10m, kmhToMph);
  forecast.hourly_units.temperature_2m = "°F";
  forecast.hourly_units.apparent_temperature = "°F";
  forecast.hourly_units.precipitation = "in";
  forecast.hourly_units.wind_speed_10m = "mph";
  forecast.hourly_units.wind_gusts_10m = "mph";

  for (const key of ["temperature_2m_max", "temperature_2m_min", "apparent_temperature_max", "apparent_temperature_min"]) {
    forecast.daily[key] = mapNumbers(forecast.daily[key], celsiusToFahrenheit);
    forecast.daily_units[key] = "°F";
  }
  for (const key of ["precipitation_sum", "rain_sum"]) {
    forecast.daily[key] = mapNumbers(forecast.daily[key], mmToInches);
    forecast.daily_units[key] = "in";
  }
  for (const key of ["wind_speed_10m_max", "wind_gusts_10m_max"]) {
    forecast.daily[key] = mapNumbers(forecast.daily[key], kmhToMph);
    forecast.daily_units[key] = "mph";
  }
  return forecast;
}

async function fetchJSON(url, { fetchImpl = fetch, timeoutMs = 8_000, signal } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error("upstream_timeout")), timeoutMs);
  if (signal) signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  try {
    const response = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "SkyPlan-Weather-Intelligence/1.0" }, signal: controller.signal });
    if (!response.ok) throw Object.assign(new Error("upstream_failed"), { status: response.status });
    const payload = await response.json();
    if (payload?.error) throw Object.assign(new Error("upstream_rejected"), { status: 502 });
    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

function forecastURL(location, units) {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone || "auto",
    forecast_days: "10",
    forecast_hours: "48",
    temperature_unit: units === "imperial" ? "fahrenheit" : "celsius",
    wind_speed_unit: units === "imperial" ? "mph" : "kmh",
    precipitation_unit: units === "imperial" ? "inch" : "mm",
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "cloud_cover",
      "surface_pressure",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m"
    ].join(","),
    hourly: [
      "temperature_2m",
      "apparent_temperature",
      "relative_humidity_2m",
      "precipitation_probability",
      "precipitation",
      "weather_code",
      "cloud_cover",
      "visibility",
      "wind_speed_10m",
      "wind_gusts_10m",
      "is_day"
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "apparent_temperature_max",
      "apparent_temperature_min",
      "sunrise",
      "sunset",
      "daylight_duration",
      "sunshine_duration",
      "uv_index_max",
      "precipitation_sum",
      "rain_sum",
      "snowfall_sum",
      "precipitation_hours",
      "precipitation_probability_max",
      "wind_speed_10m_max",
      "wind_gusts_10m_max",
      "wind_direction_10m_dominant"
    ].join(",")
  });
  return `${FORECAST_ENDPOINT}?${params}`;
}

function airQualityURL(location) {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone || "auto",
    forecast_days: "2",
    current: ["us_aqi", "european_aqi", "pm10", "pm2_5", "ozone", "nitrogen_dioxide", "uv_index"].join(",")
  });
  return `${AIR_ENDPOINT}?${params}`;
}

export function geocodingURL(query, count = 8) {
  const params = new URLSearchParams({ name: query, count: String(count), language: "en", format: "json" });
  return `${GEOCODING_ENDPOINT}?${params}`;
}

export async function searchLocations(query, { count = 8, fetchImpl = fetch, useFixtures = false, signal } = {}) {
  if (useFixtures) {
    const text = query.toLowerCase();
    return DEFAULT_LOCATIONS.filter(location => [location.name, location.admin1, location.country].join(" ").toLowerCase().includes(text)).slice(0, count);
  }
  const raw = await fetchJSON(geocodingURL(query, count), { fetchImpl, timeoutMs: 6_000, signal });
  return normalizeGeocodingResponse(raw, count);
}

export async function getWeatherForLocation(rawLocation, units = "metric", { fetchImpl = fetch, useFixtures = false, signal } = {}) {
  const location = normalizeLocation(rawLocation);
  if (!location) throw Object.assign(new Error("invalid_location"), { status: 422 });
  const unitSystem = units === "imperial" ? "imperial" : "metric";
  if (useFixtures) {
    const report = normalizeWeatherReport({ forecast: convertForecastFixtureUnits(createDemoForecastRaw(), unitSystem), airQuality: createDemoAirQualityRaw(), location, units: unitSystem, generatedAt: "2026-07-29T18:00:00.000Z", providerStatus: "test-fixture" });
    report.location = { ...report.location, ...location };
    return report;
  }
  const forecastPromise = fetchJSON(forecastURL(location, unitSystem), { fetchImpl, timeoutMs: 9_000, signal });
  const airPromise = fetchJSON(airQualityURL(location), { fetchImpl, timeoutMs: 8_000, signal }).catch(() => null);
  const [forecast, airQuality] = await Promise.all([forecastPromise, airPromise]);
  return normalizeWeatherReport({ forecast, airQuality, location, units: unitSystem, generatedAt: new Date().toISOString(), providerStatus: "live" });
}
