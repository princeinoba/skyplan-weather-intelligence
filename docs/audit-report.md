# SkyPlan Weather Intelligence — evidence-based product, architecture, code and UX audit

## Executive summary

The uploaded weather dashboard proves a basic city-search assignment, but it is not a safe or maintainable Production architecture. All provider access happens in browser JavaScript, including a hard-coded OpenWeather credential. The page depends on multiple CDNs, contains an unused 270 KB CSS framework, renders provider data with `innerHTML`, generates duplicate IDs, uses undeclared loop variables and offers no robust loading, timeout, retry, schema or accessibility states.

The uploaded AI repository is the full Vercel AI SDK monorepo. It is a strong architecture reference for tool-backed generation and streaming, but copying or forking the entire product would overwhelm the focused weather experience.

The implemented direction is **SkyPlan Weather Intelligence**: a visual-first weather dashboard with a collapsible tool-grounded planning assistant, same-origin Vercel Functions, Open-Meteo forecast/geocoding/air-quality access, browser-local continuity, deterministic fallback, PWA resilience, strict response headers and a complete automated release gate.

---

# 1. Product architecture audit

## Finding P1 — the dashboard depends directly on one browser credential

- **Evidence:** `script.js:180` stores an OpenWeather key in source; `script.js:230–242` builds provider URLs in the browser.
- **Severity:** Critical.
- **Impact:** Anyone can inspect and reuse the key. Rotation requires a source change. Provider policy, quotas and failure handling cannot be controlled server-side.
- **Recommendation:** Revoke/rotate the historical key; use same-origin server Functions and a no-key provider for the initial noncommercial portfolio release.
- **Implemented:** Open-Meteo access is isolated in `src/server/open-meteo.mjs`; browser code calls only `/api/locations` and `/api/weather`.
- **Status:** Implemented; historical key revocation remains an owner action.

## Finding P2 — the application is a display demo, not a complete planning product

- **Evidence:** README acceptance criteria cover current conditions, UV, five-day forecast and last search. There is no hourly view, probability/timing, comparison, AQI, unit choice, geolocation, theme, saved-location manager or planning explanation.
- **Severity:** High.
- **Impact:** Travelers see isolated values but cannot answer practical questions such as when rain begins, which city is better or whether a driving window carries elevated forecast risk.
- **Recommendation:** Keep the dashboard primary and add planning-oriented modules around one normalized report.
- **Implemented:** Current conditions, 36 hourly points, ten daily records, precipitation, AQI, UV, sunrise/sunset, wind, visibility, units, saved comparison and planning insights.
- **Status:** Implemented.

## Finding P3 — search history is visually promised but not durably modeled

- **Evidence:** `index.html:57–64` labels a search history. `script.js:307–326` adds list entries only to the current DOM. `script.js:345–353` persists only one `weatherObj`.
- **Severity:** Medium.
- **Impact:** The page implies persistent history, but only the final forecast survives reload. Users cannot manage, compare or remove locations.
- **Recommendation:** Replace ambiguous history with an explicit bounded saved-location model.
- **Implemented:** Up to eight normalized locations under `skyplan:saved:v1`, with remove, clear and compare actions.
- **Status:** Implemented.

## Finding P4 — AI would be harmful if allowed to become the data source

- **Evidence:** The AI archive contains generic model and tool infrastructure; the requested use cases include travel, clothing and rain timing.
- **Severity:** High.
- **Impact:** A free-form model could invent precipitation, timing, alerts or safety conclusions.
- **Recommendation:** Run deterministic weather retrieval and planning first. Optional AI may only rewrite the bounded answer and must preserve evidence.
- **Implemented:** `/api/assistant` retrieves weather reports, creates a deterministic plan and optionally validates an AI Gateway rewrite. Unsupported hazards and safety guarantees are rejected.
- **Status:** Implemented.

## Finding P5 — generic chatbot architecture would displace the main product

- **Evidence:** The original product is a weather dashboard; the AI source is a 70-package SDK monorepo with broad examples and infrastructure.
- **Severity:** Medium.
- **Impact:** Authentication, chat history, artifacts, database persistence, model selection and unrelated tools would increase onboarding and maintenance without improving the core forecast journey.
- **Recommendation:** Use the SDK as a pattern library only. Place the assistant in a drawer and dedicated Planner route.
- **Implemented:** Visual dashboard remains the home experience; the assistant is collapsible and available at `/planner/`.
- **Status:** Implemented.

