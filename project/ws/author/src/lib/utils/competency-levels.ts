import { parseJsonList } from './json-field'

/**
 * `competencyLevels` -- which child of a self assessment is which competency level.
 *
 * A self assessment is a course with one assessment child per competency level, named
 * "Level N : <level name>" when it is created (and renamed the same way when its
 * competency or language changes). Nothing else on the content recorded the level, so the
 * learner portal took a child's level from its position. That is wrong whenever a level
 * failed to create (every later level shifts down one) or a competency's levels do not
 * start at 1. This map, kept on the root, is the record of each child's level.
 *
 * On the wire it is a JSON string, like `competencies_v1` (see EditorService
 * JSON_STRING_FIELDS): compositesearch maps unknown fields as text, and an array of objects
 * would fail indexing and stop the indexer job. Sunbird Spark reads it back as an array, so
 * always read it through parseCompetencyLevels.
 */
export interface CompetencyLevelLink {
  /** The competency level number, e.g. 3 for "Level 3 : Advanced". */
  level: number
  /** The level name, e.g. "Advanced". */
  name: string
  /** The do_ id of the assessment child that tests this level. */
  identifier: string
}

/**
 * "Level 3 : Advanced" -- the name every self assessment level child is given. Older self
 * assessments were named by hand ("Level 1-...", "LEVEL 5- ...", "Level 5 : - ...", "L1 ..."), so
 * those read too. The number must come straight after "Level"/"L": "LAM" is not a level.
 * Same pattern as scripts/self-assessment-levels/lib.mjs: keep the two in step.
 */
const LEVEL_NAME = /^\s*(?:level|lvl|l)\s*(\d+)(?!\d)\s*(?:[:\-\u2013\u2014.)]\s*)*([\s\S]*)$/i

/** Read the level number and level name out of a level child's name, or null when it has none. */
export function levelFromName(name: unknown): { level: number; name: string } | null {
  if (typeof name !== 'string') {
    return null
  }
  const match = LEVEL_NAME.exec(name)
  if (!match) {
    return null
  }
  return { level: Number(match[1]), name: (match[2] ?? '').trim() }
}

const byLevel = (a: CompetencyLevelLink, b: CompetencyLevelLink): number => a.level - b.level || a.identifier.localeCompare(b.identifier)

/** The map for a self assessment's children, from their names. Children without a level name are left out. */
export function buildCompetencyLevels(children: unknown): CompetencyLevelLink[] {
  if (!Array.isArray(children)) {
    return []
  }
  const links: CompetencyLevelLink[] = []
  for (const child of children) {
    const { identifier, name } = (child ?? {}) as { identifier?: unknown; name?: unknown }
    const parsed = levelFromName(name)
    if (typeof identifier === 'string' && identifier !== '' && parsed) {
      links.push({ level: parsed.level, name: parsed.name, identifier })
    }
  }
  return links.sort(byLevel)
}

/**
 * The map to keep for a self assessment's current children: the level in a child's name, else
 * the stored link for that child (a backfilled level the name does not show). Links for children
 * that are no longer there are dropped.
 */
export function mergeCompetencyLevels(children: unknown, stored: CompetencyLevelLink[]): CompetencyLevelLink[] {
  if (!Array.isArray(children)) {
    return []
  }
  const fromNames = buildCompetencyLevels(children)
  const named = new Set(fromNames.map(link => link.identifier))
  const ids = new Set(
    children.map(child => (child as { identifier?: unknown } | null)?.identifier).filter((id): id is string => typeof id === 'string'),
  )
  const kept = stored.filter(link => ids.has(link.identifier) && !named.has(link.identifier))
  return [...fromNames, ...kept].sort(byLevel)
}

/** Add one child's link to the map, replacing any earlier link for the same child. */
export function withCompetencyLevel(links: CompetencyLevelLink[], link: CompetencyLevelLink): CompetencyLevelLink[] {
  return [...links.filter(existing => existing.identifier !== link.identifier), link].sort(byLevel)
}

/** Read a stored map that may arrive as a JSON string or an array. Malformed entries are dropped. */
export function parseCompetencyLevels(raw: unknown): CompetencyLevelLink[] {
  const links: CompetencyLevelLink[] = []
  for (const entry of parseJsonList(raw)) {
    const { level, name, identifier } = (entry ?? {}) as { level?: unknown; name?: unknown; identifier?: unknown }
    const levelNumber = Number(level)
    if (typeof identifier === 'string' && identifier !== '' && level !== null && level !== '' && Number.isInteger(levelNumber)) {
      links.push({ level: levelNumber, name: typeof name === 'string' ? name : '', identifier })
    }
  }
  return links.sort(byLevel)
}

/** Whether two maps link the same children to the same levels and names, in any order. */
export function sameCompetencyLevels(a: CompetencyLevelLink[], b: CompetencyLevelLink[]): boolean {
  if (a.length !== b.length) {
    return false
  }
  const left = [...a].sort(byLevel)
  const right = [...b].sort(byLevel)
  return left.every((link, i) => link.level === right[i].level && link.name === right[i].name && link.identifier === right[i].identifier)
}

/** One level of a competency, as a self assessment level child is named after it. */
export interface CompetencyLevelSpec {
  level: number
  name: string
  description: string
}

