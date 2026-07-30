import { escapeHTML } from "../lib/text-core.mjs";
import { DEFAULT_LOCATIONS } from "../content/locations.mjs";
import { assistantPanel, renderCurrent, renderDaily, renderHourly, renderInsights, renderMetrics, statusBanner } from "./helpers.mjs";

function searchPanel() {
  return `<aside class="location-panel surface-card" aria-labelledby="location-heading">
    <div class="section-heading compact"><div><p class="eyebrow">Location</p><h2 id="location-heading">Choose a forecast</h2></div><button class="icon-button" type="button" data-use-location aria-label="Use my current location" title="Use my current location">⌖</button></div>
    <form class="location-search" data-location-form autocomplete="off">
      <label for="location-search">Search city, province or country</label>
      <div class="search-field"><span aria-hidden="true">⌕</span><input id="location-search" name="q" type="search" minlength="2" maxlength="80" placeholder="Ottawa, Ontario, Canada" role="combobox" aria-autocomplete="list" aria-controls="location-results" aria-expanded="false"><button type="submit" class="button button--primary">Search</button></div>
      <p class="field-help">Select a precise location from the suggestions.</p>
      <div class="location-results" id="location-results" data-location-results role="listbox" hidden></div>
    </form>
    <div class="location-actions"><button class="button button--secondary" type="button" data-save-location>☆ Save location</button><button class="button button--quiet" type="button" data-refresh-weather>↻ Refresh</button></div>
    <div class="saved-quick"><div class="saved-quick__header"><h3>Saved locations</h3><a href="/saved/">Manage</a></div><div class="saved-quick__list" data-saved-quick><p class="muted">No saved locations yet.</p></div></div>
    <div class="default-locations"><p class="eyebrow">Quick start</p>${DEFAULT_LOCATIONS.slice(0, 4).map(location => `<button type="button" data-default-location='${escapeHTML(JSON.stringify(location))}'>${escapeHTML(location.name)}</button>`).join("")}</div>
  </aside>`;
}

export function dashboardPage(report) {
  return `<main id="main-content" class="page-main dashboard-main">
    <section class="dashboard-intro"><div><p class="eyebrow">Weather intelligence dashboard</p><h1>Forecast clearly. Plan confidently.</h1><p>See current conditions, hourly changes, a ten-day outlook, air quality, UV, sunrise and sunset—then ask a tool-grounded assistant to explain what the forecast means for your plans.</p></div><div class="intro-actions"><button class="button button--primary" type="button" data-open-assistant>Ask a planning question</button><a class="button button--secondary" href="/data-sources/">How the data works</a></div></section>
    ${statusBanner(report)}
    <div class="dashboard-layout">
      ${searchPanel()}
      <div class="weather-workspace" data-weather-workspace data-initial-location='${escapeHTML(JSON.stringify(report.location))}'>
        <div data-current-container>${renderCurrent(report)}</div>
        <section aria-labelledby="metrics-heading"><div class="section-heading"><div><p class="eyebrow">At a glance</p><h2 id="metrics-heading">Weather metrics</h2></div></div><div class="metrics-grid" data-metrics>${renderMetrics(report)}</div></section>
        <section aria-labelledby="hourly-heading"><div class="section-heading"><div><p class="eyebrow">Next 24 hours</p><h2 id="hourly-heading">Hourly forecast</h2></div><p>Scroll horizontally for the complete timeline.</p></div><div class="hourly-scroller" data-hourly tabindex="0" role="region" aria-label="Hourly forecast cards">${renderHourly(report)}</div></section>
        <section aria-labelledby="daily-heading"><div class="section-heading"><div><p class="eyebrow">Ten-day outlook</p><h2 id="daily-heading">Daily forecast</h2></div><p>Forecast confidence generally decreases farther into the future.</p></div><div class="daily-forecast surface-card" data-daily>${renderDaily(report)}</div></section>
        <section aria-labelledby="insights-heading"><div class="section-heading"><div><p class="eyebrow">Planning signals</p><h2 id="insights-heading">What stands out</h2></div><a href="/planner/">Open full planner</a></div><div data-insights>${renderInsights(report)}</div></section>
      </div>
    </div>
    ${assistantPanel()}
    <div class="assistant-backdrop" data-assistant-backdrop hidden></div>
  </main>`;
}

