import { ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core'

import { Subscription } from 'rxjs'

import { HttpClient } from '@angular/common/http'

import { NsContent, WidgetContentService } from '@ws-widget/collection'

import { NSQuiz } from '../../plugins/quiz/quiz.model'

import { ActivatedRoute } from '@angular/router'

import { WsEvents, EventService } from '@ws-widget/utils'

import { ViewerUtilService } from '../../viewer-util.service'

//import { environment } from '../../../../../../../src/environments/environment'

// import { take } from 'rxjs/operators'

@Component({
  standalone: false,
  selector: 'viewer-quiz',
  templateUrl: './quiz.component.html',
  styleUrls: ['./quiz.component.scss'],
})
export class QuizComponent implements OnInit, OnDestroy {
  private dataSubscription: Subscription | null = null
  isFetchingDataComplete = false
  forPreview = window.location.href.includes('/author/') || window.location.href.includes('?preview=true')
  isErrorOccured = false
  quizData: NsContent.IContent | null = null
  oldData: NsContent.IContent | null = null
  alreadyRaised = false
  quizJson: NSQuiz.IQuiz = {
    timeLimit: 0,
    questions: [],
    isAssessment: false,
  }
  constructor(
    private activatedRoute: ActivatedRoute,
    private http: HttpClient,
    private contentSvc: WidgetContentService,
    private eventSvc: EventService,
    private viewSvc: ViewerUtilService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.dataSubscription = this.activatedRoute.data.subscribe(
      async data => {
        this.quizData = data.content.data
        this.isErrorOccured = false

        if (this.alreadyRaised && this.oldData) {
          this.raiseEvent(WsEvents.EnumTelemetrySubType.Unloaded, this.oldData)
        }

        // A level saved before its questions has no artifactUrl: reading .indexOf on it threw
        // here and the page stayed blank.
        if (this.quizData?.artifactUrl?.includes('content-store')) {
          await this.setS3Cookie(this.quizData.identifier)
        }
        if (this.quizData) {
          this.quizJson = await this.transformQuiz(this.quizData)
        }
        if (this.quizData) {
          this.oldData = this.quizData
          this.alreadyRaised = true
          this.raiseEvent(WsEvents.EnumTelemetrySubType.Loaded, this.quizData)
        }
        this.isFetchingDataComplete = true
        this.cdr.detectChanges()
      },
      () => {},
    )
  }

  ngOnDestroy(): void {
    // Angular does not await lifecycle hooks; run the async work
    // fire-and-forget, exactly as `async ngOnDestroy()` already did.
    void this.onDestroyAsync()
  }

  private async onDestroyAsync(): Promise<void> {
    if (this.activatedRoute.snapshot.queryParams.collectionId && this.activatedRoute.snapshot.queryParams.collectionType && this.quizData) {
      await this.contentSvc.continueLearning(
        this.quizData.identifier,
        this.activatedRoute.snapshot.queryParams.collectionId,
        this.activatedRoute.snapshot.queryParams.collectionType,
      )
    } else if (this.quizData) {
      await this.contentSvc.continueLearning(this.quizData.identifier)
    }
    if (this.quizData) {
      this.raiseEvent(WsEvents.EnumTelemetrySubType.Unloaded, this.quizData)
    }
    if (this.dataSubscription) {
      this.dataSubscription.unsubscribe()
    }
  }

  raiseEvent(state: WsEvents.EnumTelemetrySubType, data: NsContent.IContent) {
    if (this.forPreview) {
      return
    }
    const event = {
      eventType: WsEvents.WsEventType.Telemetry,
      eventLogLevel: WsEvents.WsEventLogLevel.Info,
      from: 'quiz',
      to: '',
      data: {
        state,
        type: WsEvents.WsTimeSpentType.Player,
        mode: WsEvents.WsTimeSpentMode.Play,
        content: data,
        identifier: data ? data.identifier : null,
        mimeType: NsContent.EMimeTypes.QUIZ,
        url: data ? data.artifactUrl : null,
      },
    }
    this.eventSvc.dispatchEvent(event)
  }

  private async transformQuiz(content: NsContent.IContent): Promise<NSQuiz.IQuiz> {
    // Use artifactUrl directly for external URLs
    let artifactUrl = content.artifactUrl
    // No question file yet: there is nothing to read (the start card says no questions were
    // added). Fetching '' requested the page itself.
    if (!artifactUrl) {
      return { timeLimit: 0, questions: [], isAssessment: false }
    }
    console.log('[Quiz] transformQuiz called with artifactUrl:', artifactUrl)

    // Only use getAuthoringUrl for relative paths in preview mode
    if (this.forPreview && artifactUrl && !artifactUrl.startsWith('http')) {
      artifactUrl = this.viewSvc.getAuthoringUrl(artifactUrl)
    }

    // For external URLs (S3, CloudFront), bypass proxy and fetch directly
    // Use withCredentials: false to prevent CORS issues
    let quizJSON: NSQuiz.IQuiz = await this.http
      .get<any>(artifactUrl || '', { withCredentials: false })
      .toPromise()
      .catch((_err: any) => {
        console.error('[Quiz] Error fetching quiz from:', artifactUrl, _err)
        return null
      })

    if (!quizJSON) {
      console.error('[Quiz] Failed to load quiz JSON')
      // Tell the player, so it shows an error with Try again rather than "no questions".
      this.isErrorOccured = true
      return {
        timeLimit: 0,
        questions: [],
        isAssessment: false,
      }
    }

    if (this.forPreview && quizJSON) {
      quizJSON = this.viewSvc.replaceToAuthUrl(quizJSON)
    }

    if (quizJSON && quizJSON.questions) {
      quizJSON.questions.forEach((question: NSQuiz.IQuestion) => {
        if (question.multiSelection && question.questionType === undefined) {
          question.questionType = 'mcq-mca'
        } else if (!question.multiSelection && question.questionType === undefined) {
          question.questionType = 'mcq-sca'
        }
      })
    }

    return quizJSON
  }

  private async setS3Cookie(contentId: string) {
    await this.contentSvc
      .setS3Cookie(contentId)
      .toPromise()
      .catch(() => {
        // throw new DataResponseError('COOKIE_SET_FAILURE')
      })
    return
  }
}
