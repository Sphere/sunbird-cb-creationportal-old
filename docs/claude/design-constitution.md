# Design & development constitution

_Moved out of [CLAUDE.md](../../CLAUDE.md) unchanged, so it loads only when a task needs it. Read it before any UI, design or refactoring work._

## 6. Design & Development Constitution

**Mandatory for ALL design and code work. Run the Final Validation checklist before delivering any change.**

### Core principle: Enhance, Never Remove

Every redesign/refactor must improve usability, accessibility, hierarchy, consistency, discoverability, responsiveness, maintainability, and efficiency **while preserving ALL existing business functionality.**

- Aesthetics vs functionality → **functionality wins.**
- Code elegance vs business functionality → **business functionality wins.**

### Functionality preservation — NEVER REMOVE

Fields, inputs, text areas, dropdowns, checkboxes, radios, upload areas, buttons, links, nav items, tables, search, filters, sort, pagination, status indicators, validation messages, character counters, helper text, progress indicators, workflow steps, tabs, role-based functionality, permissions, business rules, notifications, alerts, API integrations, existing user flows. If functionality appears redundant, **improve its discoverability instead of removing it.**

### Design philosophy

Design for real users, not showcases. **Design for daily use, not Dribbble.** Prioritize Clarity · Speed · Efficiency · Discoverability · Accessibility · Consistency. A beautiful design that slows users down is a failed design.

### Design system

- **Layout:** responsive 12-column grid, max content width 1400px, logical grouping, consistent alignment, no excessive whitespace.
- **Consistency > creativity:** if a component exists, reuse it. No multiple styles for the same component type.
- **Spacing (8px system):** components 16–24px · card padding 24–32px · sections 32–48px · pages 48–64px.
- **Cards:** radius 12–16px, subtle shadows, consistent padding. Avoid heavy shadows / decorative styles.
- **Buttons:** Primary = filled · Secondary = outlined · Tertiary = text · Danger = destructive. **One dominant primary per screen.**
- **Typography:** page title 32 · section 24 · card 18 · body 16 · helper 14.

### Component rules

- **Forms:** smart defaults, inline validation, helper text below inputs, required indicators preserved, logical grouping. Avoid hidden errors and validation-only-after-submit.
- **Stepper:** clear current step + checkmarks on completed, "Step X of Y", no duplicate progress indicators.
- **Tables:** support (where applicable) search, sort, filter, pagination, bulk actions, export, column visibility.
- **Empty states:** must have explanation + recommended action + clear CTA.
- **System states:** every feature supports Loading · Empty · Error · Success.
- **File upload:** drag-and-drop, browse, progress, preview, replace, remove; show formats/size/dimension limits.

### Accessibility & responsive

WCAG AA, keyboard nav, visible focus, accessible contrast, screen-reader support, clear errors. Desktop full / tablet adaptive / mobile single-column — **no functionality lost on smaller screens.**

### Density & LMS rule

Optimize for productivity — avoid oversized cards/inputs/padding and large decorative elements. Every decision should help users **create / upload / configure / publish / manage / access reports faster.**

### Code quality & refactoring

Preserve functionality always. Improve for maintainability/readability/reusability/performance/consistency/scalability.

- **Allowed:** remove duplication, merge repeated logic, extract reusable components/services/utils, consolidate validations, simplify conditionals, improve naming/types/structure.
- **Not allowed:** removing functionality/business rules, changing user-facing or workflow behavior, breaking integrations/permissions/validation/accessibility, changing API contracts without approval.
- **Before refactoring:** identify duplication → verify identical behavior → preserve inputs/outputs → preserve business rules → verify no regression.

### Angular rules

Prefer reusable components over duplicate templates; reuse shared UI; move repeated logic into services/utils; strong typing; single-responsibility components; reduce template complexity; follow existing architecture; preserve API integrations and data flow.

### Final Validation Checklist (verify before delivering)

All functionality preserved · no business logic/workflow steps removed · no controls hidden unnecessarily · no API/permissions broken · design system followed · accessibility & responsive maintained · UX improved / faster task completion / reduced cognitive load · Loading-Empty-Error-Success considered · duplicate code reduced & reusable components extracted · maintainability & readability improved · no regressions · production-ready design and code. **If any item fails, revise before presenting.**

## 7. UI Style & Angular/Material Conventions

### Font & input fields

- Use **Roboto** for all UI text everywhere (labels, hints, buttons, dialogs, snackbars, body).
- Input field style (baseline: `create-course.component.scss`): border `#b8c9d9` (hover `#8aaac8`, focus `#1C5D95` 2px), radius **8px**, compact vertical padding (8px top/bottom), input text 14px color `#1a2d45`, padding 16px horizontal, hint 10px color `#808080`. Put field-level overrides in component SCSS, global tokens in `src/styles/styles.scss`.

### Material MDC: replace, don't patch

Angular Material 17+ MDC components (`mat-form-field`, `mat-checkbox`, …) have internal touch-targets, pseudo-elements, and infix padding that **cannot be reliably overridden via CSS** — even with `::ng-deep` / `!important`. When a Material component causes height/spacing/alignment issues, **replace it with native HTML** instead of patching:

- `mat-form-field appearance="outline"` → `<input class="module-input">` (already styled to the tokens above).
- `mat-checkbox` → `<label class="rd-checkbox-item">` + `<input type="checkbox">` with `accent-color: #1C5D95`.
- `formControlName` and `[(ngModel)]` work identically on native elements.

### The global-utility `!important` trap

Never use `!important` in component SCSS to override a global utility class that also uses `!important`. Angular injects global styles (`styles.scss`, `utility.scss`) into `<head>` **after** component styles, so the global wins regardless of specificity. Instead: remove the utility class from the HTML and add a custom class without `!important`, or move spacing ownership to the parent via `gap`.
