# SkyPlan Weather Intelligence

**Forecast clearly. Plan confidently.**

SkyPlan is a modern, local-first weather dashboard with a narrow, tool-grounded planning assistant. It is a clean-room evolution of the uploaded `bootcamp-homework6` weather assignment and uses the uploaded Vercel AI SDK repository as an architectural reference—not as code to be copied into the application.

## Product experience

- Current conditions and feels-like temperature.
- Thirty-six normalized hourly forecast points.
- Ten-day daily forecast.
- Precipitation probability and accumulation.
- Air quality, particulate matter, ozone and UV guidance.
- Sunrise, sunset, wind, gusts, visibility and pressure.
- Metric and imperial units.
- City/province/country autocomplete.
- Explicit browser geolocation.
- Up to eight browser-local saved locations.
- Two- or three-location comparison.
- Light, dark and system themes.
- Installable PWA and offline application shell.
- Tool-grounded planning questions with deterministic fallback.

Examples:

- “Will I need an umbrella in Ottawa tomorrow morning?”
- “Compare Ottawa and Toronto for an outdoor trip.”
- “Find a comparatively lower-risk driving window.”
- “What should children wear tomorrow morning?”
- “Summarize the next five days.”

## Important boundary

SkyPlan explains structured forecast data. It does not issue official warnings or guarantee safe travel, health outcomes, school decisions, childcare decisions or exact street-level conditions. Use official alerts and current local observations for safety-critical choices.

## Architecture

```text
Vercel CDN
├── eight generated documents and local assets
├── browser-local preferences, saved locations and cached snapshot
├── manifest and service worker
└── Node.js Vercel Functions
    ├── GET  /api/health
    ├── GET  /api/locations
    ├── GET  /api/weather
    └── POST /api/assistant
        ├── weather-tool retrieval
        ├── deterministic planning
        ├── NDJSON status events
        └── optional guarded AI Gateway rewrite
```

The mandatory application needs no provider secret. Open-Meteo supplies forecast, geocoding and air-quality data through same-origin Functions. Optional AI wording is disabled by default and can never replace the weather-tool result.

## Why this release is not a literal Next.js chatbot fork

The source application contains five files and one browser script. The uploaded AI source is a 7,231-file SDK monorepo. A literal merge or a full generic chatbot fork would add a disproportionate framework, provider and product surface.

The verified release therefore keeps the dashboard primary and independently implements the useful ideas: tool-grounded answers, staged status, structured output validation, server-only credentials, provider fallback and browser verification. `docs/nextjs-migration-blueprint.md` describes a future App Router structure for a larger authenticated or cloud-synchronized product.

## Commands

```bash
npm ci --ignore-scripts
npm audit --omit=dev
npm run dev
npm run dev:live
npm run lint
npm test
npm run build
npm run smoke
npm run verify
npm run check
```

`npm run dev` uses deterministic fixtures. `npm run dev:live` calls live Open-Meteo endpoints.

## Environment

```text
SKYPLAN_PUBLIC_INDEXING=false
SKYPLAN_LIVE_AI=0
SKYPLAN_LIVE_AI_PRODUCTION=0
SKYPLAN_AI_MODEL=
AI_GATEWAY_API_KEY=
SITE_URL=
```

Never use a `NEXT_PUBLIC_`, `VITE_` or other browser-prefixed name for an AI credential.

## Routes

```text
/
/planner/
/saved/
/data-sources/
/about/
/privacy/
/offline/
/404/
```

## API contracts

```text
GET  /api/health
GET  /api/locations?q=Ottawa
GET  /api/weather?...coordinates...
POST /api/assistant
```

The assistant supports ordinary JSON and staged `application/x-ndjson` responses.

## Documentation

- `docs/audit-report.md`
- `docs/architecture.md`
- `docs/implementation-preflight.md`
- `docs/source-inventory.md`
- `docs/owner-decisions.md`
- `docs/nextjs-migration-blueprint.md`
- `docs/verification-report.md`
- `DEPLOYMENT.md`
- `SECURITY.md`
- `NOTICE.md`

## Licence and provenance

The original bootcamp README reserves rights to Trilogy Education Services / 2U material and the uploaded archive does not provide a software licence for the implementation. The clean-room release does not copy the original implementation, and no clean-room licence has been assigned. Resolve licensing before third-party redistribution.
