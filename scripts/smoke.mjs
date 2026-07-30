import { once } from "node:events";
import { createAppServer } from "./dev-server.mjs";

const server = createAppServer({ useFixtures: true });
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
const base = `http://127.0.0.1:${address.port}`;
let assertions = 0;
const failures = [];
const assert = (condition, message) => { assertions += 1; if (!condition) failures.push(message); };

async function request(path, options = {}) {
  return fetch(`${base}${path}`, { redirect: "manual", ...options });
}

try {
  const routes = ["/", "/planner/", "/saved/", "/data-sources/", "/about/", "/privacy/", "/offline/", "/a-route-that-does-not-exist"];
  for (const path of routes) {
    const response = await request(path);
    assert(response.status === (path.includes("does-not-exist") ? 404 : 200), `${path}: unexpected status ${response.status}`);
    assert((response.headers.get("content-type") || "").includes("text/html"), `${path}: content type`);
    assert(response.headers.get("content-security-policy")?.includes("default-src 'self'"), `${path}: CSP missing`);
    assert(response.headers.get("x-content-type-options") === "nosniff", `${path}: nosniff missing`);
    const html = await response.text();
    assert(html.includes("SkyPlan"), `${path}: brand missing`);
  }

  for (const [source, destination] of [["/index", "/"], ["/index.html", "/"], ["/weather", "/"], ["/weather/", "/"], ["/dashboard", "/"], ["/dashboard/", "/"]]) {
    const response = await request(source);
    assert(response.status === 308, `${source}: redirect status`);
    assert(response.headers.get("location") === destination, `${source}: redirect destination`);
  }

  for (const path of ["/site.webmanifest", "/sw.js", "/robots.txt", "/sitemap.xml", "/.well-known/security.txt", "/assets/site.css", "/assets/site.js", "/assets/dashboard.js", "/assets/icons/logo-mark.svg", "/assets/images/social-card.png"]) {
    const response = await request(path);
    assert(response.status === 200, `${path}: missing resource`);
    assert((await response.arrayBuffer()).byteLength > 0, `${path}: empty resource`);
  }
  const swResponse = await request("/sw.js");
  assert(swResponse.headers.get("cache-control") === "no-store", "service worker cache header");
  assert(swResponse.headers.get("service-worker-allowed") === "/", "service-worker-allowed header");

  let response = await request("/api/health");
  assert(response.status === 200, "health status");
  let payload = await response.json();
  assert(payload.status === "ok", "health status payload");
  assert(payload.product === "SkyPlan Weather Intelligence", "health product");
  assert(payload.capabilities.deterministicPlanner === true, "health deterministic planner");
  assert(payload.capabilities.accounts === false && payload.capabilities.database === false, "health no accounts/database");
  assert(payload.provider.clientKeyRequired === false, "health no weather key");
  assert(response.headers.get("cache-control") === "no-store", "health no-store");

  response = await request("/api/health", { method: "POST" });
  assert(response.status === 405, "health method rejection");
  assert(response.headers.get("allow") === "GET", "health Allow header");

  response = await request("/api/locations?q=Ottawa");
  assert(response.status === 200, "locations status");
  payload = await response.json();
  assert(payload.results.length === 1, "locations count");
  assert(payload.results[0].name === "Ottawa", "locations result");
  assert(response.headers.get("cache-control")?.includes("s-maxage=3600"), "locations cache");

  response = await request("/api/locations?q=x");
  payload = await response.json();
  assert(response.status === 200 && payload.results.length === 0, "short location query");

  const location = payload.results?.[0] || { id: "ottawa-ca", name: "Ottawa", admin1: "Ontario", country: "Canada", countryCode: "CA", latitude: 45.4215, longitude: -75.6972, timezone: "America/Toronto" };
  const params = new URLSearchParams({ ...location, latitude: String(location.latitude), longitude: String(location.longitude), units: "metric" });
  response = await request(`/api/weather?${params}`);
  assert(response.status === 200, "weather status");
  payload = await response.json();
  assert(payload.report.location.name === "Ottawa", "weather location");
  assert(payload.report.hourly.length === 36, "weather hourly count");
  assert(payload.report.daily.length === 10, "weather daily count");
  assert(payload.report.current.airQualityIndex === 42, "weather AQI");
  assert(payload.report.insights.outdoorWindow, "weather outdoor window");
  assert(response.headers.get("cache-control")?.includes("s-maxage=900"), "weather cache");

  response = await request("/api/weather?name=Broken&latitude=999&longitude=0");
  assert(response.status === 422, "invalid weather location status");

  const assistantBody = { message: "Will I need an umbrella tomorrow morning?", locations: [location], units: "metric" };
  response = await request("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(assistantBody) });
  assert(response.status === 200, "assistant JSON status");
  payload = await response.json();
  assert(payload.plan.mode === "deterministic", "assistant deterministic mode");
  assert(payload.plan.intent === "umbrella", "assistant intent");
  assert(payload.plan.evidence.length === 1, "assistant evidence count");
  assert(payload.plan.boundaries.length >= 3, "assistant boundaries");
  assert(response.headers.get("cache-control") === "no-store", "assistant no-store");

  response = await request("/api/assistant", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify({ message: "Find a lower-risk driving window.", locations: [location], units: "metric" }) });
  assert(response.status === 200, "assistant stream status");
  const streamText = await response.text();
  const events = streamText.trim().split("\n").map(line => JSON.parse(line));
  assert(events[0].type === "status", "assistant first stream event");
  assert(events.some(event => event.type === "tool-result"), "assistant tool result event");
  assert(events.some(event => event.type === "answer"), "assistant answer event");
  assert(events.at(-1).type === "done", "assistant done event");

  response = await request("/api/assistant", { method: "GET" });
  assert(response.status === 405, "assistant method rejection");
  response = await request("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: "not-json" });
  assert(response.status === 400, "assistant invalid JSON");
  response = await request("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "", locations: [location] }) });
  assert(response.status === 422, "assistant invalid request");

  const home = await (await request("/")).text();
  assert(!home.includes(["8364edf40a", "aaa47bca43e4", "b4901faf72"].join("")), "historical key absent");
  assert(!home.includes(["api", "openweathermap", "org"].join(".")), "OpenWeather endpoint absent");
  assert(!home.includes("https://stackpath"), "Bootstrap CDN absent");
  assert(!home.includes("fontawesome" + ".com"), "Font Awesome absent");
} finally {
  server.close();
  await once(server, "close");
}

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`${assertions} HTTP smoke assertions passed.`);
