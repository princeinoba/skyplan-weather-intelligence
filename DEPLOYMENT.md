# GitHub and Vercel deployment

## Repository

```text
Repository: princeinoba/skyplan-weather-intelligence
Historical repository path: princeinoba/bootcamp-homework6
Approved default and Production branch for this release: master
Release branch: codex/skyplan-weather-intelligence-vercel-ready-rebuild
```

Preserve the legitimate repository history. Do not import `.git` from an uploaded ZIP and do not rewrite public history solely to remove the old key; revoke the credential instead.

Open a draft pull request from the release branch into `master`. Require the
`SkyPlan Weather Intelligence quality gate` and an exact-commit Vercel Preview
before marking the pull request ready. Merge normally without an administrator
bypass, then require Production to deploy the resulting `master` merge commit.

## Vercel project

At audit time, no `skyplan-weather-intelligence` Vercel project existed under `princeinobas-projects`.

Recommended settings:

```text
Project: skyplan-weather-intelligence
Team: princeinobas-projects
Framework: Other
Node.js: 24.x
Install: npm ci --ignore-scripts
Build: npm run build
Output: dist
Functions: api/**/*.js
Region: iad1
Production branch: owner-approved main/master
```

`vercel.json` supplies the build, output, Functions, redirects, caching, CSP and security headers.

## Mandatory deterministic release

No secret is required.

```text
SKYPLAN_LIVE_AI=0
SKYPLAN_LIVE_AI_PRODUCTION=0
SKYPLAN_PUBLIC_INDEXING=false
```

The application still provides live weather, geocoding, air quality and deterministic planning.

## Optional AI Gateway Preview

Before enabling:

1. Query the current Vercel AI Gateway model catalogue.
2. Choose a stable low-cost text model supporting structured JSON.
3. Review provider terms, data processing and spending controls.
4. Add Preview variables:

```text
AI_GATEWAY_API_KEY=<Sensitive>
SKYPLAN_AI_MODEL=<current verified model ID>
SKYPLAN_LIVE_AI=1
```

Prefer verified Vercel OIDC when practical. Do not expose a credential to the browser. Environment changes require a fresh Preview deployment.

Production remains disabled unless the owner separately sets:

```text
SKYPLAN_LIVE_AI_PRODUCTION=1
```

## Preview gate

Verify on the exact pull-request SHA:

- All eight routes and designed 404.
- Location autocomplete and explicit geolocation.
- Current, hourly, ten-day, AQI, UV, sunrise/sunset and unit switching.
- Saved locations and two-/three-location comparison.
- Cached fallback and offline shell.
- Assistant JSON and NDJSON states.
- Umbrella, clothing, travel, outdoor, summary and comparison intents.
- Deterministic fallback when AI is unavailable.
- Optional live rewrite validation when enabled.
- Mobile/tablet/desktop/wide layouts.
- Manual keyboard and focus checks.
- Axe and Lighthouse.
- Service-worker registration, update and offline navigation.
- Effective CSP/security headers.
- No console errors, secret exposure or unexpected requests.

## Production

Merge the exact verified pull-request commit normally. Require the Git-connected Production deployment to use the merged commit SHA.

Keep the first public release non-indexable. Normal indexing additionally requires:

```text
SKYPLAN_PUBLIC_INDEXING=true
SITE_URL=https://stable-approved-production-origin
```

Never set a Preview URL as the permanent `SITE_URL`.

## Rollback

Record the previous Production deployment ID. Use Vercel rollback if a release regresses, then repair source through a normal branch and pull request. Browser-local locations and cached forecasts are not reverted by a code rollback.
