# Release 6.1.8 — 2026-12-09

|                              |                                                                           |
| ---------------------------- | ------------------------------------------------------------------------- |
| **Build branch deployed**    | `release-6.1.8` (Jenkins deploy source)                                   |
| **Tag**                      | `v6.1.8` (immutable marker + GitHub Release)                              |
| **Baseline (previous prod)** | `v6.1.7`                                                                  |
| **Commits**                  | `1` (non-merge): the AI Studio package update, version bump and this note |
| **Author**                   | princegupta1131                                                           |

## Summary

This release moves AI Studio's `@aastrika/ai-elements` from 0.12.0 to 0.13.0. AI Studio screens read more clearly, fit laptop screens, and the Theme box matches the rest of the studio. It also brings labels and cards on scenes, watercolor people based on a picture, and a new Translate screen. The AI Studio tags, attributes and events are the same, so no portal code changes. Nothing else changes.

## ✨ Features

- **ai-studio** — **Clearer screens.** Plainer wording across set-up, video and assessment screens ("Edit video", "Edit with AI", "AI suggestions", "Ready to generate", "Video ready" / "Video needs attention"), an amber Required tag, and no "Step N of 3" pills. The scene jump bar stays pinned while scrolling.
- **ai-studio** — **Fits laptop screens.** On laptop-size screens (721–1599 px, mouse or trackpad) each AI Studio screen shrinks evenly to 90% or 80%, so it shows what a wide screen shows. Wide screens, phones and tablets are unchanged.
- **ai-studio** — **Theme box in the studio's design.** Auto and "Describe your own" are choice cards, and the theme preview and Change theme pop-ups use the studio's own frame and buttons.
- **ai-studio** — **Labels and cards on a scene.** A label, note, points card or name tag per scene, placed, coloured and timed; changing one redraws only that scene. Hidden until the service turns it on.
- **ai-studio** — **Watercolor people based on a picture.** "Base on a picture" now works for watercolor people too, as in roleplay.
- **ai-studio** — **Translate or edit a video.** A video upload opens a Translate / Edit screen; Translate offers only the tested languages (Hindi, English, Marathi, Kannada). Hidden until the service turns it on.

## 🐛 Fixes

- **ai-studio** — A slide picture left out after failing its check is not drawn and paid for again on every update, and Make changes says why it is missing (service switch).
- **ai-studio** — The audio picker scrolls to the selected item correctly on laptop screens.

## 🏗️ Build / CI / Infra

- Dependency: `@aastrika/ai-elements` `0.12.0` → `0.13.0` (`package.json`). Same four elements, an identical `aastrika-elements.d.ts`, the same file list and still a single bundle file with no extra assets. The bundle grows by about 68 KB (about 1.66 MB, in the lazy AI Studio chunk).

## 📚 Docs / Chore

- Version bump to 6.1.8 and this release note.

## ⚠️ Deploy notes & risk

- **Migration/deploy gotchas touched?**
  - [ ] `outputPath` / `dist/www/en` layout — unchanged.
  - [ ] `ckeditor4-angular` ≥ 5.2.1 — unchanged.
  - [ ] Build flags — unchanged.
- **Config / env / secret changes:** none in the portal. New parts are switched in the **AI Studio service** (`EDIT_SCREEN_ADDITIONS`, `REMEMBER_LEFT_OUT_PICTURES`, `TRANSLATE_SCREEN`, `VIDEO_ANY_LENGTH`), not here.
- **Backend / API contract dependencies:** each service-switched part stays hidden until the AI Studio service turns it on, so this release is safe with the service now in production. The Translate screen needs a service build that includes it (on the service's `master`, not yet in a tagged backend release). uiproxy already forwards every `aiStudio/studio/*` path, so **no uiproxy change** is needed.
- **Breaking changes:** none for the portal.
- **Risk:** low. Dependency only, AI Studio screens only.

## ✅ Pre-deploy checklist

- [x] Lint: no portal source changed, so no new lint errors
- [x] `@aastrika/ai-elements` 0.13.0 installs fresh from the npm registry
- [ ] Unit tests and production build: not run before this release (dependency-only change; Jenkins builds the image)
- [ ] Smoke test after deploy: AI Studio → Content Creation on a laptop screen shows the new wording and fits without side scrolling; the Theme box shows choice cards; Assessment Creation opens
- [ ] Rollback ref confirmed (re-runnable in Jenkins): `release-6.1.7`

## Release & rollback

**Deploy** — this release ships as the **`release-6.1.8`** branch; a human runs the
manual Jenkins job (`Jenkinsfile-sun`) with `github_release_tag = release-6.1.8`.
Pushing the branch only provides the deploy source — it does not deploy on its own.

**Rollback** — re-run the same manual Jenkins job against the previous release ref:

```text
github_release_tag = release-6.1.7
```

(Jenkins → Docker → Helm pipeline, namespace `dev`.)
