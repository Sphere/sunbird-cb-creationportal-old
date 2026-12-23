import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * Guards the course builder template and styles against the old patterns coming back:
 * inline style="" attributes, pre-MDC Material selectors (Angular Material 15+ renders
 * .mat-mdc-* / .mdc-* only, so .mat-checkbox-* etc. match nothing), and click targets that
 * are not real buttons.
 */
const stripComments = (text: string): string => text.replace(/<!--[\s\S]*?-->/g, '')

describe('module-creation template and styles', () => {
  const html = stripComments(readFileSync(join(__dirname, 'module-creation.component.html'), 'utf8'))
  const scss = readFileSync(join(__dirname, 'module-creation.component.scss'), 'utf8')

  it('has no inline style attributes left (commented-out markup is ignored)', () => {
    expect(html).not.toMatch(/\sstyle="/)
  })

  it('moved each former inline style into a named class', () => {
    for (const cls of [
      'mc-clickable',
      'mc-spacer',
      'mc-wrap',
      'mc-field-note',
      'mc-file-input',
      'rd-name-row--grow',
      'mc-inline-add-btn',
    ]) {
      expect(html).toContain(cls)
      expect(scss).toContain(`.${cls}`)
    }
    expect(scss).toMatch(/\.mod-heading \.module-text \{\s*margin: 0;/)
  })

  it('keeps the self-assessment level pill', () => {
    expect(scss).toContain('.mc-level-pill')
  })

  it('has no pre-MDC Material selectors', () => {
    expect(scss).not.toMatch(/\.mat-(checkbox|form-field|raised-button|button-wrapper|tab-|input-|select-)/)
  })

  it('expands and collapses modules with real buttons, not a bare <svg> or an <a> without href', () => {
    expect(html).not.toMatch(/<a\s+\(click\)/)
    expect(html).not.toMatch(/<svg[^>]*\(click\)/)
    expect(html).toContain('(click)="toggleChildren(module)"')
    expect(html).toContain('(click)="toggleChildren(module, i)"')
    expect(html.match(/class="btn-reset mc-toggle-btn"/g)).toHaveLength(2)
    expect(html).toContain('[attr.aria-expanded]="!!showChildrenMap[module.identifier]"')
  })

  it('keeps every Add Resource handler and the file inputs', () => {
    expect(html.match(/\(click\)="addIndependentResource\(\)"/g)?.length).toBeGreaterThanOrEqual(3)
    expect(html).toContain('(click)="addResModule(module.identifier, courseData.identifier)"')
    expect(html).toContain('(change)="uploadPdf($event.target.files[0]); pdfFile.value = null"')
    expect(html).toContain('(change)="uploadPdf($event.target.files[0]); pdfFile2.value = null"')
    expect(html).toContain('(change)="uploadAppIcon($event.target.files[0]); uploadThumbnail.value = null"')
  })

  it('writes notes as "Note:" without a space before the colon', () => {
    expect(html).not.toContain('Note :')
  })
})
