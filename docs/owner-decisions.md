# Owner decisions before wider public promotion

## Decisions already made conservatively for this release

- Public product name: **SkyPlan Weather Intelligence**.
- Tagline: **Forecast clearly. Plan confidently.**
- Existing GitHub repository remains `princeinoba/bootcamp-homework6`.
- The visual dashboard remains the primary experience.
- Open-Meteo is the initial noncommercial portfolio weather source.
- No account, database, analytics or advertising.
- Saved locations remain browser-local.
- Deterministic planning remains available without an AI key.
- Production live AI remains disabled.
- Initial Production remains noindex.

## Owner actions before GitHub/Vercel release

1. Revoke or rotate the historical exposed OpenWeather API key.
2. Approve the public name and visual identity.
3. Approve replacing the historical default branch `master` with `main`, or keep `master` intentionally.
4. Resolve the original bootcamp source/licensing boundary and select a licence for the clean-room source before redistribution.
5. Review planning and safety wording.
6. Decide whether to create the Vercel project `skyplan-weather-intelligence`.
7. Approve the stable Vercel Production domain or a future custom domain.
8. Decide when normal search indexing may be enabled.
9. Decide whether optional live AI should be tested in Preview.
10. Before live AI, approve:
    - Vercel AI Gateway;
    - current model/provider;
    - provider data terms;
    - budget and spend controls;
    - abuse controls;
    - evaluation cases.
11. Do not enable Production live AI without separate explicit approval.
12. Review Open-Meteo terms before commercial use; use a commercial plan or alternative provider when required.

## Future shared product decisions

A future account-based product requires owner decisions for:

- cloud-saved locations;
- notifications and severe-weather alerts;
- authoritative warning provider;
- geolocation consent and retention;
- user-data export/deletion;
- distributed rate limiting;
- monitoring and incident response;
- accessibility and safety review;
- legal terms and privacy policy.
