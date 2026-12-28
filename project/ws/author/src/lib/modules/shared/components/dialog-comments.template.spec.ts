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
      expect(html.replace(/\s+/g, ' ')).toMatch(new RegExp(`<label class="ws-label" for="${id}"\\s*><span>${label}</span>`))
    })

    it('asks for the reason on the same condition as before, in plain words', () => {
      expect(html).toContain(`@let commentsMissing = isSubmitPressed && !${form}.controls.comments.value;`)
      expect(html).toContain('Add a reason to continue.')
      expect(html).not.toContain('Comments is mandatory')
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
      ['comments-dialog-review-comments', 'Say why you are accepting it, or what the creator should change.'],
      ['comments-dialog-send-review-comments', 'Tell the reviewer what to check, or what changed since the last review.'],
    ])('keeps #%s bound to comments, with its hint and error', (id, hint) => {
      const start = html.indexOf(`id="${id}"`)
      expect(start).toBeGreaterThan(-1)
      const tag = html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
      expect(tag).toContain('formControlName="comments"')
      expect(html).toContain(`for="${id}"`)
      expect(html).toContain(hint)
    })

    it('still disables both review actions until a comment is entered, and while a send-back is on its way', () => {
      expect(html).toContain('[disabled]="commentsForm?.invalid || sendingBack" (click)="moveCourseToDraft()"')
      expect(html).toContain('[disabled]="commentsForm?.invalid || sendingBack" (click)="submitData()"')
      expect(html).toContain('[disabled]="commentsForm?.invalid" (click)="submitData()"')
      expect(html.match(/Add a comment to continue\./g)).toHaveLength(2)
    })

    it('names the course under the title, for the creator, reviewer and publisher alike', () => {
      expect(html.match(/class="cd-subtitle"/g)!.length).toBeGreaterThanOrEqual(3)
    })

    it('has one live primary action when publishing: Publish Resources only while it is the next step', () => {
      const at = html.indexOf('(click)="publishResources()"')
      expect(at).toBeGreaterThan(-1)
      const publishResources = html.slice(html.lastIndexOf('<button', at), at)
      expect(publishResources).toContain('cd-btn-primary')
      // Shown only while it is the next step; Publish Course waits, disabled, until every resource is Live.
      expect(html.slice(html.lastIndexOf('@if', at), at)).toContain('@if (canPublishResources)')
      expect(html.replace(/\s+/g, ' ')).toContain('[disabled]="!showPublishCBPBtn || publishingCourse"')
      expect(html).not.toContain("Send to Creator's revision")
    })

    it('shows publishing progress in the note, not in a disabled "Publishing…" button', () => {
      expect(html).not.toMatch(/'Publishing…' : 'Publish Resources'/)
      expect(html).toContain('Last checked at {{ lastCheckedAt')
      expect(html).toContain('checks again every 5 seconds')
      // Refresh stays clickable while a check is on its way.
      const refresh = html.slice(html.indexOf('id="refresh"'), html.indexOf('(click)="refreshCourse()"'))
      expect(refresh).not.toContain('[disabled]')
      expect(html).toContain('The status could not be checked just now. Try Refresh again.')
    })

    it('keeps each resource beside its own status: one row per resource', () => {
      expect(html).toContain('[attr.rowspan]="course.children.length"')
      expect(html).not.toContain('<tbody *ngFor')
    })

    it('never reads contentMeta.status without a contentMeta, and never opens empty', () => {
      expect(html).toContain('*ngIf="contentMeta?.status === \'Draft\'"')
      expect(html).toContain('*ngIf="!hasMatchingView()"')
    })

    it('is English only: no i18n markers', () => {
      expect(html).not.toMatch(/\si18n/)
    })
  })
})
