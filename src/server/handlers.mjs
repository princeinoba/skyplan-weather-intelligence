import { DEFAULT_LOCATIONS } from "../content/locations.mjs";
import { createDeterministicPlan, normalizeAssistantRequest } from "../lib/assistant-core.mjs";
import { normalizeLocation } from "../lib/location-core.mjs";
import { normalizeText, safeNumber } from "../lib/text-core.mjs";
import { liveAIState, requestLiveRewrite } from "./ai-gateway.mjs";
import { getWeatherForLocation, searchLocations } from "./open-meteo.mjs";
import { clientKey, json, methodNotAllowed, readJson, requestId } from "./http.mjs";

const assistantBuckets = new Map();

function rateLimit(request, now = Date.now()) {
  const key = clientKey(request);
  const existing = assistantBuckets.get(key) ?? { startedAt: now, count: 0 };
  const bucket = now - existing.startedAt > 10 * 60_000 ? { startedAt: now, count: 0 } : existing;
  bucket.count += 1;
  assistantBuckets.set(key, bucket);
  return { allowed: bucket.count <= 20, retryAfter: Math.max(1, Math.ceil((bucket.startedAt + 10 * 60_000 - now) / 1000)) };
}

function fixtureFlag(dependencies) {
  return dependencies.useFixtures ?? process.env.SKYPLAN_USE_FIXTURES === "1";
}

export async function handleHealth(request, { env = process.env } = {}) {
  if (request.method !== "GET") return methodNotAllowed("GET");
  const ai = liveAIState(env);
  return json({
    status: "ok",
    product: "SkyPlan Weather Intelligence",
    classification: "weather dashboard and tool-grounded planning assistant portfolio application",
    provider: { weather: "Open-Meteo", clientKeyRequired: false },
    capabilities: {
      accounts: false,
      database: false,
      analytics: false,
      savedLocations: "browser-local",
      currentConditions: true,
      hourlyForecast: true,
      tenDayForecast: true,
      airQuality: true,
      uvGuidance: true,
      geolocation: "explicit-user-action",
      deterministicPlanner: true,
      optionalLiveAI: ai.enabled,
      liveAIUsesWeatherTools: true
    },
    ai: { requested: ai.requested, configured: ai.configured, allowed: ai.allowed, enabled: ai.enabled, model: ai.model, authentication: ai.authentication },
    requestId: requestId(request)
  }, { headers: { "cache-control": "no-store" } });
}

