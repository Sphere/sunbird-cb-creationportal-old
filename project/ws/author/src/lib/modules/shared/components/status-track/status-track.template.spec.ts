import { readFileSync } from 'fs'
import { join } from 'path'

describe('StatusTrackComponent template', () => {
  const html = readFileSync(join(__dirname, 'status-track.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('uses the shared dialog shell when opened as a dialog and the card inline', () => {
    expect(html).toContain('@if (isDialog) { <div class="ws-dialog st-dialog">')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).toContain('<div class="st-wrap">')
    expect(html).not.toMatch(/mat-(raised|stroked|flat)-button/)
    expect(html).not.toContain('material-icons')
  })

  it('has labelled close buttons for the dialog and the full-flow image', () => {
    expect(html).toContain('class="ws-dialog__close" mat-dialog-close aria-label="Close"')
    expect(html).toContain('(click)="showModal = false" class="btn-reset modal-close cursor-pointer" aria-label="Close"')
  })

  it('keeps every step state and the client1 full flow', () => {
    expect(html).toContain('[class.active]="state.isActive" [class.complete]="state.isCompleted"')
    expect(html).toContain('[status]="state.processName"')
    expect(html).toContain('Pending with {{ state.owner }}')
    expect(html).toContain('Assigned to {{ state.owner }}')
    expect(html).toContain('@if (isClient1)')
    expect(html).toContain('(click)="showModal = true"')
    expect(html).toContain('[class.showModal]="showModal"')
  })

  it('says so when there are no steps', () => {
    expect(html).toContain('No workflow steps to show for this content yet.')
  })
})
