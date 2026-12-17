#!/usr/bin/env node
/**
 * Backfill `competencyLevels` -- which child is which competency level -- onto self
 * assessments created before the portal wrote it. See README.md in this folder for the
 * runbook; the decision rules are in lib.mjs.
 *
 * Safe by construction:
 *  - Dry run is the default. Nothing is written without --apply, and --apply only writes the
 *    rows of a reviewed dry-run plan (--plan), after typing APPLY.
 *  - Every row is re-read and re-decided just before its write; anything that changed since
 *    the dry run is skipped, not written.
 *  - On the root it writes one field, competencyLevels; with --entity, on level children one
 *    field, name ("Level N : <official level name>"). Both through knowlg's system update (no
 *    new version, no republish). It backs up both reads first, puts back a row's renames if any
 *    of its writes fails, reads back afterwards and stops at the first row whose read-back is
 *    not exactly right.
 *  - It never creates, deletes or reorders content, never overwrites a map with different
 *    levels, and never renames a child with an unpublished name change or without an official
 *    name for its level.
 *
 *   node scripts/self-assessment-levels/backfill-competency-levels.mjs --knowlg <url> --es <url> [--entity <url>] [--infer-one]
 *   node scripts/self-assessment-levels/backfill-competency-levels.mjs --knowlg <url> --apply --plan <dry-run folder>
 *   node scripts/self-assessment-levels/backfill-competency-levels.mjs --knowlg <url> --rollback <apply folder>
 *
 * Options:
 *   --knowlg <url>         knowlg base URL (port-forward to knowlg-service:9000, e.g. http://localhost:19000)
 *   --es <url>             OpenSearch base URL, to find self assessments in the compositesearch index
 *   --es-index <name>      default compositesearch
 *   --ids-file <path>      extra ids, one per line (# comments allowed) -- e.g. from a graph query
 *   --only <id,id>         limit the run to these ids (canary)
 *   --limit <n>            limit the run to the first n ids
 *   --apply                write; needs --plan
 *   --plan <folder|file>   the dry-run folder (or its plan.json) to apply
 *   --rollback <folder>    restore the competencyLevels each row of an apply run held before
 *   --continue-on-error    keep going after a failed write or read-back (default: stop)
 *   --delay-ms <n>         pause between rows, default 300
 *   --out <folder>         where run folders go, default scripts/self-assessment-levels/runs
 *   --entity <url>         the competency (FRAC entity) service, e.g. a port-forward of frac-etl-service.
 *                          With it, level children are also renamed to "Level N : <official level
 *                          name>" in the self assessment's language, as the portal names them. The
 *                          rename reaches the child nodes (what authors see); the published copy
 *                          shows the new names after the next publish. Recorded in plan.json.
 *   --entity-path <path>   search path on that service, default /v1/entity/search
 *   --match-official       needs --entity: a child whose name is exactly an official level name of
 *                          the verified competency, without "Level N", gets that level -- only when
 *                          every such child matches a different level at its own position. Rows are
 *                          reported as *_BY_NAME; recorded in plan.json
 *   --infer-one            dry run only: when exactly one child has no level in its name, give it the
 *                          one missing level if its position agrees (recorded in plan.json, so the
 *                          apply run decides the same way; the rows are reported as *_INFERRED)
 *   --yes                  skip the APPLY prompt (for a scripted re-run of a reviewed plan)
 */

import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'
import {
  assess,
  childRenameBody,
  competencyOf,
  normaliseIds,
  officialLevelNames,
  parseStoredLevels,
  sameLevels,
  sameRenames,
  systemUpdateBody,
  toCsv,
  verifyAfterWrite,
} from './lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((a, i, all) =>
    a.startsWith('--') ? [[a.slice(2), all[i + 1] === undefined || all[i + 1].startsWith('--') ? true : all[i + 1]]] : [],
  ),
)

