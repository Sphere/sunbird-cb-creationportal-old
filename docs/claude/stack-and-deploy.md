# Tech stack, API proxy routes, migration & deploy notes

_Moved out of [CLAUDE.md](../../CLAUDE.md) unchanged, so it loads only when a task needs it. Read it for dependency versions, proxy routes, or a build or deploy failure._

## 2. Tech Stack

> Versions reflect the current `package.json` after the Angular 8→21 migration.

**Core:** Angular **21.2.x** (`@angular/build:application` builder, esbuild) · TypeScript **5.9** · RxJS **7.8** · Angular CLI **21.2.x** · zone.js 0.15. State is service-based (RxJS `BehaviorSubject`) — no NgRx/Redux.

**TS config:** `target/lib: ES2022`, `moduleResolution: bundler`, `useDefineForClassFields: false`.

**UI & styling:** Angular Material **21** + CDK (MDC components) · Tailwind CSS **3.4** · SCSS · themes `theme-orange` / `theme-igot` (lazy-loaded).

**Auth:** keycloak-angular **19** + keycloak-js **24** — OAuth2/OIDC SSO via `provideKeycloak()`; interceptor-based token injection. Legacy event API: `KeycloakEventLegacy` / `EventTypeLegacy`.

**Content/media:** ngx-extended-pdf-viewer 26 · video.js 7.6 · Quill 1.3 + ngx-quill 21 · ckeditor4-angular 5.2 (CKEditor 4 is EOL — see §8) · ace-builds · ngx-image-cropper · jsplumb · three.js · vis-network · D3 · Chart.js · xlsx · angularx-qrcode.

**Utilities:** moment + moment-timezone, dayjs, lodash, uuid, jQuery (legacy integrations), Shepherd.js, mustache, dom-to-image, file-saver, typeface-roboto.

**Build/DevOps:** ng-packagr 21 · Jest 29 · ESLint 9 / @angular-eslint 21 (legacy `.eslintrc.json`, flat config deferred) · gzipper (gzip+brotli) · Docker (multi-stage: `node:20` builder + `node:20-slim` runtime) · Jenkins.

## 5. API & Backend Integration

**Proxy routes** (`proxy/localhost.proxy.json`): `/apis/*` → `https://cbp-sphere.aastrika.org/` (main gateway) · `/content-api/*` → `:3004` · `/content-store/*` → `:3005` · `/chat-bot/*` → `:3006` · `/mobile-apps/*` → `:3007` · `/LA/*` → `:3008` · `/assets/*` → CDN.

**Conventions:** Sunbird APIs are wrapped behind the `/apis/proxies/v8/` prefix (versions `/v1/ /v2/ /v8/`). New API calls should go through this prefix unless hitting a microservice directly. Content taxonomy uses `framework` + `channelId`.

**Auth flow:** Keycloak (OAuth2/OIDC SSO) → `AppInterceptorService` injects Bearer tokens → retry interceptor handles transient failures → role/group permissions drive feature visibility. Auth errors almost always trace to token expiry or a missing role.

## 8. Migration Notes & Deploy Gotchas

The repo was migrated **Angular 8 (ViewEngine) → 21** across 4 milestones (8→12→15→17→21). Key changes: `@angular/build:application` builder; `HttpClientModule` → `provideHttpClient(withInterceptorsFromDi(), withJsonpSupport())`; `KeycloakAngularModule` → `provideKeycloak()`; 503 declarations marked `standalone: false`; removed `CanUpdateErrorState`; `@HostBinding('src')` → `@HostBinding('attr.src')`. Remaining non-blocking warnings: SCSS `@import` deprecation, video.js CommonJS optimization warnings.

**Three gotchas to respect:**

1. **ckeditor4-angular must stay ≥ 5.2.1.** v4.0.0 was built for Angular 15 and only "worked" locally because of stale **ngcc-compiled** artifacts in `node_modules`. Angular 21 removed ngcc, so a **fresh install (CI / Docker yarn install) fails** with `NG6002 … not compatible with Ivy`. v5.2.1 is Ivy-native; the `<ckeditor>` template API is unchanged. A green local build is NOT proof CI passes after a migration — validate with a fresh install. (CKEditor 4 is EOL; full editor replacement is a separate task.)

2. **Build script flags.** Build scripts use kebab-case `--base-href=/` only. Do **not** add `--output-path` on the CLI — it resets `browser:""` and breaks the deploy layout. Output path lives in `angular.json`. (Old pre-21 flags `--outputPath`/`--baseHref`/`--i18nLocale` are invalid and were removed.)

3. **Deploy output path = `dist/www/en` (the `/en` is required).** The Angular 21 builder nests output under a `browser/` subfolder by default → root `404`. The deploy is an **Express** server (`dist/server.js`, via `npm run serve:prod`), **not nginx**; it serves only from `dist/www/en/index.html`. Correct `angular.json` setting:
   ```json
   "outputPath": { "base": "dist/www/en", "browser": "" }
   ```
   `browser:""` removes the nested subfolder; `base` keeps the `en` segment the server hardcodes. Do NOT drop `/en`.
