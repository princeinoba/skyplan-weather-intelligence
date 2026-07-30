# Future Next.js App Router migration blueprint

## When migration becomes justified

Use this blueprint only when SkyPlan needs capabilities that exceed the current static/Function architecture, such as:

- authenticated cross-device saved locations;
- durable assistant threads;
- notification preferences;
- organization or family workspaces;
- cloud-managed severe-weather alerts;
- server components that materially simplify authenticated data access;
- a larger team standardized on React and shadcn/ui.

Do not migrate merely to make a small dashboard look more modern.

## Current safe target

At the July 2026 review date, use a currently supported patched Next.js release and verify the official security advisory before installation. Do not hard-code a stale version from this document.

## Proposed structure

```text
app/
├── layout.tsx
├── page.tsx
├── loading.tsx
├── error.tsx
├── not-found.tsx
├── planner/page.tsx
├── saved/page.tsx
├── data-sources/page.tsx
├── privacy/page.tsx
└── api/
    ├── health/route.ts
    ├── locations/route.ts
    ├── weather/route.ts
    └── assistant/route.ts

components/
├── weather/
│   ├── current-conditions.tsx
│   ├── weather-metrics.tsx
│   ├── hourly-forecast.tsx
│   ├── daily-forecast.tsx
│   ├── location-search.tsx
│   ├── saved-locations.tsx
│   └── location-comparison.tsx
├── assistant/
│   ├── weather-assistant.tsx
│   ├── tool-result.tsx
│   └── suggested-questions.tsx
└── ui/

lib/
├── weather/
│   ├── provider.ts
│   ├── schemas.ts
│   ├── transformations.ts
│   ├── codes.ts
│   └── planning.ts
├── assistant/
│   ├── agent.ts
│   └── tools/
│       ├── get-weather.ts
│       └── compare-locations.ts
└── storage/

tests/
├── unit/
└── e2e/
```

## Migration rules

1. Recreate the normalized `WeatherReport` contract before changing UI behaviour.
2. Keep provider calls in Route Handlers or server-only modules.
3. Keep the visual dashboard as `/`; do not replace it with chat.
4. Use React Server Components for static/server-rendered shells and client components only for interactive state.
5. Place `useSearchParams` consumers behind Suspense when required by the selected Next.js version.
6. Use `next/image` for raster assets and local SVGs for weather symbols.
7. Fetch weather reports in parallel; air quality remains independently degradable.
8. Keep deterministic planning as a pure tested module.
9. If AI SDK is installed, inspect its bundled current documentation before writing APIs; do not rely on old `useChat` or tool-call examples.
10. Keep model IDs dynamically verified through AI Gateway.
11. Do not add authentication, Postgres, Redis, Blob or chat persistence until the product requires them.
12. Preserve the existing API and local-state contracts during migration so the UI can be verified incrementally.
