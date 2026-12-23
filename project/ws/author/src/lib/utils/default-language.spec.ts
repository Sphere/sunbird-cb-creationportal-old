import { DEFAULT_COURSE_LANGUAGE, defaultLanguage } from './default-language'

describe('defaultLanguage', () => {
  it('keeps a language the content already has', () => {
    expect(defaultLanguage('hi')).toBe('hi')
    expect(defaultLanguage('kn', 'hi')).toBe('kn')
  })

  it('starts a course with no language in English', () => {
    expect(DEFAULT_COURSE_LANGUAGE).toBe('en')
    expect(defaultLanguage(undefined)).toBe('en')
    expect(defaultLanguage('')).toBe('en')
    expect(defaultLanguage('   ')).toBe('en')
    expect(defaultLanguage(null)).toBe('en')
  })

  it("starts a lesson with no language in its course's language", () => {
    expect(defaultLanguage('', 'hi')).toBe('hi')
    expect(defaultLanguage(undefined, 'or')).toBe('or')
  })

  it('falls back to English when the course has no language either', () => {
    expect(defaultLanguage('', '')).toBe('en')
    expect(defaultLanguage(undefined, undefined)).toBe('en')
  })

  it('ignores values that are not strings', () => {
    expect(defaultLanguage(['hi'])).toBe('en')
    expect(defaultLanguage(undefined, 42)).toBe('en')
  })
})
