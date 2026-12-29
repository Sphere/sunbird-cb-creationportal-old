import { readFileSync } from 'fs'
import { join } from 'path'

describe('ViewSubmissionComponent template', () => {
  const html = readFileSync(join(__dirname, 'view-submission.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'view-submission.component.scss'), 'utf8').replace(/\/\/.*$/gm, '')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog view-submission"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('Submission')
    expect(html).not.toContain('<mat-dialog-content')
    expect(html).not.toContain('mat-icon-button')
    expect(html).not.toContain('<mat-icon')
  })

  it('closes through close(), which also clears the players', () => {
    expect(html).toMatch(/<button type="button" class="ws-dialog__close" mat-dialog-close \(click\)="close\(\)" aria-label="Close">/)
  })

  it('still shows a typed answer, a PDF or a video', () => {
    expect(html).toContain('@for (answers of submissionAnswerText; track $index)')
    expect(html).toContain('<ws-widget-player-pdf [widgetData]="pdfData" />')
    expect(html).toContain('<ws-widget-player-video [widgetData]="videoData" />')
  })

  it('has no !important left in its styles', () => {
    expect(scss).not.toContain('!important')
  })
})
