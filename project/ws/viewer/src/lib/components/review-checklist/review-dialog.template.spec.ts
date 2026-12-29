import { readFileSync } from 'fs'
import { join } from 'path'

describe('ReviewDialogComponent template', () => {
  const html = readFileSync(join(__dirname, 'review-dialog.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog review-dialog"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toContain('<mat-dialog-content')
  })

  it('keeps both choices on native shell buttons, the checklist as the one primary', () => {
    expect(html).toContain('<button type="button" class="ws-btn ws-btn--ghost" (click)="submit(\'skip\')">Skip</button>')
    expect(html).toMatch(
      /<button type="button" class="ws-btn ws-btn--primary" \(click\)="submit\('review'\)"[^>]*>Go to Review checklist<\/button>/,
    )
    expect(html.match(/ws-btn--primary/g)?.length).toBe(1)
    expect(html).not.toMatch(/mat-(flat|stroked|raised)-button/)
  })

  it('has a labelled close button', () => {
    expect(html).toMatch(/class="ws-dialog__close" mat-dialog-close aria-label="Close"/)
  })

  it('keeps the title and the prompt, in plain English', () => {
    expect(html).toContain('Review checklist')
    expect(html).toContain('Answer a few questions about the content you just reviewed')
    expect(html).not.toMatch(/\bi18n\b/)
  })
})
