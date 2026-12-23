import { readFileSync } from 'fs'
import { join } from 'path'

describe('CompetencyPopupComponent template', () => {
  const html = readFileSync(join(__dirname, 'competency-popup.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'competency-popup.component.scss'), 'utf8').replace(/\/\/.*$/gm, '')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog cp"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toMatch(/mat-(flat|stroked|raised|icon)-button/)
    expect(html).not.toContain('<mat-dialog-content')
  })

  it('closes and cancels through addCompetency(…, false), with a labelled close', () => {
    expect(html).toMatch(
      /class="ws-dialog__close" \[mat-dialog-close\]="false" \(click\)="addCompetency\(proficiency, null, false\)" aria-label="Close"/,
    )
    expect(html).toMatch(/class="ws-btn ws-btn--ghost" \[mat-dialog-close\]="false" \(click\)="addCompetency\(proficiency, null, false\)"/)
  })

  it('keeps the confirm action, its guard and both labels', () => {
    expect(html).toContain('(click)="addCompetency(proficiency, null, true)"')
    expect(html).toContain('[disabled]="!(proficiency?.id && (hasOneChecked || disableLevel))"')
    expect(html).toContain("willReplaceExisting ? 'Replace Competency' : 'Add Competency'")
  })

  it('keeps the search, the list and the selection handler', () => {
    expect(html).toContain('[formControl]="competencyCtrl"')
    expect(html).toContain('[displayWith]="displayCompetency"')
    expect(html).toContain('(opened)="onKey(\'\')"')
    expect(html).toContain('(optionSelected)="eventSelection($event.option.value)"')
  })

  it('uses native checkboxes for the levels, feeding listSelection the same shape', () => {
    expect(html).not.toContain('<mat-checkbox')
    expect(html).toContain('class="ws-check cp-level-item"')
    expect(html).toContain('(change)="listSelection(levelList, i, { checked: $any($event.target).checked })"')
  })

  it('scopes the autocomplete styling to its own panel', () => {
    expect(html).toContain('class="cp-autocomplete-panel"')
    // Every ::ng-deep selector must start from the panel class, never a bare Material class.
    const deep = scss.match(/::ng-deep[^{]+/g) || []
    expect(deep.length).toBeGreaterThan(0)
    for (const selector of deep) {
      expect(selector.trim()).toMatch(/^::ng-deep \.cp-autocomplete-panel\b/)
    }
    expect(scss).not.toContain('!important')
  })
})
