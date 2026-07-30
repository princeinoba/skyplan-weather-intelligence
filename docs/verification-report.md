# SkyPlan Weather Intelligence — verification report

## Release-workspace verification — 29 July 2026

The checksum-verified source was installed on the authorized release branch and
reverified with the intended Production Node major:

```text
Node.js: v24.18.0
npm: 10.2.4
npm audit --omit=dev: 0 vulnerabilities
JavaScript syntax files: 39
source/config policy files: 50
automated tests: 58 passed, 0 failed
canonical documents: 8
physical HTML files: 9
build-verifier assertions: 520 passed
HTTP smoke assertions: 114 passed
generated files: 43
complete generated output: 249,399 bytes
browser JavaScript: 48,773 bytes
CSS: 35,887 bytes
generated-tree SHA-256:
e72fc1171e72f749e92f25c8163b6e0e7dfc1b2d6e5d54d2c588a71bec773338
```

Two independent Node 24 builds produced identical paths and bytes. The earlier
audit baseline below was measured on Node 22 and is retained as historical
evidence; the release values above are the current execution measurements.

Normal Chromium navigation against the final local build covered all eight
routes, the designed 404, and the four required viewports. Every route returned
zero axe violations after correcting warning/footer/danger-action contrast, ARIA container
roles, and offline heading order. The UI produced no console errors, page
errors, CSP violations, or horizontal overflow. Service-worker registration and
true offline navigation passed. Final independent clean-room verification passed with 99 intended source files, and the final high-confidence secret scan found zero findings. Final screenshots are in
`docs/evidence/local-browser-final/`; the earlier harness evidence remains in the
parent directory for provenance.

## Status

```text
PASS — SOURCE VERIFIED, CLEAN-ROOM VERIFIED,
DETERMINISTIC, AND VERCEL PREVIEW VERIFIED
```

The authorized GitHub branch, draft pull request, and Git-linked Vercel project now exist. The exact release commit has a READY protected Preview. HTTPS route and Function contracts, security headers, noindex behavior, responsive navigation, live Open-Meteo, deterministic JSON/NDJSON assistant behavior, service-worker registration, browser-local saving, and populated-state axe checks passed. Optional live AI remains intentionally disabled; Production remains gated on merge.

Authenticated Lighthouse 13.4.1 on the protected release build measured 100 Performance, 100 Accessibility, 96 Best Practices, and 69 SEO. The SEO score is intentionally reduced by the required noindex policy. Direct browser acceptance reported zero application console errors, page errors, or CSP violations; the authenticated Lighthouse harness recorded one protection-bypass redirect artifact outside the application. Both temporary bypass entries created during verification were revoked, SSO remained enabled, and the project's pre-existing environment-managed automation bypass was preserved.

---

## Verification environment

```text
Node.js: v22.16.0
npm: 10.9.2
Production target: Node.js 24.x
```

The local environment is one Node major below the intentional Production target. `npm ci` reports the expected engine warning, but install, audit, tests, build, HTTP smoke, deterministic comparison, clean-room verification, and exact browser-harness verification pass.

---

## Installation and dependency audit

```text
npm ci --ignore-scripts: passed
external npm dependencies: 0
npm audit --omit=dev: 0 vulnerabilities
```

The dependency-free application build is network-independent.

---

## Complete automated release gate

Command:

```bash
npm run verify
```

Final result:

```text
JavaScript syntax files: 39 passed
source/config policy files: 50 passed
automated tests: 57 passed, 0 failed
canonical documents: 8
physical HTML files: 9
build-verifier assertions: 517 passed
HTTP smoke assertions: 110 passed
generated files: 43
complete generated output: 249,259 bytes
browser JavaScript: 48,773 bytes
CSS: 35,887 bytes
```

Budget result:

```text
complete output: 249,259 / 1,500,000 bytes
browser JavaScript: 48,773 / 120,000 bytes
CSS: 35,887 / 70,000 bytes
external npm dependencies: 0
```

All budgets pass.

---

## Deterministic build

Two independent builds produced identical paths and bytes:

```text
generated-tree SHA-256:
4dd3420b9610b91a2012cb4ad68df38b5c0fa7f26534d3840b7a6c11ade5405e

files compared: 43
bytes compared: 249,259
```

---

## Clean-room verification

A new empty directory received only the intended repository source. The following were excluded:

```text
.git/
.vercel/
node_modules/
dist/
ZIP archives
environment values
browser profiles
temporary extraction directories
```

The clean-room copy contained:

```text
intended source files: 90
```

Commands passed in the clean room:

```bash
npm ci --ignore-scripts
npm audit --omit=dev
npm run verify
```

The clean-room build produced the same test, assertion, output, and deterministic-hash results as the implementation workspace.

---

## Exact delivery ZIP verification

The final editable source archive was extracted into another empty directory after packaging. It contained exactly 90 intended source files. The extracted archive independently passed:

```bash
npm ci --ignore-scripts
npm audit --omit=dev
npm run verify
```

The exact packaged source reproduced all 56 tests, 517 build assertions, 110 HTTP assertions, 43 generated files, 249,259 generated bytes, and the same deterministic generated-tree hash. A second secret scan of the extracted package found zero high-confidence findings.

