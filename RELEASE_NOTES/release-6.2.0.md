# Release 6.2.0 — 2026-12-29

|                              |                                              |
| ---------------------------- | -------------------------------------------- |
| **Build branch deployed**    | `release-6.2.0` (Jenkins deploy source)      |
| **Tag**                      | `v6.2.0` (immutable marker + GitHub Release) |
| **Baseline (previous prod)** | `v6.1.9`                                     |
| **Commits**                  | `16` (non-merge), plus this note             |
| **Author**                   | Likhith Thammegowda                          |

## Summary

Authors can now add **HTML** learning resources, and the package is checked in the browser before upload. Self assessments record which resource tests which competency level, and both self assessments and courses store the competency they test (`competencyInfo`). Reviewers and publishers get a view-only builder. The publishing dialog follows each resource to Live and updates by itself. Every file upload shows its progress, and the builder previews PDF, audio, video and HTML files. Popups, loaders and messages now share one design. Self assessments no longer appear under Manage Courses, and the certificate designer stops placing fields on top of each other. A large amount of verified-unused code is removed.

## ✨ Features

- **author (HTML format)** — **HTML** is offered in Add resource, after SCORM. A zip with `index.html` at the top is uploaded as an HTML package (`da43b0f0`).
- **author (HTML package check)** — Before uploading, the builder reads the zip and blocks what cannot work: no `index.html` at the top, an empty zip, a SCORM package, Flash, or unsafe paths. It warns, with the fix, about no progress reporting, no resume state, missing or wrongly-cased linked files, and links to other sites. The author can still upload after a warning (`40e17319`).
- **viewer (HTML debug)** — The preview's Debug dialog lists every progress report from an HTML package, with its %, the change from the last report and where the learner was, plus counts per event type (`8cee4e3b`).
- **self assessment (level map)** — The self assessment stores which child resource tests which competency level (`competencyLevels`). The learner app used to work this out from the child's position, which is wrong when a level failed to create or the levels do not start at 1. A level that fails to create is now reported instead of hanging. Changing the competency or language matches children by level number and creates missing levels without deleting any (`e07889c0`).
- **self assessment / course (competencyInfo)** — Self assessments and courses also save `competencyInfo`: the competency and the levels they test. `competencies_v1` is unchanged (`de6ff88c`).
- **review (view only)** — Only the creator edits a course, and only while it is Draft or Live. Reviewers and publishers see the course builder, self assessment builder, Course Details and Settings read-only. Opening a course to review it no longer writes to it (`9a87bb11`).
- **publish dialog** — After Publish Resources, the dialog follows each resource to Live, shows progress, and turns on Publish when all are ready. It checks again every 5 seconds, shows when it last checked, and Refresh works at any time. A failed resource gets a retry instead of closing the dialog (`9a87bb11`, `06ea01bf`).
- **builder (file preview)** — One uploaded-file card for every format, with a preview: PDF pages, audio, video and HTML; SCORM opens in the course player. A new resource takes its file's name when it still has the placeholder name (`a2a2f336`, `432da4a6`).
- **upload progress** — Every file upload shows a percentage, the file name and "12.4 MB of 48 MB", then "Processing the file" (`87c94ec0`).
- **dialogs and messages** — One dialog design for every popup, with an action-named main button; delete, draft, restore and unpublish say exactly what will happen. One snackbar design, with a message for every event (`93f47ffc`, `87c94ec0`).
- **loading** — One loading system: shimmer placeholders for content, one loading card for actions, step cards for multi-step jobs (`83ffe2b8`, `de6ff88c`).
- **forms** — Native inputs and one dropdown style across the authoring forms; one menu style (`de6ff88c`).

## 🐛 Fixes