---

# 2. Codebase and security audit

## Finding C1 — missing HTTP failure handling

- **Evidence:** `script.js:189–195` calls `fetch`, parses JSON and invokes the next action without checking `response.ok`, timeout, network rejection or JSON shape.
- **Severity:** High.
- **Impact:** Network errors can silently fail; HTML and state may remain stale; provider errors are interpreted inconsistently.
- **Recommendation:** Centralize provider access with timeout, status checks, normalization and bounded public errors.
- **Implemented:** `fetchJSON` uses `AbortController`, checks status/provider errors and separates air-quality degradation from core forecast failure.
- **Status:** Implemented.

## Finding C2 — unsafe dynamic HTML and duplicate identifiers

- **Evidence:** `script.js:253–304` builds API-derived markup with `innerHTML`; it creates a second `id="city-info"` inside the existing `#city-info` and repeats `id="five-day-weather-card"` for every daily card.
- **Severity:** High.
- **Impact:** Duplicate IDs break deterministic DOM access and accessibility. Unescaped provider/user text creates injection risk.
- **Recommendation:** Normalize data, escape dynamic content and use classes/data attributes for repeated elements.
- **Implemented:** Template and client renderers escape strings; repeated cards use classes; one main and one h1 are enforced on every route.
- **Status:** Implemented.

## Finding C3 — day/night icon logic is incorrect

- **Evidence:** `script.js:32–38` classifies every hour between midnight and noon as night and every hour from noon to midnight as day.
- **Severity:** Medium.
- **Impact:** Morning forecasts can show night icons; late evening can show day icons.
- **Recommendation:** Use the provider’s `is_day` field rather than an arbitrary clock rule.
- **Implemented:** WMO conditions map to separate day/night icons using normalized `is_day` data.
- **Status:** Implemented.

## Finding C4 — UV category colours are semantically wrong

- **Evidence:** `script.js:60–72` maps 0–2 to grey, 3–5 to dark, 6–7 to green, 8–10 to yellow and 11+ to red.
- **Severity:** Medium.
- **Impact:** Higher UV can appear visually safer than moderate UV.
- **Recommendation:** Use standard category thresholds with text labels and guidance, not colour alone.
- **Implemented:** Low, Moderate, High, Very high and Extreme categories with visible labels and bounded guidance.
- **Status:** Implemented.

## Finding C5 — implicit globals make state fragile

- **Evidence:** `script.js:292` uses `for (day of dayList)` and `script.js:321` uses `for (item of searchHistoryItems)` without declarations.
- **Severity:** Medium.
- **Impact:** Global variables can collide and mutate across functions, making bugs hard to reproduce.
- **Recommendation:** Use modules and lexical declarations.
- **Implemented:** ES modules with isolated imports/exports; syntax policy gate covers every JavaScript file.
- **Status:** Implemented.

## Finding C6 — invalid source dates and timezone shifts can corrupt display

- **Evidence:** This was discovered during rebuild verification: deterministic fixtures crossing July produced impossible dates, and timezone-naive provider-local timestamps shifted sunrise/sunset when parsed as server time.
- **Severity:** High for forecast trust.
- **Impact:** A valid provider response can display the wrong local time; sample data can generate impossible dates.
- **Recommendation:** Treat timezone-naive Open-Meteo timestamps as local wall time and test month boundaries.
- **Implemented:** `src/lib/date-core.mjs`; date and sunrise/sunset regression tests.
- **Status:** Implemented.

## Finding C7 — enormous dead CSS and duplicate frameworks

- **Evidence:** `style.css` is a 270,926-byte Bulma 0.9.0 bundle but is never linked. `index.html:8–12, 73–77` loads Bootstrap, Font Awesome, jQuery and Popper remotely.
- **Severity:** Medium.
- **Impact:** Confusing maintenance, privacy/network dependency and oversized repository surface.
- **Recommendation:** Remove both unused Bulma and remote framework dependencies. Use a small local design system.
- **Implemented:** One local CSS file and original local SVG/PNG assets; no external browser scripts, styles, fonts or images.
- **Status:** Implemented.

