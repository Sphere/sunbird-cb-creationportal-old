/**
 * Guards one look for form fields across the app (src/styles/_ws-forms.scss):
 *
 * - dropdowns are a bare <mat-select class="ws-input ws-dropdown"> that opens in the same white
 *   panel as every autocomplete list (.ws-select-panel, set app-wide in AppModule), never a
 *   native <select> whose popup the browser draws in its own style;
 * - each dropdown has an accessible name (aria-labelledby its visible label, or aria-label);
 * - input focus is a ring (box-shadow), never a thicker border that shifts the layout.
 *
 * Templates are read as text with comments stripped, like the other template-contract specs.
 */
import * as fs from 'fs'
import * as path from 'path'

const ROOT = path.join(__dirname, '..', '..')

function walk(dir: string, ext: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
      continue
    }
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full, ext, out)
    } else if (entry.name.endsWith(ext)) {
      out.push(full)
    }
  }
  return out
}

const filesOf = (ext: string): string[] => ['src', 'project', 'library'].flatMap(dir => walk(path.join(ROOT, dir), ext))
const live = (file: string): string => fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
const rel = (file: string): string => path.relative(ROOT, file)
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8')

/** Live <mat-select> start tags that are not inside a mat-form-field (those keep Material's own look). */
function bareSelects(html: string): string[] {
  const tags: string[] = []
  const re = /<mat-select\b[^>]*>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(html))) {
    const before = html.slice(0, match.index)
    const insideField = before.lastIndexOf('<mat-form-field') > before.lastIndexOf('</mat-form-field>')
    if (!insideField) {
      tags.push(match[0])
    }
  }
  return tags
}

