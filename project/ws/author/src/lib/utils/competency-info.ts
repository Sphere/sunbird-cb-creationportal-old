import { CompetencyLevelLink } from './competency-levels'

/**
 * `competencyInfo` -- the competency a content tests, with its levels, kept next to
 * `competencies_v1` (which stays exactly as it was).
 *
 *  - Self assessment root: every level, each with the `identifier` of the child that tests it.
 *    The learner portal used to take a child's level from its position, which is wrong whenever
 *    a level failed to create or a competency's levels do not start at 1.
 *  - Self assessment level child: its own level, no identifier.
 *  - Course: the levels it covers, no identifier.
 *
 * Always a list, even with one competency, and always this shape on the wire: an ARRAY of
 * objects, never a JSON string. knowlg stores it as JSON in the graph and returns an array. The
 * search index maps it as `nested` only on stage so far (reindexed December 2026); UAT and
 * production still need that mapping before a search can filter on it. The shape must never
 * change -- `id` always a string, `level` always a whole number, `name` always a string -- or
 * indexing the field fails.
 */
export interface CompetencyInfoLevel {
  level: number
  name: string
  /** Self assessment root only: the do_ id of the child that tests this level. */
  identifier?: string
}

export interface CompetencyInfo {
  id: string
  name: string
  levels: CompetencyInfoLevel[]
}

/** A competency as competencies_v1 names it. */
export interface CompetencyRef {
  id: string
  name: string
}

/** One line, single spaces: some official level names carry line breaks or whole paragraphs. */
export function cleanName(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

function asList(raw: unknown): unknown[] {
  let value = raw
  if (typeof value === 'string') {
    if (value.trim() === '') {
      return []
    }
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  if (Array.isArray(value)) {
    return value
  }
  return value && typeof value === 'object' ? [value] : []
}

const wholeNumber = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return undefined
  }
  const number = Number(value)
  return Number.isInteger(number) ? number : undefined
}

const byLevel = (a: CompetencyInfoLevel, b: CompetencyInfoLevel): number =>
  a.level - b.level || (a.identifier ?? '').localeCompare(b.identifier ?? '')

/**
 * The competencies named in competencies_v1, in order, one per id. It arrives as a JSON string,
 * an array, or (on older content) a single object; entries without a competencyId are skipped.
 */
export function competencyRefs(competencies_v1: unknown): CompetencyRef[] {
  const refs = new Map<string, CompetencyRef>()
  for (const entry of asList(competencies_v1)) {
    const { competencyId, competencyName } = (entry ?? {}) as { competencyId?: unknown; competencyName?: unknown }
    const id = competencyId === null || competencyId === undefined ? '' : String(competencyId).trim()
    if (id !== '' && !refs.has(id)) {
      refs.set(id, { id, name: typeof competencyName === 'string' ? competencyName : '' })
    }
  }
  return [...refs.values()]
}

/** Read a stored competencyInfo (array, JSON string or a single object). Malformed parts are dropped. */
export function parseCompetencyInfo(raw: unknown): CompetencyInfo[] {
  const infos: CompetencyInfo[] = []
  for (const entry of asList(raw)) {
    const { id, name, levels } = (entry ?? {}) as { id?: unknown; name?: unknown; levels?: unknown }
    const competencyId = id === null || id === undefined ? '' : String(id).trim()
    if (competencyId !== '') {
      const parsedLevels = (Array.isArray(levels) ? levels : [])
        .map(parseLevel)
        .filter((level): level is CompetencyInfoLevel => level !== null)
      infos.push({ id: competencyId, name: typeof name === 'string' ? name : '', levels: parsedLevels.sort(byLevel) })
    }
  }
  return infos
}

/** One stored level, or null when it has no whole-number level. */
function parseLevel(rawLevel: unknown): CompetencyInfoLevel | null {
  const item = (rawLevel ?? {}) as { level?: unknown; name?: unknown; identifier?: unknown }
  const level = wholeNumber(item.level)
  if (level === undefined) {
    return null
  }
  return {
    level,
    name: typeof item.name === 'string' ? item.name : '',
    ...(typeof item.identifier === 'string' && item.identifier !== '' ? { identifier: item.identifier } : {}),
  }
}

/** The self assessment root's value: the competency with each level's child. */
export function selfAssessmentCompetencyInfo(competency: CompetencyRef, links: CompetencyLevelLink[]): CompetencyInfo[] {
  return [
    {
      id: competency.id,
      name: competency.name,
      levels: links.map(link => ({ level: link.level, name: cleanName(link.name), identifier: link.identifier })).sort(byLevel),
    },
  ]
}

/** A self assessment level child's value: the competency with that one level. */
export function levelChildCompetencyInfo(competency: CompetencyRef, level: { level: number; name: string }): CompetencyInfo[] {
  return [{ id: competency.id, name: competency.name, levels: [{ level: level.level, name: cleanName(level.name) }] }]
}

/**
 * The levels the self assessment root records, by child: the links to keep matching children
 * by. Only levels of `competencyId` when it is given.
 */