/** The child name for a competency level: "Level 3 : Advanced". */
export function levelChildName(spec: { level: number; name: string }): string {
  // Some official level names carry line breaks (even whole paragraphs); a resource title is one
  // line, so whitespace runs collapse to one space. Same rule as scripts/self-assessment-levels.
  const name =
    String(spec.name ?? '')
      .replace(/\s+/g, ' ')
      .trim() || 'Resource'
  return `Level ${spec.level} : ${name}`
}

/**
 * A competency's levels from the entity API (levelNumber/levelName, or level/name), in level
 * order. A level without a whole level number cannot be matched to a child and is left out;
 * a repeated level number keeps its first entry.
 */
export function levelsOfCompetency(levels: unknown): CompetencyLevelSpec[] {
  if (!Array.isArray(levels)) {
    return []
  }
  const specs = new Map<number, CompetencyLevelSpec>()
  for (const entry of levels) {
    const raw = (entry ?? {}) as { levelNumber?: unknown; level?: unknown; levelName?: unknown; name?: unknown; description?: unknown }
    const number = raw.levelNumber ?? raw.level
    const level = Number(number)
    if (number === null || number === undefined || number === '' || !Number.isInteger(level) || specs.has(level)) {
      continue
    }
    const name =
      typeof raw.levelName === 'string' && raw.levelName ? raw.levelName : typeof raw.name === 'string' && raw.name ? raw.name : 'Resource'
    specs.set(level, { level, name, description: typeof raw.description === 'string' ? raw.description : '' })
  }
  return [...specs.values()].sort((a, b) => a.level - b.level)
}

/** What changing a self assessment's competency does to its level children. */
export interface CompetencyLevelPlan {
  /** Existing children renamed to a level of the new competency. */
  renames: Array<CompetencyLevelSpec & { identifier: string }>
  /** Levels of the new competency with no child yet: they are created. */
  toCreate: CompetencyLevelSpec[]
  /** Children with no level in the new competency: kept as they are, and reported. */
  unmatched: Array<{ identifier: string; name: string }>
}

/**
 * Matches a self assessment's level children to the levels of a newly chosen competency.
 *
 * A child keeps its level number: "Level 3 : Proficient" becomes the new competency's Level 3,
 * so its questions stay at the difficulty they were written for. The level comes from the
 * child's name, else from the stored map. Children with no known level then take the levels
 * still free, in order -- the old position-based pairing, kept for them alone.
 */
export function planCompetencyChange(
  children: Array<{ identifier: string; name?: unknown }>,
  storedLinks: CompetencyLevelLink[],
  levels: CompetencyLevelSpec[],
): CompetencyLevelPlan {
  const storedLevel = new Map(storedLinks.map(link => [link.identifier, link.level]))
  const levelOf = (child: { identifier: string; name?: unknown }): number | undefined =>
    levelFromName(child.name)?.level ?? storedLevel.get(child.identifier)

  const free = new Map(levels.map(spec => [spec.level, spec]))
  const renames: CompetencyLevelPlan['renames'] = []
  const unknown: Array<{ identifier: string; name?: unknown }> = []
  const leftover: Array<{ identifier: string; name?: unknown }> = []

  for (const child of children) {
    const level = levelOf(child)
    if (level === undefined) {
      unknown.push(child)
      continue
    }
    const spec = free.get(level)
    if (spec) {
      renames.push({ ...spec, identifier: child.identifier })
      free.delete(level)
    } else {
      leftover.push(child)
    }
  }
  for (const child of unknown) {
    const next = free.values().next()
    if (next.done) {
      leftover.push(child)
      continue
    }
    renames.push({ ...next.value, identifier: child.identifier })
    free.delete(next.value.level)
  }

  return {
    renames,
    toCreate: [...free.values()],
    unmatched: leftover.map(child => ({ identifier: child.identifier, name: typeof child.name === 'string' ? child.name : '' })),
  }
}

/** Level children in level order. Children without a level name keep their order, after the rest. */
export function orderByLevel(identifiers: string[], names: Map<string, unknown>): string[] {
  const levelOf = (identifier: string) => levelFromName(names.get(identifier))?.level
  return [...identifiers].sort((a, b) => {
    const left = levelOf(a)
    const right = levelOf(b)
    if (left === undefined || right === undefined) {
      return left === undefined ? (right === undefined ? 0 : 1) : -1
    }
    return left - right
  })
}

const levelList = (levels: number[]): string => {
  const labels = [...levels].sort((a, b) => a - b).map(level => `Level ${level}`)
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}` : labels[0]
}

/**
 * What to tell the author after a competency change, or '' when it all went through with
 * nothing to point out.
 */
export function levelChangeMessage(added: number[], failed: number[], unmatchedNames: string[]): string {
  const notes: string[] = []
  if (added.length > 0) {
    notes.push(`Added ${levelList(added)} for this competency. Add questions to ${added.length > 1 ? 'them' : 'it'}.`)
  }
  if (failed.length > 0) {
    notes.push(`${levelList(failed)} could not be updated. Choose the competency again to retry.`)
  }
  const named = unmatchedNames.map(name => `"${name || 'Untitled'}"`)
  if (named.length === 1) {
    notes.push(`${named[0]} is not a level of this competency, so it was kept as it is with its questions.`)
  } else if (named.length > 1) {
    notes.push(`${named.join(', ')} are not levels of this competency, so they were kept as they are with their questions.`)
  }
  return notes.join(' ')
}
