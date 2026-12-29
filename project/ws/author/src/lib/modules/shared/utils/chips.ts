/**
 * Chip fields (audience, authors, reviewers, publishers) must never list the same entry twice.
 * A chip is a plain string ("ANM") or a person ({ id, name }). Two chips are the same when their
 * ids match, or -- without an id on both -- when their text matches ignoring case and spaces.
 */
export type Chip = string | { id?: string | null; name?: string | null }

const text = (chip: Chip): string => (typeof chip === 'string' ? chip : chip?.name || '').trim().toLowerCase()
const id = (chip: Chip): string => (typeof chip === 'string' ? '' : String(chip?.id || '').trim())

/** True when `chip` is already in `list`. */
export function hasChip(list: readonly Chip[] | null | undefined, chip: Chip): boolean {
  if (!Array.isArray(list)) {
    return false
  }
  const chipId = id(chip)
  const chipText = text(chip)
  return list.some(item => {
    const itemId = id(item)
    if (chipId && itemId) {
      return chipId === itemId
    }
    return chipText !== '' && text(item) === chipText
  })
}

/** The list with later repeats dropped, in its original order. Anything that is not a list is returned as it is. */
export function uniqueChips<T extends Chip>(list: T[]): T[]
export function uniqueChips<T>(list: T): T
export function uniqueChips(list: unknown): unknown {
  if (!Array.isArray(list)) {
    return list
  }
  const kept: Chip[] = []
  for (const item of list as Chip[]) {
    if (item === null || item === undefined || !hasChip(kept, item)) {
      kept.push(item)
    }
  }
  return kept
}
