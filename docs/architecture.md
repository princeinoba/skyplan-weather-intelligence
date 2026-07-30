# SkyPlan Weather Intelligence — product and technical architecture

## Product definition

**SkyPlan Weather Intelligence** is a visual-first weather dashboard with a narrow, tool-grounded planning assistant.

It answers two complementary needs:

1. **See the forecast:** current, hourly, ten-day, AQI, UV, sunrise/sunset, wind, visibility and precipitation.
2. **Plan with the forecast:** umbrella, clothing, outdoor, travel, summary and saved-location comparison questions.

It is not an official warning service and cannot guarantee safety or exact street-level conditions.

## User journeys

### Dashboard

```text
open dashboard
→ sample shell renders immediately
→ last or default location loads
→ same-origin weather Function retrieves report
→ inspect current/hourly/daily/air/UV metrics
→ switch units or save location
→ optionally open planner
```

### Location search

```text
type city/province/country
→ bounded same-origin geocoding request
→ select precise result
→ normalized location/timezone
→ retrieve and cache forecast
```

### Explicit geolocation

```text
choose “Use my current location”
→ browser permission
→ coordinates remain in current action
→ forecast Function receives coordinates
→ no background tracking
```

### Planning assistant

```text
question + one to three selected locations
→ validate and rate-limit
→ retrieve structured reports
→ emit tool-result status
→ deterministic planning rules
→ optional validated rewrite
→ answer + evidence + boundaries
```

## Runtime architecture

```text
Vercel CDN
├── eight generated documents
├── local CSS, JavaScript, weather icons and social image
├── browser-local theme, units, saved locations and cached report
├── manifest and service worker
└── Node.js Vercel Functions
    ├── GET /api/health
    ├── GET /api/locations
    │   └── Open-Meteo Geocoding
    ├── GET /api/weather
    │   ├── Open-Meteo Forecast
    │   └── Open-Meteo Air Quality (non-blocking)
    └── POST /api/assistant
        ├── normalized weather-tool retrieval
        ├── deterministic planning
        ├── NDJSON stages
        └── optional AI Gateway rewrite
```

## Why a dependency-free static generator

The verified current scope needs:

- static product pages;
- small progressive browser modules;
- four Vercel Functions;
- no account or database;
- no cloud-saved conversation.

A full Next.js chatbot fork would add framework hydration, a large dependency graph and unrelated application modules. The clean-room design reaches the required product value with zero external npm dependencies, a 290 KB generated output and deterministic builds.

This is not a rejection of Next.js. It is a scope decision. The future blueprint is documented separately.

## Weather provider

### Open-Meteo

The selected public portfolio path uses:

- forecast endpoint;
- geocoding endpoint;
- air-quality endpoint;
- no browser credential.

The server requests:

- current temperature, apparent temperature, humidity, precipitation, weather code, cloud cover, pressure, wind and gusts;
- hourly temperature, apparent temperature, precipitation probability/amount, weather code, visibility, wind and day/night state;
- ten daily records including highs/lows, sunrise/sunset, UV, precipitation, snowfall and wind;
- current US/European AQI, PM10, PM2.5, ozone, nitrogen dioxide and UV.

### Failure isolation

- Forecast failure returns a bounded `503`.
- Air-quality failure produces a usable forecast with a warning.
- Every upstream request has a timeout.
- CDN cache: weather 15 minutes; geocoding one hour.
- A browser-local report remains fresh for 30 minutes and usable offline for 24 hours with an age label.

## Normalized weather report

```ts
interface WeatherReport {
  version: 1;
  location: Location;
  units: UnitLabels;
  generatedAt: string;
  providerStatus: string;
  current: CurrentConditions;
  hourly: HourlyConditions[]; // up to 36 displayed planning points
  daily: DailyConditions[];   // 10
  insights: {
    maxPrecipitationProbability: number;
    precipitationNext24Hours: number;
    snowLikely: boolean;
    freezingPrecipitationLikely: boolean;
    outdoorWindow: RelativeWindow | null;
    travelRisk: RelativeTravelRisk;
    summary: string;
  };
  warnings: string[];
}
```

All consumer surfaces use this one contract.

## Date and unit architecture

Open-Meteo can return timezone-local ISO strings without an offset. SkyPlan treats those values as provider-local wall time rather than allowing the build server timezone to shift sunrise, sunset or hourly labels.

Metric and imperial provider responses remain separate. Deterministic fixtures convert temperature, wind and precipitation before normalization so tests exercise the real contract.

## Assistant architecture

### Deterministic intent classes

```text
compare
umbrella
travel
clothing
outdoor
summary
general
```

### Output

```ts
interface WeatherPlan {
  version: 1;
  intent: string;
  mode: "deterministic" | "live-assisted";
  headline: string;
  answer: string;
  recommendations: string[];
  cautions: string[];
  evidence: WeatherEvidence[];
  boundaries: string[];
}
```

### Guarded live rewrite

The model receives only:

- current bounded question;
- deterministic draft;
- selected report evidence;
- fixed boundaries.

It cannot change source reports. Validation rejects unsupported hazards, guaranteed-safety language, medical advice and invented official warnings. Any timeout, provider failure, `429`, invalid JSON or ungrounded output returns the deterministic plan.

## Local state

| Key | Content | Limit |
|---|---|---:|
| `skyplan:theme:v1` | light/dark/system | one value |
| `skyplan:units:v1` | metric/imperial | one value |
| `skyplan:saved:v1` | normalized locations | 8 |
| `skyplan:last-location:v1` | most recent location | 1 |
| `skyplan:weather-cache:v1` | recent report | 1 report / 24 hours offline |

No whole-origin clear is used.

## PWA

- Network-first document navigation.
- Static asset caching.
- Precached route shell.
- `/api/` always bypasses cache.
- Old cache versions deleted on activation.
- Offline route provides honest capability boundaries.

## Security

- Browser calls only same-origin endpoints.
- No OpenWeather credential.
- AI key or OIDC token server-only.
- Request/body/query bounds.
- Upstream timeouts.
- Public-safe errors.
- No question or report logging.
- Strict CSP and response headers.
- No external browser scripts, fonts, styles or images.
- No source maps in generated output.

## Performance budgets

```text
Complete dist ≤ 1,500,000 bytes
Browser/shared JavaScript ≤ 150,000 bytes
CSS ≤ 80,000 bytes
External npm dependencies = 0
```

The final measured output remains far below these limits.
