# Release 6.1.9 — 2026-12-24

|                              |                                                                           |
| ---------------------------- | ------------------------------------------------------------------------- |
| **Build branch deployed**    | `release-6.1.9` (Jenkins deploy source)                                   |
| **Tag**                      | `v6.1.9` (immutable marker + GitHub Release)                              |
| **Baseline (previous prod)** | `v6.1.8`                                                                  |
| **Commits**                  | `1` (non-merge): the AI Studio package update, version bump and this note |
| **Author**                   | Likhith Thammegowda                                                       |

## Summary

This release moves AI Studio's `@aastrika/ai-elements` from 0.13.0 to 0.14.0. It brings the next part of the Edit video screen for uploaded videos: labels and cards with no edit request, correcting the words shown in a video, placing a label anywhere on the frame, and re-voicing when another voice is picked. Every new part stays hidden until the AI Studio service switches it on. The AI Studio tags, attributes and events are the same, so no portal code changes. Nothing else changes.

## ✨ Features

- **ai-studio** — **Labels and cards on uploaded videos.** After uploading a video, Edit → **Add labels and cards** opens its segments directly, with no edit request. Labels, notes, points cards and name tags can be placed and timed per segment or for the whole video, over the original footage. No credits for this edit. Needs `EDIT_SCREEN_ADDITIONS`.
- **ai-studio** — **Put a label anywhere.** Drag a label to any point on the frame, or move it with the arrow keys; the 9 squares stay as quick picks. Needs `EDIT_ADDITIONS_ANYWHERE`.
- **ai-studio** — **Correct the words in an uploaded video.** Each kept segment has **Words in the video**: read the words, correct or remove them, and undo. Only the changed words are redrawn in the video's own lettering; when the voice says them too, the segment is re-voiced with the corrected words. The price shows before anything is made. Needs `EDIT_TEXT_FIXES`.
- **ai-studio** — **Picking a voice re-voices an uploaded video.** Another voice turns each spoken Keep as-is segment into Re-voice with its own words, priced before the video is made. Never on a free labels-and-cards edit. Needs `EDIT_VOICE_PICK_REVOICES`.
- **ai-studio** — An uploaded video's **Video colour** is read from its own frames, for labels and cards on it.

## 🐛 Fixes

- **ai-studio** — The whole video's labels see a square as soon as a segment's label takes it (before, only after a reload, and the video was then refused).
- **ai-studio** — Going back to the default music is listed as a change in Edit video.
- **ai-studio** — The labels editor no longer says "free"; the price panel shows the price.

## 🏗️ Build / CI / Infra

- Dependency: `@aastrika/ai-elements` `0.13.0` → `0.14.0` (`package.json`). Same four elements, an identical `aastrika-elements.d.ts`, the same file list and still a single bundle file with no extra assets. The bundle grows by about 41 KB (about 1.70 MB, in the lazy AI Studio chunk).

## 📚 Docs / Chore

- Version bump to 6.1.9 and this release note.

## ⚠️ Deploy notes & risk

- **Migration/deploy gotchas touched?**
  - [ ] `outputPath` / `dist/www/en` layout — unchanged.
  - [ ] `ckeditor4-angular` ≥ 5.2.1 — unchanged.
  - [ ] Build flags — unchanged.
- **Config / env / secret changes:** none in the portal. New parts are switched in the **AI Studio service** (`EDIT_SCREEN_ADDITIONS`, `EDIT_ADDITIONS_ANYWHERE`, `EDIT_TEXT_FIXES`, `EDIT_VOICE_PICK_REVOICES`), not here.
- **Backend / API contract dependencies:** each new part stays hidden until the AI Studio service turns it on, so this release is safe with the service now in production. `EDIT_SCREEN_ADDITIONS` is in the tagged backend `backend/v1.12.2`; the other three need a service build from the service's `master` (not yet in a tagged backend release). uiproxy already forwards every `aiStudio/studio/*` path, so **no uiproxy change** is needed.
- **Breaking changes:** none for the portal.
- **Risk:** low. Dependency only, AI Studio screens only.

## ✅ Pre-deploy checklist

- [x] Lint: no portal source changed, so no new lint errors
- [x] `@aastrika/ai-elements` 0.14.0 installs fresh from the npm registry
- [ ] Unit tests and production build: not run before this release (dependency-only change; Jenkins builds the image)
- [ ] Smoke test after deploy: AI Studio → Content Creation opens; upload a video and choose Edit (with the service switches on, Add labels and cards and Words in the video show); Assessment Creation opens
- [ ] Rollback ref confirmed (re-runnable in Jenkins): `release-6.1.8`

## Release & rollback

**Deploy** — this release ships as the **`release-6.1.9`** branch; a human runs the
manual Jenkins job (`Jenkinsfile-sun`) with `github_release_tag = release-6.1.9`.
Pushing the branch only provides the deploy source — it does not deploy on its own.

**Rollback** — re-run the same manual Jenkins job against the previous release ref:

```text
github_release_tag = release-6.1.8
```

(Jenkins → Docker → Helm pipeline, namespace `dev`.)
