import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOCATIONS } from "../src/content/locations.mjs";
import { handleAssistant, handleHealth, handleLocations, handleWeather, resetRateLimitsForTests } from "../src/server/handlers.mjs";

async function body(response) { return response.json(); }
const location = DEFAULT_LOCATIONS[0];
const weatherURL = `https://example.test/api/weather?${new URLSearchParams({ id: location.id, name: location.name, admin1: location.admin1, country: location.country, countryCode: location.countryCode, latitude: String(location.latitude), longitude: String(location.longitude), timezone: location.timezone, units: "metric" })}`;

test("health returns the safe capability contract", async () => {
  const response = await handleHealth(new Request("https://example.test/api/health", { headers: { "x-request-id": "health-test" } }), { env: {} });
  const payload = await body(response);
  assert.equal(response.status, 200);
  assert.equal(payload.product, "SkyPlan Weather Intelligence");
  assert.equal(payload.capabilities.accounts, false);
  assert.equal(payload.capabilities.database, false);
  assert.equal(payload.capabilities.currentConditions, true);
  assert.equal(payload.ai.enabled, false);
  assert.equal(payload.requestId, "health-test");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("health rejects mutation methods", async () => {
  const response = await handleHealth(new Request("https://example.test/api/health", { method: "POST" }));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
});

test("location search validates short queries and caches public results", async () => {
  const short = await handleLocations(new Request("https://example.test/api/locations?q=x"), { useFixtures: true });
  assert.deepEqual((await body(short)).results, []);
  const response = await handleLocations(new Request("https://example.test/api/locations?q=Toronto"), { useFixtures: true });
  const payload = await body(response);
  assert.equal(response.status, 200);
  assert.equal(payload.results[0].name, "Toronto");
  assert.match(response.headers.get("cache-control"), /s-maxage=3600/);
});

test("weather route returns normalized fixture data and CDN caching", async () => {
  const response = await handleWeather(new Request(weatherURL), { useFixtures: true });
  const payload = await body(response);
  assert.equal(response.status, 200);
  assert.equal(payload.report.hourly.length, 36);
  assert.equal(payload.report.daily.length, 10);
  assert.match(response.headers.get("cache-control"), /s-maxage=900/);
});

test("weather route rejects invalid coordinates", async () => {
  const response = await handleWeather(new Request("https://example.test/api/weather?name=Bad&latitude=999&longitude=0"), { useFixtures: true });
  assert.equal(response.status, 422);
  assert.equal((await body(response)).error.code, "invalid_location");
});

test("assistant JSON route uses weather tool and deterministic fallback", async () => {
  resetRateLimitsForTests();
  const request = new Request("https://example.test/api/assistant", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.1" }, body: JSON.stringify({ message: "Will I need an umbrella tomorrow morning?", units: "metric", locations: [location] }) });
  const response = await handleAssistant(request, { useFixtures: true, env: {} });
  const payload = await body(response);
  assert.equal(response.status, 200);
  assert.equal(payload.plan.intent, "umbrella");
  assert.equal(payload.plan.mode, "deterministic");
  assert.equal(payload.providerStatus, "ai_disabled");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("assistant NDJSON stream exposes bounded tool states and final answer", async () => {
  resetRateLimitsForTests();
  const request = new Request("https://example.test/api/assistant", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson", "x-forwarded-for": "203.0.113.2" }, body: JSON.stringify({ message: "Summarize the next five days", units: "metric", locations: [location] }) });
  const response = await handleAssistant(request, { useFixtures: true, env: {} });
  const lines = (await response.text()).trim().split("\n").map(JSON.parse);
  assert.equal(response.headers.get("content-type"), "application/x-ndjson; charset=utf-8");
  assert.equal(lines[0].type, "status");
  assert.ok(lines.some(item => item.type === "tool-result"));
  assert.ok(lines.some(item => item.type === "answer"));
  assert.equal(lines.at(-1).type, "done");
});

test("assistant validates body and methods", async () => {
  const method = await handleAssistant(new Request("https://example.test/api/assistant"));
  assert.equal(method.status, 405);
  const invalid = await handleAssistant(new Request("https://example.test/api/assistant", { method: "POST", body: "not-json" }));
  assert.equal(invalid.status, 400);
  assert.equal((await body(invalid)).error.code, "invalid_json");
});

test("assistant applies bounded in-instance rate limiting", async () => {
  resetRateLimitsForTests();
  let response;
  for (let index = 0; index < 21; index += 1) {
    response = await handleAssistant(new Request("https://example.test/api/assistant", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.15" }, body: JSON.stringify({ message: "General forecast plan", locations: [location] }) }), { useFixtures: true, env: {}, now: () => 1_000 });
  }
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get("retry-after")) >= 1);
});
