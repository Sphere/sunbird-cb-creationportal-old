import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * The Basic Information fields moved from mat-form-field to the shared native form system
 * (src/styles/_ws-forms.scss). The class specs never render this template, so these pin
 * what the move had to keep. The settings drawer further up is not part of the move.
 */
describe('EditMetaComponent template', () => {
  const html = readFileSync(join(__dirname, 'edit-meta.component.html'), 'utf8')
  const basic = html.slice(html.indexOf('<!-- Card: Basic Information -->'), html.indexOf('<!-- Card: Course Description -->'))

  it('has the Basic Information card', () => {
    expect(basic.length).toBeGreaterThan(0)
  })

  it('no longer uses mat-form-field in Basic Information', () => {
    expect(basic).not.toContain('<mat-form-field')
    expect(basic).not.toMatch(/<select\b/)
  })

  it.each([
    ['edit-meta-course-name', 'formControlName="name"', 'maxlength="500"', '(keyup)="setPurposeValue(name.value)"'],
    ['edit-meta-subtitle', 'formControlName="subTitle"', 'maxlength="500"', '(keyup)="setPurposeValue(subTitle.value)"'],
    [
      'edit-meta-language',
      'formControlName="lang"',
      '(selectionChange)="onCourseLanguageChange($event.value)"',
      'class="ws-input ws-dropdown"',
      'aria-labelledby="edit-meta-language-label"',
    ],
  ])('keeps field #%s with its bindings', (id, ...bindings) => {
    const start = basic.indexOf(`id="${id}"`)
    expect(start).toBeGreaterThan(-1)
    const tag = basic.slice(basic.lastIndexOf('<', start), basic.indexOf('>', start))
    for (const binding of bindings) {
      expect(tag).toContain(binding)
    }
    expect(basic).toContain(`for="${id}"`)
  })

  it('keeps trimming the name and subtitle on blur, and the subtitle required rule', () => {
    expect(basic.match(/trim="blur"/g)).toHaveLength(2)
    expect(basic).toContain("[required]=\"checkCondition('subTitle', 'required') ? true : null\"")
  })

  it('keeps the character counters, hint and errors', () => {
    expect(basic).toContain('{{ name.value.length }} / 500')
    expect(basic).toContain('{{ subTitle.value.length }} / 500')
    expect(basic).toContain('Primary language of the course content')
    for (const message of ['Course name is required', 'Subtitle is required', 'Language is required']) {
      expect(basic).toContain(message)
    }
  })

  it('keeps the fields behind metaLoaded', () => {
    const loaded = basic.indexOf('*ngIf="metaLoaded"')
    expect(loaded).toBeGreaterThan(-1)
    expect(loaded).toBeLessThan(basic.indexOf('id="edit-meta-course-name"'))
  })
})
