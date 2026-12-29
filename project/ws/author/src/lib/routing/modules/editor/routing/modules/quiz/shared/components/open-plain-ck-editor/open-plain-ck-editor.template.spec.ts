import { readFileSync } from 'fs'
import { join } from 'path'

describe('OpenPlainCkEditorComponent template', () => {
  const html = readFileSync(join(__dirname, 'open-plain-ck-editor.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'open-plain-ck-editor.component.scss'), 'utf8')

  it('sits on the shared dialog shell with native buttons', () => {
    expect(html).toContain('class="ws-dialog hint-dialog"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toMatch(/mat-(raised|stroked|flat)-button/)
    expect(scss).not.toContain('!important')
  })

  it('has a labelled close button', () => {
    expect(html).toContain('class="ws-dialog__close" mat-dialog-close aria-label="Close"')
  })

  it('keeps the hint title, the editor and what each button returns', () => {
    expect(html).toContain('Hint for option-{{ data.index }}')
    expect(html).toContain('[content]="data.content" (value)="result = $event" [id]="data.identifier"')
    expect(html).toContain('[mat-dialog-close]="undefined" cdkFocusInitial>Cancel')
    expect(html).toContain('class="ws-btn ws-btn--primary" [mat-dialog-close]="result">Update')
  })
})
