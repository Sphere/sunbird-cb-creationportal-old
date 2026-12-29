#!/usr/bin/env node
/**
 * Backfill `competencyInfo` -- the competency with its levels, next to competencies_v1 (which is
 * never changed) -- onto self assessments (root + level children) and courses created before the
 * portal wrote it. See README.md in this folder for the runbook; the decision rules are in lib.mjs.
 *
 * Safe by construction:
 *  - Dry run is the default. Nothing is written without --apply, and --apply only writes the
 *    rows of a reviewed dry-run plan (--plan), after typing APPLY, and only after a read-only check
 *    that the search index can take competencyInfo as an array of objects (needs --es).
 *  - Every row is re-read and re-decided just before its write; anything that changed since
 *    the dry run is skipped, not written.
 *  - Root: one field, competencyInfo, through knowlg's collection system update (no new version,
 *    no republish; the published copy's root gets it too). Self assessment children: competencyInfo,
 *    plus with --entity the uniform name "Level N : <official level name>", through the content
 *    system update. Course children are never written.
 *  - It backs up every read first, puts back a row's child writes if any of its writes fails, reads
 *    back the root and every written child afterwards and stops at the first row that is not exactly right.
 *  - It never creates, deletes or reorders content, never overwrites a competencyInfo that names
 *    other competencies, levels or children, and never renames a child with an unpublished name change.
 *
 *   node scripts/competency-info/backfill-competency-info.mjs --knowlg <url> --es <url> [--entity <url>] [--match-official] [--infer-one]
 *   node scripts/competency-info/backfill-competency-info.mjs --knowlg <url> --es <url> --apply --plan <dry-run folder>
 *   node scripts/competency-info/backfill-competency-info.mjs --knowlg <url> --rollback <apply folder>
 *
 * Options:
 *   --knowlg <url>         knowlg base URL (port-forward to knowlg-service:9000, e.g. http://localhost:19000)
 *   --es <url>             OpenSearch base URL: finds self assessments and courses in the compositesearch
 *                          index, and (required for --apply) checks the index can take competencyInfo
 *   --es-index <name>      default compositesearch
 *   --kind <k>             self-assessment | course | all (default all)
 *   --ids-file <path>      extra ids, one per line (# comments allowed) -- e.g. from a graph query
 *   --only <id,id>         limit the run to these ids (canary)
 *   --limit <n>            limit the run to the first n ids
 *   --apply                write; needs --plan and --es
 *   --plan <folder|file>   the dry-run folder (or its plan.json) to apply
 *   --rollback <folder>    put back what each row of an apply run held before
 *   --continue-on-error    keep going after a failed write or read-back (default: stop)
 *   --delay-ms <n>         pause between rows, default 300
 *   --out <folder>         where run folders go, default scripts/competency-info/runs
 *   --entity <url>         the competency (FRAC entity) service, e.g. a port-forward of frac-etl-service.
 *                          Needed for courses (their level names are the official ones). For self
 *                          assessments it also renames level children to "Level N : <official level
 *                          name>" in the self assessment's language; the published copy shows new
 *                          names after the next publish. Recorded in plan.json.
 *   --entity-path <path>   search path on that service, default /v1/entity/search
 *   --match-official       needs --entity: a self assessment child whose name is exactly an official
 *                          level name, without "Level N", gets that level -- only when every such child
 *                          matches a different level at its own position (*_BY_NAME; recorded in plan.json)
 *   --infer-one            dry run only: when exactly one child has no level in its name, give it the
 *                          one missing level if its position agrees (*_INFERRED; recorded in plan.json)
 *   --yes                  skip the APPLY prompt (for a scripted re-run of a reviewed plan)
 */

