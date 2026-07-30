# SkyPlan engineering rules

## Product boundary

- Keep the visual weather dashboard primary.
- Keep the assistant a collapsible planning layer, not a generic chatbot.
- Do not add accounts, database storage, advertising, analytics, uploads or social features to the portfolio release.
- Do not claim the application issues official warnings or guarantees safe travel, health, school or childcare outcomes.
- Keep saved locations and the recent forecast snapshot browser-local.

## Source of truth

- Default locations: `src/content/locations.mjs`.
- Deterministic fixtures: `src/content/demo-weather.mjs`.
- Weather-code mapping: `src/lib/weather-codes.mjs`.
- Normalized forecast contract: `src/lib/weather-core.mjs`.
- Assistant rules: `src/lib/assistant-core.mjs`.
- Open-Meteo access: `src/server/open-meteo.mjs`.
- AI Gateway boundary: `src/server/ai-gateway.mjs`.
- HTTP handlers: `src/server/handlers.mjs`.
- Pages: `src/templates/pages.mjs`.
- Design: `src/static/assets/site.css`.

## Weather rules

- Browser code calls only same-origin APIs.
- Never restore the historical OpenWeather key or host.
- Forecast, geocoding and air-quality requests require timeouts and bounded public errors.
- Normalize provider-local timestamps without server-timezone shifting.
- Metric/imperial conversion must be verified by tests.
- Air-quality failure must not hide the core forecast.

## Assistant rules

- Retrieve structured weather before generating an answer.
- Deterministic planning is the required fallback and Production source of truth.
- Do not send saved-location history beyond the locations selected for the current question.
- Never log the question, structured weather payload or raw provider output.
- Live output cannot add hazards, alerts, temperatures, times or guarantees not present in the deterministic evidence.
- Production live AI requires `SKYPLAN_LIVE_AI_PRODUCTION=1` in addition to the Preview flag and credentials.

## Local state

```text
skyplan:theme:v1
skyplan:units:v1
skyplan:saved:v1
skyplan:last-location:v1
skyplan:weather-cache:v1
```

- Maximum eight saved locations.
- Cache freshness: 30 minutes.
- Offline cache usability: 24 hours.
- Never call `localStorage.clear()`.

## Release gate

```bash
npm ci --ignore-scripts
npm audit --omit=dev
npm run verify
git diff --check
```

Budgets:

```text
Complete dist: ≤ 1,500,000 bytes
Browser JavaScript: ≤ 120,000 bytes
CSS: ≤ 70,000 bytes
External npm dependencies: 0
```

## GitHub and Vercel gates

- Preserve the existing repository, now canonically named `princeinoba/skyplan-weather-intelligence` (historical path `princeinoba/bootcamp-homework6`), its history, and the approved `master` default branch.
- Use `codex/skyplan-weather-intelligence-vercel-ready-rebuild` for this release.
- Require the exact-head GitHub quality gate and Vercel Preview before merge.
- Do not bypass review, branch protection, or required checks.
- Use exactly one correctly connected Vercel project named `skyplan-weather-intelligence`.
- Keep Production noindex and deterministic; Production live AI remains disabled without separate owner approval.
- Never claim a check passed without evidence from the exact commit under review.

## Rights and provenance

- Keep `NOTICE.md` accurate.
- Do not import either source archive's embedded Git history.
- Do not copy the historical bootcamp implementation, assignment artwork, or the Vercel AI SDK monorepo.
- Do not add a software licence until the owner resolves the clean-room licence decision.
- Never invent weather observations, alerts, temperatures, times, hazards, or locations.

Do not commit `dist/`, `.vercel/`, `node_modules/`, ZIP archives, environment values, browser profiles or credentials.
