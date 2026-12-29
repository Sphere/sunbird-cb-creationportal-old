# Backfill `competencyInfo` on existing self assessments and courses

The portal now records the competency a content tests, with its levels, in `competencyInfo`,
next to `competencies_v1` (which is never changed). New and edited self assessments and courses
get it from the portal. This script adds it to the ones created before.

```jsonc
// Self assessment root: every level with the child that tests it
"competencyInfo": [{ "id": "296", "name": "Conducts Community based events",
  "levels": [{ "level": 1, "name": "गोदभराई/ अन्नप्राशन के दिशानिर्देशों को समझती है", "identifier": "do_1138112961138442241107" }, …] }]
// Self assessment level child: its own level
"competencyInfo": [{ "id": "296", "name": "Conducts Community based events", "levels": [{ "level": 5, "name": "फ़ॉलोअप देखभाल" }] }]
// Course: the levels its competencies_v1 lists, with their official names
"competencyInfo": [{ "id": "296", "name": "Conducts Community based events", "levels": [{ "level": 1, "name": "…" }, { "level": 5, "name": "…" }] }]
```

It is always a list (a course can have more than one competency) and always an **array of
objects**, never a JSON string: knowlg stores it as JSON in the graph and returns an array, and
the search indexer maps an object array as `nested`. `id` is always a string (FRAC has ids such as
`UP-C2`), `level` always a whole number.

Until a self assessment has it, the learner portal takes a level from the child's position, which
is wrong when a level failed to create or a competency's levels do not start at 1. The script
takes each child's level from its name ("Level N : ..."), which every creation path writes and
authors cannot edit. Older, hand-named self assessments read too: "Level 1-...", "level 4-...",
"LEVEL 5- ...", "Level 5 : - ...", "L1 ..." (the portal reads the same forms, see
`project/ws/author/src/lib/utils/competency-levels.ts` -- keep the two patterns in step).

With `--entity`, self assessment children are also renamed to the uniform
`Level N : <official level name>` in the self assessment's language, as the portal names the
children of a new one. Whitespace runs collapse to one space, so every name is one line. Where
FRAC's wording has changed since a course was built, the child still gets the current official
name (decision of 2026-12-17). Course level names always come from the competency service, so
courses need `--entity`.

## What it will and will not do

- **Roots: writes one field.** `competencyInfo` only, through knowlg's
  `PATCH /collection/v4/system/update/<id>`. That updates the node, its draft (`.img`) and the
  published hierarchy learners read -- no new version, no republish, no review.
- **Self assessment children: `competencyInfo`, plus `name` when renamed**, in one
  `PATCH /content/v4/system/update/<child id>`, which updates the child node and its draft. The
  published copy of the course keeps each child's metadata inside its stored hierarchy, which no
  API call can change: **learners see the child's `competencyInfo` and new name after the course
  is next published.** The root's `competencyInfo` -- which child is which level -- reaches them at once.
- **Course children are never written.**
- **`competencies_v1` is never written**, and no other field is touched.
- **Official names only, never a guess.** Names come from the competency service
  (`entity/v1/search`, `levelNumber`/`levelName`), read only. A self assessment child keeps its
  name (listed in `renameKept`), and a course is skipped, when:
  - the competency id is not in the service (`COMPETENCY_NOT_FOUND`);
  - the id now names a different competency (`COMPETENCY_NAME_MISMATCH`). FRAC re-keyed some
    old ids, so the competency name on the content must match the service's name (any name
    field, in English or Hindi; case and spacing ignored);
  - the competency has no name for that level (`NO_OFFICIAL_LEVEL_NAME`);
  - (children only) the child has an unpublished edit whose name differs from the published one
    (`CHILD_DRAFT_PENDING`). Its `competencyInfo` is still written; its name is not.
- **Never overwrites a different value.** A root or child whose `competencyInfo` already names
  other competencies, levels or children is skipped (`EXISTING_INFO_DIFFERS`,
  `EXISTING_CHILD_INFO_DIFFERS`, `EXISTING_INFO_UNREADABLE`). One with the right levels but old
  level names is refreshed (`INFO_NAMES_UPDATED`).
- **Never creates, deletes or reorders content.**
- **Never guesses a level.** A self assessment is skipped, for a person to look at, when it names
  no competency, a child has no level in its name, two children claim the same level, a child has
  children, the published version and the draft put a child at different levels or are different
  competencies, or it is Retired, Failed or mid-publish. A course is skipped when its draft and
  published `competencies_v1` list different competencies or levels. The competency's _name_ may
  differ between the two (a language switch not yet published): the draft's name is used, which
  the next publish carries over.
- **One opt-in inference.** With `--infer-one`, when exactly one child has no level in its
  name (seen on stage: "Diagnostic Testing" between "Level 1 : ..." and "Level 3 : ..."), it
  gets the one missing level, and only when its position agrees. Reported as `*_INFERRED`.
- **Bare official level names (opt-in).** With `--match-official` (needs `--entity`), a child
  whose name has no level but is exactly an official level name of the verified competency gets
  that level, when every such child matches a _different_ level at its own position. Reported as
  `*_BY_NAME` (column `byName`).
- **Checks the search index first (read only).** Before any write, `--apply` reads the
  `compositesearch` mapping and stops if `competencyInfo` is already mapped as anything but an
  object (an existing text mapping would make every write fail to index, and a failed index
  event has stopped the whole indexer job before), or if the index has no room left for the two
  nested fields the dynamic template adds. The dry run reports the same check.
- **Dry run first, always.** Without `--apply` nothing is written. `--apply` only writes the
  rows of a reviewed dry-run plan, asks you to type `APPLY`, re-reads every row just before
  writing it and skips any that changed since the dry run.
