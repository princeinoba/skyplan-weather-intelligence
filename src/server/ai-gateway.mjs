import { groundingPayload, livePlanIsGrounded } from "../lib/assistant-core.mjs";

const ENDPOINT = "https://ai-gateway.vercel.sh/v1/chat/completions";

export function liveAIState(env = process.env) {
  const requested = env.SKYPLAN_LIVE_AI === "1";
  const credential = env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN || "";
  const configured = Boolean(credential && env.SKYPLAN_AI_MODEL);
  const production = env.VERCEL_ENV === "production";
  const productionApproved = env.SKYPLAN_LIVE_AI_PRODUCTION === "1";
  const allowed = requested && configured && (!production || productionApproved);
  return {
    requested,
    configured,
    allowed,
    enabled: allowed,
    model: configured ? env.SKYPLAN_AI_MODEL : null,
    authentication: env.AI_GATEWAY_API_KEY ? "api-key" : env.VERCEL_OIDC_TOKEN ? "vercel-oidc" : "none"
  };
}

const responseSchema = {
  name: "weather_planning_rewrite",
  description: "A concise rewrite of a deterministic weather planning answer without adding facts.",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      headline: { type: "string", minLength: 2, maxLength: 120 },
      answer: { type: "string", minLength: 10, maxLength: 900 },
      recommendations: { type: "array", minItems: 1, maxItems: 6, items: { type: "string", minLength: 2, maxLength: 260 } },
      cautions: { type: "array", maxItems: 5, items: { type: "string", minLength: 2, maxLength: 260 } }
    },
    required: ["headline", "answer", "recommendations", "cautions"]
  }
};

function systemPrompt() {
  return [
    "You rewrite an already-computed weather-planning answer.",
    "The structured weather tool result is the only factual source.",
    "Do not add weather events, alerts, temperatures, times, percentages, locations or safety claims that are not present in the supplied deterministic draft and evidence.",
    "Do not say any time is safe; use comparatively lower-risk wording.",
    "Do not give medical, childcare, school, transportation, emergency or official-warning advice.",
    "Keep official-alert and current-condition cautions.",
    "Return only JSON matching the schema."
  ].join(" ");
}

export async function requestLiveRewrite(message, deterministicPlan, { env = process.env, fetchImpl = fetch, signal } = {}) {
  const state = liveAIState(env);
  if (!state.enabled) return { ok: false, code: state.requested ? "ai_unavailable" : "ai_disabled", state };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error("timeout")), 8_000);
  if (signal) signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  try {
    const credential = env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN;
    const response = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${credential}` },
      body: JSON.stringify({
        model: env.SKYPLAN_AI_MODEL,
        temperature: 0.2,
        max_tokens: 700,
        store: false,
        messages: [
          { role: "system", content: systemPrompt() },
          { role: "user", content: JSON.stringify({ question: message, toolResult: groundingPayload(deterministicPlan) }) }
        ],
        response_format: { type: "json_schema", json_schema: responseSchema }
      }),
      signal: controller.signal
    });
    if (!response.ok) return { ok: false, code: response.status === 429 ? "provider_rate_limited" : "provider_failed", state };
    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    const parsed = typeof content === "string" ? JSON.parse(content) : content;
    const validated = livePlanIsGrounded(parsed, deterministicPlan);
    if (!validated) return { ok: false, code: "provider_ungrounded_output", state };
    return { ok: true, value: validated, state };
  } catch (error) {
    return { ok: false, code: error?.name === "AbortError" ? "provider_timeout" : "provider_failed", state };
  } finally {
    clearTimeout(timeout);
  }
}
