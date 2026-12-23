import { readFileSync } from 'fs'
import { join } from 'path'

describe('AuthPickerComponent template', () => {
  const html = readFileSync(join(__dirname, 'auth-picker.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'auth-picker.component.scss'), 'utf8')

  it('sits on the shared dialog shell with native buttons', () => {
    expect(html).toContain('class="ws-dialog ap-dialog"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__body ap-body"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toMatch(/mat-(raised|stroked|flat)-button/)
    expect(html).not.toContain('class="mat-title"')
  })

  it('has a labelled close button and keeps Cancel closing with no result', () => {
    expect(html).toContain('class="ws-dialog__close" mat-dialog-close aria-label="Close"')
    expect(html).toContain('class="ws-btn ws-btn--ghost" mat-dialog-close cdkFocusInitial>Cancel')
  })

  it('keeps Add, disabled until something is picked', () => {
    expect(html).toContain('(click)="close()" [disabled]="!selectedContents || !selectedContents.length"')
  })

  it('keeps the search, the "only mine" toggle and both re-search triggers', () => {
    expect(html).toContain('class="ws-input"')
    expect(html).toContain('[(ngModel)]="query" (ngModelChange)="debounceSubject.next(true)"')
    expect(html).toContain('[(ngModel)]="showMine" (change)="debounceSubject.next(true)"')
  })

  it('keeps selecting, pre-selected locking and removing a chip', () => {
    expect(html).toContain('(change)="selectedContentChanged(content, $any($event.target).checked)"')
    expect(html).toContain('[disabled]="preSelected?.has(content?.identifier)"')
    expect(html).toContain('(removed)="selectedContentChanged(content, false)"')
    expect(html).not.toContain('<mat-checkbox')
  })

  it('shows loading, error, empty and idle states', () => {
    expect(html).toContain('<ws-skeleton-group')
    expect(html).toContain("@case ('error')")
    expect(html).toContain('No results')
    expect(html).toContain("@case ('none')")
  })

  it('uses control flow and no i18n markers', () => {
    expect(html).not.toMatch(/\*ng(If|For)/)
    expect(html).not.toMatch(/\bi18n/)
  })

  it('scopes its unencapsulated styles and drops the leaking global overrides', () => {
    expect(scss).not.toContain('!important')
    expect(scss).not.toContain('.mat-raised-button')
    expect(scss).not.toMatch(/^\.leading-none/m)
  })
})
