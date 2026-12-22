# Release 6.1.7 — 2026-12-02

|                              |                                                                           |
| ---------------------------- | ------------------------------------------------------------------------- |
| **Build branch deployed**    | `release-6.1.7` (Jenkins deploy source)                                   |
| **Tag**                      | `v6.1.7` (immutable marker + GitHub Release)                              |
| **Baseline (previous prod)** | `v6.1.6`                                                                  |
| **Commits**                  | `1` (non-merge): the AI Studio package update, version bump and this note |
| **Author**                   | Likhith Thammegowda                                                       |

## Summary

This release moves AI Studio's `@aastrika/ai-elements` from 0.11.0 to 0.12.0. Creators can see each person in a video before it is made, choose between Studio and Classic pictures, edit scenes more directly, and pick from a new gallery of ten slide themes, including custom themes with their own drawings. The AI Studio tags, attributes and events are the same, so no portal code changes. Nothing else changes.

## ✨ Features

- **ai-studio** — **See the people before a video is made.** The plan page shows a picture and a card for each person, priced only for the cards still to draw. "Base on a picture" asks which person to use when a picture has several.
- **ai-studio** — **Studio or Classic pictures.** The Character look offers Studio and Classic picture styles, with a Studio tag on the plan page. Hidden when the service does not offer the choice.
- **ai-studio** — **Editing.** "+ Scene after" opens a new scene card with its own AI box, and "+ Scene before" on the closing card keeps it last. Discard is shown whenever changes are waiting. Edit setup keeps the brief.
- **ai-studio** — **Prices and lists.** The progress card shows the price the Create button quoted, and Stop shows what the run spent. My videos is paged 10, 20 or 50 to a page.
- **ai-studio** — **Slide theme gallery.** Slides + voiceover has ten themes with full-HD samples. A **Change theme…** option changes a slides video's theme after planning; on a finished video it shows the change and its price first. Changing the theme keeps the pictures already drawn and changes only colours, fonts, background, icons and doodles.
- **ai-studio** — **Custom themes draw what they describe.** A custom theme that names things to draw ("medical equipment") can show those doodles in the preview, and the video uses the same ones. The preview also says which words a theme cannot do ("Not in this theme: big 3D").

## 🐛 Fixes

- **ai-studio** — Reports: the Date column shows the day and the time without cutting it off, and it no longer slides under the pinned Watch column when scrolling.
- **ai-studio** — The Voice and Background music lists float over the page instead of making the cards taller.
- **ai-studio** — The theme preview window fits without scrolling.

## 🏗️ Build / CI / Infra

- Dependency: `@aastrika/ai-elements` `0.11.0` → `0.12.0` (`package.json`). Same four elements, an identical `aastrika-elements.d.ts`, the same peer dependencies and still a single bundle file with no extra assets. The bundle grows by about 85 KB (about 1.6 MB, in the lazy AI Studio chunk).

## 📚 Docs / Chore

- Version bump to 6.1.7 and this release note.

## ⚠️ Deploy notes & risk

- **Migration/deploy gotchas touched?**
  - [ ] `outputPath` / `dist/www/en` layout — unchanged.
  - [ ] `ckeditor4-angular` ≥ 5.2.1 — unchanged.
  - [ ] Build flags — unchanged.
- **Config / env / secret changes:** none in the portal. The new theme behaviour is controlled in the **AI Studio service** (`DECK_THEME_KEEPS_PICTURES`, `DECK_DOODLE_PREVIEW`, `DECK_DARK_ONLY_WHEN_ASKED`), not here.
- **Backend / API contract dependencies:** **deploy the AI Studio service `backend/v1.8.0` first** (branch `release/backend-v1.8.0`). With an older service, the page works as in 0.11.0: no people pictures, no picture-model choice, no new prices and no theme gallery. uiproxy already forwards every `aiStudio/studio/*` path, so **no uiproxy change** is needed.
- **Breaking changes:** none for the portal.
- **Risk:** low. Dependency only, AI Studio screens only.

## ✅ Pre-deploy checklist

- [x] Lint: no portal source changed, so no new lint errors
- [x] `@aastrika/ai-elements` 0.12.0 installs fresh from the npm registry
- [ ] Unit tests and production build: not run before this release (dependency-only change; Jenkins builds the image)
- [ ] AI Studio service `backend/v1.8.0` deployed
- [ ] Smoke test after deploy: AI Studio → Content Creation shows the people cards on a plan and the slide theme gallery; Change theme… opens on a slides video; Reports shows the date and time in full; Assessment Creation opens
- [ ] Rollback ref confirmed (re-runnable in Jenkins): `release-6.1.6`

## Release & rollback

**Deploy** — this release ships as the **`release-6.1.7`** branch; a human runs the
manual Jenkins job (`Jenkinsfile-sun`) with `github_release_tag = release-6.1.7`.
Pushing the branch only provides the deploy source — it does not deploy on its own.

**Rollback** — re-run the same manual Jenkins job against the previous release ref:

```text
github_release_tag = release-6.1.6
```

(Jenkins → Docker → Helm pipeline, namespace `dev`.)