- **Manage Courses** — Self assessments no longer appear under All Courses, Courses with certificate or Courses without certificate; they stay under Self Assessment (`794b3070`).
- **publish wording** — Publishing a self assessment now says "self assessment", not "course" ("The self assessment is live") (`794b3070`).
- **certificate designer** — A new field goes on the first free blank line of the design, so Recipient name and Course name no longer land on top of each other. The "may not fit" warning under the certificate is no longer cut off. The ready-made design pictures stay inside their card (`794b3070`).
- **publish dialog Refresh** — Refresh did nothing; the dialog now redraws after every check (`06ea01bf`).
- **question builder** — No longer opens blank (`8e59095e`).
- **save** — Save no longer runs twice. Save with nothing changed says "Up to date" instead of looping until the page failed. Course Details no longer reports success when the save failed (`8e59095e`, `87c94ec0`).
- **upload** — One loading card covers the whole upload and save. Failures are logged, and a video that cannot be previewed no longer breaks the upload (`8e59095e`, `794b3070`).
- **PDF preview** — PDF pages now render in the builder, with a compact page bar and the uploaded file name (`432da4a6`).
- **builder** — Long resource names wrap instead of making the editor scroll sideways (`794b3070`).
- **header** — One logo size and one 80px header for the dashboard, editor and player (`8e59095e`).
- **quiz** — The Show Correct Answer Popup setting is saved with the name; it was lost before (`a2a2f336`).

## 🏗️ Build / CI / Infra

- **Docker** — Dependencies are installed in their own cached layer before the source copy, so a code-only change skips the install. The duplicate brotli pass is removed; `npm run build` already writes the compressed files (`87c94ec0`).

## 📚 Docs / Chore

- Removed verified-unused code: the old author TOC, picker, dashboard, notifications, search, profile, signup, FAQ, `/page` routes, the discussion forum widgets and several unused players, widgets and services (`8e59095e`). Course creation still calls create-forum.
- Sonar fixes on new code: no backtracking regular expressions, smaller helpers, no always-true conditions (`d413cce3`).
- Test updates (`30714c7d`).

## ⚠️ Deploy notes & risk

- **Migration/deploy gotchas touched?**
  - [ ] `outputPath` / `dist/www/en` layout — unchanged.
  - [ ] `ckeditor4-angular` ≥ 5.2.1 — unchanged.
  - [ ] Build flags — unchanged.
  - [x] `Dockerfile`, `Dockerfile.dev`, `Dockerfile.preprod` — install layer reordered; the image is built the same way (`npm run build`).
- **Config / env / secret changes:** none in the portal.
- **Backend / API contract dependencies:**
  - **HTML format (shipping on).** For HTML resources to publish and count for learners in production:
    - the knowlg-publish job's `content.mimeType` must include `application/vnd.ekstep.html-archive`, or the publish is silently dropped;
    - the Kong `uploadAsset` service's `request-size-limiting` must allow the package size (10 MB by default; stage is 250 MB);
    - the learner app (eagle-fusion) does not yet record progress from an HTML package, so a course using one cannot be completed until it does.
  - **competencyInfo** is written as a list of objects. Production search indexes it as text, which is fine: the portal never filters on it. Stage indexes it as `nested`.
  - **competencyLevels** is written as a JSON string. The learner app still takes a level from the child's position until eagle-fusion reads this field; existing self assessments need the backfill (`scripts/self-assessment-levels`) run by DevOps.
- **Breaking changes:** none for learners. Reviewers and publishers can no longer edit a course they are reviewing (view only).
- **Risk:** medium. Large UI change across the authoring screens and a large removal of unused code; promoted to stage before release.

## ✅ Pre-deploy checklist

- [x] `npm run lint`: 0 errors
- [x] Unit tests: 397 suites, 8,642 tests pass; coverage 96.26% statements, 86.85% branches, 93.77% functions, 96.35% lines
- [x] Production build passes (`dist/www/en`)
- [x] Merged to stage (PR #251) for testing
- [ ] Smoke test after deploy: log in, open a course, add a PDF and a video resource, save, send for review, open the publish dialog, open Manage Courses and Self Assessment
- [ ] Rollback ref confirmed (re-runnable in Jenkins): `release-6.1.9`

## Release & rollback

**Deploy** — this release ships as the **`release-6.2.0`** branch; a human runs the
manual Jenkins job (`Jenkinsfile-sun`) with `github_release_tag = release-6.2.0`.
Pushing the branch only provides the deploy source — it does not deploy on its own.

**Rollback** — re-run the same manual Jenkins job against the previous release ref:

```text
github_release_tag = release-6.1.9
```

(Jenkins → Docker → Helm pipeline, namespace `dev`.)
