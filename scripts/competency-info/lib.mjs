/**
 * Pure decision logic for the competencyInfo backfill -- no I/O, so it is unit tested
 * (lib.test.mjs) and the dry run and the apply run decide exactly the same way.
 *
 * competencyInfo sits next to competencies_v1 (never changed): the competency with its levels.
 *  - self assessment root: every level with the child that tests it ({ level, name, identifier });
 *  - self assessment level child: its own level ({ level, name });
 *  - course: the levels its competencies_v1 lists, with their official names ({ level, name }).
 *
 * A self assessment child's level comes from its name, "Level N : <level name>", which every
 * creation path writes (older hand-named forms read too). With official level names supplied, it
 * also plans renames to that uniform name. The rules mirror the portal's
 * project/ws/author/src/lib/utils/competency-levels.ts and competency-info.ts: keep them in step.
 */

/**
 * Same pattern as the portal's LEVEL_NAME. Accepts the name the portal writes, "Level 3 : Advanced",
 * and the hand-typed forms found on stage: "Level 1-...", "level 4-...", "LEVEL 5- ...",
 * "Level 5 : - ...", "L1 ...". The number must be the first thing after "Level"/"L", so a topic
 * name such as "LAM" or "IUCD/PPIUCD" never reads as a level.
 */
const LEVEL_NAME = /^\s*(?:level|lvl|l)\s*(\d+)(?!\d)([\s\S]*)$/i
const LEVEL_SEPARATORS = /^[\s:\-\u2013\u2014.)]+/

/** Statuses that have a published (learner-facing) version. */
export const LIVE_STATUSES = ['Live', 'Unlisted']

/** Root statuses the backfill never writes to, and why. */
export const SKIP_STATUSES = {
  Retired: 'RETIRED',
  Processing: 'PUBLISH_IN_PROGRESS',
  Failed: 'FAILED_STATUS',
}

export function levelFromName(name) {
  if (typeof name !== 'string') {
    return null
  }
  const match = LEVEL_NAME.exec(name)
  if (!match) {
    return null
  }
  return { level: Number(match[1]), name: (match[2] ?? '').replace(LEVEL_SEPARATORS, '').trim() }
}

const byLevel = (a, b) => a.level - b.level || a.identifier.localeCompare(b.identifier)

/**
 * The name the portal gives a level child -- levelChildName in competency-levels.ts. Some official
 * level names carry line breaks (even whole paragraphs); whitespace runs collapse to one space.
 */
export function levelChildName(level, name) {
  const clean = String(name ?? '').replace(/\s+/g, ' ').trim() || 'Resource'
  return `Level ${level} : ${clean}`
}

/**
 * The competency of a self assessment, from competencies_v1: a JSON string or a value holding
 * either a one-entry list (current) or a single object (older self assessments). Null when there
 * is none or more than one.
 */
export function competencyOf(root) {
  let value = root?.competencies_v1
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return null
    }
  }
  if (Array.isArray(value)) {
    if (value.length !== 1) {
      return null
    }
    value = value[0]
  }
  const id = value?.competencyId
  if (id === null || id === undefined || String(id).trim() === '') {
    return null
  }
  return { id: String(id).trim(), name: typeof value.competencyName === 'string' ? value.competencyName : '' }
}

const sameText = (a, b) => typeof a === 'string' && typeof b === 'string' && a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * The official level names of a self assessment's competency from an entity/v1/search result
 * (levelNumber and levelName, as the portal reads them in levelsOfCompetency).
 *
 * Returns { official: Map(level -> name) } or { reason } when names cannot be trusted:
 * COMPETENCY_NOT_FOUND (the id is not in the result) or COMPETENCY_NAME_MISMATCH (the id now names
 * another competency -- FRAC re-keyed some old ids -- so its level names would be wrong here). The
 * name is checked, ignoring case and spacing, against every name field of the entity with that id
 * in `entities` and in `otherLanguages` (the same list in other languages): a Hindi self
 * assessment stores the English competency name, while the Hindi list holds the Hindi one. Levels without a whole number or a name are left out; a repeated level keeps its
 * first entry. Names are used exactly as given, as the portal does when it creates the children.
 */
export function officialLevelNames(entities, competency, otherLanguages = []) {
  const withId = list =>
    (Array.isArray(list) ? list : []).find(item => String(item?.entityId ?? item?.id ?? '') === String(competency.id))
  const entity = withId(entities)
  if (!entity) {
    return { reason: 'COMPETENCY_NOT_FOUND' }
  }
  const entityNames = [entity, ...otherLanguages.map(withId)]
    .filter(Boolean)
    .flatMap(item => Object.entries(item).filter(([key, value]) => /name/i.test(key) && typeof value === 'string'))
    .map(([, value]) => value)
  if (!entityNames.some(name => sameText(name, competency.name))) {
    return { reason: 'COMPETENCY_NAME_MISMATCH' }
  }
  const names = new Map()
  for (const raw of Array.isArray(entity.levels) ? entity.levels : []) {
    const number = raw?.levelNumber ?? raw?.level
    const level = Number(number)
    if (number === null || number === undefined || number === '' || !Number.isInteger(level) || names.has(level)) {
      continue
    }
    const name = typeof raw.levelName === 'string' && raw.levelName.trim() ? raw.levelName : typeof raw.name === 'string' && raw.name.trim() ? raw.name : ''
    if (name) {
      names.set(level, name)
    }
  }
  // The competency's own name in this list's language (the content's), for competencyInfo: older
  // content can hold another language's name in competencies_v1.
  return { official: names, officialName: typeof entity.name === 'string' ? entity.name.replace(/\s+/g, ' ').trim() : '' }
}