- **Backs up, reads back, stops.** Every read of a row is saved before its writes. Children are
  written first, then the root. If any write fails, the children already written in that row are
  put back, so a row is never left half done. Afterwards it reads back and checks:
  - the root's `competencyInfo` is exactly the planned value, in the draft and the published copy;
  - every written child, read on its own (draft and node), has exactly its planned
    `competencyInfo` and name, and its other fields are unchanged;
  - the children of the root and its other fields (`competencies_v1` included) are unchanged.

  The first row that is not exactly right stops the run.

- **Safe to re-run.** Rows already done come back `ALREADY_OK`.
- **Can be undone.** `--rollback <apply folder>` puts back each written child's old name and
  `competencyInfo`, and each root's earlier `competencyInfo` (an empty list where there was none
  -- every reader treats that as "none").

Everything runs on your machine; run folders (logs, reports, backups) are written under
`scripts/competency-info/runs/`, which git ignores. Nothing is written to any server except
those fields.

## Run it on stage

Needs Node 18+ on your machine, and tunnels through the stage bastion to knowlg, OpenSearch and
the competency service. Run while nobody is editing these courses: the write moves a content's
versionKey, so an editor left open on one would need a reload before saving.

1. **Tunnels** (terminal 1, leave running): knowlg on `localhost:19000`, OpenSearch on
   `localhost:19200`, the competency service (`frac-etl-service`) on `localhost:19300`.

   ```bash
   # OPENSEARCH_HOST and BASTION: the stage OpenSearch address and bastion login (ask DevOps)
   ssh -L 19000:localhost:19000 -L 19200:$OPENSEARCH_HOST:9200 -L 19300:localhost:19300 $BASTION
   # then, on the bastion, with the stage cluster's kubeconfig:
   kubectl -n sunbird port-forward svc/knowlg-service 19000:9000 &
   kubectl -n sunbird port-forward svc/frac-etl-service 19300:$(kubectl -n sunbird get svc frac-etl-service -o jsonpath='{.spec.ports[0].port}')
   ```

2. **Dry run** (terminal 2, from the repo root):

   ```bash
   node scripts/competency-info/backfill-competency-info.mjs \
     --knowlg http://localhost:19000 --es http://localhost:19200 \
     --entity http://localhost:19300 --match-official --infer-one
   ```

   `--kind self-assessment` or `--kind course` limits the run to one kind. Leave out `--entity`
   to skip renames (courses are then skipped too); leave out `--match-official` or `--infer-one`
   to skip those rows. The choices are recorded in `plan.json`, so the apply run decides exactly
   as the dry run did, and it refuses to run if they are not given the same way.

   It prints the run folder. Open its `summary.md` and `report.csv`:

   | action       | meaning                                                                                               |
   | ------------ | ----------------------------------------------------------------------------------------------------- |
   | `UPDATE`     | will be written on apply; `plannedInfo` is exactly the root value, `childWrites` exactly each child's |
   | `ALREADY_OK` | already right, left alone                                                                             |
   | `SKIP`       | not safe to do automatically -- the `reason` and `detail` say why                                     |
   | `ERROR`      | could not be read (deleted, or a failed request)                                                      |

   Also check `summary.md`'s search index line, and in `report.csv`:
   - `positionMismatch`: learners have so far been recorded at the wrong level on these;
   - `gaps`: a level is missing;
   - `inferred` / `byName`: levels not read from a "Level N" name, so check them;
   - `renameKept`: children that keep their name, and why.

3. **Is the list complete?** The search index can miss content. Compare the counts in the dry
   run with a count from the graph. Any ids the graph has and the index does not go in a file,
   one per line, and the dry run is repeated with `--ids-file <file>` added (`.img` ids are fine).

   ```groovy
   g.V().has('IL_FUNC_OBJECT_TYPE', within('Collection', 'Content')).has('competency', within(true, 'true')).values('IL_UNIQUE_ID')
   g.V().has('IL_FUNC_OBJECT_TYPE', 'Collection').has('primaryCategory', 'Course').has('competencies_v1').values('IL_UNIQUE_ID')
   ```

4. **Canary**: apply one self assessment and one course, and check them in the portal and the
   learner app.

   ```bash
   node scripts/competency-info/backfill-competency-info.mjs \
     --knowlg http://localhost:19000 --es http://localhost:19200 --entity http://localhost:19300 \
     --match-official --infer-one --apply --plan <dry-run folder> --only <one id>,<another id>
   ```

5. **Apply the rest** (rows already done come back `CHANGED_SINCE_DRY_RUN`, since they are no
   longer `UPDATE` -- expected for the canary):

   ```bash
   node scripts/competency-info/backfill-competency-info.mjs \
     --knowlg http://localhost:19000 --es http://localhost:19200 --entity http://localhost:19300 \
     --match-official --infer-one --apply --plan <dry-run folder>
   ```

6. **Confirm**: run the dry run again. Every row that was `UPDATE` should now be `ALREADY_OK`.

If a row stops the run, its `before`/`after` backups and `run.log` in the apply folder show
exactly what was read and written. Undo with:

```bash
node scripts/competency-info/backfill-competency-info.mjs \
  --knowlg http://localhost:19000 --rollback <apply folder>
```

## Notes

- If knowlg has `collection.cache.enable=true`, the published hierarchy is served from Redis and
  the system update does not clear it, so the read-back would see the old value and stop the
  run. It defaults to false; check before running if the read-back fails on the published copy.
- `competencyInfo` must never be added to the indexer's or sync-tool's `string.only.fields`, nor
  to knowlg's `graph.string_only_fields`: it is an array of objects everywhere.
- On prod this is a DevOps run: hand them this folder and a reviewed dry-run report.
- Tests for the decision rules: `node --test scripts/competency-info/`.
