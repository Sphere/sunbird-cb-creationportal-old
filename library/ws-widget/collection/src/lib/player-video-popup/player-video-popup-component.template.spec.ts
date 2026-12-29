import { readFileSync } from 'fs'
import { join } from 'path'

describe('PlayerVideoPopupComponent template', () => {
  const html = readFileSync(join(__dirname, 'player-video-popup-component.html'), 'utf8').replace(/\s+/g, ' ')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog vq"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toContain('<mat-icon')
    expect(html).not.toMatch(/mat-(flat|stroked|raised|icon)-button/)
  })

  it('keeps the question title id the opener points aria-labelledby at', () => {
    expect(html).toContain('<h3 id="vq-title" class="vq-question">')
    expect(html).toContain('role="radiogroup" aria-labelledby="vq-title"')
  })

  it('has a labelled close button that skips', () => {
    expect(html).toContain('<button type="button" class="ws-dialog__close" aria-label="Close" (click)="closePopup()">')
  })

  it('keeps every action on shell buttons', () => {
    expect(html).toContain('(click)="sendAction(\'skip\')">Skip</button>')
    expect(html).toContain('(click)="reset()">Retry</button>')
    expect(html).toContain('(click)="moveToNext()">Next</button>')
    expect(html).toContain('class="ws-btn ws-btn--primary" [disabled]="!selectedOption" (click)="submitQuiz()">Submit</button>')
    expect(html).toContain('class="ws-btn ws-btn--primary" (click)="continue()">Continue</button>')
    expect(html).toContain('(change)="onOptionSelected(option)"')
  })
})
