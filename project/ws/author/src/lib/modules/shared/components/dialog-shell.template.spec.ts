import { NO_ERRORS_SCHEMA } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog'
import { Router } from '@angular/router'
import { readFileSync } from 'fs'
import { join } from 'path'
import { of } from 'rxjs'
import { ContentProgressService } from '@ws-widget/collection'
import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'
import { ConfigurationsService } from 'library/ws-widget/utils/src/lib/services/configurations.service'
import { SuccessDialogComponent, SuccessDialogData } from './success-dialog/success-dialog.component'

/**
 * Confirm, reason and result dialogs share one shell (src/styles/_ws-dialog.scss): a header with
 * an icon, title and close; a body; a footer with one main action. These pin that they stay on it.
 */
const repo = join(__dirname, '../../../../../../../..')
const read = (path: string) => readFileSync(join(repo, path), 'utf8')
const shared = 'project/ws/author/src/lib/modules/shared/components'

const SHELL_DIALOGS = [
  `${shared}/success-dialog/success-dialog.component`,
  `${shared}/delete-dialog/delete-dialog.component`,
  `${shared}/draft-dialog/draft-dialog.component`,
  `${shared}/restore-dialog/restore-dialog.component`,
  `${shared}/unpublish-dialog/unpublish-dialog.component`,
  `${shared}/auth-expiry-date-confirm/auth-expiry-date-confirm.component`,
  `${shared}/ipr-dialog/ipr-dialog.component`,
  `${shared}/user-index-confirm/user-index-confirm.component`,
  'project/ws/app/src/lib/routes/app-toc/components/app-toc-certificate-modal/app-toc-certificate-modal.component',
  `${shared}/error-parser/error-parser.component`,
  'library/ws-widget/utils/src/lib/helpers/logout/logout.component',
  'project/ws/viewer/src/lib/plugins/quiz/components/submit-quiz-dialog/submit-quiz-dialog.component',
]

const REASON_DIALOGS: [string, string][] = [
  ['delete-dialog', 'Delete'],
  ['draft-dialog', 'Move to Draft'],
  ['restore-dialog', 'Restore'],
  ['unpublish-dialog', 'Unpublish'],
]

