# Final local browser verification

Date: 29 July 2026

These screenshots were captured through normal Chromium navigation against the
final Production-style local server at the current release source. They are
separate from the earlier document-content harness images in the parent folder.

Verified:

- viewports: 390 × 844, 768 × 1024, 1440 × 900, and 1536 × 1024;
- eight canonical routes plus the designed missing-route response;
- one main and one primary H1 per page;
- zero horizontal-overflow defects at all four viewports;
- zero axe violations on all audited routes after accessibility fixes;
- mobile menu open and Escape close;
- metric/imperial and theme persistence;
- precise autocomplete selection and browser-local save;
- three-location saved comparison;
- deterministic assistant tool/result/boundary rendering;
- service-worker registration, cache activation, and offline navigation;
- no console or page errors.

The automated browser denied geolocation permission, and the designed denied
state rendered correctly. A granted-device path remains an HTTPS Preview check.