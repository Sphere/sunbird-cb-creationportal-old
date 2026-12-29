import { readFileSync } from 'fs'
import { join } from 'path'

/** The details / competency dialog sits on the shared shell (src/styles/_ws-dialog.scss). */
describe('AppTocDesktopModalComponent template', () => {
  const html = readFileSync(join(__dirname, 'app-toc-desktop-modal.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'app-toc-desktop-modal.component.scss'), 'utf8').replace(/\/\/.*$/gm, '')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog toc-details"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__body"')
    expect(html).not.toContain('modal-wrapper')
    expect(html).not.toContain('modal-header')
  })

  it('closes with an icon button that keeps its result and has a label', () => {
    expect(html).toMatch(/<button type="button" class="ws-dialog__close" \[mat-dialog-close\]="true" aria-label="Close">/)
    expect(html).not.toContain('&times;')
  })

  it('keeps both titles and every details field', () => {
    expect(html).toContain("isSelfAssessment ? 'Self Assessment Details' : 'Course Details'")
    expect(html).toContain('Competency Details')
    expect(html).toContain('content.content.name')
    expect(html).toContain('content.content.subTitle')
    expect(html).toContain('content.content.creator')
    expect(html).toContain('content.content.lastUpdatedOn | date')
  })

  it('lists competencies with their levels and an empty state', () => {
    expect(html).toContain('@for (list of addedCompetency; track list.competencyId)')
    expect(html).toContain('@for (level of list.levels; track level)')
    expect(html).toContain("list['lang-hi-name']")
    expect(html).toContain('No competencies have been mapped to this')
  })

  it('uses control flow blocks and plain English (no *ngIf/*ngFor or i18n)', () => {
    expect(html).not.toMatch(/\*ngIf|\*ngFor|\bi18n\b/)
  })

  it('no longer strips the padding of every dialog in the app', () => {
    expect(scss).not.toContain('::ng-deep')
    expect(scss).not.toContain('!important')
  })
})