## Finding C8 — no build, tests, CI or deploy contract

- **Evidence:** The original repository has no `package.json`, test suite, workflow or Vercel configuration.
- **Severity:** High.
- **Impact:** Regressions and credential leaks can reach deployment without detection.
- **Recommendation:** Add one complete release command, deterministic output checks, secret/policy scans, HTTP smoke tests and CI.
- **Implemented:** `npm run verify`, Node test runner, build verifier, 110 HTTP assertions, deterministic build comparison and GitHub Actions.
- **Status:** Implemented.

---

# 3. UX and accessibility audit

## Finding U1 — no loading state or disabled submit

- **Evidence:** Search submits directly into chained fetches. The page does not indicate network activity.
- **Impact:** Users can submit repeatedly or assume the product is broken.
- **Implemented:** Search/assistant loading states, skeleton/status messaging and duplicate-submit prevention.

## Finding U2 — failure feedback is incomplete

- **Evidence:** Only provider JSON errors reach `#error`; network errors have no catch path.
- **Impact:** The interface can remain unchanged with no explanation.
- **Implemented:** Bounded route errors, visible retry/cached-fallback banners, assistant error states and offline route.

## Finding U3 — location input is ambiguous

- **Evidence:** A free-form city string is sent directly to OpenWeather.
- **Impact:** Duplicate city names and misspellings produce incorrect or failed results.
- **Implemented:** Geocoding autocomplete with city, administrative region, country, coordinates and timezone.

## Finding U4 — search history is not manageable

- **Evidence:** No remove, clear, compare or persistent location model.
- **Impact:** The list grows only during one page session and offers little planning value.
- **Implemented:** Saved Locations route, remove/clear controls and two-/three-location comparison.

## Finding U5 — icon-only search and sparse semantics

- **Evidence:** Search button contains only a Font Awesome icon. Dynamic status is not announced.
- **Impact:** Assistive technology and keyboard users receive limited feedback.
- **Implemented:** Visible labels, named buttons, semantic sections, live regions, skip link, focus management and `aria-current` navigation.

## Finding U6 — mobile information density is unmanaged

- **Evidence:** The page relies on Bootstrap columns and repeats fixed-ID forecast cards.
- **Impact:** Current and future forecasts compete for space and the search column dominates narrow screens.
- **Implemented:** Responsive dashboard layout, horizontally scrollable hourly cards, compact daily rows, mobile menu and assistant drawer.

## Finding U7 — no explicit privacy or safety model

- **Evidence:** Browser calls expose the provider key; location and last forecast storage are undocumented.
- **Impact:** Users cannot tell what leaves the device or how planning statements should be trusted.
- **Implemented:** Privacy and Data Sources routes, explicit geolocation action, local state table, source attribution and planning boundaries.

---

# 4. Developer productivity audit

## Quick wins completed

1. Removed the exposed provider credential from deployable source.
2. Removed unused Bulma and remote UI dependencies.
3. Replaced global script state with ES modules.
4. Centralized location, weather and assistant schemas.
5. Added safe public API errors and request IDs.
6. Added unit conversion and timezone-safe formatting.
7. Added empty/loading/error/offline states.
8. Added local design tokens and reusable renderers.
9. Added a single `npm run verify` release gate.
10. Added Vercel and GitHub deployment contracts.

## Medium refactors completed

- One normalized report powers dashboard, saved comparison and assistant evidence.
- One location schema powers default, geocoded, geolocated and saved locations.
- One weather-code map owns labels, icons and hazard severity.
- One assistant core owns intent, deterministic planning and live grounding validation.
- Browser storage is scoped, versioned and normalized.
- Build output is deterministic and network-independent.

## Major architectural work deliberately deferred

A larger shared product may justify Next.js App Router, React, AI SDK/AI Elements, authentication and cloud synchronization. That system requires:

- account recovery and location ownership;
- durable saved-location schema;
- distributed rate limits;
- severe-weather alert sources and licensing;
- monitoring, privacy, retention and deletion;
- provider budgets and AI evaluations;
- notification consent and background processing;
- legal review for safety-critical planning language.

The current portfolio release does not fabricate those operating requirements.
