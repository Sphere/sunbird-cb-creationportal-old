# Backfill `competencyLevels` on existing self assessments

The portal now records which child of a self assessment is which competency level, in the
root field `competencyLevels` (`[{ level, name, identifier }]`, sent as a JSON string). New and
edited self assessments get it from the portal. This script adds it to the ones created before.

Until a self assessment has the field, the learner portal takes a level from the child's
position, which is wrong when a level failed to create or a competency's levels do not start
at 1. The script takes each child's level from its name ("Level N : ..."), which every creation
path writes and authors cannot edit. Older, hand-named self assessments read too: "Level 1-...",
"level 4-...", "LEVEL 5- ...", "Level 5 : - ...", "L1 ..." (the portal reads the same forms, see
`project/ws/author/src/lib/utils/competency-levels.ts` -- keep the two patterns in step).

With `--entity`, it also makes the children's names uniform: each level child is renamed to
`Level N : <official level name>`, the competency's level name in the self assessment's
language, exactly as the portal names the children of a new self assessment. Some official level
names contain line breaks (a few are whole paragraphs); both the script and the portal collapse
whitespace runs to one space, so every name is one line. Where FRAC's wording has changed since a
course was built, the child still gets the current official name (decision of 2026-12-17).

## What it will and will not do

- **Root: writes one field.** `competencyLevels` only, through knowlg's
  `PATCH /collection/v4/system/update/<id>`. That updates the node, its draft (`.img`) and the
  published hierarchy learners read -- no new version, no republish, no review.
- **Children (only with `--entity`): writes one field.** `name` only, through
  `PATCH /content/v4/system/update/<child id>`, which updates the child node and its draft.
  Authors see the new names at once. The published copy of the course keeps each child's name
  inside its stored hierarchy, which no API call can change: **learners see the new names after
  the course is next published.** Their levels are right straight away, through the root map.
- **Official names only, never a guess.** Names come from the competency service
  (`entity/v1/search`, `levelNumber`/`levelName`). A child keeps its name, and is listed in
  `renameKept`, when:
  - the root has no single competency (`NO_COMPETENCY_ON_ROOT`), or the competency id is not
    in the service (`COMPETENCY_NOT_FOUND`);
  - the id now names a different competency (`COMPETENCY_NAME_MISMATCH`). FRAC re-keyed some
    old ids, so the competency name on the root must match the service's name (any name field,
    e.g. `lang-hi-name`; case and spacing ignored);
  - the competency has no name for that level (`NO_OFFICIAL_LEVEL_NAME`);
  - the child has an unpublished edit whose name differs from the published one
    (`CHILD_DRAFT_PENDING`). The rename writes the draft too, so that edit would be lost.
- **Never creates, deletes or reorders content**, and never touches any other field.
- **Never guesses a level.** A self assessment is skipped, for a person to look at, when a
  child has no level in its name, two children claim the same level, a child has children, the
  published version and the draft put a child at different levels, it already holds a map with
  _different levels_, or it is Retired, Failed or mid-publish. A stored map whose levels are
  right but whose level names are old is refreshed (`MAP_NAMES_UPDATED`).
- **One opt-in inference.** With `--infer-one`, when exactly one child has no level in its
  name (seen on stage: "Diagnostic Testing" between "Level 1 : ..." and "Level 3 : ..."), it
  gets the one missing level, and only when its position agrees. These rows are reported as
  `*_INFERRED` with the child named in `detail` and `inferred`: check each one.
- **Bare official level names (opt-in).** With `--match-official` (needs `--entity`), a child
  whose name has no level but is exactly an official level name of the verified competency
  (case and spacing ignored) gets that level, when every such child matches a _different_ level
  at its own position. Seen on stage: older courses whose children were named with the level
  text only, e.g. "Understands health of males and females and initial assessment protocols".
  They are renamed to `Level N : <name>` like the rest and reported as `*_BY_NAME` (column
  `byName`).
- **Dry run first, always.** Without `--apply` nothing is written. `--apply` only writes the
  rows of a reviewed dry-run plan, asks you to type `APPLY`, re-reads every row just before
  writing it and skips any that changed since the dry run.
- **Backs up, reads back, stops.** Both reads of every row are saved before its writes. The
  children are renamed first, then the map is written. If any write fails, the names already
  changed in that row are put back, so a row is never left half done. After the writes, the
  script reads back and checks:
  - the map is exactly the planned one;
  - in edit mode, the renamed children have their new names and nothing else changed;
  - the published copy is unchanged;
  - the other root fields are unchanged.

  The first row that is not exactly right stops the run.

- **Safe to re-run.** Rows already done come back `ALREADY_OK`.
- **Can be undone.** `--rollback <apply folder>` puts back each renamed child's old name, and
  restores the map each row held before (an empty list where there was nothing -- every reader
  treats that as "no map").

