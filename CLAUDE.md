# CLAUDE.md — Sunbird CB Creation Portal

Guidance for AI coding assistants (and developers) working in this repository. Read this before making design or code changes.

An enterprise Angular SPA for **creating, authoring, managing, and publishing educational content** — the content-authoring (CMS) side of the Sunbird Competency-Based learning ecosystem (Sphere/Aastrika). Learners use a separate portal; frame features as a CMS tool, not a learner app.

- **Repo:** https://github.com/Sphere/sunbird-cb-creationportal-old
- **Version:** 6.1.8 — **Angular 21** (migrated from Angular 8), TypeScript 5.9, RxJS 7.8, Angular Material 21 (MDC), Tailwind 3.4, Keycloak SSO, Jest 29.

**Read when the task needs it:**

| File                                                                           | When                                                                                                                                                                    |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [docs/claude/design-constitution.md](docs/claude/design-constitution.md)       | Any UI or design work, and any refactor: full design system, component rules, Final Validation Checklist, input-style tokens                                            |
| [docs/claude/release-workflow.md](docs/claude/release-workflow.md)             | Branching questions, cutting a release, deploying                                                                                                                       |
| [docs/claude/stack-and-deploy.md](docs/claude/stack-and-deploy.md)             | Dependency versions, proxy routes, the Angular 8→21 migration notes, build or deploy failures                                                                           |
| [docs/claude/structure-and-workflow.md](docs/claude/structure-and-workflow.md) | Full text of the overview, structure, Angular standards and workflow sections below: every npm script, bundle budgets, path aliases, the reasoning behind each standard |

---

## 1. Structure

Monorepo with three tiers — **place code in the correct tier; never mix cross-tier concerns:**

```
src/app/              # Main app shell: component/ routes/ services/ guards/ constants/ models/
project/ws/app/       # @ws/app    — feature pages (home, dashboard, search, profile, toc, …)
project/ws/author/    # @ws/author — content authoring UI + shared components/services
project/ws/viewer/    # @ws/viewer — content consumption viewer
library/ws-widget/    # @ws-widget/collection (widgets) · resolver (runtime widget resolution) · utils (auth, config, shared)
```

Use the path aliases (`@ws/app`, `@ws/author`, `@ws/viewer`, `@ws-widget/collection`, `@ws-widget/resolver`, `@ws-widget/utils`), never relative paths across library boundaries.

Key patterns: lazy-loaded feature modules · config-driven widget system · interceptor chain (`AppInterceptorService`: Keycloak token + retry) · resolver prefetch · guard chain (`GeneralGuard` → `LoginGuard` → `EmptyRouteGuard`) · `ws` selector prefix.

**API:** Sunbird APIs go through the `/apis/proxies/v8/` prefix unless hitting a microservice directly. Auth headers come from the interceptor — never add them per call. Auth errors almost always trace to token expiry or a missing role.

## 2. Angular 21 coding standards — apply to ALL new code and bug fixes

Modernize the lines you touch; don't rewrite untouched code, and don't cross into the architectural items below.

**Always use:** `inject()` over constructor injection · `@if` / `@for` (always with `track`) / `@switch`, self-closing tags · signals (`signal`, `computed`, `effect`) for new local state · `takeUntilDestroyed()` or the `async` pipe, never a hand-rolled `Subject` + `ngOnDestroy` · `ChangeDetectionStrategy.OnPush` on new components · strongly-typed reactive forms (`NonNullableFormBuilder`, no `any`) · `NgOptimizedImage` for static images · `@defer` for heavy widgets · typed `Observable<T>` HTTP · no `any` (use `unknown` + narrowing) and explicit return types on public methods.

**Prefer for new, isolated code (match the file when editing):** `input()` / `output()` / `model()`; functional `CanActivateFn` / `ResolveFn` / `HttpInterceptorFn`.

**Do NOT change unilaterally (needs a planned, approved refactor):**

- **NgModules stay.** New declarations in an existing NgModule set **`standalone: false`**. Don't convert to standalone ad hoc.
- **Service state stays RxJS** (`BehaviorSubject`) — no signal-store rewrites as a side effect.
- **The interceptor chain, guard chain, and widget-resolver system are load-bearing** — extend them, don't replace them.

Consistency with the file you're editing beats partial modernization.

## 3. Developer workflow

Node 20+ is required. On shells where Node isn't on PATH: `nvs use node/20.20.1`.

```bash
npm start              # ng serve on :3000, proxies to cbp-sphere.aastrika.org (PRODUCTION data)
npm run build          # production → dist/www/en
npm test               # Jest;  npm run test-coverage
npm run lint           # ESLint; lint:fix for autofix
```

The GitHub **Quality** workflow gates every PR on lint + unit tests/coverage + production build.

**Build traps (details in [stack-and-deploy.md](docs/claude/stack-and-deploy.md)):** keep `ckeditor4-angular` ≥ 5.2.1 · never pass `--output-path` on the CLI · the output path must stay `dist/www/en` with `browser: ""`.

### Testing — required for every feature and fix

Every feature or fix ships with its own unit tests in the same change. The `coverageThreshold` ratchet in `jest.config.js` fails CI if coverage regresses — raise it as coverage climbs, never lower it.

- `jest.spyOn` / `jest.fn()` — **not** Jasmine `spyOn` (undefined here).
- Heavy components: instantiate the class directly with mocked collaborators. Light components: `TestBed` + `NO_ERRORS_SCHEMA`.
- HTTP: `provideHttpClient()` + `provideHttpClientTesting()`. Use `waitForAsync`/async-await and `TestBed.inject`.

### Branching

Cut feature branches from **`main`** and PR back into it. Never branch from a `release-*` branch (frozen) or from `development` / `stage` (environment branches). Full release runbook: [release-workflow.md](docs/claude/release-workflow.md).

## 4. Design & code rules (summary)

The full constitution is in [design-constitution.md](docs/claude/design-constitution.md) — read it before any UI or refactoring work.

- **Enhance, never remove.** Preserve every field, control, validation, workflow step, permission and API integration. Functionality beats aesthetics and code elegance. If something looks redundant, improve its discoverability instead.
- **Design for daily use:** clarity, speed, accessibility (WCAG AA, keyboard, visible focus), consistency; reuse existing components; 8px spacing grid; one primary button per screen; Loading · Empty · Error · Success states on every feature.
- **Roboto** for all UI text.
- **Material MDC: replace, don't patch.** When `mat-form-field` / `mat-checkbox` cause sizing problems, use native HTML (the shared `ws-input` / `ws-check` classes in `src/styles/_ws-forms.scss`) — CSS overrides of MDC internals don't hold.
- **No `!important` in component SCSS against a global utility class** — global styles load later and win. Drop the utility class or use `gap` on the parent.
- Run the Final Validation Checklist before delivering.

---

_Keep this file and the docs it points to in sync when the stack, standards, or deploy layout change. It is the shared source of truth for AI-assisted work on this repo._
