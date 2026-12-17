/**
 * Pure decision logic for the competencyLevels backfill -- no I/O, so it is unit tested
 * (lib.test.mjs) and the dry run and the apply run decide exactly the same way.
 *
 * The level of a self assessment's child comes from its name, "Level N : <level name>", which
 * every creation path writes and authors cannot edit (older hand-named forms read too). With
 * official level names supplied, it also plans renames to that uniform name. The rules mirror the portal's
 * project/ws/author/src/lib/utils/competency-levels.ts: keep the two in step.
 */

/**
 * Same pattern as the portal's LEVEL_NAME. Accepts the name the portal writes, "Level 3 : Advanced",
 * and the hand-typed forms found on stage: "Level 1-...", "level 4-...", "LEVEL 5- ...",
 * "Level 5 : - ...", "L1 ...". The number must be the first thing after "Level"/"L", so a topic
 * name such as "LAM" or "IUCD/PPIUCD" never reads as a level.
 */
const LEVEL_NAME = /^\s*(?:level|lvl|l)\s*(\d+)(?!\d)\s*(?:[:\-\u2013\u2014.)]\s*)*([\s\S]*)$/i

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
  return { level: Number(match[1]), name: (match[2] ?? '').trim() }
}

const byLevel = (a, b) => a.level - b.level || a.identifier.localeCompare(b.identifier)

/**
 * Read a stored map (JSON string or array). Malformed entries are dropped. Returns null when
 * absent -- including an empty list, which a rollback writes and every reader treats as "no map".
 * Text that is not a JSON list returns [] (a map is there but unreadable, so it is not overwritten).
 */
export function parseStoredLevels(raw) {
  if (raw === null || raw === undefined || raw === '') {
    return null
  }
  let list = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) {
    return []
  }
  if (list.length === 0) {
    return null
  }
  const links = []
  for (const entry of list) {
    const level = Number(entry?.level)
    if (
      typeof entry?.identifier === 'string' &&
      entry.identifier !== '' &&
      entry.level !== null &&
      entry.level !== '' &&
      Number.isInteger(level)
    ) {
      links.push({ level, name: typeof entry.name === 'string' ? entry.name : '', identifier: entry.identifier })
    }
  }
  return links.sort(byLevel)
}