describe('shared dialog shell', () => {
  it('is loaded globally, next to the form styles', () => {
    expect(read('src/styles/styles.scss')).toContain("@import 'ws-forms';\n@import 'ws-dialog';")
  })

  describe.each(SHELL_DIALOGS)('%s', base => {
    // Commented-out markup is not rendered, so it is not held to the shell.
    const html = read(`${base}.html`).replace(/<!--[\s\S]*?-->/g, '')
    const scss = read(`${base}.scss`)
    // The certificate preview keeps two older rules for its commented-out download button.
    const legacyScss = base.includes('certificate-modal')

    it('is built on the shell, with the title wired as the dialog name', () => {
      expect(html).toContain('class="ws-dialog')
      expect(html).toMatch(/<h2 mat-dialog-title class="ws-dialog__(result-)?title"/)
    })

    it('uses the shared native buttons, not Material buttons or checkboxes', () => {
      expect(html).not.toMatch(/mat-(raised|flat|stroked)-button|<mat-checkbox/)
      if (html.includes('ws-dialog__footer') || html.includes('ws-dialog__result-actions')) {
        expect(html).toContain('class="ws-btn')
      }
    })

    it('is English only and does not patch Material from its own stylesheet', () => {
      expect(html).not.toMatch(/\si18n/)
      expect(scss).not.toContain('::ng-deep')
      if (!legacyScss) {
        expect(scss).not.toContain('!important')
      }
    })

    it('draws its icons as inline SVG, not icon-font glyphs', () => {
      expect(html).not.toContain('<mat-icon')
      expect(html).not.toContain('&times;')
    })
  })

  describe('one main action per dialog', () => {
    it.each(SHELL_DIALOGS.filter(base => !base.includes('auth-expiry') && !base.includes('certificate-modal')))('%s', base => {
      const main = read(`${base}.html`).match(/class="ws-btn ws-btn--(primary|danger)[ "]/g) || []
      expect(main).toHaveLength(1)
    })

    it('the expiry dialog switches one button between Extend and Mark for deletion', () => {
      const html = read(`${shared}/auth-expiry-date-confirm/auth-expiry-date-confirm.component.html`)
      expect(html).toContain('[class.ws-btn--primary]="userActionForm.controls.isExtend.value"')
      expect(html).toContain('[class.ws-btn--danger]="!userActionForm.controls.isExtend.value"')
      expect(html).toContain("{{ userActionForm.controls.isExtend.value ? 'Extend' : 'Mark for deletion' }}")
    })
  })

  describe.each(REASON_DIALOGS)('%s', (name, verb) => {
    const html = read(`${shared}/${name}/${name}.component.html`)

    it(`names the action "${verb}" instead of a bare Yes, and the declaration no longer says "clicking on Yes"`, () => {
      expect(html).toMatch(new RegExp(`\\}\\s*${verb}\\s*</button>`))
      expect(html).not.toMatch(/>\s*Yes\s*</)
      expect(html).not.toMatch(/clicking/i)
    })

    it('keeps the declaration on a native checkbox bound to action, with its own error', () => {
      expect(html).toMatch(/<input\s+type="checkbox"\s+formControlName="action"/)
      expect(html).toContain('@let declarationMissing = isSubmitPressed && !commentsForm.controls.action.value;')
      expect(html).toContain('Tick the box to confirm.')
    })

    it('still submits through submitData and locks Cancel, close and the action while it runs', () => {
      expect(html).toContain('(click)="submitData()" [disabled]="onAction"')
      expect(html).toContain('class="ws-dialog__close" mat-dialog-close [disabled]="onAction"')
      expect(html).toContain('cdkFocusInitial mat-dialog-close [disabled]="onAction">Cancel</button>')
      expect(html).toContain('<ws-spinner size="18" />')
    })

    it('still says when the children go too, without the i18n plural syntax', () => {
      expect(html).toContain("{{ children ? 'the content and all its children' : 'the content' }}")
      expect(html).not.toContain('plural')
    })
  })

  // Deleted content cannot be brought back, so no dialog may suggest a way back.
  it('the delete dialog says plainly that deleting is permanent', () => {
    const html = read(`${shared}/delete-dialog/delete-dialog.component.html`).replace(/\s+/g, ' ')
    expect(html).toContain('permanently deletes')
    expect(html).toContain('It cannot be restored.')
    expect(html).not.toMatch(/can be restored|Deleted section/)
  })

  it('the unpublish dialog promises no way back', () => {
    const html = read(`${shared}/unpublish-dialog/unpublish-dialog.component.html`).replace(/\s+/g, ' ')
    expect(html).toContain('so learners can no longer find it.')
    expect(html).not.toMatch(/brought back|Unpublish section/)
  })

  it('the outside-module question still answers New for yes and current for no', () => {
    const html = read(`${shared}/user-index-confirm/user-index-confirm.component.html`)
    expect(html).toContain(`(click)="onCancel('current')">No</button>`)
    expect(html).toContain(`(click)="onCancel('New')">Yes, go ahead</button>`)
  })

  it('the IPR dialog still closes with true only on I Agree', () => {
    const html = read(`${shared}/ipr-dialog/ipr-dialog.component.html`)
    expect(html).toContain('[mat-dialog-close]="true"')
    expect(html.match(/\(click\)="onClose\(\)"/g)).toHaveLength(2)
  })

  describe('confirm-dialog', () => {
    const file = read(`${shared}/confirm-dialog/confirm-dialog.component.html`)
    // The edit-assessment form below the two message variants is a separate, unchanged screen.
    const html = file.slice(0, file.indexOf('<!-- ══ Edit Assessment'))
    const scss = read(`${shared}/confirm-dialog/confirm-dialog.component.scss`)

    it('puts the information and confirmation variants on the shell, without Material buttons or i18n', () => {
      expect(html.match(/<div class="ws-dialog">/g)).toHaveLength(2)
      expect(html).not.toMatch(/mat-(raised|flat|stroked)-button|<mat-icon|\si18n/)
      expect(scss).not.toContain('cd-')
      expect(scss).not.toContain('::ng-deep .mat-mdc-dialog-content.cd-content')
    })

    it('keeps every confirmation type it answered before', () => {
      for (const kind of [
        'delete',
        'skip',
        'unpublish',
        'restoreDeleted',
        'deleteTreeNode',
        'dialog',
        'retrieveParent',
        'retrieveChild',
        'uploadFile',
        'deleteAudio',
        'discardCertificate',
        'changeCertificateDesign',
      ]) {
        expect(html).toContain(`data === '${kind}'`)
      }
      for (const type of ['deleteQues', 'deleteModulepg', 'deleteVideoQuestion']) {
        expect(html).toContain(`data?.type === '${type}'`)
      }
      for (const kind of ['transcodeMessage', 'publishMessage', 'directPublishMessage']) {
        expect(html).toContain(`data === '${kind}'`)
      }
    })

    it('still closes with true on the action and with nothing on Cancel or close', () => {
      expect(html).toContain('[mat-dialog-close]="true"')
      expect(html).toContain('cdkFocusInitial mat-dialog-close>Cancel</button>')
      expect(html).toContain('class="ws-dialog__close" mat-dialog-close')
      expect(html).toContain('{{ confirmLabel }}')
    })

    it('no longer claims every action cannot be undone', () => {
      expect(html).not.toContain('This action cannot be undone')
    })

    it('leaves the edit-assessment form as it was', () => {
      expect(file).toContain('<ng-container *ngIf="data?.type === \'editAssessment\'">')
    })
  })

  it('the error popup lists each item with its problems and still falls back to the raw reply', () => {
    const html = read(`${shared}/error-parser/error-parser.component.html`)
    expect(html).toContain('@for (error of processErrorData; track $index)')
    expect(html).toContain('@for (message of error.message; track $index)')
    expect(html).toContain("{{ error.name || 'Untitled content' }}")
    expect(html).toContain('{{ data.errorFromBackendData | json }}')
    expect(html).toContain('role="alertdialog"')
  })

  it('the logout popup still logs out through confirmed() and keeps the downloads note', () => {
    const html = read('library/ws-widget/utils/src/lib/helpers/logout/logout.component.html')
    expect(html).toContain('[disabled]="disabled" (click)="confirmed()">Log out</button>')
    expect(html).toContain('@if (isDownloadable)')
    expect(html).toContain('Note: On logging out all the downloaded content will be deleted.')
  })

  it('the quiz submit popup keeps all three messages and closes with true only on submit', () => {
    const html = read('project/ws/viewer/src/lib/plugins/quiz/components/submit-quiz-dialog/submit-quiz-dialog.component.html')
    expect(html).toContain("@case ('unanswered')")
    expect(html).toContain("@case ('marked')")
    expect(html).toContain('Do you want to submit?')
    expect(html).toContain('[mat-dialog-close]="true">Yes, submit</button>')
  })

  describe('every result popup caller', () => {
    const callers = [
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/collection/components/collection/module-creation/module-creation.component.ts',
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/collection/components/course-collection/course-collection.component.ts',
      `${shared}/certificate-upload-dialog/certificate-upload-dialog.component.ts`,
    ]
    const calls = callers.flatMap(path => {
      const src = read(path)
      const found: string[] = []
      let at = src.indexOf('open(SuccessDialogComponent, {')
      while (at > -1) {
        // The call ends at the first line that is only "})", whatever its indent.
        const end = src.slice(at).search(/\n\s*\}\)\n/)
        found.push(src.slice(at, at + end))
        at = src.indexOf('open(SuccessDialogComponent, {', at + 1)
      }
      return found
    })

    it('finds all ten', () => {
      expect(calls).toHaveLength(10)
    })

    it('sends a plain title, a next step and a tone, at the shared width', () => {
      for (const call of calls) {
        expect(call).toMatch(/tone: /)
        expect(call).toMatch(/title: /)
        expect(call).toMatch(/detail: /)
        expect(call).toContain("width: '420px'")
        expect(call).not.toContain("height: '300x'")
        expect(call).not.toContain('!important')
      }
    })
  })

  describe('the result popup, rendered', () => {
    const render = (data: SuccessDialogData) => {
      TestBed.configureTestingModule({
        declarations: [SuccessDialogComponent],
        providers: [
          { provide: MatDialogRef, useValue: { close: jest.fn(), disableClose: false } },
          { provide: MAT_DIALOG_DATA, useValue: data },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: MatDialog, useValue: { closeAll: jest.fn() } },
          { provide: EditorService, useValue: { readcontentV3: jest.fn(() => of({ status: 'Draft' })), createBatch: jest.fn() } },
          { provide: ConfigurationsService, useValue: { userProfile: { userId: 'u', userName: 'n' } } },
          { provide: ContentProgressService, useValue: { addComment: jest.fn(() => of({})) } },
        ],
        schemas: [NO_ERRORS_SCHEMA],
      })
      const fixture = TestBed.createComponent(SuccessDialogComponent)
      fixture.detectChanges()
      return fixture
    }

    it('shows the tone, the title, the next step and one button home', () => {
      const fixture = render({ id: 'do_1', tone: 'info', title: 'Sent back to the creator', detail: 'Back in Draft.' })
      const el: HTMLElement = fixture.nativeElement
      expect(el.querySelector('.ws-dialog__result-icon--info')).not.toBeNull()
      expect(el.querySelector('h2')!.textContent!.trim()).toBe('Sent back to the creator')
      expect(el.querySelector('.ws-dialog__result-text')!.textContent!.trim()).toBe('Back in Draft.')
      const buttons = el.querySelectorAll('button')
      expect(buttons).toHaveLength(1)
      expect(buttons[0].textContent!.trim()).toBe('Back to Home')
    })

    it('goes home when the button is pressed', () => {
      const fixture = render({ id: 'do_1', tone: 'success', title: 'Sent for review' })
      const spy = jest.spyOn(fixture.componentInstance, 'routeToDashboard')
      ;(fixture.nativeElement as HTMLElement).querySelector('button')!.click()
      expect(spy).toHaveBeenCalled()
      expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['author', 'cbp'])
    })

    it('marks a failure as an alert and leaves out an empty next step', () => {
      const fixture = render({ id: '', tone: 'error', title: 'Certificate not attached' })
      const el: HTMLElement = fixture.nativeElement
      expect(el.querySelector('.ws-dialog')!.getAttribute('role')).toBe('alertdialog')
      expect(el.querySelector('.ws-dialog__result-icon--error')).not.toBeNull()
      expect(el.querySelector('.ws-dialog__result-text')).toBeNull()
    })
  })
})
