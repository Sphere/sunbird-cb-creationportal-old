import { readFileSync } from 'fs'
import { join } from 'path'
import { EditMetaComponent } from './edit-meta.component'

/** Course Language starts as English when empty; a lesson starts in its course's language. */
describe('EditMetaComponent (default language)', () => {
  let component: EditMetaComponent
  let contentService: { getUpdatedMeta: jest.Mock }
  const parentLanguage = (meta: unknown): unknown => (component as any).parentLanguage(meta)

  beforeEach(() => {
    contentService = { getUpdatedMeta: jest.fn().mockReturnValue({ lang: 'hi' }) }
    component = Object.create(EditMetaComponent.prototype)
    Object.assign(component, { contentService, parentContent: 'do_course' })
  })

  it('gives no parent language for the course itself', () => {
    expect(parentLanguage({ identifier: 'do_course' })).toBeUndefined()
    expect(contentService.getUpdatedMeta).not.toHaveBeenCalled()
  })

  it("gives the course's language for one of its lessons", () => {
    expect(parentLanguage({ identifier: 'do_lesson' })).toBe('hi')
    expect(contentService.getUpdatedMeta).toHaveBeenCalledWith('do_course')
  })

  it('gives none when there is no course or no metadata', () => {
    Object.assign(component, { parentContent: null })
    expect(parentLanguage({ identifier: 'do_lesson' })).toBeUndefined()
    Object.assign(component, { parentContent: 'do_course' })
    expect(parentLanguage(undefined)).toBeUndefined()
  })

  it("gives none when the course's metadata cannot be read", () => {
    contentService.getUpdatedMeta.mockImplementation(() => {
      throw new Error('not loaded')
    })
    expect(parentLanguage({ identifier: 'do_lesson' })).toBeUndefined()
  })

  it('applies the default on both load paths', () => {
    const ts = readFileSync(join(__dirname, 'edit-meta.component.ts'), 'utf8')
    expect(ts).toContain('this.contentForm.controls.lang.setValue(defaultLanguage(res.lang, this.parentLanguage(res)))')
    expect(ts).toContain(
      'this.contentForm.controls.lang.setValue(defaultLanguage(this.contentMeta.lang, this.parentLanguage(this.contentMeta)))',
    )
    expect(ts).not.toMatch(/lang\.setValue\((res|this\.contentMeta)\.lang\)/)
  })
})
