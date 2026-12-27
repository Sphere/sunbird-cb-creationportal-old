/**
 * Self assessment level children -- one child per competency level, named "Level N : <level name>"
 * when it is created (and renamed the same way when its competency or language changes).
 *
 * These helpers read a child's level from its name and match children to levels. The record of
 * which child is which level is the root's `competencyInfo` (see competency-info.ts).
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
 * Same pattern as scripts/competency-info/lib.mjs: keep the two in step.
 */
const LEVEL_NAME = /^\s*(?:level|lvl|l)\s*(\d+)(?!\d)([\s\S]*)$/i
/** What may sit between the number and the name: spaces, ":", "-", dashes, "." and ")". */
const LEVEL_SEPARATORS = /^[\s:\-\u2013\u2014.)]+/

/** The first of the values that is a non-empty string. */
function firstText(...values: unknown[]): string | undefined {
  return values.find((value): value is string => typeof value === 'string' && value !== '')
}

/** Read the level number and level name out of a level child's name, or null when it has none. */
export function levelFromName(name: unknown): { level: number; name: string } | null {
  if (typeof name !== 'string') {
    return null
  }
  const match = LEVEL_NAME.exec(name)
  if (!match) {
    return null
  }
  // Separators are stripped here, not in LEVEL_NAME: one pattern for both backtracked badly on long names.
  return { level: Number(match[1]), name: (match[2] ?? '').replace(LEVEL_SEPARATORS, '').trim() }
}

const byLevel = (a: CompetencyLevelLink, b: CompetencyLevelLink): number => a.level - b.level || a.identifier.localeCompare(b.identifier)

/** Each child's level, from the children's names. Children without a level name are left out. */
export function levelLinksFromChildren(children: unknown): CompetencyLevelLink[] {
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
 * The links to keep for a self assessment's current children: the level in a child's name, else
 * the stored link for that child (a backfilled level the name does not show). Links for children
 * that are no longer there are dropped.
 */
export function mergeLevelLinks(children: unknown, stored: CompetencyLevelLink[]): CompetencyLevelLink[] {
  if (!Array.isArray(children)) {
    return []
  }
  const fromNames = levelLinksFromChildren(children)
  const named = new Set(fromNames.map(link => link.identifier))
  const ids = new Set(
    children.map(child => (child as { identifier?: unknown } | null)?.identifier).filter((id): id is string => typeof id === 'string'),
  )
  const kept = stored.filter(link => ids.has(link.identifier) && !named.has(link.identifier))
  return [...fromNames, ...kept].sort(byLevel)
}

/** Add one child's link, replacing any earlier link for the same child. */
export function withLevelLink(links: CompetencyLevelLink[], link: CompetencyLevelLink): CompetencyLevelLink[] {
  return [...links.filter(existing => existing.identifier !== link.identifier), link].sort(byLevel)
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
  // line, so whitespace runs collapse to one space. Same rule as scripts/competency-info.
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
    const name = firstText(raw.levelName, raw.name) ?? 'Resource'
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
 * child's name, else from the root's stored competencyInfo. Children with no known level then take the levels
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
      if (left === right) {
        return 0
      }
      return left === undefined ? 1 : -1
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
