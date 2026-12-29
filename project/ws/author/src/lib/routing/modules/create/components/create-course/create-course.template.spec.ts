import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * The create page moved from mat-form-field / mat-checkbox to the shared form system
 * (src/styles/_ws-forms.scss); the language is a bare mat-select (.ws-dropdown) that opens in
 * the same panel as the competency list. The class specs never render it, so these pin what
 * the move had to keep: every field, its binding and its handlers.
 */
describe('CreateCourseComponent template', () => {
  const html = readFileSync(join(__dirname, 'create-course.component.html'), 'utf8')

  it('uses no mat-form-field, mat-checkbox or native select', () => {
    expect(html).not.toContain('<mat-form-field')
    expect(html).not.toContain('<mat-checkbox')
    expect(html).not.toMatch(/<select\b/)
  })

  it('draws the language as the shared dropdown, named by its label', () => {
    const start = html.indexOf('id="create-sa-language"')
    const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
    expect(tag.startsWith('<mat-select')).toBe(true)
    expect(tag).toContain('class="ws-input ws-dropdown"')
    expect(tag).toContain('aria-labelledby="create-sa-language-label"')
    expect(html).toContain('id="create-sa-language-label"')
    expect(html).toContain('<mat-option [value]="option.value">{{ option.name }}</mat-option>')
  })

  it.each([
    ['create-course-name', ['formControlName="courseName"', 'maxlength="100"']],
    ['create-course-description', ['formControlName="courseDescription"', 'maxlength="2000"']],
    ['create-course-ipr', ['type="checkbox"', '[checked]="iprAccepted"', '(change)="iprChecked()"']],
    ['create-sa-language', ['formControlName="lang"', '(selectionChange)="langSelected($event.value)"']],
    ['create-course-competency', ['formControlName="proficiency"', '[matAutocomplete]="compAuto"']],
  ])('keeps field #%s with its bindings, and labelled', (id, bindings) => {
    const start = html.indexOf(`id="${id}"`)
    expect(start).toBeGreaterThan(-1)
    const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
    for (const binding of bindings) {
      expect(tag).toContain(binding)
    }
    expect(html).toContain(`for="${id}"`)
  })

  it('keeps the competency autocomplete wiring', () => {
    expect(html).toContain('[displayWith]="displayCompetency"')
    expect(html).toContain('(opened)="onKey(\'\')"')
    expect(html).toContain('(optionSelected)="eventSelection($event.option.value)"')
  })

  it('keeps the IPR link opening the declaration without ticking the box', () => {
    expect(html).toContain('(click)="showIpr(); $event.stopPropagation()"')
    // The link sits outside the <label>, so clicking it never toggles the checkbox.
    const label = html.slice(html.indexOf('for="create-course-ipr"'), html.indexOf('</label>', html.indexOf('for="create-course-ipr"')))
    expect(label).not.toContain('showIpr')
  })

  it('shows loading, error with retry, and empty states for the competency list', () => {
    expect(html).toContain("@case ('loading')")
    expect(html).toContain("@case ('error')")
    expect(html).toContain('(click)="retryCompetencies()"')
    expect(html).toContain('No competencies are available in')
  })

  it.each(['Course name is required', 'Description is required', 'Choose a competency to continue'])('keeps the error "%s"', message => {
    expect(html).toContain(message)
  })
})