---

## High-confidence secret scan

Scan scope:

- source;
- configuration;
- tests;
- documentation;
- generated output.

Patterns included private keys, GitHub tokens, AI-provider keys, Google API keys, AWS keys, JWTs, database/Redis URIs, and long credential assignments.

```text
text/generated files scanned: 118
high-confidence findings: 0
```

The historically exposed OpenWeather key is not present in the clean-room application or generated output.

---

## Browser rendering and interaction verification

Managed Chromium blocked normal URL navigation before application code ran:

```text
Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR
```

The administrator policy was not bypassed.

Verification instead used Chromium's document-content harness with:

- the exact generated HTML;
- the exact Production CSS;
- the exact generated browser ES modules;
- the real browser-local storage contracts;
- deterministic same-origin API fixtures generated through the application's normalization and planning code.

Evidence:

```text
docs/evidence/browser-verification.json
docs/evidence/direct-navigation-limitation.txt
docs/evidence/*.png
```

### Viewports and routes

```text
Home: 1440 × 900
Home: 390 × 844
Planner: 1440 × 900
Saved Locations: 1440 × 900
Data Sources: 1440 × 900
About: 1440 × 900
Privacy: 768 × 1024
Designed 404: 390 × 844
```

### Structural results

Across every tested case:

```text
exactly one main: passed
exactly one primary h1: passed
duplicate IDs: 0
unnamed buttons: 0
images missing alt attributes: 0
images missing width/height: 0
horizontal overflow defects: 0
console errors: 0
page errors: 0
unexpected browser network requests: 0
```

### Interaction results

```text
mobile menu opens: passed
Escape closes mobile menu: passed
assistant drawer opens: passed
assistant weather-tool result renders: passed
deterministic assistant answer renders: passed
location save persists locally: passed
metric-to-imperial switch updates the report: 24°C → 75.2°F
theme cycle persists: passed
location autocomplete returns a precise match: passed
Toronto selection updates the dashboard: passed
explicit geolocation updates the forecast context: passed
three saved-location cards render: passed
two-location comparison renders: passed
```

The assistant evidence, saved-location comparison, and dashboard updates were rendered by Production browser modules rather than by a separate mock UI.

---

## Regression defects found and corrected during verification

1. **Invalid month rollover in the deterministic forecast fixture**
   Ten-day dates crossed July as July 32–38. The fixture now uses real UTC date arithmetic and tests the month boundary.

2. **Provider-local timestamp shift**
   Timezone-naive forecast timestamps could shift sunrise and sunset when parsed in the server timezone. `src/lib/date-core.mjs` preserves provider-local wall time and regression tests cover sunrise/sunset display.

3. **Imperial planning thresholds**
   Outdoor and travel-risk wind/visibility thresholds originally used metric values after unit conversion. Unit-aware thresholds now produce equivalent risk signals across metric and imperial reports.

4. **Travel intent shadowed by precipitation keywords**
   Questions mentioning both driving and rain could be classified as umbrella questions. Safety-sensitive travel intent now has higher priority.

5. **Wrong-version saved-state acceptance**
   A persisted object with an unsupported version could still yield locations. It now resets safely to the current empty schema.

6. **Live-plan validator rejected its own boundary text**
   The phrase “not a guarantee” was initially interpreted as a forbidden guarantee. The validator now distinguishes caution language from unsupported certainty.

7. **Saved-page variable shadowing**
   A local `location` variable could shadow `window.location`. The code now uses explicit variable names.

8. **Windows path handling in release scripts**
   URL `.pathname` handling could produce incorrect roots on Windows. Scripts now use `fileURLToPath`.

9. **Vercel custom-runtime rejection**
   The first Git-connected build rejected `nodejs24.x` in `functions.runtime`, which current Vercel treats as a versioned custom-runtime field. The configuration now uses the supported default Node.js Function runtime selected by `engines.node: 24.x` and the Vercel project Node 24 setting.

10. **Generated browser-module bloat**
   The build initially copied server-only domain modules into `dist`. It now copies only the browser-required modules, reducing browser JavaScript from 89,281 bytes to 48,773 bytes.

11. **Cross-platform generated-text determinism**
   Exact archive verification found that committed CRLF static assets and LF workspace assets produced different generated-tree hashes. The build now normalizes every generated text asset to LF and the build verifier rejects carriage returns, making Windows, CI, and archive builds byte-identical.

12. **Production legacy trailing-slash redirect**
   Vercel canonicalized `/weather` and `/dashboard` to trailing-slash paths before applying the original exact-source redirect, leaving the second hop as a 404. Both slash and non-slash sources now redirect permanently to `/`, with local HTTP and Vercel-configuration regression coverage.

---

## Remaining deployment verification

The protected Vercel Preview has now covered the previously deferred HTTPS route, runtime-header, live Open-Meteo, service-worker registration, responsive interaction, populated-state accessibility, and Vercel Function checks. Remaining release gates are:

- GitHub Actions success on the exact final commit;
- GitHub squash merge without bypassing protections;
- Git-linked Production deployment and public smoke test;
- runtime-log/error-cluster review after the final Production smoke test;
- optional live-AI quality testing only if the owner later enables and funds that feature.