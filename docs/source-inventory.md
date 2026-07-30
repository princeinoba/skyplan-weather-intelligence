# Source inventory and provenance

## Reviewed inputs

| Input | SHA-256 | Role |
|---|---|---|
| `bootcamp-homework6(1).zip` | `114e457f8113f57e14b6ecc882211f4ce9cf96bb217e6d544216a088cae77be9` | Original product, code and UX evidence |
| `ai(1).zip` | `ffaa74d14f617cc5311bd57f2d0d9fe06673f74fe6e127f2de78134553b4e34d` | AI architecture, streaming, tool and test reference |

## Original weather dashboard

### Repository identity

- Origin: `https://github.com/princeinoba/bootcamp-homework6.git`.
- Embedded HEAD: `acb0fc2748fa61a105c7995df899f6fda5855096`.
- Embedded branch: `master`.
- Current GitHub repository: `princeinoba/bootcamp-homework6`, public and owner-controlled.

### File inventory

| File | Size | Role |
|---|---:|---|
| `README.md` | 2,739 bytes | Bootcamp assignment and user story |
| `index.html` | 3,435 bytes | Bootstrap page shell |
| `script.js` | 10,320 bytes / 355 lines | Data, state, API and rendering logic |
| `style.css` | 270,926 bytes | Unreferenced Bulma 0.9.0 bundle |
| `asset.png` | 48,109 bytes | Historical assignment screenshot |

### Verified stack

- Browser JavaScript classes and global functions.
- OpenWeather current and One Call APIs.
- Browser-local last weather object.
- Bootstrap 4 CDN.
- jQuery Slim, Popper and Bootstrap JavaScript CDNs.
- Font Awesome kit.
- Unused Bulma stylesheet.

### Verified product model

```text
city name
→ current weather
→ five-day forecast
→ in-memory search history
→ last weather object in localStorage
```

### Rights boundary

The README contains a 2020 Trilogy Education Services / 2U bootcamp rights notice. The archive contains no standalone software licence. The clean-room source therefore does not copy the implementation or assignment assets.

## Vercel AI SDK archive

### Repository identity

- Origin: `https://github.com/vercel/ai.git`.
- Embedded HEAD: `a56fbc08fd5c171574a499babfbd82f0b2a7b3fe`.
- Embedded branch: `main`.
- Licence: Apache-2.0.

### Measured shape

- Non-Git files: 7,231.
- JavaScript/TypeScript files: 5,588.
- Package manifests: 110.
- Workspace packages: 70.
- Embedded Git bytes: approximately 324,585,665.
- Uploaded `ai` package version: 7.0.42.
- Root Node support in the snapshot: Node 22, 24 and 26.

### Useful concepts retained

- Tool invocation before model explanation.
- Structured, validated output.
- Staged/streaming UI status.
- Server-only credentials.
- Provider-independent boundary.
- Error/retry/fallback patterns.
- Browser and API testing patterns.

### Explicitly excluded

- The complete monorepo.
- Provider packages and unrelated examples.
- Generic chat history, model selector and user accounts.
- Database, Redis and Blob dependencies.
- File artifacts and uploads.
- Image, code, spreadsheet and weather demo tools.
- Turborepo, pnpm workspace and release infrastructure.

## Clean-room selection

A literal merge would combine a 355-line weather script with a 7,231-file SDK repository and preserve two incompatible product identities. SkyPlan independently implements one narrow weather-tool contract and optional rewrite boundary with zero external npm dependencies.