const KNOWLG = typeof args.knowlg === 'string' ? args.knowlg.replace(/\/$/, '') : ''
const ES = typeof args.es === 'string' ? args.es.replace(/\/$/, '') : ''
const ES_INDEX = typeof args['es-index'] === 'string' ? args['es-index'] : 'compositesearch'
const APPLY = Boolean(args.apply)
const ROLLBACK = typeof args.rollback === 'string' ? resolve(args.rollback) : ''
const DELAY_MS = Number(args['delay-ms'] ?? 300)
const CONTINUE_ON_ERROR = Boolean(args['continue-on-error'])
const INFER_ONE = Boolean(args['infer-one'])
const MATCH_OFFICIAL = Boolean(args['match-official'])
const ENTITY = typeof args.entity === 'string' ? args.entity.replace(/\/$/, '') : ''
const ENTITY_PATH = typeof args['entity-path'] === 'string' ? args['entity-path'] : '/v1/entity/search'
const OUT_ROOT = resolve(typeof args.out === 'string' ? args.out : join(HERE, 'runs'))

if (!KNOWLG || (APPLY && ROLLBACK) || (APPLY && typeof args.plan !== 'string')) {
  console.error(
    'usage: --knowlg <url> [--es <url>] [--ids-file <path>] [--only <ids>] [--limit <n>]\n' +
      '       --knowlg <url> --apply --plan <dry-run folder>\n' +
      '       --knowlg <url> --rollback <apply folder>',
  )
  process.exit(2)
}
if (MATCH_OFFICIAL && !ENTITY) {
  console.error('--match-official needs --entity (the official level names come from the competency service)')
  process.exit(2)
}
if (Number(process.versions.node.split('.')[0]) < 18) {
  console.error('Node 18 or later is needed (built-in fetch).')
  process.exit(2)
}

const MODE = ROLLBACK ? 'rollback' : APPLY ? 'apply' : 'dry-run'
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const RUN_DIR = join(OUT_ROOT, `${stamp}-${MODE}`)
const BACKUP_DIR = join(RUN_DIR, 'backups')
mkdirSync(BACKUP_DIR, { recursive: true })
const LOG_FILE = join(RUN_DIR, 'run.log')

function log(message, data) {
  const line = `${new Date().toISOString()} ${message}${data === undefined ? '' : ` ${JSON.stringify(data)}`}`
  appendFileSync(LOG_FILE, `${line}\n`)
  console.log(line)
}

const sleep = ms => new Promise(done => setTimeout(done, ms))

/** fetch with a timeout and retries on network errors and 5xx (every call here is idempotent). */
async function http(method, url, body, { retries = 2, okStatuses = [] } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(body?.headers || {}) },
        body: body?.json === undefined ? undefined : JSON.stringify(body.json),
        signal: AbortSignal.timeout(60000),
      })
      const text = await response.text()
      let json
      try {
        json = text ? JSON.parse(text) : undefined
      } catch {
        json = undefined
      }
      log(`${method} ${url} -> ${response.status}`)
      if (response.status >= 500 && attempt < retries && !okStatuses.includes(response.status)) {
        await sleep(2000 * (attempt + 1))
        continue
      }
      return { status: response.status, json, text }
    } catch (error) {
      log(`${method} ${url} -> network error`, { error: String(error) })
      if (attempt < retries) {
        await sleep(2000 * (attempt + 1))
        continue
      }
      return { status: 0, json: undefined, text: String(error) }
    }
  }
}

const notFound = response => response.status === 404 || response.json?.responseCode === 'RESOURCE_NOT_FOUND'
const describeError = response => response.json?.params?.errmsg || response.json?.params?.err || response.text?.slice(0, 300) || `HTTP ${response.status}`

/** Edit-mode and published hierarchy of one root. */
async function readBoth(id) {
  const editResponse = await http('GET', `${KNOWLG}/content/v3/hierarchy/${encodeURIComponent(id)}?mode=edit`)
  let edit = null
  let editError = null
  if (editResponse.status === 200 && editResponse.json?.result?.content) {
    edit = editResponse.json.result.content
  } else if (notFound(editResponse)) {
    editError = 'NOT_FOUND (deleted or retired)'
  } else {
    editError = `edit read failed: ${describeError(editResponse)}`
  }

  const liveResponse = await http('GET', `${KNOWLG}/content/v3/hierarchy/${encodeURIComponent(id)}`)
  let live = null
  let liveError = null
  if (liveResponse.status === 200 && liveResponse.json?.result?.content) {
    live = liveResponse.json.result.content
  } else if (!notFound(liveResponse)) {
    liveError = `live read failed: ${describeError(liveResponse)}`
  }
  return { edit, live, editError, liveError }
}