Everything runs on your machine; run folders (logs, reports, backups) are written under
`scripts/self-assessment-levels/runs/`, which git ignores. Nothing is written to any server
except the one field.

## Run it on stage

Needs Node 18+ on your machine, and tunnels through the stage bastion to
knowlg and to OpenSearch. Run while nobody is editing self assessments: the write moves a
self assessment's versionKey, so an editor left open on one would need a reload before saving.

1. **Tunnels** (terminal 1, leave running): knowlg on `localhost:19000`, OpenSearch on
   `localhost:19200`, and, for the renames, the competency service (`frac-etl-service`) on
   `localhost:19300`.

   ```bash
   # OPENSEARCH_HOST and BASTION: the stage OpenSearch address and bastion login (ask DevOps)
   ssh -L 19000:localhost:19000 -L 19200:$OPENSEARCH_HOST:9200 -L 19300:localhost:19300 $BASTION
   # then, on the bastion, with the stage cluster's kubeconfig:
   kubectl -n sunbird port-forward svc/knowlg-service 19000:9000 &
   kubectl -n sunbird port-forward svc/frac-etl-service 19300:$(kubectl -n sunbird get svc frac-etl-service -o jsonpath='{.spec.ports[0].port}')
   ```

2. **Dry run** (terminal 2, from the repo root):

   ```bash
   node scripts/self-assessment-levels/backfill-competency-levels.mjs \
     --knowlg http://localhost:19000 --es http://localhost:19200 \
     --entity http://localhost:19300 --match-official --infer-one
   ```

   Leave out `--entity` to write the map only, without renaming; leave out `--match-official` or
   `--infer-one` to skip those rows. Both choices are recorded in `plan.json`, so the apply run decides
   exactly as the dry run did, and it refuses to run if `--entity` is not given the same way.

   It prints the run folder. Open its `summary.md` and `report.csv`:

   | action       | meaning                                                                                                       |
   | ------------ | ------------------------------------------------------------------------------------------------------------- |
   | `UPDATE`     | will be written on apply; `plannedMap` is exactly the map, `renames` exactly the child names (`from` -> `to`) |
   | `ALREADY_OK` | already right, left alone                                                                                     |
   | `SKIP`       | not safe to do automatically -- the `reason` and `detail` say why                                             |
   | `ERROR`      | could not be read (deleted, retired, or a failed request)                                                     |

   Also check:
   - `positionMismatch`: learners have so far been recorded at the wrong level on these;
   - `gaps`: a level is missing;
   - `inferred`: one level was inferred, so check it;
   - `renameKept`: children that keep their name, and why.

   A row whose competency service lookup failed is `ERROR ENTITY_READ_FAILED` and is not
   written. Re-run once the service answers.

3. **Is the list complete?** The search index can miss content. Compare the number of self
   assessments in the dry run with a count from the graph. Any ids the graph has and the
   index does not go in a file, one per line, and the dry run is repeated with
   `--ids-file <file>` added (`.img` ids are fine, the script folds them into their root). Every id is checked against knowlg either way, so an id that is
   not a self assessment just shows as `SKIP NOT_SELF_ASSESSMENT`.

   ```groovy
   g.V().has('IL_FUNC_OBJECT_TYPE', within('Collection', 'Content')).has('competency', within(true, 'true')).values('IL_UNIQUE_ID')
   ```

4. **Canary**: apply one row and check it in the portal and the learner app.

   ```bash
   node scripts/self-assessment-levels/backfill-competency-levels.mjs \
     --knowlg http://localhost:19000 --entity http://localhost:19300 \
     --apply --plan <dry-run folder> --only <one id from the plan>
   ```

5. **Apply the rest** (rows already done are re-checked and come back `CHANGED_SINCE_DRY_RUN`,
   since they are no longer `UPDATE` -- that is expected for the canary):

   ```bash
   node scripts/self-assessment-levels/backfill-competency-levels.mjs \
     --knowlg http://localhost:19000 --entity http://localhost:19300 \
     --apply --plan <dry-run folder>
   ```

6. **Confirm**: run the dry run again. Every row that was `UPDATE` should now be `ALREADY_OK`.

If a row stops the run, its `before`/`after` backups and `run.log` in the apply folder show
exactly what was read and written. Undo with:

```bash
node scripts/self-assessment-levels/backfill-competency-levels.mjs \
  --knowlg http://localhost:19000 --rollback <apply folder>
```

## Notes

- If knowlg has `collection.cache.enable=true`, the published hierarchy is served from Redis and
  the system update does not clear it, so the read-back would see the old value and stop the
  run. It defaults to false; check before running if the read-back fails on the live version.
- Renamed children show their new names to learners after the course's next publish. The
  levels are right before that, through the root map.
- On prod this is a DevOps run: hand them this folder and a reviewed dry-run report.
- Tests for the decision rules: `node --test scripts/self-assessment-levels/`.
