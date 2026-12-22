import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * The settings fields moved from mat-form-field to the shared native form system
 * (src/styles/_ws-forms.scss). The class specs never render this heavy template, so these
 * pin what the move had to keep: every field, its form binding and its handlers.
 */
describe('CourseSettingsComponent template', () => {
  const html = readFileSync(join(__dirname, 'course-settings.component.html'), 'utf8')

  it('no longer wraps any field in mat-form-field', () => {
    expect(html).not.toContain('<mat-form-field')
    expect(html).not.toMatch(/<select\b/)
  })

  it.each([
    'course-settings-source-name',
    'course-settings-language',
    'course-settings-certificate',
    'course-settings-gating',
    'course-settings-private',
  ])('draws #%s as the shared dropdown, named by its label', id => {
    const start = html.indexOf(`id="${id}"`)
    const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
    expect(tag.startsWith('<mat-select')).toBe(true)
    expect(tag).toContain('ws-dropdown')
    expect(tag).toContain(`aria-labelledby="${id}-label"`)
    expect(html).toContain(`id="${id}-label"`)
  })

  it.each([
    ['course-settings-reviewers', '[formControl]="trackContactsCtrl"'],
    ['course-settings-publishers', 'formControlName="publisherDetails"'],
    ['course-settings-source-name', 'formControlName="sourceName"'],
    ['course-settings-authors', '[formControl]="creatorDetailsCtrl"'],
    ['course-settings-language', 'formControlName="lang"'],
    ['course-settings-competency', '[formControl]="competencySearchCtrl"'],
    ['course-settings-certificate', 'formControlName="issueCertification"'],
    ['course-settings-cne-points', 'formControlName="cneName"'],
    ['course-settings-gating', 'formControlName="gatingEnabled"'],
    ['course-settings-private', 'formControlName="courseVisibility"'],
    ['course-settings-audience', '[formControl]="rolesMappedCtrl"'],
    ['course-settings-keywords', '[formControl]="keywordsCtrl"'],
  ])('keeps field #%s bound with %s, and labelled', (id, binding) => {
    const start = html.indexOf(`id="${id}"`)
    expect(start).toBeGreaterThan(-1)
    const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
    expect(tag).toContain(binding)
    expect(html).toContain(`for="${id}"`)
  })

  it.each([
    '(removed)="removeEmployee(author, \'trackContacts\')"',
    '(optionSelected)="addEmployee($event, \'trackContacts\')"',
    '(optionSelected)="addEmployee($event, \'publisherDetails\')"',
    '(removed)="removeCreatorDetails(author)"',
    '(matChipInputTokenEnd)="addCreatorDetails($event)"',
    '(optionSelected)="addEmployee($event, \'creatorDetails\')"',
    '(selectionChange)="onLanguageSelected($event.value)"',
    '(blur)="contentForm.controls[\'competencies_v1\'].markAsTouched()"',
    '(opened)="onKey(\'\')"',
    '(optionSelected)="onCompetencySelected(contentForm?.value?.lang, $event.option.value)"',
    '[displayWith]="displayCompetency"',
    '(removed)="removeFromFormControl(role, \'rolesMapped\')"',
    '(optionSelected)="addToFormControl($event, \'rolesMapped\')"',
    '(removed)="removeKeyword(key)"',
    '(matChipInputTokenEnd)="addKeyword($event)"',
    '(optionSelected)="optionSelected($event.option.value); keywordsView.value = \'\'"',
  ])('keeps the handler %s', binding => {
    expect(html).toContain(binding)
  })

  it.each([
    'Reviewer is mandatory',
    'Publisher is mandatory',
    'Original Authors is mandatory',
    'Language is required',
    'This field is mandatory',
    'Certificate is mandatory',
    'Gating is mandatory',
    'Private course is mandatory',
    'Roles Mapped is mandatory',
  ])('keeps the error "%s"', message => {
    expect(html).toContain(message)
  })

  it('stores Yes/No as booleans, as the Material selects did', () => {
    expect(html.match(/<mat-option \[value\]="true"/g)).toHaveLength(3)
    expect(html.match(/<mat-option \[value\]="false"/g)).toHaveLength(3)
  })

  it('opens every chip autocomplete at the width of its field', () => {
    const origins = html.match(/matAutocompleteOrigin\s+#(\w+)="matAutocompleteOrigin"/g) ?? []
    expect(origins).toHaveLength(5)
    for (const origin of origins) {
      const name = /#(\w+)=/.exec(origin)![1]
      expect(html).toContain(`[matAutocompleteConnectedTo]="${name}"`)
    }
  })
})