export function plannerPage() {
  return `<main id="main-content" class="page-main content-page planner-page">
    <header class="page-hero"><p class="eyebrow">Weather-planning assistant</p><h1>Ask the forecast—not a guessing model</h1><p>SkyPlan first retrieves structured weather for the locations you select. A deterministic planning layer creates the answer. Optional AI can rewrite that answer only after the weather tool has supplied the facts.</p></header>
    <div class="planner-layout">
      ${assistantPanel({ fullPage: true })}
      <aside class="planner-explainer surface-card"><p class="eyebrow">How it works</p><h2>One narrow tool chain</h2><ol class="process-list"><li><strong>Select locations</strong><span>The planner uses your current and saved locations.</span></li><li><strong>Retrieve weather</strong><span>The server requests current, hourly, daily and air-quality data.</span></li><li><strong>Calculate a plan</strong><span>Deterministic rules compare rain, temperature, wind, visibility and weather codes.</span></li><li><strong>Explain the evidence</strong><span>The answer shows the locations and forecast signals used.</span></li></ol><div class="boundary-card"><strong>Not an official safety service</strong><p>Use official alerts, road conditions, school or childcare guidance, and local observations for safety-critical decisions.</p></div></aside>
    </div>
    <section class="content-section"><div class="section-heading"><div><p class="eyebrow">Useful questions</p><h2>Examples the planner handles well</h2></div></div><div class="feature-grid"><article><h3>Rain timing</h3><p>“Will I need an umbrella tomorrow morning?”</p></article><article><h3>Outdoor plans</h3><p>“Find the strongest three-hour window for a walk.”</p></article><article><h3>Travel outlook</h3><p>“When is the comparatively lower-risk driving window?”</p></article><article><h3>Location comparison</h3><p>“Which saved city has the stronger outdoor forecast?”</p></article></div></section>
  </main>`;
}

export function savedPage() {
  return `<main id="main-content" class="page-main content-page saved-page">
    <header class="page-hero"><p class="eyebrow">Browser-local workspace</p><h1>Saved locations</h1><p>Keep up to eight locations on this device, compare them, and send selected forecasts to the planning assistant. Nothing is synchronized to an account or database.</p></header>
    <section class="saved-toolbar surface-card"><div><strong><span data-saved-count>0</span> saved locations</strong><p class="muted">Select up to three locations for comparison.</p></div><div class="form-actions"><button class="button button--primary" type="button" data-compare-saved disabled>Compare selected</button><button class="button button--danger" type="button" data-clear-saved disabled>Clear all</button></div></section>
    <section aria-labelledby="saved-heading"><div class="section-heading"><div><p class="eyebrow">Your list</p><h2 id="saved-heading">Forecast shortcuts</h2></div></div><div class="saved-grid" data-saved-grid><div class="empty-state"><span class="empty-state__icon" aria-hidden="true">☆</span><h3>No saved locations</h3><p>Search from the dashboard and choose “Save location.”</p><a class="button button--primary" href="/">Open dashboard</a></div></div></section>
    <section aria-labelledby="compare-heading" data-comparison-section hidden><div class="section-heading"><div><p class="eyebrow">Relative outlook</p><h2 id="compare-heading">Saved-location comparison</h2></div></div><div class="comparison-grid" data-comparison-grid></div></section>
  </main>`;
}

