import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * The reason / comments fields of the shared dialogs moved from mat-form-field to the shared
 * native form system (src/styles/_ws-forms.scss). These pin what the move had to keep: the
 * field, its binding, the required rule and the error each dialog showed.
 */
const template = (name: string) => readFileSync(join(__dirname, name, `${name}.component.html`), 'utf8')

describe('shared dialog comment fields', () => {
  describe.each([
    ['unpublish-dialog', 'commentsForm', 'Reason for unpublishing'],
    ['restore-dialog', 'commentsForm', 'Reason for restoring'],
    ['draft-dialog', 'commentsForm', 'Reason for moving to draft'],
    ['delete-dialog', 'commentsForm', 'Reason for deleting'],
    ['auth-expiry-date-confirm', 'userActionForm', 'Reason for extending or deleting'],
  ])('%s', (name, form, label) => {
    const html = template(name)
    const id = name === 'auth-expiry-date-confirm' ? 'auth-expiry-comments' : `${name}-comments`

    it('has no mat-form-field around the comments', () => {
      const start = html.indexOf(`id="${id}"`)
      expect(start).toBeGreaterThan(-1)
      expect(html.slice(0, start)).not.toContain('<mat-form-field')
    })

    it('keeps a required native textarea bound to comments, with a visible label', () => {
      const start = html.indexOf(`id="${id}"`)
      const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
      expect(tag.startsWith('<textarea')).toBe(true)
      expect(tag).toContain('formControlName="comments"')
      expect(tag).toContain('required')
      expect(tag).toContain('class="ws-input"')
      // Compare without line breaks: the formatter may wrap the label tag.
      expect(html.replace(/\s+/g, ' ')).toMatch(new RegExp(`<label class="ws-label" for="${id}"\\s*><span i18n>${label}</span>`))
    })

    it('shows "Comments is mandatory" on the same condition as before', () => {
      expect(html).toContain(`@let commentsMissing = isSubmitPressed && !${form}.controls.comments.value;`)
      expect(html).toContain('Comments is mandatory')
    })
  })

  describe('auth-expiry-date-confirm date field', () => {
    const html = template('auth-expiry-date-confirm')

    it('keeps the date picker, its minimum and its error', () => {
      expect(html).not.toContain('<mat-form-field')
      expect(html).toContain('formControlName="expiryDate"')
      expect(html).toContain('[min]="minDate"')
      expect(html).toContain('[matDatepicker]="picker"')
      expect(html).toContain('<mat-datepicker-toggle class="ws-date__toggle" [for]="picker">')
      expect(html).toContain('@let dateMissing = isSubmitPressed && showError;')
      expect(html).toContain('Update expiry date')
    })
  })

  describe('comments-dialog', () => {
    const html = template('comments-dialog')

    it('has no mat-form-field left', () => {
      expect(html).not.toContain('<mat-form-field')
    })

    it.each([
      ['comments-dialog-review-comments', 'e.g. This content is accepted / rejected because...'],
      ['comments-dialog-send-review-comments', 'For example: Please provide a comment about the course...'],
    ])('keeps #%s bound to comments, with its hint and error', (id, hint) => {
      const start = html.indexOf(`id="${id}"`)
      expect(start).toBeGreaterThan(-1)
      const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
      expect(tag).toContain('formControlName="comments"')
      expect(html).toContain(`for="${id}"`)
      expect(html).toContain(hint)
    })

    it('still disables both review actions until a comment is entered', () => {
      expect(html).toContain('[disabled]="commentsForm?.invalid" (click)="moveCourseToDraft()"')
      expect(html.match(/\[disabled\]="commentsForm\?\.invalid" \(click\)="submitData\(\)"/g)).toHaveLength(2)
      expect(html.match(/Comment is mandatory/g)).toHaveLength(2)
    })
  })
})