/**
 * Which children to rename to "Level N : <official level name>". A child is left as it is, and
 * reported, when the competency has no name for its level, or when it has an unpublished edit
 * whose name differs from the published one -- the rename writes the draft too, so that edit
 * would be lost.
 */
export function planRenames({ edit, live, planned, official, officialReason = 'COMPETENCY_NOT_FOUND' }) {
  const editKids = new Map((Array.isArray(edit?.children) ? edit.children : []).map(child => [child.identifier, child]))
  const liveKids = new Map((Array.isArray(live?.children) ? live.children : []).map(child => [child.identifier, child]))
  const renames = []
  const kept = []
  for (const link of planned) {
    const editChild = editKids.get(link.identifier)
    const liveChild = liveKids.get(link.identifier)
    const current = editChild?.name ?? liveChild?.name ?? ''
    const officialName = official ? official.get(link.level) : undefined
    if (!officialName) {
      kept.push({ identifier: link.identifier, level: link.level, name: current, reason: official ? 'NO_OFFICIAL_LEVEL_NAME' : officialReason })
      continue
    }
    const target = levelChildName(link.level, officialName)
    if (current === target) {
      continue
    }
    if (!editChild) {
      kept.push({ identifier: link.identifier, level: link.level, name: current, reason: 'NOT_IN_EDIT_TREE' })
      continue
    }
    if (liveChild && liveChild.name !== editChild.name) {
      kept.push({ identifier: link.identifier, level: link.level, name: current, reason: 'CHILD_DRAFT_PENDING' })
      continue
    }
    renames.push({ identifier: link.identifier, level: link.level, from: current, to: target })
  }
  return { renames, kept }
}

export function sameRenames(a = [], b = []) {
  const key = list => list.map(r => `${r.identifier}|${r.level}|${r.from}|${r.to}`).sort().join('\n')
  return key(a) === key(b)
}

/**
 * Levels for children whose name has no "Level N" but is exactly an official level name of the
 * verified competency (older self assessments named children with the bare level text). Only
 * when every such child matches a different level name, and each sits at the position of its
 * level. Otherwise an empty Map.
 */
export function levelsByOfficialName(children, unparsed, official) {
  const norm = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  const byName = new Map()
  for (const [level, name] of official) {
    byName.set(norm(name), byName.has(norm(name)) ? null : level)
  }
  const matched = new Map()
  for (const child of unparsed) {
    const level = byName.get(norm(child?.name))
    const position = children.indexOf(child) + 1
    if (typeof level !== 'number' || position !== level || (child.index !== undefined && Number(child.index) !== level)) {
      return new Map()
    }
    matched.set(child, { level, name: String(child.name ?? '').trim() })
  }
  return new Set([...matched.values()].map(entry => entry.level)).size === matched.size ? matched : new Map()
}

/**
 * Each child's level for one version (draft or live) of a self assessment, or the reason it cannot
 * be decided safely. Never guesses: a child without a level name, a repeated level or a nested
 * child stops it.
 */
export function levelsForTree(tree, { inferOne = false, matchOfficial = false, official = null } = {}) {
  const children = Array.isArray(tree?.children) ? tree.children : []
  if (children.length === 0) {
    return { ok: false, reason: 'NO_CHILDREN', detail: 'the self assessment has no level children' }
  }
  const nested = children.filter(child => Array.isArray(child?.children) && child.children.length > 0)
  if (nested.length > 0) {
    return { ok: false, reason: 'NESTED_CHILDREN', detail: `children with children of their own: ${nested.map(c => c.identifier).join(' ')}` }
  }
  const notNamed = children.filter(child => !levelFromName(child?.name))
  const byName = matchOfficial && official && notNamed.length > 0 ? levelsByOfficialName(children, notNamed, official) : new Map()
  const unparsed = notNamed.filter(child => !byName.has(child))
  const inferred = inferOne && unparsed.length === 1 ? inferSingleLevel(children, unparsed[0]) : null
  if (unparsed.length > 0 && !inferred) {
    return {
      ok: false,
      reason: 'UNPARSEABLE_NAME',
      detail: `no "Level N" in the name of: ${unparsed.map(c => `${c.identifier} "${c.name ?? ''}"`).join('; ')}`,
    }
  }
  const missingId = children.filter(child => typeof child?.identifier !== 'string' || child.identifier === '')
  if (missingId.length > 0) {
    return { ok: false, reason: 'CHILD_WITHOUT_ID', detail: `${missingId.length} child(ren) without an identifier` }
  }
  const levelOf = child => byName.get(child) ?? (child === unparsed[0] && inferred ? inferred : levelFromName(child.name))
  const links = children.map(child => ({ ...levelOf(child), identifier: child.identifier }))
  const seen = new Map()
  for (const link of links) {
    if (seen.has(link.level)) {
      return { ok: false, reason: 'DUPLICATE_LEVEL', detail: `Level ${link.level} is on both ${seen.get(link.level)} and ${link.identifier}` }
    }
    seen.set(link.level, link.identifier)
  }
  const positionMismatch = children
    .map(child => ({ identifier: child.identifier, index: child.index, level: levelOf(child).level }))
    .filter(entry => entry.index !== undefined && Number(entry.index) !== entry.level)
  const levelNumbers = links.map(link => link.level).sort((a, b) => a - b)
  const gaps = []
  for (let level = 1; level <= levelNumbers[levelNumbers.length - 1]; level++) {
    if (!levelNumbers.includes(level)) {
      gaps.push(level)
    }
  }
  return {
    ok: true,
    links: links.sort(byLevel),
    positionMismatch,
    gaps,
    inferred: inferred ? [{ identifier: unparsed[0].identifier, level: inferred.level, childName: unparsed[0].name ?? '' }] : [],
    byName: [...byName].map(([child, entry]) => ({ identifier: child.identifier, level: entry.level, childName: child.name ?? '' })),
  }
}

