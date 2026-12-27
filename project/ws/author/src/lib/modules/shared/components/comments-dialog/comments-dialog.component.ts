import { AuthInitService } from '@ws/author/src/lib/services/init.service'

import { Component, OnInit, OnDestroy, Inject, Output, EventEmitter } from '@angular/core'

import { Subscription, of, timer } from 'rxjs'

import { catchError, exhaustMap } from 'rxjs/operators'

import { FormGroup, FormBuilder, Validators, AbstractControl } from '@angular/forms'

import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog'

import { NSContent } from '@ws/author/src/lib/interface/content'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { Router } from '@angular/router'

import { ContentQualityService } from '../../../../../../../author/src/lib/routing/modules/editor/shared/services/content-quality.service'

import { NSIQuality } from '../../../../../../../author/src/lib/routing/modules/editor/interface/content-quality'

import { AccessControlService } from '@ws/author/src/lib/modules/shared/services/access-control.service'

import { ConfigurationsService } from '@ws-widget/utils'

import { ContentProgressService } from '@ws-widget/collection'

import moment from 'moment'

/** Where a course's resources stand on the way to Live. */
export interface ResourceReadiness {
  total: number
  live: number
  /** Accepted by the publish call; the server finishes them in the background. */
  processing: number
  failed: number
  /** Anything else: Draft, Review, Unpublished... still needs a publish. */
  waiting: number
  allLive: boolean
}

/** The entries of a list that are there (null and undefined left out); none when it is not a list. */
function presentItems(list: unknown): { contentType?: string; status?: string; children?: unknown }[] {
  return Array.isArray(list) ? list.filter(item => !!item) : []
}

/**
 * The resources of a course and their states. A module (CourseUnit or Collection) is not a
 * resource itself; its children are. The same split the builder uses when it publishes them.
 */
export function resourceReadiness(children: unknown): ResourceReadiness {
  const resources = presentItems(children).flatMap(child =>
    child.contentType === 'CourseUnit' || child.contentType === 'Collection' ? presentItems(child.children) : [child],
  )
  const count = (status: string) => resources.filter(resource => resource.status === status).length
  const live = count('Live')
  const processing = count('Processing')
  const failed = count('Failed')
  const total = resources.length
  return { total, live, processing, failed, waiting: total - live - processing - failed, allLive: total > 0 && live === total }
}

/** Where the publisher is in "Publish Resources": drives the note, the progress bar and the buttons. */
export type PublishState = 'idle' | 'sending' | 'watching' | 'ready' | 'attention' | 'slow'

/** How often the course is read again while its resources publish, and for how long. */
export const PUBLISH_WATCH_INTERVAL_MS = 5000
export const PUBLISH_WATCH_LIMIT_MS = 3 * 60 * 1000
/** The server can take a moment to mark a published resource Processing: no verdict before this. */
export const PUBLISH_WATCH_GRACE_MS = 30 * 1000

@Component({
  standalone: false,
  selector: 'ws-auth-root-comments-dialog',
  templateUrl: './comments-dialog.component.html',
  styleUrls: ['./comments-dialog.component.scss'],
})
export class CommentsDialogComponent implements OnInit, OnDestroy {
  commentsForm!: FormGroup
  contentMeta!: NSContent.IContentMeta
  history = <NSContent.IComments[]>[]
  @Output() action = new EventEmitter<{ action: string }>()
  isSubmitPressed = false
  showNewFlow = false
  showPublishCBPBtn = false
  showPublishResourceBtn = false
  courseEdited: any
  isModule: boolean = false
  role!: any
  qualityResponse!: NSIQuality.IQualityResponse
  /** A "send back" request is on its way: its buttons wait, so a double click cannot send it twice. */
  sendingBack = false

  /** The course's resources by state, kept current while they publish. */
  readiness: ResourceReadiness = resourceReadiness([])
  publishState: PublishState = 'idle'
  /** Refresh is reading the course. */
  refreshing = false
  /** False from "Publish Resources" until the builder reports its publish calls have ended. */
  private publishCallsDone = true
  private watchStartedAt = 0
  private watchSub?: Subscription
  private readonly publishMessageSub: Subscription

  /**
   * True when one of the dialog's versions applies: publishing (Review + Reviewed), reviewing
   * (Review + InReview) or sending for review (Draft). Otherwise the dialog says why, instead of
   * opening empty.
   */
  hasMatchingView(): boolean {
    const meta = this.contentMeta
    if (!meta) {
      return false
    }
    if (meta.status === 'Draft') {
      return true
    }
    return meta.status === 'Review' && (meta.reviewStatus === 'Reviewed' || meta.reviewStatus === 'InReview')
  }
  constructor(
    private _qualityService: ContentQualityService,
    private formBuilder: FormBuilder,
    public dialogRef: MatDialogRef<CommentsDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: NSContent.IContentMeta,
    private authInitService: AuthInitService,
    private editorService: EditorService,
    private router: Router,
    private accessService: AccessControlService,
    private _configurationsService: ConfigurationsService,
    private progressSvc: ContentProgressService,
  ) {
    this.publishMessageSub = this.authInitService.publishMessage.subscribe(async (result: any) => {
      // tslint:disable-next-line:no-console
      if (result) {
        await this.updateUI(result)
      }
    })
  }
  /** The builder has finished its publish calls and sends the course as it now is. */
  updateUI(res: any) {
    if (res) {
      this.publishCallsDone = true
      this.applyCourse(res)
      if (!this.readiness.allLive) {
        // Published resources turn Live in the background: follow them instead of asking for Refresh.
        this.startWatching()
      }
    }
  }

