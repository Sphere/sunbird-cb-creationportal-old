# Project overview, structure, Angular standards & developer workflow (full text)

_The original, unabridged sections from [CLAUDE.md](../../CLAUDE.md). CLAUDE.md keeps a short version of each; read this for the details it leaves out: every npm script, the bundle budgets, the full path-alias map and the reasoning behind each standard._

## 1. Project Overview

An enterprise Angular SPA for **creating, authoring, managing, and publishing educational content** — courses, knowledge artifacts, assessments, and learning materials. It is the **content-authoring (CMS) side** of the Sunbird Competency-Based (CB) learning ecosystem; learners consume content through a separate portal.

- **Organization:** Built for the Sphere/Aastrika ecosystem on top of Sunbird (EkStep / DIKSHA).
- **Repo:** https://github.com/Sphere/sunbird-cb-creationportal-old
- **Version:** 6.1.8 — **Angular 21** (migrated from Angular 8; see §8).

When asked about features or intent, frame answers as a content-creation / CMS tool for an education platform — not a learner-facing app.

## 3. Project Structure & Architecture

Monorepo with three tiers — **place code in the correct tier; never mix cross-tier concerns:**

```
src/app/                    # Main app shell: component/ routes/ services/ guards/ constants/ models/
project/ws/                 # Workspace library projects
  ├── app/                  # @ws/app    — feature pages (home, dashboard, search, profile, toc, frac, events)
  ├── author/               # @ws/author — content authoring UI + shared components/services
  └── viewer/               # @ws/viewer — content consumption viewer
library/ws-widget/          # Reusable widget libraries
  ├── collection/           # @ws-widget/collection — 50+ widgets
  ├── resolver/             # @ws-widget/resolver  — runtime widget resolution from JSON config
  └── utils/                # @ws-widget/utils     — auth, config, logging, shared utils
proxy/                      # Dev proxy configs
angular.json / Dockerfile* / Jenkinsfile
```

**Path aliases (tsconfig — use these, never relative paths across library boundaries):**

```
@ws-widget/resolver   → library/ws-widget/resolver
@ws-widget/collection → library/ws-widget/collection
@ws-widget/utils      → library/ws-widget/utils
@ws/app   → project/ws/app
@ws/author → project/ws/author
@ws/viewer → project/ws/viewer
```

**Key patterns:** lazy-loaded feature modules (`loadChildren`; budgets 4MB warn / 15MB error) · config-driven **widget system** (`@ws-widget/resolver` maps type strings → components at runtime) · interceptor chain (`AppInterceptorService` for Keycloak token + retry) · resolver-based data prefetch · guard chain (`GeneralGuard` → `LoginGuard` → `EmptyRouteGuard`) · `ws` selector prefix on all components.

### Angular 21 coding standards — apply to ALL new code and bug fixes

Adopt the modern Angular 21 API surface **wherever it fits the existing NgModule architecture.** The codebase stays NgModule-based and RxJS-service-based for consistency (see "Do NOT change unilaterally" below) — but everything else should be written the modern way. When you edit a file, modernize the lines you touch; don't opportunistically rewrite untouched code, and don't cross into the architectural items.

**Always use (no conflict with the architecture):**

- **DI:** `inject()` over constructor injection (`@angular-eslint/prefer-inject` flags this).
- **Templates:** built-in control flow `@if` / `@for` (always with `track`) / `@switch` — not `*ngIf` / `*ngFor` / `ngSwitch`. Self-closing tags where there's no content.
- **Local view state:** signals — `signal()`, `computed()`, `effect()` — for new component state instead of mutable fields.
- **Subscriptions:** `takeUntilDestroyed()` (+ `DestroyRef`) or the `async` pipe — never a hand-rolled `Subject` + `ngOnDestroy` in new code.
- **Change detection:** `ChangeDetectionStrategy.OnPush` on new components.
- **Forms:** strongly-typed reactive forms; prefer `NonNullableFormBuilder`; no `any` on form values.
- **Images:** `NgOptimizedImage` (`ngSrc`) for static images.
- **Heavy/optional UI:** `@defer` blocks to lazy-load expensive widgets (charts, editors, viewers).
- **HTTP:** typed `Observable<T>`; providers via `provideHttpClient(...)`.
- **Types:** no `any` (lint warns) — prefer `unknown` + narrowing, generics, and explicit return types on public methods.