describe('uniform form fields', () => {
  const templates = filesOf('.html')

  it('finds the templates it guards', () => {
    expect(templates.length).toBeGreaterThan(100)
  })

  it('uses the shared dropdown instead of a native <select> everywhere', () => {
    const offenders = templates.filter(f => /<select\b/.test(live(f))).map(rel)
    expect(offenders).toEqual([])
  })

  it('gives every bare mat-select the shared dropdown look', () => {
    const offenders = templates.filter(f => bareSelects(live(f)).some(tag => !/\bws-dropdown\b/.test(tag))).map(rel)
    expect(offenders).toEqual([])
  })

  it('gives every bare mat-select an accessible name', () => {
    const offenders = templates
      .filter(f => bareSelects(live(f)).some(tag => !/aria-labelledby="[^"]+"|aria-label="[^"]+"|\[aria-label\]=/.test(tag)))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('points each aria-labelledby at a label that exists in the same template', () => {
    const missing: string[] = []
    for (const f of templates) {
      const html = live(f)
      for (const tag of bareSelects(html)) {
        const id = /aria-labelledby="([^"]+)"/.exec(tag)?.[1]
        if (id && !html.includes(`id="${id}"`)) {
          missing.push(`${rel(f)} -> ${id}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('opens every dropdown and autocomplete list in the shared panel', () => {
    const app = read('src/app/app.module.ts')
    expect(app).toMatch(/provide: MAT_SELECT_CONFIG,\s*useValue: \{ overlayPanelClass: 'ws-select-panel' \}/)
    expect(app).toMatch(/provide: MAT_AUTOCOMPLETE_DEFAULT_OPTIONS,[\s\S]*?overlayPanelClass: 'ws-select-panel'/)
    const forms = read('src/styles/_ws-forms.scss')
    expect(forms).toContain('.ws-select-panel {')
    expect(forms).toContain('.ws-dropdown.mat-mdc-select {')
  })

  it('keeps the Material autocomplete defaults it replaces', () => {
    const app = read('src/app/app.module.ts')
    for (const option of [
      'autoActiveFirstOption: false',
      'autoSelectActiveOption: false',
      'hideSingleSelectionIndicator: false',
      'requireSelection: false',
      'hasBackdrop: false',
    ]) {
      expect(app).toContain(option)
    }
  })

  it('never thickens an input border on focus (a ring does not shift the layout)', () => {
    const offenders = filesOf('.scss')
      .filter(f => /\.module-input/.test(fs.readFileSync(f, 'utf8')))
      .filter(f => /&:focus\s*\{[^}]*(border-width:\s*2px|border:\s*2px)/.test(fs.readFileSync(f, 'utf8')))
      .map(rel)
    expect(offenders).toEqual([])
  })

  describe('menus and checkboxes', () => {
    const forms = read('src/styles/_ws-forms.scss')
    const styles = read('src/styles/styles.scss')
    const menuBlock = forms.slice(forms.indexOf('.mat-mdc-menu-panel {'), forms.indexOf('// ── Checkboxes'))

    it('styles every mat-menu in one place, with the same surface as the dropdown lists', () => {
      expect(menuBlock).toContain('--mat-menu-item-label-text-size: 14px')
      expect(menuBlock).toContain('--mat-menu-item-label-text-font: Roboto, sans-serif')
      expect(menuBlock).toContain('--mat-menu-item-icon-size: 20px')
      expect(menuBlock).toContain('min-height: 40px')
      expect(menuBlock).toContain('border: 1px solid #e2e8f0')
      expect(menuBlock).toContain('outline: 2px solid')
      expect(menuBlock).not.toContain('!important')
    })

    it('has no second, older menu theme that would fight it', () => {
      expect(styles).not.toMatch(/\.mat-mdc-menu-(panel|item|content)\s*[,{]/)
      const overrides = filesOf('.scss')
        .filter(f => !f.endsWith(path.join('styles', '_ws-forms.scss')))
        .filter(f => /\.mat-mdc-menu-(panel|item|content)/.test(fs.readFileSync(f, 'utf8')))
        .map(rel)
      expect(overrides).toEqual([])
    })

    it('shows delete actions in menus as danger items', () => {
      const offenders: string[] = []
      for (const file of templates) {
        const html = live(file)
        const re = /<(a|button)\b([^>]*\bmat-menu-item\b[^>]*)>([\s\S]*?)<\/\1>/g
        let match: RegExpExecArray | null
        while ((match = re.exec(html))) {
          const deletes = /<mat-icon[^>]*>\s*delete(_forever|_outline)?\s*<\/mat-icon>/.test(match[3])
          if (deletes && !/ws-menu-item--danger/.test(match[2])) {
            offenders.push(`${rel(file)}: ${match[2].trim().slice(0, 60)}`)
          }
        }
      }
      expect(offenders).toEqual([])
      expect(menuBlock).toContain('.ws-menu-item--danger')
    })

    it('themes mat-checkbox like the native .ws-check (theme blue, 14px label)', () => {
      const block = forms.slice(forms.indexOf('.mat-mdc-checkbox {'))
      expect(block).toContain('--mat-checkbox-selected-icon-color: #{$ws-form-focus}')
      expect(block).toContain('--mat-checkbox-label-text-size: 14px')
      expect(forms).toMatch(/\.ws-check[\s\S]*accent-color: \$ws-form-focus/)
    })
  })

  describe('snackbars', () => {
    const NOTIFICATION = 'project/ws/author/src/lib/modules/shared/components/notification/notification.component'

    it('styles every snackbar with the Material 21 tokens, not the old patched MDC ones', () => {
      const styles = read('src/styles/styles.scss')
      expect(styles).not.toContain('--mdc-snackbar')
      expect(styles).toContain('--mat-snack-bar-container-color')
    })

    it('shows one message, icon and close button, not a line per type', () => {
      const html = read(`${NOTIFICATION}.html`)
      expect(html).not.toContain('*ngIf')
      expect(html).toContain('{{ message }}')
      expect(html).toMatch(/<button[^>]*aria-label="Dismiss"/)
      expect(html).toMatch(/data-tone/)
    })

    it('names the upload share on the loader card for screen readers', () => {
      const card = read('project/ws/author/src/lib/modules/shared/components/loader-card/loader-card.component.html')
      expect(card).toContain('[attr.aria-valuenow]="state.percent"')
    })
  })
})