  /** Shows this course and works out whether the course itself can be published yet. */
  applyCourse(course: NSContent.IContentMeta) {
    this.contentMeta = course
    this.readiness = resourceReadiness(course && course.children)
    if (this.readiness.allLive) {
      this.showPublishCBPBtn = true
      this.showPublishResourceBtn = true
      this.publishState = 'ready'
      this.stopWatching()
    } else {
      this.showPublishCBPBtn = false
    }
  }

  /** "Publish Resources": the builder publishes them; this dialog follows them to Live. */
  publishResources() {
    if (this.showPublishResourceBtn) {
      return
    }
    this.showPublishResourceBtn = true
    this.publishState = 'sending'
    this.publishCallsDone = false
    this.click('publishResources')
    this.startWatching()
  }

  /** Reads the course every few seconds until every resource is Live, one fails, or time runs out. */
  startWatching() {
    if (this.watchSub) {
      return
    }
    this.watchStartedAt = Date.now()
    if (this.publishState !== 'sending') {
      this.publishState = 'watching'
    }
    this.watchSub = timer(PUBLISH_WATCH_INTERVAL_MS, PUBLISH_WATCH_INTERVAL_MS)
      .pipe(exhaustMap(() => this.editorService.readcontentV3(this.courseIdFromRoute()).pipe(catchError((_error: unknown) => of(null)))))
      .subscribe(course => this.onWatchedCourse(course))
  }

  stopWatching() {
    if (this.watchSub) {
      this.watchSub.unsubscribe()
      this.watchSub = undefined
    }
  }

  onWatchedCourse(course: NSContent.IContentMeta | null) {
    if (course) {
      this.applyCourse(course)
    }
    if (this.readiness.allLive) {
      return
    }
    if (this.publishCallsDone && this.publishState === 'sending') {
      this.publishState = 'watching'
    }
    const elapsed = Date.now() - this.watchStartedAt
    if (this.publishCallsDone && this.readiness.processing === 0 && elapsed >= PUBLISH_WATCH_GRACE_MS) {
      // Nothing is publishing any more and not everything is Live: say so and let them try again.
      this.stopWatching()
      this.publishState = 'attention'
      this.showPublishResourceBtn = false
    } else if (elapsed >= PUBLISH_WATCH_LIMIT_MS) {
      this.stopWatching()
      this.publishState = 'slow'
      this.showPublishResourceBtn = this.readiness.processing > 0
    }
  }

  /** The line above the resource list: what is happening and what to do next. */
  get publishNote(): { tone: 'info' | 'progress' | 'success' | 'error'; text: string } {
    const { live, total, failed, waiting } = this.readiness
    switch (this.publishState) {
      case 'ready':
        return { tone: 'success', text: 'Every resource is Live. Publish the course to finish.' }
      case 'sending':
        return { tone: 'progress', text: `Publishing the resources: ${live} of ${total} Live.` }
      case 'watching':
        return {
          tone: 'progress',
          text: `Publishing the resources: ${live} of ${total} Live. This usually takes a minute, and the list updates by itself.`,
        }
      case 'attention': {
        const stuck = failed + waiting
        return {
          tone: 'error',
          text: `${stuck} ${stuck === 1 ? 'resource was' : 'resources were'} not published. Publish Resources tries ${
            stuck === 1 ? 'it' : 'them'
          } again.`,
        }
      }
      case 'slow':
        return {
          tone: 'info',
          text: `Still publishing: ${live} of ${total} Live. It can take a few more minutes. Use Refresh to check again.`,
        }
      default:
        return { tone: 'info', text: 'Publish the resources first. The course can be published once every resource is Live.' }
    }
  }

  /** Width of the progress bar, in percent. */
  get publishProgress(): number {
    return this.readiness.total ? Math.round((this.readiness.live / this.readiness.total) * 100) : 0
  }

  ngOnDestroy() {
    this.stopWatching()
    // Without this every dialog ever opened kept answering the builder's publish messages.
    this.publishMessageSub.unsubscribe()
  }

