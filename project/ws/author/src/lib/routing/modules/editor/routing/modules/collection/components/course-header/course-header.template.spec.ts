import { readFileSync } from 'fs'
import { join } from 'path'

/** The course header's back navigation: classes instead of inline styles, and a real button. */
describe('course-header template', () => {
  const html = readFileSync(join(__dirname, 'course-header.component.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
  const scss = readFileSync(join(__dirname, 'course-header.component.scss'), 'utf8')

  it('has no inline style attributes ([ngStyle] for the configured toolbar colours is kept)', () => {
    expect(html).not.toMatch(/\sstyle="/)
    expect(html).toContain('[ngStyle]="primaryNavbarBackground?.styles"')
  })

  it('goes back with a native button that keeps both labels', () => {
    expect(html).toContain('<button type="button" class="btn-reset ch-back-btn" (click)="backNavigation()">')
    expect(html).not.toMatch(/<mat-icon[^>]*\(click\)/)
    expect(html).toContain('{{ backNavLabel }}')
    expect(html).toContain('Back to dashboard')
    // The question builder always shows the computed label, never the fixed dashboard one.
    expect(html).toContain('*ngIf="!isEditMetaPage || inQuestionBuilder"')
    expect(html).toContain('*ngIf="isEditMetaPage && !inQuestionBuilder"')
  })

  it('moved the former inline styles into classes', () => {
    expect(scss).toMatch(/\.ch-back-nav \{\s*display: flex;\s*flex-direction: row;/)
    expect(scss).toMatch(/\.ch-back-icon \{\s*color: #fafafa;\s*margin-top: 4px;/)
    expect(scss).toMatch(/\.ch-back-label \{\s*font-size: 16px;/)
  })

  it('keeps the header actions', () => {
    expect(html).toContain('(click)="action.next(button.event)"')
  })
})
