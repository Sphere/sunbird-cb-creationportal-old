import { readFileSync } from 'fs'
import { join } from 'path'

/** Result screens of the quality review: label/value pairs, no "Label:" colons. */
describe('content-quality template', () => {
  const html = readFileSync(join(__dirname, 'content-quality.component.html'), 'utf8')
  const scss = readFileSync(join(__dirname, 'content-quality.component.scss'), 'utf8')

  it('labels the score without a colon and still shows the percentage', () => {
    expect(html).not.toContain('The score is:')
    expect(html).toContain('<p class="cq-score-label" i18n>Quality score</p>')
    expect(html).toContain('{{ getQualityPercent }}%')
  })

  it('shows the result as a muted label and an emphasised value', () => {
    expect(html).not.toContain('Result:')
    expect(html).toContain('<span class="cq-result-label" i18n>Result</span>')
    expect(html).toContain("{{ checkUnQualidied(idx) ? 'Qualified' : 'Not Qualified' }}")
    expect(scss).toContain('.cq-result-label')
    expect(scss).toMatch(/\.cq-result-value \{[^}]*font-weight: 600;/)
  })

  it('keeps the result actions and has no inline styles', () => {
    expect(html).toContain('(click)="takeAgain()"')
    expect(html).toContain('(click)="data.emit(\'push\')"')
    expect(html).not.toMatch(/\sstyle="/)
  })
})
