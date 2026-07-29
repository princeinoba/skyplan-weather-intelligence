# Security policy

## Supported release

The clean-room SkyPlan Weather Intelligence source is the supported portfolio release.

## Reporting

Use the private GitHub Security Advisory flow for `princeinoba/skyplan-weather-intelligence`. Do not disclose active credentials in a public issue.

## Removed historical exposure

The uploaded browser application contained an OpenWeather key directly in `script.js`. The clean-room source does not contain or use that credential. The owner should revoke or rotate the historical key because removing it from a new branch does not remove it from old public history or deployments.

## Current boundaries

- No user account or server-side profile.
- No database.
- No analytics or advertising SDK.
- Browser code calls only same-origin APIs.
- Open-Meteo requires no client key for the selected noncommercial portfolio path.
- Optional AI credentials remain server-side.
- API methods, bodies, coordinates, queries and counts are bounded.
- Upstream calls use timeouts and public-safe errors.
- Assistant requests have a low-traffic in-instance rate guard.
- Service worker excludes `/api/`.
- CSP, HSTS, frame denial, MIME protection, strict referrer, cross-origin and permissions policies are version-controlled.

## Security limitations

- The instance-level assistant limiter is not distributed. A high-traffic public live-AI release requires platform-level or durable distributed abuse controls.
- Open-Meteo availability is external to this repository.
- Forecasts are estimates and the product is not an emergency-warning service.
- Browser-local saved locations are visible to anyone with access to that browser profile.

## Future shared release

Accounts or cloud synchronization require authentication, record ownership, retention/deletion, distributed rate limiting, audit logs, monitoring, backups, privacy review and incident response before launch.