import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'
import {
  assess,
  checkSearchMapping,
  childRestoreBody,
  childUpdateBody,
  competencyOf,
  courseCompetencies,
  entityLanguage,
  normaliseIds,
  officialLevelNames,
  rootUpdateBody,
  sameChildWrites,
  sameInfo,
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
const KIND = typeof args.kind === 'string' ? args.kind : 'all'
const OUT_ROOT = resolve(typeof args.out === 'string' ? args.out : join(HERE, 'runs'))

if (!KNOWLG || (APPLY && ROLLBACK) || (APPLY && typeof args.plan !== 'string')) {
  console.error(
    'usage: --knowlg <url> [--es <url>] [--entity <url>] [--ids-file <path>] [--only <ids>] [--limit <n>]\n' +
      '       --knowlg <url> --es <url> --apply --plan <dry-run folder>\n' +
      '       --knowlg <url> --rollback <apply folder>',
  )
  process.exit(2)
}
if (APPLY && !ES) {
  console.error('--apply needs --es: the search index is checked (read only) before anything is written')
  process.exit(2)
}
if (!['all', 'self-assessment', 'course'].includes(KIND)) {
  console.error('--kind is self-assessment, course or all')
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


const isSelfAssessmentRoot = root => root?.competency === true || root?.competency === 'true'

/** One content node read on its own: { node } or { error }. */
async function readNode(id, mode) {
  const response = await http('GET', `${KNOWLG}/content/v3/read/${encodeURIComponent(id)}${mode === 'edit' ? '?mode=edit' : ''}`)
  if (response.status === 200 && response.json?.result?.content) {
    return { node: response.json.result.content }
  }
  return { error: notFound(response) ? 'NOT_FOUND' : describeError(response) }
}

/**
 * The root's hierarchies plus, for a self assessment, each child read on its own (edit mode) --
 * its current name and competencyInfo are decided from that.
 */
async function readRoot(id) {
  const read = await readBoth(id)
  read.childNodes = {}
  read.childErrors = {}
  if (read.edit && isSelfAssessmentRoot(read.edit)) {
    for (const child of Array.isArray(read.edit.children) ? read.edit.children : []) {
      if (typeof child?.identifier !== 'string') {
        continue
      }
      const { node, error } = await readNode(child.identifier, 'edit')
      if (node) {
        read.childNodes[child.identifier] = node
      } else {
        read.childErrors[child.identifier] = error
      }
    }
  }
  return read
}

/** Each written child, in both its edit-mode (draft) and default (published node) reads. */
async function readWrittenChildren(childWrites) {
  const children = {}
  for (const write of childWrites) {
    const edit = await readNode(write.identifier, 'edit')
    const live = await readNode(write.identifier, 'live')
    children[write.identifier] = { edit: edit.node ?? null, live: live.node ?? null, error: edit.error || live.error || null }
  }
  return children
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

/** The competency list in a language and the others, for the name check across languages. */
async function competencyLists_(language) {
  const own = await competencyList(language)
  if (own.entityError) {
    return { entityError: own.entityError }
  }
  const others = []
  for (const other of ['en', 'hi'].filter(code => code !== language)) {
    const list = await competencyList(other)
    if (list.entityError) {
      return { entityError: list.entityError }
    }
    others.push(list.entities)
  }
  return { entities: own.entities, others }
}

/**
 * The options assess needs: for a self assessment, the official level names of its competency
 * (renames); for a course, the official level names of each of its competencies. The competency
 * service is only read, once per language.
 */
async function decisionOptions(read) {
  const root = read.edit
  if (!ENTITY || !root) {
    return {}
  }
  const language = entityLanguage(root.lang)
  if (isSelfAssessmentRoot(root)) {
    const competency = competencyOf(root)
    if (!competency) {
      return { rename: true, official: null, officialReason: 'NO_COMPETENCY_ON_ROOT' }
    }
    const lists = await competencyLists_(language)
    if (lists.entityError) {
      return { rename: true, entityError: lists.entityError }
    }
    const { official, officialName, reason } = officialLevelNames(lists.entities, competency, lists.others)
    return { rename: true, official: official ?? null, officialName: official ? officialName : '', officialReason: reason }
  }
  const { refs } = courseCompetencies(root)
  if (!refs || refs.length === 0) {
    return {}
  }
  const lists = await competencyLists_(language)
  if (lists.entityError) {
    return { entityError: lists.entityError }
  }
  const courseOfficial = {}
  for (const ref of refs) {
    const { official, officialName, reason } = officialLevelNames(lists.entities, ref, lists.others)
    courseOfficial[ref.id] = official ? { official, name: officialName } : { reason }
  }
  return { courseOfficial }
}

const failedWrite = response => response.status !== 200 || response.json?.params?.status === 'failed'
const channelOf = read => read.edit?.channel || read.live?.channel

async function writeChild(write, body, channel) {
  return http('PATCH', `${KNOWLG}/content/v4/system/update/${encodeURIComponent(write.identifier)}`, {
    json: body,
    headers: channel ? { 'X-Channel-Id': channel } : {},
  })
}

async function writeRoot(id, value, channel) {
  return http('PATCH', `${KNOWLG}/collection/v4/system/update/${encodeURIComponent(id)}`, {
    json: rootUpdateBody(value),
    headers: channel ? { 'X-Channel-Id': channel } : {},
  })
}

/** Read-only: can the search index take competencyInfo as an array of objects? */
async function checkSearchIndex() {
  const mapping = await http('GET', `${ES}/${ES_INDEX}/_mapping`, undefined, { retries: 1 })
  if (mapping.status !== 200) {
    throw new Error(`search index mapping could not be read: ${describeError(mapping)}`)
  }
  const settings = await http('GET', `${ES}/${ES_INDEX}/_settings?include_defaults=true`, undefined, { retries: 1 })
  let limit = 50
  for (const body of Object.values(settings.json || {})) {
    const value = body?.settings?.index?.mapping?.nested_fields?.limit ?? body?.defaults?.index?.mapping?.nested_fields?.limit
    if (value !== undefined) {
      limit = Number(value)
    }
  }
  const verdict = checkSearchMapping(mapping.json, limit)
  verdict.notes.forEach(note => log(`search index: ${note}`))
  verdict.problems.forEach(problem => log(`search index PROBLEM: ${problem}`))
  return verdict
}

/** Ids of self assessments and courses in the search index. Only a starting list: every id is re-checked in knowlg. */
async function discoverFromEs() {
  const selfAssessment = [
    { term: { competency: true } },
    { term: { competency: 'true' } },
    { term: { 'competency.raw': 'true' } },
    { match: { competency: 'true' } },
  ]
  const course = [{ exists: { field: 'competencies_v1' } }]
  const should = KIND === 'self-assessment' ? selfAssessment : KIND === 'course' ? course : [...selfAssessment, ...course]
  const query = {
    size: 10000,
    _source: ['identifier', 'name', 'status'],
    query: { bool: { should, minimum_should_match: 1 } },
  }
  const response = await http('POST', `${ES}/${ES_INDEX}/_search`, { json: query }, { retries: 1 })
  if (response.status !== 200) {
    throw new Error(`search failed: ${describeError(response)}`)
  }
  const hits = response.json?.hits?.hits || []
  const total = typeof response.json?.hits?.total === 'object' ? response.json.hits.total.value : response.json?.hits?.total
  log(`search index returned ${hits.length} of ${total} matching documents`)
  if (total > hits.length) {
    throw new Error(`the search index holds ${total} matches but returned ${hits.length}; narrow the query (--kind) before running`)
  }
  return hits.map(hit => hit._source?.identifier || hit._id)
}

function readIdsFile(path) {
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map(line => line.replace(/#.*/, '').trim())
    .filter(Boolean)
}

const childWriteCount = rows => rows.reduce((sum, row) => sum + (Array.isArray(row.childWrites) ? row.childWrites.length : 0), 0)

function writeReports(rows, extra = {}) {
  writeFileSync(join(RUN_DIR, 'report.csv'), toCsv(rows))
  writeFileSync(join(RUN_DIR, 'report.json'), JSON.stringify({ mode: MODE, knowlg: KNOWLG, es: ES || null, ...extra, rows }, null, 2))
  const counts = {}
  for (const row of rows) {
    const key = `${row.kind || '-'} / ${row.action}${row.reason ? ` / ${row.reason}` : ''}${row.result ? ` / ${row.result}` : ''}`
    counts[key] = (counts[key] || 0) + 1
  }
  const updates = rows.filter(row => row.action === 'UPDATE')
  const lines = [
    `# competencyInfo backfill -- ${MODE}`,
    '',
    `- When: ${new Date().toISOString()}`,
    `- knowlg: ${KNOWLG}`,
    ...(ES ? [`- search index: ${ES}/${ES_INDEX}`] : []),
    ...Object.entries(extra)
      .filter(([, value]) => typeof value !== 'object')
      .map(([key, value]) => `- ${key}: ${value}`),
    `- Roots checked: ${rows.length} (self assessments ${rows.filter(row => row.kind === 'SELF_ASSESSMENT').length}, courses ${rows.filter(row => row.kind === 'COURSE').length})`,
    '',
    '| Kind / outcome | Count |',
    '| --- | --- |',
    ...Object.entries(counts)
      .sort()
      .map(([key, count]) => `| ${key} | ${count} |`),
    '',
    `Updates: ${updates.length} -- self assessments ${updates.filter(row => row.kind === 'SELF_ASSESSMENT').length}, courses ${updates.filter(row => row.kind === 'COURSE').length}`,
    `Root competencyInfo writes: ${updates.filter(row => row.writeRoot === true).length}`,
    `Self assessment child writes: ${childWriteCount(updates)} (of which renames: ${updates.reduce((sum, row) => sum + (row.renames ? row.renames.length : 0), 0)})`,
    `Children left with their name (see renameKept): ${rows.reduce((sum, row) => sum + (row.renameKept ? row.renameKept.length : 0), 0)}`,
    `With "level != position" (learner results recorded at the wrong level so far): ${rows.filter(row => row.positionMismatch).length}`,
    `With a missing level (gap): ${rows.filter(row => row.gaps).length}`,
    `With one level inferred from position (check these): ${rows.filter(row => row.inferred).length}`,
    `With levels matched by bare official level name (check these): ${rows.filter(row => row.byName).length}`,
    '',
    'Rows that are SKIP need a person to look at them -- see the detail column of report.csv.',
  ]
  writeFileSync(join(RUN_DIR, 'summary.md'), `${lines.join('\n')}\n`)
}

function rowFor(id, read, decision) {
  const tree = read.edit || read.live
  return {
    identifier: id,
    kind: decision.kind ?? '',
    primaryCategory: tree?.primaryCategory ?? '',
    name: tree?.name ?? '',
    status: read.edit?.status ?? '',
    liveStatus: read.live?.status ?? '',
    action: decision.action,
    reason: decision.reason,
    detail: decision.detail,
    childCount: Array.isArray(tree?.children) ? tree.children.length : '',
    levels: decision.planned ? decision.planned.map(link => link.level).join(' ') : decision.levelsText ?? '',
    gaps: decision.gaps?.length ? decision.gaps.join(' ') : '',
    positionMismatch: decision.positionMismatch?.length ? decision.positionMismatch : '',
    inferred: decision.inferred?.length ? decision.inferred : '',
    byName: decision.byName?.length ? decision.byName : '',
    writeRoot: decision.writeRoot === undefined ? '' : decision.writeRoot,
    childWrites: decision.childWrites?.length ? decision.childWrites : '',
    renames: decision.renames?.length ? decision.renames : '',
    renameKept: decision.renameKept?.length ? decision.renameKept : '',
    plannedInfo: decision.rootInfo ?? '',
    result: '',
  }
}

async function confirm(message) {
  if (args.yes) {
    return true
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(`\n${message}\nType APPLY to continue: `)
  rl.close()
  return answer.trim() === 'APPLY'
}

const decisionFlags = plan => ({ inferOne: Boolean(plan.inferOne), matchOfficial: Boolean(plan.matchOfficial) })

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
  const searchIndex = ES ? await checkSearchIndex() : null

  const rows = []
  for (const id of ids) {
    const read = await readRoot(id)
    writeFileSync(join(BACKUP_DIR, `${id}.json`), JSON.stringify(read, null, 2))
    const decision = assess(read, { inferOne: INFER_ONE, matchOfficial: MATCH_OFFICIAL, ...(await decisionOptions(read)) })
    const row = rowFor(id, read, decision)
    if (KIND === 'self-assessment' && row.kind === 'COURSE') {
      continue
    }
    if (KIND === 'course' && row.kind === 'SELF_ASSESSMENT') {
      continue
    }
    rows.push(row)
    log(`${id} ${row.kind || '-'} ${row.action} ${row.reason}`, row.detail ? { detail: row.detail } : undefined)
    await sleep(DELAY_MS)
  }
  const plan = rows
    .filter(row => row.action === 'UPDATE')
    .map(row => ({
      identifier: row.identifier,
      kind: row.kind,
      rootInfo: row.plannedInfo,
      writeRoot: row.writeRoot === true,
      childWrites: row.childWrites || [],
    }))
  writeFileSync(
    join(RUN_DIR, 'plan.json'),
    JSON.stringify(
      { knowlg: KNOWLG, createdAt: new Date().toISOString(), options: { inferOne: INFER_ONE, matchOfficial: MATCH_OFFICIAL, rename: Boolean(ENTITY), entity: ENTITY, kind: KIND }, plan },
      null,
      2,
    ),
  )
  writeReports(rows, {
    'Will update on apply': plan.length,
    'Search index check': searchIndex ? (searchIndex.ok ? 'OK' : `FAILED -- ${searchIndex.problems.join('; ')}`) : 'not run (no --es)',
    'Infer one missing level': INFER_ONE,
    'Match bare official level names': MATCH_OFFICIAL,
    'Official names / renames': ENTITY ? `yes, from ${ENTITY}` : 'no (no --entity: courses are skipped, children keep their names)',
  })
  log(`dry run done: ${plan.length} to update. Review ${join(RUN_DIR, 'summary.md')} and report.csv before --apply --plan ${RUN_DIR}`)
}

/** The value a field held before, exactly as it was -- or null when it had none. */
const previousValue = value => (value === undefined || value === null || value === '' ? null : value)

/** Puts back the child writes already made in a row, newest first. Returns the ids it could not put back. */
async function putBackChildren(written, backupChildren, channel) {
  const notRestored = []
  for (const write of [...written].reverse()) {
    const response = await writeChild(write, childRestoreBody(write, previousValue(backupChildren[write.identifier]?.edit?.competencyInfo)), channel)
    if (failedWrite(response)) {
      notRestored.push(write.identifier)
    }
  }
  return notRestored
}

async function apply() {
  const planPath = statSync(args.plan).isDirectory() ? join(args.plan, 'plan.json') : args.plan
  const { plan, knowlg: planKnowlg, options: planOptions = {} } = JSON.parse(readFileSync(planPath, 'utf8'))
  if (!Array.isArray(plan) || plan.some(entry => !Array.isArray(entry.rootInfo))) {
    throw new Error('this is not a competencyInfo plan (made by an older version of the script?); make a new dry run')
  }
  if (INFER_ONE && !planOptions.inferOne) {
    throw new Error('--infer-one was not used for this plan; make a new dry run with it instead')
  }
  if (MATCH_OFFICIAL !== Boolean(planOptions.matchOfficial)) {
    throw new Error(`--match-official must be given exactly as in the dry run (it was ${planOptions.matchOfficial ? 'on' : 'off'})`)
  }
  if (planOptions.rename && !ENTITY) {
    throw new Error(`this plan was made with --entity: pass it again (the dry run used ${planOptions.entity})`)
  }
  if (!planOptions.rename && ENTITY) {
    throw new Error('this plan was made without --entity: leave it out, or make a new dry run with it')
  }
  if (planKnowlg && planKnowlg !== KNOWLG) {
    log(`note: the plan was made against ${planKnowlg}; applying against ${KNOWLG}`)
  }
  const searchIndex = await checkSearchIndex()
  if (!searchIndex.ok) {
    throw new Error(`the search index cannot take competencyInfo as planned: ${searchIndex.problems.join('; ')}. Nothing was written.`)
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
  const children = entries.reduce((sum, entry) => sum + entry.childWrites.length, 0)
  if (!(await confirm(`About to write competencyInfo on ${entries.length} root(s) and ${children} self assessment child(ren) through ${KNOWLG}.`))) {
    log('not confirmed; nothing written')
    return
  }

  const rows = []
  let stopped = false
  for (const entry of entries) {
    const id = entry.identifier
    const read = await readRoot(id)
    const decision = assess(read, { ...decisionFlags(planOptions), ...(await decisionOptions(read)) })
    const row = rowFor(id, read, decision)
    rows.push(row)
    const before = { edit: read.edit, live: read.live, children: await readWrittenChildren(entry.childWrites) }
    writeFileSync(join(BACKUP_DIR, `${id}.before.json`), JSON.stringify({ ...before, read }, null, 2))

    if (
      decision.action !== 'UPDATE' ||
      decision.kind !== entry.kind ||
      !sameInfo(decision.rootInfo, entry.rootInfo) ||
      decision.writeRoot !== entry.writeRoot ||
      !sameChildWrites(decision.childWrites, entry.childWrites)
    ) {
      row.result = 'CHANGED_SINCE_DRY_RUN'
      log(`${id} skipped: it is now ${decision.action} ${decision.reason}, or what it would write differs from the plan`)
      continue
    }
    const unread = Object.entries(before.children).find(([, child]) => child.error || !child.edit)
    if (unread) {
      row.result = 'CHILD_READ_FAILED'
      row.detail = `${unread[0]}: ${unread[1].error || 'not read'}; nothing written`
      log(`${id} skipped: ${row.detail}`)
      continue
    }

    // Children first, then the root. A failed write puts back the children already written in
    // this row, so a row is never left half done.
    const channel = channelOf(read)
    const written = []
    let failure = null
    for (const write of entry.childWrites) {
      const response = await writeChild(write, childUpdateBody(write), channel)
      if (failedWrite(response)) {
        failure = `child ${write.identifier} failed: ${describeError(response)}`
        break
      }
      written.push(write)
      log(`${id} child ${write.identifier} written`, write.to ? { from: write.from, to: write.to } : undefined)
    }
    if (!failure && entry.writeRoot) {
      const response = await writeRoot(id, entry.rootInfo, channel)
      if (failedWrite(response)) {
        failure = `root write failed: ${describeError(response)}`
      }
    }
    if (failure) {
      const notRestored = await putBackChildren(written, before.children, channel)
      row.result = 'WRITE_FAILED'
      row.detail = `${failure}; ${written.length === 0 ? 'no child was written' : notRestored.length === 0 ? `the ${written.length} child write(s) were put back` : `COULD NOT PUT BACK ${notRestored.join(' ')}`}`
      log(`${id} write failed`, { error: row.detail })
      if (!CONTINUE_ON_ERROR) {
        stopped = true
        break
      }
      continue
    }

    await sleep(1000)
    const reread = await readBoth(id)
    const after = { edit: reread.edit, live: reread.live, children: await readWrittenChildren(entry.childWrites) }
    writeFileSync(join(BACKUP_DIR, `${id}.after.json`), JSON.stringify(after, null, 2))
    const problems = verifyAfterWrite({ before, after, rootInfo: entry.rootInfo, childWrites: entry.childWrites })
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
  const updated = report.rows.filter(row => row.result === 'UPDATED' || row.result === 'VERIFY_FAILED')
  log(`rollback of ${updated.length} row(s) from ${ROLLBACK}`)
  if (updated.length === 0 || !(await confirm(`About to put back ${updated.length} root(s) through ${KNOWLG}.`))) {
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
    // Children: their earlier name and competencyInfo ([] when they had none -- read as "none").
    const writes = Array.isArray(row.childWrites) ? row.childWrites : []
    const notRestored = await putBackChildren(writes, before.children || {}, channel)
    notRestored.forEach(identifier => problems.push(`child ${identifier}`))
    // Root: the value the draft held before, or [] when there was none.
    if (row.writeRoot === true) {
      const response = await writeRoot(id, previousValue(before.edit?.competencyInfo) ?? [], channel)
      if (failedWrite(response)) {
        problems.push(`root: ${describeError(response)}`)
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
