# Release 6.2.1 — 2026-12-29

|                              |                                              |
| ---------------------------- | -------------------------------------------- |
| **Build branch deployed**    | `release-6.2.1` (Jenkins deploy source)      |
| **Tag**                      | `v6.2.1` (immutable marker + GitHub Release) |
| **Baseline (previous prod)** | `v6.2.0`                                     |
| **Commits**                  | `1` (non-merge), plus this note              |
| **Author**                   | Likhith Thammegowda                          |

## Summary

Hotfix for the Course Builder. After a video resource was saved, the next resource added (PDF, audio, SCORM, HTML or link) showed the previous video as its own uploaded file, with a "Remove file" button and no way to upload. A new resource now always starts with no file. Resources named after a copy of a stored file no longer carry the long storage prefix in their name.

## 🐛 Fixes

- **course builder (new resource)** — A new resource of any format starts with no file. The previous resource's video link, in-video questions, video length and preview were kept on screen after a save, so the uploaded-file card appeared for the new resource. Nothing wrong was saved; it was screen state only. The previous resource's unsaved files are left alone.
- **course builder (resource name)** — A resource named from an uploaded copy of a stored file (`do_<id>_<time>_<name>`) drops that prefix, as the uploaded-file card already did ("do 2146… 1793683374646 module13… copy" becomes "module13… copy").

## ⚠️ Deploy notes & risk

- **Migration/deploy gotchas touched?**
  - [ ] `outputPath` / `dist/www/en` layout — unchanged.
  - [ ] `ckeditor4-angular` ≥ 5.2.1 — unchanged.
  - [ ] Build flags — unchanged.
- **Config / env / secret changes:** none.
- **Backend / API contract dependencies:** none. The 6.2.0 notes on HTML resources still apply.
- **Breaking changes:** none.
- **Risk:** low. Course Builder screen state only.

## ✅ Pre-deploy checklist

- [x] `npm run lint`: 0 errors
- [x] Unit tests: 397 suites, 8,650 tests pass; coverage 96.27% statements, 86.85% branches, 93.77% functions, 96.35% lines
- [x] Production build passes (`dist/www/en`)
- [ ] Smoke test after deploy: add a video resource and save it, then Add Resource → PDF: the upload area shows, not a "Remove file" card
- [ ] Rollback ref confirmed (re-runnable in Jenkins): `release-6.2.0`

## Release & rollback

**Deploy** — this release ships as the **`release-6.2.1`** branch; a human runs the
manual Jenkins job (`Jenkinsfile-sun`) with `github_release_tag = release-6.2.1`.
Pushing the branch only provides the deploy source — it does not deploy on its own.

**Rollback** — re-run the same manual Jenkins job against the previous release ref:

```text
github_release_tag = release-6.2.0
```

(Jenkins → Docker → Helm pipeline, namespace `dev`.)