  private courseIdFromRoute(): string {
    return this.router.url.split('/')[3]
  }
  ngOnInit() {
    console.log(this._configurationsService.userProfile)
    this.showNewFlow = this.authInitService.authAdditionalConfig.allowActionHistory
    console.log(this.showNewFlow)
    this.contentMeta = this.data
    const reqObj = {
      resourceId: this.data.identifier,
      resourceType: 'content',
      // userId: this._configurationsService.userProfile.userId,
      getLatestRecordEnabled: true,
    }
    this.role = this.accessService.hasRole(['content_publisher'])
    if (this.role) {
      this._qualityService.fetchresult(reqObj).subscribe((result: any) => {
        if (result && result.result && result.result.resources) {
          const rse = result.result.resources || []
          if (rse.length === 1) {
            this.qualityResponse = rse[0]
          }
        }
      })
    }

    // console.log("this.contentMeta", this.contentMeta)
    // to check if the course is having topics
    for (const element of this.contentMeta.children) {
      if (element.children) {
        for (const elem of element.children) {
          if (elem) {
            this.isModule = true
          }
        }
      }
    }
    const url = this.router.url
    const id = url.split('/')
    this.editorService.contentRead(id[3]).subscribe(
      (res: any) => {
        if (res.params.status === 'successful') {
          this.courseEdited = true
        } else {
          this.courseEdited = false
        }
      },
      error => {
        if (error) {
          this.courseEdited = false
        }
      },
    )

    this.applyCourse(this.contentMeta)
    // Opened while resources are still publishing (say, after closing the dialog): follow them.
    if (this.isPublishingView() && this.readiness.processing > 0) {
      this.startWatching()
    }

    const nonWhitespaceRegExp: RegExp = new RegExp('\\S')

    this.commentsForm = this.formBuilder.group({
      comments: ['', [Validators.required, Validators.pattern(nonWhitespaceRegExp)]],
      // action: ['', [Validators.required]],
    })
    this.history = (this.contentMeta.comments || []).reverse()
  }
  get getQualityPercent() {
    if (this.role) {
      const score = this.qualityResponse.finalWeightedScore || 0
      return score.toFixed(1)
    } else {
      return undefined
    }
  }
  showError(formControl: AbstractControl) {
    if (formControl.invalid && !formControl.pristine) {
      if (this.isSubmitPressed) {
        return true
      }
      // if (formControl && formControl.touched) {
      //   return true
      // }
      return false
    }
    return false
  }

  submitData() {
    if (
      this.commentsForm.controls.comments.value &&
      (!['Draft', 'Live'].includes(this.contentMeta.status) || ['Draft', 'Live'].includes(this.contentMeta.status))
    ) {
      this.dialogRef.close(this.commentsForm)
    } else {
      this.commentsForm.controls['comments'].markAsTouched()
      // this.commentsForm.controls['action'].markAsTouched()
    }
  }
  viewDetails() {
    this.dialogRef.close(this.commentsForm)
    this.router.navigate(['/author/reviewerChecklist/' + this.contentMeta.identifier])
  }
  /** Reads the course again and shows where its resources stand. */
  refreshCourse() {
    this.refreshing = true
    this.editorService.readcontentV3(this.courseIdFromRoute()).subscribe({
      next: (res: any) => {
        this.refreshing = false
        if (!res) {
          return
        }
        // Decided on the course just read: this used to count the previous copy, so the
        // first Refresh after the last resource went Live left Publish Course disabled.
        this.applyCourse(res)
        if (!this.readiness.allLive && this.readiness.processing > 0) {
          this.startWatching()
        }
      },
      error: (_error: unknown) => {
        this.refreshing = false
      },
    })
  }

  /** The publishing version of this dialog: the course is reviewed and waits for its publisher. */
  isPublishingView(): boolean {
    return !!this.contentMeta && this.contentMeta.status === 'Review' && this.contentMeta.reviewStatus === 'Reviewed'
  }

  publishCourse() {
    this.authInitService.changeMessage('PublishCBP')
  }
  moveCourseToDraft() {
    console.log(this.contentMeta)
    let role = ''
    const url = this.router.url
    const id = url.split('/')
    let currentStatus = ''
    let nextStatus = ''
    if (this.contentMeta) {
      if (this.accessService.hasRole(['content_publisher'])) {
        role = 'publisher'
        currentStatus = 'Sent for Publish'
        nextStatus = 'Draft'
      } else if (this.accessService.hasRole(['content_reviewer'])) {
        role = 'reviewer'
        currentStatus = 'Sent for Review'
        nextStatus = 'Draft'
      } else {
        role = 'creator'
      }
      let dat = {
        userId: this._configurationsService!.userProfile!.userId,
        courseId: id[3],
        role: role,
        comments:
          this.commentsForm.value.comments === ''
            ? `Sending the course back to draft status from ${role}`
            : this.commentsForm.value.comments,
        currentStatus: currentStatus,
        nextStatus: nextStatus,
        readComments: false,
        createdDate: moment(new Date()).toISOString(),
        updatedDate: moment(new Date()).toISOString(),
        username: this._configurationsService!.userProfile!.userName,
      }
      if (this.sendingBack) {
        return
      }
      this.sendingBack = true
      this.progressSvc.addComment(dat).subscribe(
        res => {
          this.sendingBack = false
          if (res) {
            this.authInitService.changeMessage('MoveCourseToDraft')
          }
        },
        (_err: unknown) => {
          this.sendingBack = false
          this.authInitService.changeMessage('MoveCourseToDraft')
        },
      )
    }

    //this.authInitService.changeMessage('MoveCourseToDraft')
  }

  click(action: string) {
    this.authInitService.changeMessage(action)
  }
}
