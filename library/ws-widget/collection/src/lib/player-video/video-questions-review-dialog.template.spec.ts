import { readFileSync } from 'fs'
import { join } from 'path'

describe('VideoQuestionsReviewDialogComponent template', () => {
  const html = readFileSync(join(__dirname, 'video-questions-review-dialog.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog vqr"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__body vqr-body"')
  })

  it('keeps the title id the opener points aria-labelledby at', () => {
    expect(html).toContain('id="vqr-title"')
  })

  it('has a labelled close button and the jump action', () => {
    expect(html).toContain('<button type="button" class="ws-dialog__close" aria-label="Close" (click)="close()">')
    expect(html).toContain('(click)="jumpTo(milestone)"')
  })

  it('draws its icons as SVG, not icon-font glyphs', () => {
    expect(html).not.toContain('<mat-icon')
    expect(html).not.toMatch(/mat-(flat|stroked|raised|icon)-button/)
  })
})
