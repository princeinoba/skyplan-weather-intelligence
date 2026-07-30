import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DEFAULT_LOCATION } from "../src/content/locations.mjs";
import { getWeatherForLocation } from "../src/server/open-meteo.mjs";
import { renderDocument } from "../src/templates/layout.mjs";
import { aboutPage, dashboardPage, dataSourcesPage, notFoundPage, offlinePage, plannerPage, privacyPage, savedPage } from "../src/templates/pages.mjs";

const report = await getWeatherForLocation(DEFAULT_LOCATION, "metric", { useFixtures: true });
const pages = [
  ["/", "Dashboard", dashboardPage(report)],
  ["/planner/", "Planner", plannerPage()],
  ["/saved/", "Saved", savedPage()],
  ["/data-sources/", "Data sources", dataSourcesPage()],
  ["/about/", "About", aboutPage()],
  ["/privacy/", "Privacy", privacyPage()],
  ["/offline/", "Offline", offlinePage()],
  ["/404/", "Not found", notFoundPage()]
];

test("all canonical page fragments contain one main and one h1", () => {
  for (const [path, , main] of pages) {
    assert.equal((main.match(/<main\b/g) || []).length, 1, path);
    assert.equal((main.match(/<h1\b/g) || []).length, 1, path);
  }
});

test("dashboard renders core weather product modules", () => {
  const html = dashboardPage(report);
  assert.match(html, /Current conditions/);
  assert.match(html, /Hourly forecast/);
  assert.match(html, /(?:10|ten)-day (outlook|forecast)/);
  assert.match(html, /Air quality/);
  assert.match(html, /Use my (current )?location/);
  assert.match(html, /SkyPlan Assistant|tool-grounded assistant/i);
  assert.match(html, /class="hourly-scroller"[^>]*role="region"[^>]*aria-label="Hourly forecast cards"/);
});

test("planner explains deterministic weather-tool grounding", () => {
  const html = plannerPage();
  assert.match(html, /structured (forecast|weather)/i);
  assert.match(html, /not (an official safety service|a safety guarantee)/i);
});

test("privacy page documents local storage and explicit geolocation", () => {
  const html = privacyPage();
  assert.match(html, /Scoped browser storage/);
  assert.match(html, /Use my (current )?location/);
  assert.match(html, /No account or user profile/);
});

test("document layout supplies complete metadata and local assets", () => {
  const html = renderDocument({ path: "/", title: "Home", description: "Weather intelligence dashboard.", main: dashboardPage(report), scripts: ["/assets/dashboard.js"] });
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<meta name="description"/);
  assert.match(html, /<meta name="robots" content="noindex,follow"/);
  assert.match(html, /site\.webmanifest/);
  assert.match(html, /\/assets\/site\.css/);
  assert.match(html, /\/assets\/dashboard\.js/);
  assert.match(html, /class="segmented-control"[^>]*role="group"[^>]*aria-label="Temperature units"/);
  assert.doesNotMatch(html, /https:\/\/(cdn|cdnjs|fonts\.googleapis)/i);
});

test("offline page keeps heading levels sequential", () => {
  const html = offlinePage();
  assert.match(html, /<h1>[^<]+<\/h1>/);
  assert.match(html, /<h2>Available offline<\/h2>/);
  assert.doesNotMatch(html, /<h3>/);
});

test("designed 404 offers recovery routes", () => {
  const html = notFoundPage();
  assert.match(html, /Open dashboard/);
  assert.match(html, /Open planner/);
});

test("provider-local sunrise and sunset are not shifted by server timezone", () => {
  const html = dashboardPage(report);
  assert.match(html, />5:41 a\.m\.</);
  assert.match(html, /Sunset 8:35 p\.m\./);
  assert.match(html, /Aug 1/);
});
test("light danger actions retain WCAG AA contrast in populated saved state", async () => {
  const css = await readFile(new URL("../src/static/assets/site.css", import.meta.url), "utf8");
  assert.match(css, /--danger:\s*#b53049;/);
  assert.match(css, /--danger-soft:\s*#ffe3e8;/);
});
