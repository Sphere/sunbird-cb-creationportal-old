import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * Component styles written as top-level `::ng-deep` rules stay in the page once the component
 * has loaded and then restyle every matching Material element in the app. These were found
 * stretching every tab bar (AI Studio), recolouring every tab (My Content, Reviewer checklist),
 * shrinking every checkbox (TOC) and resetting every dialog (Comments dialog). Keep them scoped.
 */
const root = join(__dirname, '../..')
const read = (relative: string): string => readFileSync(join(root, relative), 'utf8')

describe('scoped Material overrides', () => {
  it('AI Studio no longer stretches every tab bar', () => {
    const scss = read(
      'project/ws/author/src/lib/routing/modules/ai-studio/components/ai-studio-dashboard/ai-studio-dashboard.component.scss',
    )
    expect(scss).not.toMatch(/::ng-deep\.mat/)
    expect(scss).toContain(':host ::ng-deep .mat-mdc-tab-labels')
  })

  it('My Content tab colours stay on My Content', () => {
    const scss = read('project/ws/author/src/lib/routing/modules/my-content/components/my-content/my-content.component.scss')
    expect(scss).not.toMatch(/^::ng-deep \.theme-igot\.day-mode \.mat-mdc-tab/m)
    expect(scss).toContain(':host-context(.theme-igot.day-mode) ::ng-deep .mat-mdc-tab,')
  })

  it('Reviewer checklist tab styles stay on the checklist', () => {
    const scss = read(
      'project/ws/author/src/lib/routing/modules/editor/shared/components/reviewer-checklist/reviewer-checklist.component.scss',
    )
    expect(scss).not.toMatch(/^::ng-deep/m)
    expect(scss).toContain(':host ::ng-deep .mat-mdc-tab-group')
  })

  it('the TOC page no longer resizes every checkbox or tab link', () => {
    const scss = read('project/ws/app/src/lib/routes/app-toc/components/app-toc-home/app-toc-home.component.scss')
    expect(scss).not.toContain('.mdc-checkbox')
    expect(scss).not.toMatch(/^::ng-deep/m)
  })

  it('the Comments dialog resets only its own container', () => {
    const scss = read('project/ws/author/src/lib/modules/shared/components/comments-dialog/comments-dialog.component.scss')
    expect(scss).toContain('::ng-deep .mat-mdc-dialog-container:has(.cd-wrap)')
    expect(scss).not.toMatch(/^::ng-deep \.mat-mdc-dialog-(container|content) \{/m)
  })

  // A top-level `::ng-deep .mat…` rule, unless it is narrowed with :has(…) to the one element it is for.
  const globalMaterialRule = /^::ng-deep \.mat(?![^{\n]*:has\()/m
  const editor = 'project/ws/author/src/lib/routing/modules/editor'

  it('Course settings no longer restyles every field, list and chip', () => {
    const scss = read(`${editor}/shared/components/course-settings/course-settings.component.scss`)
    const html = read(`${editor}/shared/components/course-settings/course-settings.component.html`)
    expect(scss).not.toMatch(globalMaterialRule)
    expect(scss).not.toContain('::ng-deep .mat-mdc-select-panel')
    expect(scss).not.toContain('::ng-deep .mat-mdc-option')
    expect(scss).toContain(':host ::ng-deep .mat-mdc-chip-row,')
    expect(scss).toContain(':host ::ng-deep .cs-chip-locked.mat-mdc-chip-row,')
    expect(scss).toContain('::ng-deep .cs-comp-panel.mat-mdc-autocomplete-panel {')
    expect(html).toContain('class="cs-comp-panel"')
  })

  it('the course details form keeps its field look to itself', () => {
    const scss = read(`${editor}/shared/components/edit-meta/edit-meta.component.scss`)
    expect(scss).not.toMatch(globalMaterialRule)
    expect(scss).not.toContain('.mat-mdc-select-panel')
    expect(scss).not.toContain('.mat-raised-button')
    expect(scss).not.toContain('.mat-form-field-outline-thick')
    expect(scss).not.toContain('--mdc-outlined-text-field')
    expect(scss).toContain(':host ::ng-deep .mat-mdc-form-field {')
    expect(scss).toContain(':host ::ng-deep .mat-mdc-form-field.mat-form-field-invalid {')
    expect(scss).toContain('::ng-deep .mat-drawer-content:has(ws-auth-edit-meta) {')
    expect(scss).toContain(':host ::ng-deep .ck.ck-editor {')
  })

  it('the quiz builder and its question editors drop pre-MDC selectors and stay scoped', () => {
    const quiz = read(`${editor}/routing/modules/quiz/components/quiz/quiz.component.scss`)
    expect(quiz).not.toMatch(/^::ng-deep/m)
    expect(quiz).not.toMatch(/\.mat-(button-wrapper|raised-button|form-field-outline-thick|icon-button)\b/)
    expect(quiz).toContain(':host ::ng-deep .qb-sidenav {')
    for (const name of ['multiple-choice-question', 'match-the-following', 'fill-ups-editor']) {
      const scss = read(`${editor}/routing/modules/quiz/components/${name}/${name}.component.scss`)
      expect(scss).not.toMatch(/\.mat-(card|button)\b/)
      expect(scss).toContain('.mat-mdc-button {')
    }
  })

  it('the quiz viewer no longer recolours lists, radios and multi-select ticks', () => {
    const scss = read('project/ws/viewer/src/lib/plugins/quiz/components/question/question.component.scss')
    expect(scss).not.toMatch(/^::ng-deep/m)
    expect(scss).not.toMatch(/\.mat-(mdc-)?(radio|list|pseudo-checkbox)/)
  })

  it('the authoring home sidebars pad only their own expansion panels', () => {
    for (const path of [
      'project/ws/author/src/lib/routing/modules/home/components/home/home.component.scss',
      'project/ws/author/src/lib/routing/modules/home/components/content-detail/components/content-detail-home/content-detail-home.component.scss',
    ]) {
      const scss = read(path)
      expect(scss).not.toMatch(globalMaterialRule)
      expect(scss).toContain(':host ::ng-deep .mat-expansion-panel-body {')
    }
  })
})