export function dataSourcesPage() {
  return `<main id="main-content" class="page-main content-page">
    <header class="page-hero"><p class="eyebrow">Data sources</p><h1>Transparent weather data, narrow application boundaries</h1><p>SkyPlan uses same-origin Vercel Functions as a protective layer between the browser and public weather services. The browser never contains an OpenWeather or AI provider credential.</p></header>
    <section class="content-section split-section"><div><p class="eyebrow">Forecast and geocoding</p><h2>Open-Meteo</h2><p>Open-Meteo provides forecast, geocoding and air-quality endpoints. SkyPlan requests a best-match forecast for each coordinate, normalizes the response into one stable application contract, and caches public forecast responses briefly at the CDN.</p><p><a href="https://open-meteo.com/" rel="external noopener">Visit Open-Meteo</a></p></div><div class="surface-card data-contract"><h3>Weather Function contract</h3><ul><li>Current temperature and feels-like value</li><li>36 hourly time steps</li><li>10 daily forecast records</li><li>Precipitation probability</li><li>Wind and visibility</li><li>UV and air quality when available</li><li>Generated planning signals</li></ul></div></section>
    <section class="content-section"><div class="section-heading"><div><p class="eyebrow">Reliability</p><h2>Designed failure modes</h2></div></div><div class="feature-grid"><article><h3>Air quality can fail independently</h3><p>The core forecast remains usable when the air-quality endpoint is unavailable.</p></article><article><h3>Cached local snapshot</h3><p>The most recent usable forecast can be shown with an explicit age label during a temporary outage or offline session.</p></article><article><h3>Bounded upstream calls</h3><p>Every server request has a timeout, public-safe error response, input validation and fixed output shape.</p></article><article><h3>No hidden model facts</h3><p>Assistant explanations retain the deterministic weather evidence and reject unsupported hazards.</p></article></div></section>
    <section class="content-section"><div class="boundary-card"><strong>Forecast limitation</strong><p>Numerical weather forecasts are estimates. SkyPlan does not issue official warnings and cannot guarantee exact conditions at a street, school, road or event location.</p></div></section>
  </main>`;
}

export function aboutPage() {
  return `<main id="main-content" class="page-main content-page">
    <header class="page-hero"><p class="eyebrow">Product and architecture</p><h1>From bootcamp dashboard to weather-planning product</h1><p>The original project proved basic city search and five-day forecast rendering. SkyPlan preserves that core value while removing the exposed key, dead framework code, global JavaScript state and fragile browser-only provider calls.</p></header>
    <section class="content-section"><div class="section-heading"><div><p class="eyebrow">Product direction</p><h2>The dashboard remains primary</h2></div></div><div class="feature-grid"><article><h3>Visual first</h3><p>Current conditions, hourly changes, a ten-day forecast, AQI, UV, sunrise, sunset and planning signals are visible without opening a chat.</p></article><article><h3>Assistant second</h3><p>The planner is a collapsible tool-backed layer for plain-language questions—not the entire product.</p></article><article><h3>Local continuity</h3><p>Saved locations, units, theme and a recent forecast snapshot remain on the current device.</p></article><article><h3>Progressive resilience</h3><p>The application has a no-key weather provider, deterministic planning, explicit fallbacks and an offline shell.</p></article></div></section>
    <section class="content-section split-section"><div><p class="eyebrow">Architecture decision</p><h2>Why the current release is not a literal Vercel Chatbot fork</h2><p>The uploaded AI repository is a large multi-package SDK monorepo. Its tool-calling, streaming and testing concepts are valuable, but its complete workspace, database features and generic chat product would be disproportionate for a focused weather portfolio application.</p><p>The verified release uses a dependency-free static generator plus four bounded Vercel Functions. A future Next.js App Router migration blueprint is documented for a larger authenticated or cloud-synchronized product.</p></div><div class="architecture-stack surface-card"><div>Browser dashboard</div><span>↓ same-origin requests</span><div>Vercel Functions</div><span>↓ bounded provider calls</span><div>Open-Meteo forecast, geocoding and air quality</div><span>↓ optional rewrite only</span><div>Vercel AI Gateway</div></div></section>
    <section class="content-section"><div class="section-heading"><div><p class="eyebrow">Portfolio value</p><h2>What the rebuild demonstrates</h2></div></div><ul class="check-list"><li>Evidence-based product and code audit</li><li>Secret removal and server-owned provider access</li><li>Weather data normalization and resilient failure handling</li><li>Tool-grounded assistant with deterministic fallback</li><li>Accessible responsive interaction and local state</li><li>PWA, offline shell, SEO, security headers and Vercel release tooling</li></ul></section>
  </main>`;
}