const competencyLists = new Map()

/** The whole competency list in one language, as the portal loads it (getAllEntities). Read-only. */
async function competencyList(language) {
  if (!competencyLists.has(language)) {
    const response = await http('POST', `${ENTITY}${ENTITY_PATH}`, {
      json: { entityType: 'Competency', language, query: '', strict: 'false', field: ['code', 'name', 'levels'] },
    })
    const entities = response.json?.result?.entity
    competencyLists.set(
      language,
      response.status === 200 && Array.isArray(entities) && entities.length > 0
        ? { entities }
        : { entityError: `competency list (${language}): ${response.status === 200 ? 'empty' : describeError(response)}` },
    )
    if (competencyLists.get(language).entities) {
      log(`competency list (${language}): ${entities.length} competencies`)
    }
  }
  return competencyLists.get(language)
}

/**
 * The options assess needs to plan renames: the official level names of the self assessment's
 * competency, in its language. The competency service is only read, once per language.
 */
async function renameOptions(read) {
  const root = read.edit
  if (!ENTITY || !root) {
    return {}
  }
  const competency = competencyOf(root)
  if (!competency) {
    return { rename: true, official: null, officialReason: 'NO_COMPETENCY_ON_ROOT' }
  }
  const language = typeof root.lang === 'string' && root.lang ? root.lang : 'en'
  const own = await competencyList(language)
  if (own.entityError) {
    return { rename: true, entityError: own.entityError }
  }
  const others = []
  for (const other of ['en', 'hi'].filter(code => code !== language)) {
    const list = await competencyList(other)
    if (list.entityError) {
      return { rename: true, entityError: list.entityError }
    }
    others.push(list.entities)
  }
  const { official, reason } = officialLevelNames(own.entities, competency, others)
  return { rename: true, official: official ?? null, officialReason: reason }
}

async function renameChild(identifier, name, channel) {
  return http('PATCH', `${KNOWLG}/content/v4/system/update/${encodeURIComponent(identifier)}`, {
    json: childRenameBody(name),
    headers: channel ? { 'X-Channel-Id': channel } : {},
  })
}

const failedWrite = response => response.status !== 200 || response.json?.params?.status === 'failed'

/** Ids of self assessments in the search index. Only a starting list: every id is re-checked in knowlg. */
async function discoverFromEs() {
  const query = {
    size: 10000,
    _source: ['identifier', 'name', 'status'],
    query: {
      bool: {
        should: [
          { term: { competency: true } },
          { term: { competency: 'true' } },
          { term: { 'competency.raw': 'true' } },
          { match: { competency: 'true' } },
        ],
        minimum_should_match: 1,
      },
    },
  }
  const response = await http('POST', `${ES}/${ES_INDEX}/_search`, { json: query }, { retries: 1 })
  if (response.status !== 200) {
    throw new Error(`search failed: ${describeError(response)}`)
  }
  const hits = response.json?.hits?.hits || []
  const total = typeof response.json?.hits?.total === 'object' ? response.json.hits.total.value : response.json?.hits?.total
  log(`search index returned ${hits.length} of ${total} matching documents`)
  if (total > hits.length) {
    throw new Error(`the search index holds ${total} matches but returned ${hits.length}; narrow the query before running`)
  }
  return hits.map(hit => hit._source?.identifier || hit._id)
}

