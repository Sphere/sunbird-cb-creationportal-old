/**
 * A new resource is created with the placeholder name "Resource" (or "Resource 2", ...).
 * When the author uploads a file, the file name is a better starting point: it is filled in
 * for them, and they can still edit it. A name the author typed is never replaced.
 */

/** The longest name the resource name field accepts. */
export const RESOURCE_NAME_MAX = 100

/** True when `name` is empty or still the placeholder the builder gave the new resource. */
export function isPlaceholderResourceName(name: string | null | undefined): boolean {
  const value = (name || '').trim()
  return value === '' || /^resource(\s+\d+)?$/i.test(value)
}

/**
 * A file name without the storage prefix uploads are stored under: `<content id>_<time>_<name><time>.<ext>`
 * ("do_2147…_1797912806383_notes1797912805061.pdf" -> "notes.pdf"). Authors sometimes upload a copy
 * of a stored file, whose name still carries it. Any other name is returned as it is.
 */
export function withoutStoredPrefix(fileName: string | null | undefined): string {
  const name = (fileName || '').trim()
  const stored = /^do_\d+_\d{10,}_(.+)$/.exec(name)
  if (!stored) {
    return name
  }
  return stored[1].replace(/\d{13}(?=\.[A-Za-z0-9]{1,5}$)/, '') || name
}

/**
 * A readable resource name from a file name: the extension is dropped, underscores, dashes and
 * dots become spaces, runs of spaces collapse, and it is cut to the field's limit.
 * "Week_1-intro.final.pdf" -> "Week 1 intro final".
 */
export function resourceNameFromFile(fileName: string | null | undefined): string {
  const base = withoutStoredPrefix((fileName || '').split(/[\\/]/).pop()).replace(/\.[A-Za-z0-9]{1,5}$/, '')
  return base
    .replace(/[_.\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, RESOURCE_NAME_MAX)
    .trim()
}

/** The name to show after an upload: the file's name when the current one is a placeholder, else the current one. */
export function nameAfterUpload(current: string | null | undefined, fileName: string | null | undefined): string {
  const fromFile = resourceNameFromFile(fileName)
  return isPlaceholderResourceName(current) && fromFile ? fromFile : current || ''
}