**Prefer for genuinely new, isolated code — but match the surrounding file when editing existing code:**

- **Signal I/O:** `input()` / `output()` / `model()` instead of `@Input()` / `@Output()` decorators.
- **Functional route APIs:** `CanActivateFn`, `ResolveFn`, `HttpInterceptorFn` instead of class-based guards/resolvers/interceptors. (Existing `GeneralGuard` / `AppInterceptorService` stay class-based until a planned refactor.)

**Do NOT change unilaterally (architectural — needs a planned, approved refactor):**

- **NgModules stay.** New declarations added to an existing NgModule must set **`standalone: false`** — 503 declarations were migrated this way; mixing breaks the module graph. Do not convert the app to standalone components ad hoc.
- **Service state stays RxJS** (`BehaviorSubject`) — don't rewrite existing services to a signal store as a side effect.
- **The interceptor chain, guard chain, and widget-resolver system are load-bearing** — extend them, don't replace them.

**Rule of thumb:** consistency with the file you're editing beats partial modernization. Use the "Always use" list on touched lines; leave the "Do NOT change" items for a deliberate, reviewed refactor.

## 4. Developer Workflow

**Run locally** (port 3000; `prestart` runs `npm run tailwind` automatically):

```bash
npm start                # ng serve, proxies to cbp-sphere.aastrika.org
npm run start:cbp-dev    # proxy to cbp-dev-ip
npm run start:hindi      # Hindi locale
```

**Build** (postbuild runs gzip+brotli over ./dist/www):

```bash
npm run build           # production → dist/www/en  (see §8 for why /en matters)
npm run build-dev
npm run build-preprod
npm run build:local
```

**Test & lint:**

```bash
npm test                # Jest
npm run test-coverage
npm run lint            # ESLint (ng lint); lint:fix for autofix
```

**Node:** Angular 21 needs Node 20+. On some Windows shells Node isn't on PATH in non-interactive sessions — prepend your Node install dir to PATH before running `ng`/`npm`.

**CI/CD:** Jenkins (`Jenkinsfile`) → Docker build/push. Build output `dist/www/en` is served by an **Express** server (`dist/server.js`), **not nginx** — see §8. The GitHub Actions **Quality** workflow (`.github/workflows/quality.yml`) gates every PR on **lint + unit tests/coverage + production build** — all three must pass.

### Testing — required for every feature and fix

**Every new feature or bug fix ships with its own unit tests in the same change** — never deliver code test-less and defer the tests. CI enforces this: `npm test -- --coverage` runs in the Quality workflow and the `coverageThreshold` ratchet in `jest.config.js` fails the build if coverage regresses. Raise the threshold as coverage climbs; never lower it.

Conventions (Jest + `jest-preset-angular`):

- **Spies/mocks:** `jest.spyOn` / `jest.fn()` — **not** Jasmine's global `spyOn` (this is a Jest project; `spyOn` is undefined).
- **Heavy components** (many injected deps / large template): instantiate the class **directly with mocked collaborators** and test its logic — full `TestBed` rendering of such components is brittle under jsdom. Light components: `TestBed` + `NO_ERRORS_SCHEMA`.
- **HTTP:** `provideHttpClient()` + `provideHttpClientTesting()` (the `HttpClientTestingModule` is deprecated).
- **Removed APIs:** use `waitForAsync`/`async-await` (not the removed `async()`), `TestBed.inject` (not `TestBed.get`).
- **Run via Node 20** (`nvs use node/20.20.1 && npx jest <pattern>`) — Node isn't always on PATH in non-interactive shells.
- The codegen skills (`add-feature-module`, `add-api-service`, `create-widget`) each include a test step + checklist item — follow them.