export function storedLevelLinks(raw: unknown, competencyId?: string): CompetencyLevelLink[] {
  return parseCompetencyInfo(raw)
    .filter(info => competencyId === undefined || info.id === competencyId)
    .flatMap(info => info.levels)
    .filter((level): level is CompetencyInfoLevel & { identifier: string } => typeof level.identifier === 'string')
    .map(level => ({ level: level.level, name: level.name, identifier: level.identifier }))
}

/** A competency's official name for one level, from the entity API's levels (levelNumber/levelName). */
export function officialLevelName(levels: unknown, level: number): string {
  for (const entry of Array.isArray(levels) ? levels : []) {
    const raw = (entry ?? {}) as { levelNumber?: unknown; level?: unknown; levelName?: unknown; name?: unknown }
    if (wholeNumber(raw.levelNumber ?? raw.level) === level) {
      return cleanName(raw.levelName) || cleanName(raw.name)
    }
  }
  return ''
}

/**
 * A course's value, from its competencies_v1 entries ({competencyId, competencyName, level}),
 * one entry per competency with its levels in order. `levelName` gives each level's name; a
 * level it does not know keeps the name `previous` held for it, else ''. `competencyName` gives
 * each competency's name (in the course's language); where it gives none, competencies_v1's is used.
 */
export function courseCompetencyInfo(
  competencies_v1: unknown,
  levelName: (competencyId: string, level: number) => string,
  previous: CompetencyInfo[] = [],
  competencyName?: (competencyId: string) => string,
): CompetencyInfo[] {
  const infos = new Map<string, CompetencyInfo>()
  for (const entry of asList(competencies_v1)) {
    const {
      competencyId,
      competencyName: storedName,
      level,
    } = (entry ?? {}) as {
      competencyId?: unknown
      competencyName?: unknown
      level?: unknown
    }
    const id = competencyId === null || competencyId === undefined ? '' : String(competencyId).trim()
    if (id === '') {
      continue
    }
    if (!infos.has(id)) {
      const stored = typeof storedName === 'string' ? cleanName(storedName) : ''
      infos.set(id, { id, name: cleanName(competencyName?.(id)) || stored, levels: [] })
    }
    const info = infos.get(id) as CompetencyInfo
    const number = wholeNumber(level)
    if (number === undefined || info.levels.some(existing => existing.level === number)) {
      continue
    }
    const before = previous.find(item => item.id === id)?.levels.find(item => item.level === number)?.name
    info.levels.push({ level: number, name: cleanName(levelName(id, number)) || cleanName(before) })
  }
  return [...infos.values()].map(info => ({ ...info, levels: info.levels.sort(byLevel) }))
}

const key = (infos: CompetencyInfo[]): string =>
  JSON.stringify(
    [...infos]
      .map(info => ({
        id: info.id,
        name: info.name,
        levels: [...info.levels].sort(byLevel).map(level => [level.level, level.name, level.identifier ?? '']),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  )

/** Whether two values say the same thing, in any order. */
export function sameCompetencyInfo(a: CompetencyInfo[], b: CompetencyInfo[]): boolean {
  return key(a) === key(b)
}

/** Full language names some older content stores in `lang`, mapped to the codes the competency service knows. */
const LANGUAGE_CODES: Readonly<Record<string, string>> = {
  english: 'en',
  hindi: 'hi',
  kannada: 'kn',
  assamese: 'as',
  odia: 'or',
}

/**
 * The language code to ask the competency service for, from a content's `lang` (a code, an
 * older full name such as "English", or a list holding one). '' when there is none, so callers
 * can fall back (`competencyLanguage(meta.lang) || 'en'`). An unknown value passes through.
 */
export function competencyLanguage(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') {
    return ''
  }
  const trimmed = raw.trim()
  return LANGUAGE_CODES[trimmed.toLowerCase()] ?? trimmed
}

/**
 * competencies_v1 entries with each competency's name taken from a competency list in another
 * language (matched on competencyId = entityId, which is the same in every language). Every other
 * field -- id, level -- is kept. A competency the list does not have keeps its name and is
 * reported in `missing` (once, by its current name).
 */
export function relabelCompetencies(
  competencies_v1: unknown,
  entities: unknown,
): { competencies: Array<Record<string, unknown>>; missing: string[]; changed: boolean } {
  const list = Array.isArray(entities) ? entities : []
  const missing: string[] = []
  let changed = false
  const competencies = asList(competencies_v1)
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .map(entry => {
      const id = entry.competencyId === null || entry.competencyId === undefined ? '' : String(entry.competencyId).trim()
      const match = id === '' ? undefined : list.find((entity: any) => String(entity?.entityId) === id)
      const name = cleanName((match as { name?: unknown } | undefined)?.name)
      if (!name) {
        const current = typeof entry.competencyName === 'string' ? entry.competencyName : id
        if (id !== '' && !missing.includes(current)) {
          missing.push(current)
        }
        return { ...entry }
      }
      if (name !== entry.competencyName) {
        changed = true
      }
      return { ...entry, competencyName: name }
    })
  return { competencies, missing, changed }
}
