import { readFileSync } from 'fs'
import { join } from 'path'

/** Guards the edit-assessment preview of the confirm dialog against inline styles and legacy selectors. */
describe('confirm-dialog template and styles', () => {
  const html = readFileSync(join(__dirname, 'confirm-dialog.component.html'), 'utf8')
  const scss = readFileSync(join(__dirname, 'confirm-dialog.component.scss'), 'utf8')

  it('has no inline style attributes', () => {
    expect(html).not.toMatch(/\sstyle="/)
  })

  it('stays on the shared dialog shell for the information and confirmation variants', () => {
    expect(html.match(/<div class="ws-dialog">/g)).toHaveLength(2)
  })

  it('shows question types as headings without a trailing colon', () => {
    expect(html).toContain('<span class="ea-qtype" i18n>Fill in the blanks</span>')
    expect(html).toContain('<span class="ea-qtype" i18n>Match the following</span>')
    expect(html).toContain('<span class="ea-qtype" i18n>MCQ question</span>')
    expect(html).not.toMatch(/Fill in the blanks:|Match the following:|Note :/)
    expect(scss).toMatch(/\.ea-qtype \{[^}]*font-size: 12px;[^}]*font-weight: 600;[^}]*color: #5a6a7a;/)
  })

  it('styles the action buttons with classes instead of inline !important', () => {
    expect(html.match(/ea-action-btn"/g)).toHaveLength(6)
    expect(html).toContain('ea-action-btn ea-action-btn--compact')
    expect(scss).toContain('.ea-action-btn.mat-mdc-raised-button')
    expect(html.match(/class="ea-row"/g)).toHaveLength(5)
  })

  it('has no pre-MDC selectors and no app-wide ::ng-deep rule', () => {
    expect(scss).not.toMatch(/\.mat-form-field-|\.mat-checkbox-/)
    expect(scss).not.toMatch(/^::ng-deep/m)
  })

  it('keeps the Yes / No answers', () => {
    expect(html).toContain('[mat-dialog-close]="true">Yes</button>')
    expect(html).toContain('mat-dialog-close cdkFocusInitial class="buttonColor noButtonColor">No</button>')
  })
})
