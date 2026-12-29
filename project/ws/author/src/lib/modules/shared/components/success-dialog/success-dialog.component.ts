import { Component, Inject } from '@angular/core'
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog'
import { Router } from '@angular/router'
import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'
import { ConfigurationsService } from 'library/ws-widget/utils/src/lib/services/configurations.service'
import moment from 'moment'
import { ContentProgressService } from '@ws-widget/collection'

/** How the result reads: done, handed back, or failed. */
export type ResultTone = 'success' | 'info' | 'error'

export interface SuccessDialogData {
  /** The course the result is about. */
  id: string
  /** The heading. Older callers send only `message`, which is used instead. */
  title?: string
  /** One plain sentence on what happens next. */
  detail?: string
  tone?: ResultTone
  /** Kept for callers that predate `title`. */
  message?: string
  /** Material icon name, from callers that predate `tone`. */
  icon?: string
  /** 'Yes' or 'No' once a certificate attach has finished; skips the publish follow-up. */
  cert_upload?: string
}

@Component({
  standalone: false,
  selector: 'ws-auth-success-dialog',
  templateUrl: './success-dialog.component.html',
  styleUrls: ['./success-dialog.component.scss'],
})
export class SuccessDialogComponent {
  readonly tone: ResultTone
  readonly title: string
  readonly detail: string

  constructor(
    public dialogRef: MatDialogRef<SuccessDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SuccessDialogData,
    private router: Router,
    private dialog: MatDialog,
    private editorService: EditorService,
    private _configurationsService: ConfigurationsService,
    private progressSvc: ContentProgressService,
  ) {
    dialogRef.disableClose = true
    this.tone = data.tone || SuccessDialogComponent.toneFor(data.icon)
    this.title = data.title || data.message || ''
    this.detail = data.detail || ''
  }

  /** The tone an older caller meant by its icon. */
  static toneFor(icon?: string): ResultTone {
    if (icon === 'error') {
      return 'error'
    }
    return icon === 'cached' ? 'info' : 'success'
  }

  routeToDashboard() {
    if (!this.data.cert_upload && this.data.cert_upload != 'Yes') {
      this.editorService.readcontentV3(this.data.id).subscribe(async (data: any) => {
        if (data.status === 'Live' || (data.status === 'Processing' && data.batches == undefined)) {
          const obj = {
            request: {
              courseId: this.data.id,
              name: 'Open Batch',
              description: 'Open Batch',
              enrollmentType: 'open',
              startDate: moment(new Date()).format('YYYY-MM-DD'),
              endDate: '2031-01-01',
              enrollmentEndDate: '2030-12-01',
              createdBy: this._configurationsService.userProfile!.userId,
            },
          }
          const dat = {
            userId: this._configurationsService!.userProfile!.userId,
            courseId: this.data.id,
            role: 'publisher',
            comments: 'Publisher approved this course to go live.',
            currentStatus: 'Sent for Publish',
            nextStatus: 'Course Published',
            readComments: false,
            createdDate: moment(new Date()).toISOString(),
            updatedDate: moment(new Date()).toISOString(),
            username: this._configurationsService!.userProfile!.userName,
          }
          this.progressSvc.addComment(dat).subscribe(
            () => {},
            () => {},
          )
          await this.editorService
            .createBatch(obj)
            .toPromise()
            .catch(_error => {})
        }
      })
    }

    this.dialog.closeAll()
    this.router.navigate(['author', 'cbp'])
  }
}