export function sameLevels(a, b) {
  if (!a || !b || a.length !== b.length) {
    return false
  }
  const left = [...a].sort(byLevel)
  const right = [...b].sort(byLevel)
  return left.every((link, i) => link.level === right[i].level && link.name === right[i].name && link.identifier === right[i].identifier)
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
  return { official: names }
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

/** The system-update body that renames one child. */
export function childRenameBody(name) {
  return { request: { content: { name } } }
}

/**
 * The level map for one version (draft or live) of a self assessment, or the reason it cannot
 * be built safely. Never guesses: a child without a level name, a repeated level or a nested
 * child stops it.
 */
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

/** Children ids and names, for checking nothing but competencyLevels changed. */
export function childrenFingerprint(tree) {
  const children = Array.isArray(tree?.children) ? tree.children : []
  return children.map(child => `${child.identifier}|${child.name ?? ''}|${child.status ?? ''}`).join('\n')
}

/** Root fields an update to competencyLevels must leave exactly as they were. */
export const PRESERVED_ROOT_FIELDS = ['name', 'status', 'competency', 'competencies_v1', 'lang', 'mimeType', 'channel', 'createdBy']

/**
 * Compares a self assessment before and after the write. Returns the problems found -- an
 * empty list means only competencyLevels changed, and it now holds the planned map.
 */
export function verifyAfterWrite({ before, after, planned, renames = [] }) {
  const problems = []
  const newName = new Map(renames.map(rename => [rename.identifier, rename.to]))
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
    if (!sameLevels(parseStoredLevels(now.competencyLevels), planned)) {
      problems.push(`${version}: competencyLevels is ${JSON.stringify(now.competencyLevels ?? null)}, expected the planned map`)
    }
    // The renames reach the child nodes, which the edit-mode read shows. The published copy keeps
    // its names until the next publish.
    const expected =
      version === 'edit' && newName.size > 0
        ? { children: (was.children || []).map(child => (newName.has(child.identifier) ? { ...child, name: newName.get(child.identifier) } : child)) }
        : was
    if (childrenFingerprint(expected) !== childrenFingerprint(now)) {
      problems.push(`${version}: the children are not as planned`)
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
  return problems
}

const isSelfAssessment = root => root?.competency === true || root?.competency === 'true'

/**
 * Decides what the backfill does with one self assessment.
 *
 * @param edit  the edit-mode hierarchy root (draft if there is one, else the live node), or null
 * @param live  the published hierarchy root, or null when there is no published version
 * @returns { action: 'UPDATE' | 'ALREADY_OK' | 'SKIP' | 'ERROR', reason, detail, planned, ... }
 */
export function assess({ edit, live, editError, liveError }, options = {}) {
  if (editError || !edit) {
    return { action: 'ERROR', reason: 'READ_FAILED', detail: editError || 'no content in the edit-mode read' }
  }
  if (liveError) {
    return { action: 'ERROR', reason: 'LIVE_READ_FAILED', detail: liveError }
  }
  if (!isSelfAssessment(edit)) {
    return { action: 'SKIP', reason: 'NOT_SELF_ASSESSMENT', detail: `competency is ${JSON.stringify(edit.competency ?? null)}` }
  }
  if (edit.mimeType && edit.mimeType !== 'application/vnd.ekstep.content-collection') {
    return { action: 'SKIP', reason: 'NOT_A_COLLECTION', detail: `mimeType ${edit.mimeType}` }
  }
  const skipStatus = SKIP_STATUSES[edit.status] || (live && SKIP_STATUSES[live.status])
  if (skipStatus) {
    return { action: 'SKIP', reason: skipStatus, detail: `status ${edit.status}${live ? ` / live ${live.status}` : ''}` }
  }

  // The versions a learner or an author can see. With no separate draft, the edit read is the
  // live node itself.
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

  const built = versions.map(version => ({ ...version, result: levelsForTree(version.tree, options) }))
  const failed = built.find(version => !version.result.ok)
  if (failed) {
    return { action: 'SKIP', reason: failed.result.reason, detail: `${failed.label}: ${failed.result.detail}` }
  }
  const [first, ...rest] = built
  // The same child must be the same level in both. Level names may differ: a rename shows in the
  // draft at once and in the published copy only after the next publish. The map takes the
  // draft's names, which that publish carries over.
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
  // unpublished edits (seen on stage: every child renamed "IUCD/PPIUCD"). They must hold the same
  // children, and a level a draft name does show must agree with the map.
  if (!hasDraft && hasLive && edit !== live) {
    const conflict = editTreeConflict(edit, planned)
    if (conflict) {
      return { action: 'SKIP', reason: 'LIVE_DRAFT_DIFFER', detail: `edit-mode children: ${conflict}` }
    }
  }
  // Renames, when official level names were looked up (options.rename). The map's level names
  // then follow each child's final name, so the portal finds the map up to date.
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
    const finalName = new Map(renames.map(rename => [rename.identifier, rename.to]))
    const editNames = new Map((edit.children || []).map(child => [child.identifier, child.name]))
    planned = planned.map(link => {
      const parsed = levelFromName(finalName.get(link.identifier) ?? editNames.get(link.identifier))
      return parsed && parsed.level === link.level ? { ...link, name: parsed.name } : link
    })
  }

  const info = {
    planned,
    renames,
    renameKept,
    versions: built.map(version => version.label),
    gaps: first.result.gaps,
    inferred: built.flatMap(version => version.result.inferred.map(entry => ({ version: version.label, ...entry }))),
    byName: built.flatMap(version => version.result.byName.map(entry => ({ version: version.label, ...entry }))),
    positionMismatch: built.flatMap(version => version.result.positionMismatch.map(entry => ({ version: version.label, ...entry }))),
  }

  const stored = [
    { label: 'edit', links: parseStoredLevels(edit.competencyLevels) },
    ...(hasLive ? [{ label: 'live', links: parseStoredLevels(live.competencyLevels) }] : []),
  ]
  const present = stored.filter(entry => entry.links !== null)
  const wrong = present.find(entry => !sameLevelChildren(entry.links, planned))
  if (wrong) {
    return {
      ...info,
      action: 'SKIP',
      reason: 'EXISTING_MAP_DIFFERS',
      detail: `${wrong.label} already holds ${JSON.stringify(wrong.links)}; it is not overwritten automatically`,
    }
  }
  const writeMap = present.length !== stored.length || present.some(entry => !sameLevels(entry.links, planned))
  if (!writeMap && renames.length === 0) {
    return { ...info, writeMap, action: 'ALREADY_OK', reason: 'MAP_PRESENT', detail: 'competencyLevels already matches the children' }
  }
  const mapReason = !writeMap ? '' : present.length === 0 ? 'MAP_MISSING' : present.length < stored.length ? 'MAP_PARTLY_MISSING' : 'MAP_NAMES_UPDATED'
  const suffix = (info.byName.length > 0 ? '_BY_NAME' : '') + (info.inferred.length > 0 ? '_INFERRED' : '')
  const reasons = [mapReason && `${mapReason}${suffix}`, renames.length > 0 ? 'RENAME' : ''].filter(Boolean)
  const details = [
    info.inferred.length > 0
      ? `level inferred for ${[...new Set(info.inferred.map(e => `${e.identifier} "${e.childName}" -> Level ${e.level}`))].join('; ')}`
      : '',
    renames.length > 0 ? `${renames.length} child(ren) renamed` : '',
  ].filter(Boolean)
  return { ...info, writeMap, action: 'UPDATE', reason: reasons.join('+'), detail: details.join('; ') }
}

/** The system-update body: competencyLevels only, as a JSON string (see the portal's JSON_STRING_FIELDS). */
export function systemUpdateBody(planned) {
  return { request: { collection: { competencyLevels: JSON.stringify(planned) } } }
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
  'writeMap',
  'renames',
  'renameKept',
  'plannedMap',
  'result',
]

export function toCsv(rows) {
  return [REPORT_COLUMNS.join(','), ...rows.map(row => REPORT_COLUMNS.map(column => csvCell(row[column])).join(','))].join('\n') + '\n'
}