export function privacyPage() {
  return `<main id="main-content" class="page-main content-page">
    <header class="page-hero"><p class="eyebrow">Privacy</p><h1>Small, explicit data boundaries</h1><p>SkyPlan does not require an account, database, advertising identifier or analytics profile.</p></header>
    <section class="content-section"><div class="table-wrap surface-card"><table><thead><tr><th>Information</th><th>Location</th><th>Network use</th><th>Control</th></tr></thead><tbody><tr><td>Theme and unit preference</td><td>Scoped browser storage</td><td>None</td><td>Change in the header</td></tr><tr><td>Saved locations</td><td>Scoped browser storage</td><td>Used only when requesting their forecast</td><td>Remove one or clear all</td></tr><tr><td>Recent weather snapshot</td><td>Scoped browser storage</td><td>None after retrieval</td><td>Replaced by the next successful forecast</td></tr><tr><td>Planning question</td><td>Current same-origin request</td><td>Weather tool; optional AI rewrite when enabled</td><td>Submitted explicitly</td></tr><tr><td>Precise browser location</td><td>Current browser action</td><td>Coordinates sent to SkyPlan weather Function</td><td>Only after choosing “Use my location”</td></tr></tbody></table></div></section>
    <section class="content-section"><h2>What is not collected</h2><ul class="check-list"><li>No account or user profile</li><li>No server-side saved-location database</li><li>No analytics or advertising SDK</li><li>No Board-style conversation history</li><li>No AI access to unrelated local state</li><li>No public OpenWeather or AI key in browser code</li></ul></section>
    <section class="content-section"><div class="boundary-card"><strong>Optional AI processing</strong><p>When live assistance is enabled, the provider receives the current bounded question and already-structured weather evidence. Saved-location history beyond the selected context is not sent. Production live assistance is disabled in the initial release.</p></div></section>
  </main>`;
}

export function offlinePage() {
  return `<main id="main-content" class="page-main content-page offline-page">
    <header class="page-hero centered"><span class="hero-symbol" aria-hidden="true">↯</span><p class="eyebrow">Offline mode</p><h1>The network forecast is unavailable</h1><p>SkyPlan can keep the application shell and your local preferences available. When a recent cached forecast exists, the dashboard can show it with an explicit age label.</p><div class="hero-actions"><a class="button button--primary" href="/">Return to dashboard</a><button class="button button--secondary" type="button" data-reload-page>Try again</button></div></header>
    <section class="content-section"><div class="feature-grid"><article><h2>Available offline</h2><p>Navigation, About, Data Sources, Privacy, saved-location metadata and a recent cached snapshot.</p></article><article><h2>Requires a network</h2><p>New weather searches, current geocoding, refreshed forecasts and live AI rewriting.</p></article></div></section>
  </main>`;
}

export function notFoundPage() {
  return `<main id="main-content" class="page-main content-page not-found-page"><section class="page-hero centered"><span class="hero-symbol" aria-hidden="true">404</span><p class="eyebrow">Forecast not found</p><h1>This route drifted off the map</h1><p>The page does not exist. Return to the dashboard, open the planner, or check your saved locations.</p><div class="hero-actions"><a class="button button--primary" href="/">Open dashboard</a><a class="button button--secondary" href="/planner/">Open planner</a></div></section></main>`;
}