function readIdsFile(path) {
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map(line => line.replace(/#.*/, '').trim())
    .filter(Boolean)
}

function writeReports(rows, extra = {}) {
  writeFileSync(join(RUN_DIR, 'report.csv'), toCsv(rows))
  writeFileSync(join(RUN_DIR, 'report.json'), JSON.stringify({ mode: MODE, knowlg: KNOWLG, es: ES || null, ...extra, rows }, null, 2))
  const counts = {}
  for (const row of rows) {
    const key = `${row.action}${row.reason ? ` / ${row.reason}` : ''}${row.result ? ` / ${row.result}` : ''}`
    counts[key] = (counts[key] || 0) + 1
  }
  const lines = [
    `# Self assessment competencyLevels -- ${MODE}`,
    '',
    `- When: ${new Date().toISOString()}`,
    `- knowlg: ${KNOWLG}`,
    ...(ES ? [`- search index: ${ES}/${ES_INDEX}`] : []),
    ...Object.entries(extra)
      .filter(([, value]) => typeof value !== 'object')
      .map(([key, value]) => `- ${key}: ${value}`),
    `- Self assessments: ${rows.length}`,
    '',
    '| Outcome | Count |',
    '| --- | --- |',
    ...Object.entries(counts)
      .sort()
      .map(([key, count]) => `| ${key} | ${count} |`),
    '',
    `With "level != position" (learner results recorded at the wrong level so far): ${rows.filter(row => row.positionMismatch).length}`,
    `With a missing level (gap): ${rows.filter(row => row.gaps).length}`,
    `With one level inferred from position (check these): ${rows.filter(row => row.inferred).length}`,
    `With levels matched by bare official level name (check these): ${rows.filter(row => row.byName).length}`,
    `Children to rename: ${rows.reduce((sum, row) => sum + (row.renames ? row.renames.length : 0), 0)} on ${rows.filter(row => row.renames).length} self assessment(s)`,
    `Children left with their name (see renameKept): ${rows.reduce((sum, row) => sum + (row.renameKept ? row.renameKept.length : 0), 0)}`,
    '',
    'Rows that are SKIP need a person to look at them -- see the detail column of report.csv.',
  ]
  writeFileSync(join(RUN_DIR, 'summary.md'), `${lines.join('\n')}\n`)
}

function rowFor(id, read, decision) {
  const tree = read.edit || read.live
  return {
    identifier: id,
    name: tree?.name ?? '',
    status: read.edit?.status ?? '',
    liveStatus: read.live?.status ?? '',
    action: decision.action,
    reason: decision.reason,
    detail: decision.detail,
    childCount: Array.isArray(tree?.children) ? tree.children.length : '',
    levels: decision.planned ? decision.planned.map(link => link.level).join(' ') : '',
    gaps: decision.gaps?.length ? decision.gaps.join(' ') : '',
    positionMismatch: decision.positionMismatch?.length ? decision.positionMismatch : '',
    inferred: decision.inferred?.length ? decision.inferred : '',
    byName: decision.byName?.length ? decision.byName : '',
    writeMap: decision.writeMap === undefined ? '' : decision.writeMap,
    renames: decision.renames?.length ? decision.renames : '',
    renameKept: decision.renameKept?.length ? decision.renameKept : '',
    plannedMap: decision.planned ?? '',
    result: '',
  }
}

async function confirm(count) {
  if (args.yes) {
    return true
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(`\nAbout to write competencyLevels on ${count} self assessment(s) through ${KNOWLG}.\nType APPLY to continue: `)
  rl.close()
  return answer.trim() === 'APPLY'
}

async function writeLevels(id, read, planned) {
  const channel = read.edit?.channel || read.live?.channel
  return http('PATCH', `${KNOWLG}/collection/v4/system/update/${encodeURIComponent(id)}`, {
    json: systemUpdateBody(planned),
    headers: channel ? { 'X-Channel-Id': channel } : {},
  })
}

async function dryRun() {
  let ids = []
  if (ES) {
    ids.push(...(await discoverFromEs()))
  }
  if (typeof args['ids-file'] === 'string') {
    ids.push(...readIdsFile(args['ids-file']))
  }
  if (typeof args.only === 'string') {
    const only = normaliseIds(args.only.split(','))
    ids = ids.length > 0 ? ids.filter(id => only.includes(String(id).replace(/\.img$/, ''))) : only
  }
  ids = normaliseIds(ids)
  if (args.limit) {
    ids = ids.slice(0, Number(args.limit))
  }
  if (ids.length === 0) {
    throw new Error('no ids to check: pass --es, --ids-file or --only')
  }
  log(`dry run over ${ids.length} id(s); nothing is written`)

  const rows = []
  for (const id of ids) {
    const read = await readBoth(id)
    writeFileSync(join(BACKUP_DIR, `${id}.json`), JSON.stringify(read, null, 2))
    const decision = assess(read, { inferOne: INFER_ONE, matchOfficial: MATCH_OFFICIAL, ...(await renameOptions(read)) })
    const row = rowFor(id, read, decision)
    rows.push(row)
    log(`${id} ${row.action} ${row.reason}`, row.detail ? { detail: row.detail } : undefined)
    await sleep(DELAY_MS)
  }
  const plan = rows
    .filter(row => row.action === 'UPDATE')
    .map(row => ({ identifier: row.identifier, planned: row.plannedMap, writeMap: row.writeMap !== false, renames: row.renames || [] }))
  writeFileSync(join(RUN_DIR, 'plan.json'), JSON.stringify({ knowlg: KNOWLG, createdAt: new Date().toISOString(), options: { inferOne: INFER_ONE, matchOfficial: MATCH_OFFICIAL, rename: Boolean(ENTITY), entity: ENTITY }, plan }, null, 2))
  writeReports(rows, { 'Will update on apply': plan.length, 'Infer one missing level': INFER_ONE, 'Match bare official level names': MATCH_OFFICIAL, 'Rename children': ENTITY ? `yes, names from ${ENTITY}` : 'no (no --entity)' })
  log(`dry run done: ${plan.length} to update. Review ${join(RUN_DIR, 'summary.md')} and report.csv before --apply --plan ${RUN_DIR}`)
}

async function apply() {
  const planPath = statSync(args.plan).isDirectory() ? join(args.plan, 'plan.json') : args.plan
  const { plan, knowlg: planKnowlg, options: planOptions = {} } = JSON.parse(readFileSync(planPath, 'utf8'))
  if (INFER_ONE && !planOptions.inferOne) {
    throw new Error('--infer-one was not used for this plan; make a new dry run with it instead')
  }
  if (MATCH_OFFICIAL !== Boolean(planOptions.matchOfficial)) {
    throw new Error(`--match-official must be given exactly as in the dry run (it was ${planOptions.matchOfficial ? 'on' : 'off'})`)
  }
  if (planOptions.rename && !ENTITY) {
    throw new Error(`this plan renames children: pass --entity (the dry run used ${planOptions.entity})`)
  }
  if (!planOptions.rename && ENTITY) {
    throw new Error('this plan does not rename children: leave out --entity, or make a new dry run with it')
  }
  if (planKnowlg && planKnowlg !== KNOWLG) {
    log(`note: the plan was made against ${planKnowlg}; applying against ${KNOWLG}`)
  }
  let entries = plan
  if (typeof args.only === 'string') {
    const only = normaliseIds(args.only.split(','))
    entries = entries.filter(entry => only.includes(entry.identifier))
  }
  if (args.limit) {
    entries = entries.slice(0, Number(args.limit))
  }
  log(`apply: ${entries.length} planned row(s) from ${planPath}`)
  if (entries.length === 0) {
    writeReports([])
    return
  }
  if (!(await confirm(entries.length))) {
    log('not confirmed; nothing written')
    return
  }

  const rows = []
  let stopped = false
  for (const entry of entries) {
    const id = entry.identifier
    const before = await readBoth(id)
    const decision = assess(before, {
      inferOne: Boolean(planOptions.inferOne),
      matchOfficial: Boolean(planOptions.matchOfficial),
      ...(await renameOptions(before)),
    })
    const row = rowFor(id, before, decision)
    rows.push(row)
    writeFileSync(join(BACKUP_DIR, `${id}.before.json`), JSON.stringify(before, null, 2))

    const plannedRenames = entry.renames || []
    const writeMap = entry.writeMap !== false
    if (
      decision.action !== 'UPDATE' ||
      !sameLevels(decision.planned, entry.planned) ||
      !sameRenames(decision.renames, plannedRenames) ||
      decision.writeMap !== writeMap
    ) {
      row.result = 'CHANGED_SINCE_DRY_RUN'
      log(`${id} skipped: it is now ${decision.action} ${decision.reason}, or its map or renames differ from the plan`)
      continue
    }

    // Children first, then the root map. A failed rename puts back the names already changed in
    // this row, so a row is never left half renamed.
    const channel = before.edit?.channel || before.live?.channel
    const renamed = []
    let failure = null
    for (const rename of plannedRenames) {
      const response = await renameChild(rename.identifier, rename.to, channel)
      if (failedWrite(response)) {
        failure = `rename of ${rename.identifier} failed: ${describeError(response)}`
        break
      }
      renamed.push(rename)
      log(`${id} renamed ${rename.identifier}`, { from: rename.from, to: rename.to })
    }
    if (!failure && writeMap) {
      const response = await writeLevels(id, before, entry.planned)
      if (failedWrite(response)) {
        failure = `map write failed: ${describeError(response)}`
      }
    }
    if (failure) {
      const notRestored = []
      for (const rename of renamed.reverse()) {
        if (failedWrite(await renameChild(rename.identifier, rename.from, channel))) {
          notRestored.push(rename.identifier)
        }
      }
      row.result = 'WRITE_FAILED'
      row.detail = `${failure}; ${renamed.length === 0 ? 'nothing was renamed' : notRestored.length === 0 ? `the ${renamed.length} rename(s) were put back` : `COULD NOT PUT BACK the names of ${notRestored.join(' ')}`}`
      log(`${id} write failed`, { error: row.detail })
      if (!CONTINUE_ON_ERROR) {
        stopped = true
        break
      }
      continue
    }

    await sleep(1000)
    const after = await readBoth(id)
    writeFileSync(join(BACKUP_DIR, `${id}.after.json`), JSON.stringify(after, null, 2))
    const problems = verifyAfterWrite({ before, after, planned: entry.planned, renames: plannedRenames })
    if (problems.length > 0) {
      row.result = 'VERIFY_FAILED'
      row.detail = problems.join('; ')
      log(`${id} read-back is not right`, { problems })
      if (!CONTINUE_ON_ERROR) {
        stopped = true
        break
      }
      continue
    }
    row.result = 'UPDATED'
    log(`${id} updated and verified`)
    await sleep(DELAY_MS)
  }
  writeReports(rows, { plan: planPath, stoppedEarly: stopped ? 'yes -- see run.log' : 'no' })
  log(`apply done: ${rows.filter(row => row.result === 'UPDATED').length} updated${stopped ? '; STOPPED at the first failure' : ''}`)
}

async function rollback() {
  const report = JSON.parse(readFileSync(join(ROLLBACK, 'report.json'), 'utf8'))
  const updated = report.rows.filter(row => row.result === 'UPDATED')
  log(`rollback of ${updated.length} row(s) from ${ROLLBACK}`)
  if (updated.length === 0 || !(await confirm(updated.length))) {
    log('nothing to roll back, or not confirmed')
    return
  }
  const rows = []
  for (const row of updated) {
    const id = row.identifier
    const backupPath = join(ROLLBACK, 'backups', `${id}.before.json`)
    if (!existsSync(backupPath)) {
      rows.push({ ...row, result: 'NO_BACKUP' })
      log(`${id} has no backup; skipped`)
      continue
    }
    const before = JSON.parse(readFileSync(backupPath, 'utf8'))
    const channel = before.edit?.channel || before.live?.channel
    const problems = []
    // Child names back to what they were.
    for (const rename of Array.isArray(row.renames) ? row.renames : []) {
      const response = await renameChild(rename.identifier, rename.from, channel)
      if (failedWrite(response)) {
        problems.push(`name of ${rename.identifier}: ${describeError(response)}`)
      }
    }
    // The map the draft held before; with no earlier map, an empty list -- which every reader
    // treats as "no map", so learners fall back to the old behaviour.
    if (row.writeMap !== false) {
      const previous = parseStoredLevels(before.edit?.competencyLevels) ?? []
      const response = await writeLevels(id, before, previous)
      if (failedWrite(response)) {
        problems.push(`map: ${describeError(response)}`)
      }
    }
    const ok = problems.length === 0
    rows.push({ ...row, result: ok ? 'ROLLED_BACK' : 'ROLLBACK_FAILED', detail: ok ? '' : problems.join('; ') })
    log(`${id} ${ok ? 'rolled back' : 'rollback failed'}`)
    await sleep(DELAY_MS)
  }
  writeReports(rows, { rollbackOf: ROLLBACK })
}

log(`mode ${MODE}; output ${RUN_DIR}`)
const run = ROLLBACK ? rollback : APPLY ? apply : dryRun
run().catch(error => {
  log(`FAILED: ${error.message}`)
  process.exit(1)
})