/**
 * The level of the one child whose name has no level, only when two independent signals agree:
 * every other child names its level, together they cover 1..N (N = number of children) except
 * exactly one level, and the unnamed child sits at exactly that position. Otherwise null.
 * Example: "Level 1 : ...", "Diagnostic Testing", "Level 3 : ...", "Level 4 : ..." -> Level 2.
 */
export function inferSingleLevel(children, unnamed) {
  const named = children.filter(child => child !== unnamed).map(child => levelFromName(child?.name))
  if (children.length < 2 || named.some(parsed => !parsed)) {
    return null
  }
  const levels = new Set(named.map(parsed => parsed.level))
  if (levels.size !== named.length) {
    return null
  }
  const missing = []
  for (let level = 1; level <= children.length; level++) {
    if (!levels.has(level)) {
      missing.push(level)
    }
  }
  if (missing.length !== 1 || [...levels].some(level => level < 1 || level > children.length)) {
    return null
  }
  const position = children.indexOf(unnamed) + 1
  if (position !== missing[0] || (unnamed.index !== undefined && Number(unnamed.index) !== missing[0])) {
    return null
  }
  return { level: missing[0], name: String(unnamed.name ?? '').trim() }
}

/** Why the edit-mode children disagree with a map built from the published tree, or null. */
export function editTreeConflict(edit, planned) {
  const children = Array.isArray(edit?.children) ? edit.children : []
  const levelById = new Map(planned.map(link => [link.identifier, link.level]))
  const ids = children.map(child => child?.identifier)
  if (ids.length !== levelById.size || ids.some(id => !levelById.has(id))) {
    return `ids ${ids.join(' ')} are not the mapped children ${[...levelById.keys()].join(' ')}`
  }
  for (const child of children) {
    const parsed = levelFromName(child?.name)
    if (parsed && parsed.level !== levelById.get(child.identifier)) {
      return `${child.identifier} is named Level ${parsed.level} in its draft but Level ${levelById.get(child.identifier)} when published`
    }
  }
  return null
}

/** Same levels on the same children; the level names may differ. */
export function sameLevelChildren(a, b) {
  if (!a || !b || a.length !== b.length) {
    return false
  }
  const key = links => links.map(link => `${link.level}|${link.identifier}`).sort().join(',')
  return key(a) === key(b)
}

/**
 * The language code the competency service is asked for. Older content stores lang as a full name
 * ("English", "Hindi") where newer content stores the code; the service only knows codes, so a full
 * name gets an empty list. Unknown values pass through unchanged (and are skipped if the service has
 * no list for them); a missing lang is English, as in the portal.
 */
const LANGUAGE_NAMES = { english: 'en', hindi: 'hi' }
export function entityLanguage(lang) {
  const value = typeof lang === 'string' ? lang.trim() : ''
  return value === '' ? 'en' : LANGUAGE_NAMES[value.toLowerCase()] ?? value
}

// ---------------------------------------------------------------------------------------------
// competencyInfo -- the same shape the portal writes (project/ws/author/src/lib/utils/competency-info.ts):
//   [{ id: string, name: string, levels: [{ level: number, name: string, identifier?: string }] }]
// an ARRAY of objects (never a JSON string): knowlg stores it as JSON and returns an array, and the
// search indexer maps it as nested. id is always a string, level always a whole number.
// ---------------------------------------------------------------------------------------------

/** One line, single spaces (some official level names hold line breaks or whole paragraphs). */
export function cleanName(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

const wholeNumber = value => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return undefined
  }
  const number = Number(value)
  return Number.isInteger(number) ? number : undefined
}

const infoLevelOrder = (a, b) => a.level - b.level || String(a.identifier ?? '').localeCompare(String(b.identifier ?? ''))

/**
 * Read a stored competencyInfo (array, JSON string or one object). Returns null when there is
 * none -- including an empty list, which a rollback writes -- and the string 'UNREADABLE' when a
 * value is there but cannot be read (so it is never overwritten). Malformed levels are dropped.
 */
