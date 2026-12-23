/** The language a course starts with when it has none yet. */
export const DEFAULT_COURSE_LANGUAGE = 'en'

/**
 * The language to show in the Course Language field. Content that already has a language
 * keeps it. Otherwise a course starts in English, and a lesson in its course's language
 * (what saving it would inherit anyway), falling back to English. The author can change it.
 */
export function defaultLanguage(own: unknown, parentLang?: unknown): string {
  if (typeof own === 'string' && own.trim()) {
    return own
  }
  if (typeof parentLang === 'string' && parentLang.trim()) {
    return parentLang
  }
  return DEFAULT_COURSE_LANGUAGE
}