export async function handleLocations(request, dependencies = {}) {
  if (request.method !== "GET") return methodNotAllowed("GET");
  const id = requestId(request);
  const url = new URL(request.url);
  const query = normalizeText(url.searchParams.get("q") ?? "", { max: 80 });
  const count = safeNumber(url.searchParams.get("count"), { minimum: 1, maximum: 10, fallback: 8 });
  if (query.length < 2) return json({ results: [], requestId: id }, { headers: { "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } });
  try {
    const results = await searchLocations(query, { count, fetchImpl: dependencies.fetchImpl, useFixtures: fixtureFlag(dependencies), signal: dependencies.signal });
    return json({ results, requestId: id, source: fixtureFlag(dependencies) ? "test-fixture" : "Open-Meteo Geocoding" }, { headers: { "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return json({ error: { code: "location_search_unavailable", message: "Location search is temporarily unavailable." }, requestId: id }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

export async function handleWeather(request, dependencies = {}) {
  if (request.method !== "GET") return methodNotAllowed("GET");
  const id = requestId(request);
  const url = new URL(request.url);
  const location = normalizeLocation({
    id: url.searchParams.get("id") ?? "",
    name: url.searchParams.get("name") ?? "Selected location",
    admin1: url.searchParams.get("admin1") ?? "",
    country: url.searchParams.get("country") ?? "",
    countryCode: url.searchParams.get("countryCode") ?? "",
    latitude: url.searchParams.get("latitude"),
    longitude: url.searchParams.get("longitude"),
    timezone: url.searchParams.get("timezone") ?? "auto",
    elevation: url.searchParams.get("elevation")
  });
  const units = url.searchParams.get("units") === "imperial" ? "imperial" : "metric";
  if (!location) return json({ error: { code: "invalid_location", message: "Latitude, longitude and a location name are required." }, requestId: id }, { status: 422, headers: { "cache-control": "no-store" } });
  try {
    const report = await getWeatherForLocation(location, units, { fetchImpl: dependencies.fetchImpl, useFixtures: fixtureFlag(dependencies), signal: dependencies.signal });
    return json({ report, requestId: id }, { headers: { "cache-control": "public, max-age=0, s-maxage=900, stale-while-revalidate=900" } });
  } catch {
    return json({ error: { code: "weather_unavailable", message: "The weather service could not return a forecast for this location." }, requestId: id }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

function ndjsonEvent(value) {
  return `${JSON.stringify(value)}\n`;
}

function streamResponse(stream) {
  return new Response(stream, { status: 200, headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export async function handleAssistant(request, dependencies = {}) {
  if (request.method !== "POST") return methodNotAllowed("POST");
  const id = requestId(request);
  const limit = rateLimit(request, dependencies.now?.() ?? Date.now());
  if (!limit.allowed) return json({ error: { code: "rate_limited", message: "Too many planning requests. Try again shortly." }, requestId: id }, { status: 429, headers: { "cache-control": "no-store", "retry-after": String(limit.retryAfter) } });
  let normalized;
  try {
    const body = await readJson(request, 16_384);
    normalized = normalizeAssistantRequest(body);
    if (!normalized.ok) throw Object.assign(new Error("invalid_request"), { status: 422, publicMessage: normalized.error });
  } catch (error) {
    const code = error.message === "request_too_large" ? "request_too_large" : error.message === "invalid_json" ? "invalid_json" : "invalid_request";
    const message = error.publicMessage ?? (code === "request_too_large" ? "The request is too large." : code === "invalid_json" ? "Send a valid JSON request." : "Check the planning question and selected locations.");
    return json({ error: { code, message }, requestId: id }, { status: error.status ?? 400, headers: { "cache-control": "no-store" } });
  }
  const accept = request.headers.get("accept") ?? "";
  const streamMode = accept.includes("application/x-ndjson");
  const execute = async emit => {
    emit({ type: "status", stage: "validating", message: "Checking your planning question…", requestId: id });
    emit({ type: "status", stage: "weather-tool", message: `Reading structured forecast data for ${normalized.value.locations.length} location${normalized.value.locations.length === 1 ? "" : "s"}…`, requestId: id });
    const reports = await Promise.all(normalized.value.locations.map(location => getWeatherForLocation(location, normalized.value.units, { fetchImpl: dependencies.fetchImpl, useFixtures: fixtureFlag(dependencies), signal: dependencies.signal })));
    emit({ type: "tool-result", tool: "getWeather", locations: reports.map(report => ({ location: report.location, generatedAt: report.generatedAt, summary: report.insights.summary, travelRisk: report.insights.travelRisk.level })), requestId: id });
    const deterministic = createDeterministicPlan({ message: normalized.value.message, reports });
    emit({ type: "status", stage: "explanation", message: "Turning the verified forecast into a planning summary…", requestId: id });
    const live = await requestLiveRewrite(normalized.value.message, deterministic, { env: dependencies.env ?? process.env, fetchImpl: dependencies.aiFetchImpl ?? dependencies.fetchImpl, signal: dependencies.signal });
    const plan = live.ok ? live.value : deterministic;
    const providerStatus = live.ok ? "ok" : live.code;
    const response = { plan, providerStatus, requestId: id };
    emit({ type: "answer", ...response });
    emit({ type: "done", requestId: id });
    return response;
  };
  if (!streamMode) {
    try {
      return json(await execute(() => {}), { headers: { "cache-control": "no-store" } });
    } catch {
      return json({ error: { code: "planning_unavailable", message: "The planning assistant could not retrieve the selected forecast." }, requestId: id }, { status: 503, headers: { "cache-control": "no-store" } });
    }
  }
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        await execute(event => controller.enqueue(encoder.encode(ndjsonEvent(event))));
      } catch {
        controller.enqueue(encoder.encode(ndjsonEvent({ type: "error", error: { code: "planning_unavailable", message: "The planning assistant could not retrieve the selected forecast." }, requestId: id })));
      } finally {
        controller.close();
      }
    }
  });
  return streamResponse(stream);
}

export function resetRateLimitsForTests() { assistantBuckets.clear(); }
export { DEFAULT_LOCATIONS };