export function parseCompetencyInfo(raw) {
  if (raw === null || raw === undefined || raw === '') {
    return null
  }
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return 'UNREADABLE'
    }
  }
  const list = Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : null
  if (!list) {
    return 'UNREADABLE'
  }
  if (list.length === 0) {
    return null
  }
  const infos = []
  for (const entry of list) {
    const id = entry?.id === null || entry?.id === undefined ? '' : String(entry.id).trim()
    if (id === '') {
      return 'UNREADABLE'
    }
    const levels = []
    for (const raw of Array.isArray(entry.levels) ? entry.levels : []) {
      const level = wholeNumber(raw?.level)
      if (level === undefined) {
        continue
      }
      levels.push({
        level,
        name: typeof raw.name === 'string' ? raw.name : '',
        ...(typeof raw.identifier === 'string' && raw.identifier !== '' ? { identifier: raw.identifier } : {}),
      })
    }
    infos.push({ id, name: typeof entry.name === 'string' ? entry.name : '', levels: levels.sort(infoLevelOrder) })
  }
  return infos
}

const infoKey = (infos, withNames) =>
  JSON.stringify(
    [...infos]
      .map(info => ({
        id: info.id,
        ...(withNames ? { name: info.name } : {}),
        levels: [...info.levels].sort(infoLevelOrder).map(level => [level.level, level.identifier ?? '', ...(withNames ? [level.name] : [])]),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  )

/** Exactly the same competencyInfo, in any order. */
export function sameInfo(a, b) {
  return Array.isArray(a) && Array.isArray(b) && infoKey(a, true) === infoKey(b, true)
}

/** The same competencies, levels and children; names may differ. */
export function sameInfoStructure(a, b) {
  return Array.isArray(a) && Array.isArray(b) && infoKey(a, false) === infoKey(b, false)
}

/** A self assessment root's value: the competency with each level's child. */
export function selfAssessmentInfo(competency, links) {
  return [
    {
      id: competency.id,
      name: competency.name,
      levels: links.map(link => ({ level: link.level, name: cleanName(link.name), identifier: link.identifier })).sort(infoLevelOrder),
    },
  ]
}

/** A self assessment level child's value: the competency with that one level. */
export function levelChildInfo(competency, link) {
  return [{ id: competency.id, name: competency.name, levels: [{ level: link.level, name: cleanName(link.name) }] }]
}

/**
 * A course's competencies from competencies_v1 -- [{competencyId, competencyName, level}], a JSON
 * string, or one object -- grouped by id in order, each with its level numbers. Returns
 * { refs: [{ id, name, levels: [n] }] } or { reason } when a level is not a whole number.
 */
export function courseCompetencies(root) {
  let value = root?.competencies_v1
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return { reason: 'UNREADABLE_COMPETENCIES' }
    }
  }
  const list = Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : []
  const refs = new Map()
  for (const entry of list) {
    const id = entry?.competencyId === null || entry?.competencyId === undefined ? '' : String(entry.competencyId).trim()
    if (id === '') {
      continue
    }
    if (!refs.has(id)) {
      refs.set(id, { id, name: typeof entry.competencyName === 'string' ? entry.competencyName : '', levels: [] })
    }
    if (entry.level === undefined || entry.level === null || entry.level === '') {
      continue
    }
    const level = wholeNumber(entry.level)
    if (level === undefined) {
      return { reason: 'BAD_LEVEL', detail: `competency ${id} has level ${JSON.stringify(entry.level)}` }
    }
    const ref = refs.get(id)
    if (!ref.levels.includes(level)) {
      ref.levels.push(level)
    }
  }
  return { refs: [...refs.values()].map(ref => ({ ...ref, levels: ref.levels.sort((a, b) => a - b) })) }
}

/** The same competencies at the same levels (names may differ: the draft's are used). */
const sameCourseCompetencies = (a, b) =>
  JSON.stringify(a.map(ref => [ref.id, ref.levels]).sort()) === JSON.stringify(b.map(ref => [ref.id, ref.levels]).sort())

/** Root fields a competencyInfo update must leave exactly as they were. */
export const PRESERVED_ROOT_FIELDS = ['name', 'status', 'competency', 'competencies_v1', 'lang', 'mimeType', 'channel', 'createdBy', 'primaryCategory']

/** Child fields a competencyInfo update must leave exactly as they were (name only changes by a planned rename). */
export const PRESERVED_CHILD_FIELDS = ['status', 'mimeType', 'channel', 'createdBy', 'primaryCategory', 'description', 'artifactUrl']

const isSelfAssessment = root => root?.competency === true || root?.competency === 'true'

/** What a stored value on the root(s) means for the planned value. */
function compareStored(stored, planned) {
  const unreadable = stored.find(entry => entry.info === 'UNREADABLE')
  if (unreadable) {
    return { skip: { reason: 'EXISTING_INFO_UNREADABLE', detail: `${unreadable.label}: competencyInfo is there but cannot be read; it is not overwritten automatically` } }
  }
  const present = stored.filter(entry => entry.info !== null)
  const wrong = present.find(entry => !sameInfoStructure(entry.info, planned))
  if (wrong) {
    return {
      skip: {
        reason: 'EXISTING_INFO_DIFFERS',
        detail: `${wrong.label} already holds ${JSON.stringify(wrong.info)}; it is not overwritten automatically`,
      },
    }
  }
  const writeRoot = present.length !== stored.length || present.some(entry => !sameInfo(entry.info, planned))
  const reason = !writeRoot ? '' : present.length === 0 ? 'INFO_MISSING' : present.length < stored.length ? 'INFO_PARTLY_MISSING' : 'INFO_NAMES_UPDATED'
  return { writeRoot, reason }
}

/**
 * Decides what the backfill does with one root.
 *
 * @param read  { edit, live, editError, liveError, childNodes, childErrors }
 *              edit: the edit-mode hierarchy root (draft if there is one, else the live node), or null
 *              live: the published hierarchy root, or null when there is no published version
 *              childNodes: { [id]: node } -- each self assessment child read on its own (edit mode)
 * @param options { inferOne, matchOfficial, rename, official, officialName, officialReason, entityError, courseOfficial }
 * @returns { action: 'UPDATE' | 'ALREADY_OK' | 'SKIP' | 'ERROR', kind, reason, detail, rootInfo, writeRoot, childWrites, ... }
 */
export function assess(read, options = {}) {
  const { edit, live, editError, liveError } = read
  if (editError || !edit) {
    return { action: 'ERROR', reason: 'READ_FAILED', detail: editError || 'no content in the edit-mode read' }
  }
  if (liveError) {
    return { action: 'ERROR', reason: 'LIVE_READ_FAILED', detail: liveError }
  }
  if (edit.mimeType && edit.mimeType !== 'application/vnd.ekstep.content-collection') {
    return { action: 'SKIP', reason: 'NOT_A_COLLECTION', detail: `mimeType ${edit.mimeType}` }
  }
  if (edit.visibility === 'Parent') {
    return { action: 'SKIP', reason: 'NOT_A_ROOT', detail: 'a unit inside a course' }
  }
  const skipStatus = SKIP_STATUSES[edit.status] || (live && SKIP_STATUSES[live.status])
  if (skipStatus) {
    return { action: 'SKIP', reason: skipStatus, detail: `status ${edit.status}${live ? ` / live ${live.status}` : ''}` }
  }
  if (isSelfAssessment(edit)) {
    return { kind: 'SELF_ASSESSMENT', ...assessSelfAssessment(read, options) }
  }
  if (edit.primaryCategory !== 'Course') {
    return { action: 'SKIP', reason: 'NOT_A_COURSE', detail: `primaryCategory ${JSON.stringify(edit.primaryCategory ?? null)}` }
  }
  return { kind: 'COURSE', ...assessCourse(read, options) }
}

/** The versions a learner or an author can see. With no separate draft, the edit read is the live node itself. */
function visibleVersions(edit, live) {
  const hasLive = Boolean(live && LIVE_STATUSES.includes(live.status))
  const hasDraft = !LIVE_STATUSES.includes(edit.status)
  const versions = []
  if (hasDraft) {
    versions.push({ label: 'draft', tree: edit })
  }
  if (hasLive) {
    versions.push({ label: 'live', tree: live })
  } else if (!hasDraft) {
    versions.push({ label: 'live', tree: edit })
  }
  return { versions, hasLive, hasDraft }
}

const storedOn = (edit, live, hasLive) => [
  { label: 'edit', info: parseCompetencyInfo(edit.competencyInfo) },
  ...(hasLive && live !== edit ? [{ label: 'live', info: parseCompetencyInfo(live.competencyInfo) }] : []),
]

function assessSelfAssessment(read, options) {
  const { edit, live } = read
  const { versions, hasLive, hasDraft } = visibleVersions(edit, live)

  // competencyInfo names the competency, so a self assessment without one is left alone, and the
  // draft and the published copy must be the same competency (one value is written to both). Its
  // name may differ -- a language switch not yet published -- and the draft's is used, which the
  // next publish carries over (as with the level names).
  const competency = competencyOf(edit)
  if (!competency) {
    return { action: 'SKIP', reason: 'NO_COMPETENCY_ON_ROOT', detail: 'competencies_v1 names no single competency' }
  }
  if (hasLive && live !== edit) {
    const liveCompetency = competencyOf(live)
    if (!liveCompetency || liveCompetency.id !== competency.id) {
      return {
        action: 'SKIP',
        reason: 'LIVE_DRAFT_DIFFER',
        detail: `competency: draft ${JSON.stringify(competency)} vs live ${JSON.stringify(liveCompetency)}`,
      }
    }
  }

  const built = versions.map(version => ({ ...version, result: levelsForTree(version.tree, options) }))
  const failed = built.find(version => !version.result.ok)
  if (failed) {
    return { action: 'SKIP', reason: failed.result.reason, detail: `${failed.label}: ${failed.result.detail}` }
  }
  const [first, ...rest] = built
  // The same child must be the same level in both. Level names may differ: a rename shows in the
  // draft at once and in the published copy only after the next publish.
  const different = rest.find(version => !sameLevelChildren(version.result.links, first.result.links))
  if (different) {
    return {
      action: 'SKIP',
      reason: 'LIVE_DRAFT_DIFFER',
      detail: `${first.label} ${JSON.stringify(first.result.links)} vs ${different.label} ${JSON.stringify(different.result.links)}`,
    }
  }
  let planned = first.result.links

  // With no root draft only the published tree was mapped, but the children can still carry
  // unpublished edits. They must hold the same children, and a level a draft name does show must agree.
  if (!hasDraft && hasLive && edit !== live) {
    const conflict = editTreeConflict(edit, planned)
    if (conflict) {
      return { action: 'SKIP', reason: 'LIVE_DRAFT_DIFFER', detail: `edit-mode children: ${conflict}` }
    }
  }

  // Each mapped child read on its own: its current name and competencyInfo.
  const childErrors = read.childErrors || {}
  const failedChild = planned.find(link => childErrors[link.identifier] || !read.childNodes?.[link.identifier])
  if (failedChild) {
    return { action: 'ERROR', reason: 'CHILD_READ_FAILED', detail: `${failedChild.identifier}: ${childErrors[failedChild.identifier] || 'not read'}` }
  }

  // Renames, when official level names were looked up (options.rename). Level names then follow
  // each child's final name.
  let renames = []
  let renameKept = []
  if (options.rename) {
    if (options.entityError) {
      return { action: 'ERROR', reason: 'ENTITY_READ_FAILED', detail: options.entityError }
    }
    ;({ renames, kept: renameKept } = planRenames({
      edit,
      live: hasLive ? live : null,
      planned,
      official: options.official ?? null,
      officialReason: options.officialReason,
    }))
  }
  const finalName = new Map(renames.map(rename => [rename.identifier, rename.to]))
  const editNames = new Map((edit.children || []).map(child => [child.identifier, child.name]))
  planned = planned.map(link => {
    const parsed = levelFromName(finalName.get(link.identifier) ?? editNames.get(link.identifier))
    return parsed && parsed.level === link.level ? { ...link, name: parsed.name } : link
  })

  // competencyInfo names the competency in the content's language when the official list has it.
  const infoCompetency = { ...competency, name: cleanName(options.officialName) || competency.name }
  const rootInfo = selfAssessmentInfo(infoCompetency, planned)
  const info = {
    rootInfo,
    planned,
    renames,
    renameKept,
    versions: built.map(version => version.label),
    gaps: first.result.gaps,
    inferred: built.flatMap(version => version.result.inferred.map(entry => ({ version: version.label, ...entry }))),
    byName: built.flatMap(version => version.result.byName.map(entry => ({ version: version.label, ...entry }))),
    positionMismatch: built.flatMap(version => version.result.positionMismatch.map(entry => ({ version: version.label, ...entry }))),
  }

  const root = compareStored(storedOn(edit, live, hasLive), rootInfo)
  if (root.skip) {
    return { ...info, action: 'SKIP', ...root.skip }
  }

  // Each child's own value: written when missing or out of date, never over a different competency or level.
  const childWrites = []
  for (const link of planned) {
    const node = read.childNodes[link.identifier]
    const target = levelChildInfo(infoCompetency, link)
    const current = parseCompetencyInfo(node.competencyInfo)
    if (current === 'UNREADABLE' || (current !== null && !sameInfoStructure(current, target))) {
      return {
        ...info,
        action: 'SKIP',
        reason: 'EXISTING_CHILD_INFO_DIFFERS',
        detail: `${link.identifier} already holds ${JSON.stringify(node.competencyInfo)}; it is not overwritten automatically`,
      }
    }
    const rename = renames.find(entry => entry.identifier === link.identifier)
    if (rename || current === null || !sameInfo(current, target)) {
      childWrites.push({
        identifier: link.identifier,
        level: link.level,
        info: target,
        ...(rename ? { from: rename.from, to: rename.to } : {}),
      })
    }
  }

  if (!root.writeRoot && childWrites.length === 0) {
    return { ...info, writeRoot: false, childWrites, action: 'ALREADY_OK', reason: 'INFO_PRESENT', detail: 'competencyInfo already matches on the root and every child' }
  }
  const suffix = (info.byName.length > 0 ? '_BY_NAME' : '') + (info.inferred.length > 0 ? '_INFERRED' : '')
  const reasons = [
    root.reason && `${root.reason}${suffix}`,
    childWrites.length > 0 ? 'CHILD_INFO' : '',
    renames.length > 0 ? 'RENAME' : '',
  ].filter(Boolean)
  const details = [
    info.inferred.length > 0
      ? `level inferred for ${[...new Set(info.inferred.map(e => `${e.identifier} "${e.childName}" -> Level ${e.level}`))].join('; ')}`
      : '',
    childWrites.length > 0 ? `${childWrites.length} child(ren) get competencyInfo` : '',
    renames.length > 0 ? `${renames.length} renamed` : '',
  ].filter(Boolean)
  return { ...info, writeRoot: root.writeRoot, childWrites, action: 'UPDATE', reason: reasons.join('+'), detail: details.join('; ') }
}

/**
 * A course: competencyInfo from competencies_v1 (left exactly as it is), with each level's official
 * name. options.courseOfficial: { [competencyId]: { official: Map(level -> name), name } | { reason } } --
 * name is the competency's official name in the course's language, used over competencies_v1's.
 */
function assessCourse(read, options) {
  const { edit, live } = read
  const { hasLive } = visibleVersions(edit, live)
  const draftRefs = courseCompetencies(edit)
  if (draftRefs.reason) {
    return { action: 'SKIP', reason: draftRefs.reason, detail: draftRefs.detail || 'competencies_v1 cannot be read' }
  }
  if (draftRefs.refs.length === 0) {
    return { action: 'SKIP', reason: 'NO_COMPETENCY', detail: 'competencies_v1 names no competency' }
  }
  if (hasLive && live !== edit) {
    const liveRefs = courseCompetencies(live)
    if (liveRefs.reason || !sameCourseCompetencies(draftRefs.refs, liveRefs.refs)) {
      return {
        action: 'SKIP',
        reason: 'LIVE_DRAFT_DIFFER',
        detail: `competencies_v1: draft ${JSON.stringify(draftRefs.refs)} vs live ${JSON.stringify(liveRefs.refs ?? liveRefs.reason)}`,
      }
    }
  }
  if (options.entityError) {
    return { action: 'ERROR', reason: 'ENTITY_READ_FAILED', detail: options.entityError }
  }
  if (!options.courseOfficial) {
    return { action: 'SKIP', reason: 'NO_ENTITY_SERVICE', detail: 'course level names come from the competency service: pass --entity' }
  }
  const rootInfo = []
  for (const ref of draftRefs.refs) {
    const lookup = options.courseOfficial[ref.id] || { reason: 'COMPETENCY_NOT_FOUND' }
    if (ref.levels.length > 0 && !lookup.official) {
      return { action: 'SKIP', reason: lookup.reason, detail: `competency ${ref.id} "${ref.name}"` }
    }
    const levels = []
    for (const level of ref.levels) {
      const name = cleanName(lookup.official.get(level))
      if (!name) {
        return { action: 'SKIP', reason: 'NO_OFFICIAL_LEVEL_NAME', detail: `competency ${ref.id} "${ref.name}" has no official name for level ${level}` }
      }
      levels.push({ level, name })
    }
    rootInfo.push({ id: ref.id, name: cleanName(lookup.name) || ref.name, levels })
  }
  const info = { rootInfo, childWrites: [], levelsText: draftRefs.refs.map(ref => `${ref.id}:${ref.levels.join('/') || '-'}`).join(' ') }
  const root = compareStored(storedOn(edit, live, hasLive), rootInfo)
  if (root.skip) {
    return { ...info, action: 'SKIP', ...root.skip }
  }
  if (!root.writeRoot) {
    return { ...info, writeRoot: false, action: 'ALREADY_OK', reason: 'INFO_PRESENT', detail: 'competencyInfo already matches competencies_v1' }
  }
  return { ...info, writeRoot: true, action: 'UPDATE', reason: root.reason, detail: '' }
}

/** The same child writes (ids, names and values), in any order. */
export function sameChildWrites(a = [], b = []) {
  const key = list =>
    list
      .map(write => `${write.identifier}|${write.level}|${write.from ?? ''}|${write.to ?? ''}|${infoKey(write.info, true)}`)
      .sort()
      .join('\n')
  return key(a) === key(b)
}

/** The system-update body for a root: competencyInfo only, as an array of objects. */
export function rootUpdateBody(rootInfo) {
  return { request: { collection: { competencyInfo: rootInfo } } }
}

/** The system-update body for a self assessment child: its competencyInfo, and its new name when renamed. */
export function childUpdateBody(write) {
  return { request: { content: { competencyInfo: write.info, ...(write.to ? { name: write.to } : {}) } } }
}

/** The body that puts a child back: its earlier name and competencyInfo ([] when it had none). */
export function childRestoreBody(write, previousInfo) {
  return { request: { content: { competencyInfo: previousInfo ?? [], ...(write.to ? { name: write.from } : {}) } } }
}

const childIds = tree => (Array.isArray(tree?.children) ? tree.children : []).map(child => child?.identifier).join(' ')

/**
 * Compares a root (and its written children) before and after the write. Returns the problems
 * found -- an empty list means only competencyInfo (and planned names) changed, to the planned values.
 *
 * before/after: { edit, live, children: { [id]: { edit, live } } } -- children read on their own.
 */
export function verifyAfterWrite({ before, after, rootInfo, childWrites = [] }) {
  const problems = []
  for (const version of ['edit', 'live']) {
    const was = before[version]
    const now = after[version]
    if (!was) {
      continue
    }
    if (!now) {
      problems.push(`${version}: could not be read back`)
      continue
    }
    if (!sameInfo(parseCompetencyInfo(now.competencyInfo), rootInfo)) {
      problems.push(`${version}: competencyInfo is ${JSON.stringify(now.competencyInfo ?? null)}, expected the planned value`)
    }
    if (childIds(was) !== childIds(now)) {
      problems.push(`${version}: the children changed (${childIds(was)} -> ${childIds(now)})`)
    }
    for (const field of PRESERVED_ROOT_FIELDS) {
      if (JSON.stringify(was[field] ?? null) !== JSON.stringify(now[field] ?? null)) {
        problems.push(`${version}: root field ${field} changed`)
      }
    }
    const lost = Object.keys(was).filter(key => !(key in now) && was[key] !== null && was[key] !== undefined)
    if (lost.length > 0) {
      problems.push(`${version}: root fields disappeared: ${lost.join(', ')}`)
    }
  }
  // The child writes reach the node and its draft copy, so both reads must show them.
  for (const write of childWrites) {
    for (const version of ['edit', 'live']) {
      const was = before.children?.[write.identifier]?.[version]
      const now = after.children?.[write.identifier]?.[version]
      if (!was) {
        continue
      }
      if (!now) {
        problems.push(`child ${write.identifier} (${version}): could not be read back`)
        continue
      }
      if (!sameInfo(parseCompetencyInfo(now.competencyInfo), write.info)) {
        problems.push(`child ${write.identifier} (${version}): competencyInfo is ${JSON.stringify(now.competencyInfo ?? null)}`)
      }
      const expectedName = write.to ?? was.name
      if (now.name !== expectedName) {
        problems.push(`child ${write.identifier} (${version}): name is "${now.name}", expected "${expectedName}"`)
      }
      for (const field of PRESERVED_CHILD_FIELDS) {
        if (JSON.stringify(was[field] ?? null) !== JSON.stringify(now[field] ?? null)) {
          problems.push(`child ${write.identifier} (${version}): field ${field} changed`)
        }
      }
    }
  }
  return problems
}

/**
 * Whether the compositesearch mapping can take competencyInfo as an array of objects. The field
 * must be unmapped or an object/nested mapping (an existing text mapping would make every write fail
 * to index), its id/name/identifier must not be numeric, and the index must have room for the nested
 * fields the dynamic template will add. `mappings`: the GET <index>/_mapping response.
 */
export function checkSearchMapping(mappings, nestedLimit = 50) {
  const problems = []
  const notes = []
  for (const [index, body] of Object.entries(mappings || {})) {
    const properties = body?.mappings?.properties ?? body?.mappings?._doc?.properties ?? {}
    let nested = 0
    const walk = props => {
      for (const field of Object.values(props || {})) {
        if (field?.type === 'nested') {
          nested++
        }
        walk(field?.properties)
      }
    }
    walk(properties)
    const field = properties.competencyInfo
    let needed = 0
    if (!field) {
      needed = 2
      notes.push(`${index}: competencyInfo not mapped yet (the dynamic template will add it as nested)`)
    } else {
      if (field.type && field.type !== 'nested' && field.type !== 'object') {
        problems.push(`${index}: competencyInfo is mapped as ${field.type}; arrays of objects would fail indexing`)
      }
      const levels = field.properties?.levels
      if (!levels) {
        needed = 1
      } else if (levels.type && levels.type !== 'nested' && levels.type !== 'object') {
        problems.push(`${index}: competencyInfo.levels is mapped as ${levels.type}`)
      }
      for (const [path, mapping] of [
        ['id', field.properties?.id],
        ['name', field.properties?.name],
        ['levels.name', levels?.properties?.name],
        ['levels.identifier', levels?.properties?.identifier],
      ]) {
        if (mapping?.type && !['text', 'keyword'].includes(mapping.type)) {
          problems.push(`${index}: competencyInfo.${path} is mapped as ${mapping.type}, but holds text`)
        }
      }
      const level = levels?.properties?.level
      if (level?.type && !['long', 'integer', 'short', 'float', 'double', 'text', 'keyword'].includes(level.type)) {
        problems.push(`${index}: competencyInfo.levels.level is mapped as ${level.type}`)
      }
      notes.push(`${index}: competencyInfo mapped as ${field.type || 'object'}`)
    }
    if (nested + needed > nestedLimit) {
      problems.push(`${index}: ${nested} nested fields + ${needed} new would pass the limit of ${nestedLimit}`)
    } else {
      notes.push(`${index}: ${nested} nested fields, ${needed} to add, limit ${nestedLimit}`)
    }
  }
  if (Object.keys(mappings || {}).length === 0) {
    problems.push('no mapping returned for the index')
  }
  return { ok: problems.length === 0, problems, notes }
}

/** Normalises discovered ids: strips ".img", drops blanks and repeats, keeps order. */
export function normaliseIds(ids) {
  const seen = new Set()
  const out = []
  for (const raw of ids) {
    const id = String(raw ?? '').trim().replace(/\.img$/, '')
    if (id && !seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
  }
  return out
}

const csvCell = value => {
  const text = value === null || value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export const REPORT_COLUMNS = [
  'identifier',
  'kind',
  'primaryCategory',
  'name',
  'status',
  'liveStatus',
  'action',
  'reason',
  'detail',
  'childCount',
  'levels',
  'gaps',
  'positionMismatch',
  'inferred',
  'byName',
  'writeRoot',
  'childWrites',
  'renames',
  'renameKept',
  'plannedInfo',
  'result',
]

export function toCsv(rows) {
  return [REPORT_COLUMNS.join(','), ...rows.map(row => REPORT_COLUMNS.map(column => csvCell(row[column])).join(','))].join('\n') + '\n'
}
