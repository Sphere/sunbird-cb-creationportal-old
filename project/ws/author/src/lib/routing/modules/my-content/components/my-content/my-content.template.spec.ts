import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * Guards the My Content clean-up: the template's 41 inline styles now live in named classes in
 * the component SCSS, the pre-MDC Material selectors (which no longer match anything in
 * Material 21) are gone, and the side-menu entries are real buttons rather than <a>s with no href.
 */
const html = readFileSync(join(__dirname, 'my-content.component.html'), 'utf8')
const scss = readFileSync(join(__dirname, 'my-content.component.scss'), 'utf8')
// Commented-out markup is not rendered, so it does not count.
const liveHtml = html.replace(/<!--[\s\S]*?-->/g, '')
const liveScss = scss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

describe('My Content wording follows the open list', () => {
  const flat = liveHtml.replace(/\s+/g, ' ')

  it('names a self assessment, not a course, in the search box on the self assessment side', () => {
    expect(flat).not.toContain('Search by course name')
    expect(flat).toContain('Search by {{ itemNoun }} name')
    expect(flat).toContain(`[placeholder]="'Search by ' + itemNoun + ' name'"`)
    expect(flat).toContain(`[attr.aria-label]="'Search by ' + itemNoun + ' name'"`)
  })

  it('picks the create button from the open list, not createCourseBtn', () => {
    expect(flat).not.toContain('createCourseBtn')
    expect(flat).toContain(`(click)="createCourse('courseWithLevel')" *ngIf="!isSelfAssessmentView"`)
    expect(flat).toContain(`(click)="createCourse('selfAssessment')" *ngIf="isSelfAssessmentView"`)
    expect(flat).toContain(`createCourse(isSelfAssessmentView ? 'selfAssessment' : 'courseWithLevel')`)
    expect(flat).toContain(`isSelfAssessmentView ? 'Create a new self assessment' : 'Create a new course'`)
  })
})

describe('My Content template', () => {
  it('has no static inline style attributes', () => {
    // Every former inline style is a class now; none were kept.
    // ([style.x] / [ngStyle] bindings are dynamic and allowed.)
    expect(liveHtml).not.toMatch(/\sstyle="/)
  })

  it('uses the classes that replaced the inline styles', () => {
    expect(liveHtml).toContain('class="width-240 side-drawer"')
    // Six sidebar sections plus the AI Review panel.
    expect(liveHtml.match(/panel-clickable/g)?.length).toBe(7)
    expect(liveHtml.match(/class="chevron-icon"/g)?.length).toBe(6)
    expect(liveHtml.match(/class="chevron-icon is-open"/g)?.length).toBe(6)
    expect(liveHtml.match(/class="flex-spacer"/g)?.length).toBe(2)
    expect(liveHtml).toContain('class="hidden text-right')
    for (const cls of ['.side-drawer', '.panel-clickable', '.mat-icon.chevron-icon', '.flex-spacer', '.side-nav-link', '.hidden']) {
      expect(liveScss).toContain(`${cls} {`)
    }
  })

  it('renders the side-menu entries as keyboard-reachable buttons', () => {
    expect(liveHtml.match(/class="btn-reset btn-block side-nav-link"/g)?.length).toBe(19)
    // No click-only <a> without an href is left in the side menu.
    expect(liveHtml).not.toMatch(/<a\s+\[ngClass\]="\{ 'head-content-title/)
  })

  it('keeps the key handlers', () => {
    for (const handler of [
      `(click)="onClickReviewCourse('Draft')"`,
      `(click)="onClickReviewCourse('Sent for review')"`,
      `(click)="onClickReviewCourse('Published Courses')"`,
      `(click)="onClickReviewCourse('External Courses to Review')"`,
      '(click)="onClickAiStudioFeature(feature.id)"',
      '(click)="search()"',
      '(click)="loadMore()"',
      `(click)="createCourse('courseWithLevel')"`,
    ]) {
      expect(liveHtml).toContain(handler)
    }
  })
})

describe('My Content styles', () => {
  it('has no pre-MDC Material selectors', () => {
    expect(liveScss).not.toMatch(/\.mat-tab-/)
    expect(liveScss).not.toMatch(/\.mat-form-field-/)
    expect(liveScss).not.toMatch(/\.mat-ink-bar/)
    expect(liveScss).not.toMatch(/\.mat-list-(item|base)\b/)
  })

  it('keeps the MDC rules that replaced them', () => {
    expect(liveScss).toContain('.mat-mdc-tab-links .mat-mdc-tab-link-container')
    expect(liveScss).toContain('.mat-mdc-form-field-infix {')
    expect(liveScss).toContain('.mat-mdc-list-item.active {')
  })
})
