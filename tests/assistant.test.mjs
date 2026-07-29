import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOCATIONS } from "../src/content/locations.mjs";
import { createDeterministicPlan, detectPlanningIntent, livePlanIsGrounded, normalizeAssistantRequest } from "../src/lib/assistant-core.mjs";
import { getWeatherForLocation } from "../src/server/open-meteo.mjs";
import { liveAIState, requestLiveRewrite } from "../src/server/ai-gateway.mjs";

const reports = await Promise.all(DEFAULT_LOCATIONS.slice(0, 2).map(location => getWeatherForLocation(location, "metric", { useFixtures: true })));

test("assistant request requires a question and at least one location", () => {
  assert.equal(normalizeAssistantRequest({}).ok, false);
  assert.equal(normalizeAssistantRequest({ message: "Will it rain?", locations: [] }).ok, false);
  assert.equal(normalizeAssistantRequest({ message: "Will it rain?", locations: [DEFAULT_LOCATIONS[0]] }).ok, true);
});

test("assistant request deduplicates and caps locations", () => {
  const value = normalizeAssistantRequest({ message: "Compare them", units: "imperial", locations: [DEFAULT_LOCATIONS[0], DEFAULT_LOCATIONS[0], ...DEFAULT_LOCATIONS.slice(1, 5)] });
  assert.equal(value.ok, true);
  assert.equal(value.value.locations.length, 3);
  assert.equal(value.value.units, "imperial");
});

test("planning intent recognizes common user questions", () => {
  assert.equal(detectPlanningIntent("Will I need an umbrella tomorrow?"), "umbrella");
  assert.equal(detectPlanningIntent("What should my child wear for daycare?"), "clothing");
  assert.equal(detectPlanningIntent("When should I drive if there is freezing rain?"), "travel");
  assert.equal(detectPlanningIntent("Summarize the five day forecast"), "summary");
  assert.equal(detectPlanningIntent("Compare Ottawa and Toronto", 2), "compare");
});

test("umbrella response is grounded in report evidence", () => {
  const plan = createDeterministicPlan({ message: "Will I need an umbrella?", reports: [reports[0]] });
  assert.equal(plan.intent, "umbrella");
  assert.equal(plan.mode, "deterministic");
  assert.match(plan.answer, /precipitation|wet period|umbrella/i);
  assert.equal(plan.evidence.length, 1);
  assert.ok(plan.boundaries.some(item => item.includes("official warnings")));
});

test("comparison ranks supplied locations without inventing outside data", () => {
  const plan = createDeterministicPlan({ message: "Which city has the best weather?", reports });
  assert.equal(plan.intent, "compare");
  assert.equal(plan.evidence.length, 2);
  assert.equal(plan.recommendations.length, 2);
});

test("clothing response preserves childcare boundary", () => {
  const plan = createDeterministicPlan({ message: "What should my children wear for daycare?", reports: [reports[0]] });
  assert.equal(plan.intent, "clothing");
  assert.ok(plan.cautions.some(item => item.includes("not medical or childcare advice")));
});

test("live output validator accepts a concise grounded rewrite", () => {
  const deterministic = createDeterministicPlan({ message: "Will it rain?", reports: [reports[0]] });
  const candidate = { headline: deterministic.headline, answer: deterministic.answer, recommendations: deterministic.recommendations, cautions: deterministic.cautions };
  const result = livePlanIsGrounded(candidate, deterministic);
  assert.ok(result);
  assert.equal(result.mode, "live-assisted");
  assert.deepEqual(result.evidence, deterministic.evidence);
});

test("live output validator rejects unsupported hazards and guarantees", () => {
  const deterministic = createDeterministicPlan({ message: "General plan", reports: [reports[0]] });
  assert.equal(livePlanIsGrounded({ headline: "Safe", answer: "It is definitely safe with no risk.", recommendations: ["Go now"], cautions: [] }, deterministic), false);
});

test("live AI state is disabled by default and gated in production", () => {
  assert.equal(liveAIState({}).enabled, false);
  assert.equal(liveAIState({ SKYPLAN_LIVE_AI: "1", SKYPLAN_AI_MODEL: "provider/model", AI_GATEWAY_API_KEY: "secret", VERCEL_ENV: "preview" }).enabled, true);
  assert.equal(liveAIState({ SKYPLAN_LIVE_AI: "1", SKYPLAN_AI_MODEL: "provider/model", AI_GATEWAY_API_KEY: "secret", VERCEL_ENV: "production" }).enabled, false);
});

test("live rewrite returns deterministic-safe failure when disabled", async () => {
  const deterministic = createDeterministicPlan({ message: "Will it rain?", reports: [reports[0]] });
  const result = await requestLiveRewrite("Will it rain?", deterministic, { env: {} });
  assert.equal(result.ok, false);
  assert.equal(result.code, "ai_disabled");
});

test("live rewrite validates a mocked structured provider response", async () => {
  const deterministic = createDeterministicPlan({ message: "Will it rain?", reports: [reports[0]] });
  const fetchImpl = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ headline: deterministic.headline, answer: deterministic.answer, recommendations: deterministic.recommendations, cautions: deterministic.cautions }) } }] }), { status: 200, headers: { "content-type": "application/json" } });
  const result = await requestLiveRewrite("Will it rain?", deterministic, { env: { SKYPLAN_LIVE_AI: "1", SKYPLAN_AI_MODEL: "provider/model", AI_GATEWAY_API_KEY: "secret", VERCEL_ENV: "preview" }, fetchImpl });
  assert.equal(result.ok, true);
  assert.equal(result.value.mode, "live-assisted");
});
