import { FormBuilder } from '@angular/forms'
import { BehaviorSubject, of, Subject, throwError } from 'rxjs'
import {
  CommentsDialogComponent,
  PUBLISH_CALLS_ENDED,
  PUBLISH_READ_TIMEOUT_MS,
  PUBLISH_WATCH_GRACE_MS,
  PUBLISH_WATCH_INTERVAL_MS,
  PUBLISH_WATCH_LIMIT_MS,
  resourceReadiness,
} from './comments-dialog.component'

describe('CommentsDialogComponent', () => {
  let qualityService: any
  let dialogRef: any
  let authInitService: any
  let editorService: any
  let router: any
  let accessService: any
  let configurationsService: any
  let progressSvc: any
  let publishMessage: Subject<any>
  let loader: { changeLoad: BehaviorSubject<boolean> }
  let cdr: { markForCheck: jest.Mock }

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {})
  })
  afterAll(() => {
    ;(console.log as jest.Mock).mockRestore()
  })

  const live = (over: any = {}) => ({ status: 'Live', contentType: 'Resource', ...over })
  const unit = (children: any[] = []) => ({ status: 'Draft', contentType: 'CourseUnit', children })

  const meta = (over: any = {}) =>
    ({
      identifier: 'do_1',
      status: 'Draft',
      children: [],
      comments: [],
      ...over,
    }) as any

  const build = (data: any = meta()) =>
    new CommentsDialogComponent(
      qualityService,
      new FormBuilder(),
      dialogRef,
      data,
      authInitService,
      editorService,
      router,
      accessService,
      configurationsService,
      progressSvc,
      loader as any,
      cdr as any,
    )

  beforeEach(() => {
    publishMessage = new Subject<any>()
    loader = { changeLoad: new BehaviorSubject<boolean>(false) }
    cdr = { markForCheck: jest.fn() }
    qualityService = {
      fetchresult: jest.fn().mockReturnValue(of({ result: { resources: [] } })),
    }
    dialogRef = { close: jest.fn() }
    authInitService = {
      publishMessage,
      authAdditionalConfig: { allowActionHistory: true },
      changeMessage: jest.fn(),
    }
    editorService = {
      contentRead: jest.fn().mockReturnValue(of({ params: { status: 'successful' } })),
      readcontentV3: jest.fn().mockReturnValue(of(meta())),
    }
    router = { url: '/author/editor/do_1/collection', navigate: jest.fn() }
    accessService = { hasRole: jest.fn().mockReturnValue(false) }
    configurationsService = { userProfile: { userId: 'u1', userName: 'User One' } }
    progressSvc = { addComment: jest.fn().mockReturnValue(of({ ok: true })) }
  })

  it('should be created', () => {
    expect(build()).toBeTruthy()
  })

  describe('ngOnInit', () => {
    it('seeds the comments form and the action-history flag', () => {
      const component = build()
      component.ngOnInit()
      expect(component.commentsForm.controls.comments).toBeDefined()
      expect(component.commentsForm.valid).toBe(false)
      expect(component.showNewFlow).toBe(true)
    })

    it('rejects a whitespace-only comment', () => {
      const component = build()
      component.ngOnInit()
      component.commentsForm.controls.comments.setValue('   ')
      expect(component.commentsForm.valid).toBe(false)
      component.commentsForm.controls.comments.setValue('looks good')
      expect(component.commentsForm.valid).toBe(true)
    })

    it('shows the newest comment first', () => {
      const component = build(meta({ comments: [{ id: 1 }, { id: 2 }] }))
      component.ngOnInit()
      expect(component.history).toEqual([{ id: 2 }, { id: 1 }])
    })

    it('tolerates content with no comment history', () => {
      const component = build(meta({ comments: undefined }))
      component.ngOnInit()
      expect(component.history).toEqual([])
    })

    it('loads the quality score for a publisher', () => {
      accessService.hasRole.mockReturnValue(true)
      qualityService.fetchresult.mockReturnValue(of({ result: { resources: [{ finalWeightedScore: 82.34 }] } }))
      const component = build()
      component.ngOnInit()
      expect(qualityService.fetchresult).toHaveBeenCalledWith({
        resourceId: 'do_1',
        resourceType: 'content',
        getLatestRecordEnabled: true,
      })
      expect(component.qualityResponse).toEqual({ finalWeightedScore: 82.34 })
    })

    it('skips the quality lookup for a non-publisher', () => {
      const component = build()
      component.ngOnInit()
      expect(qualityService.fetchresult).not.toHaveBeenCalled()
    })

    it('ignores a quality response with no resources', () => {
      accessService.hasRole.mockReturnValue(true)
      qualityService.fetchresult.mockReturnValue(of({}))
      const component = build()
      component.ngOnInit()
      expect(component.qualityResponse).toBeUndefined()
    })

    it('flags a course that has modules with children', () => {
      const component = build(meta({ children: [unit([live()])] }))
      component.ngOnInit()
      expect(component.isModule).toBe(true)
    })

    it('leaves isModule false for a flat course', () => {
      const component = build(meta({ children: [live()] }))
      component.ngOnInit()
      expect(component.isModule).toBe(false)
    })

    it('records that the course read succeeded', () => {
      const component = build()
      component.ngOnInit()
      expect(editorService.contentRead).toHaveBeenCalledWith('do_1')
      expect(component.courseEdited).toBe(true)
    })

    it('records an unsuccessful course read', () => {
      editorService.contentRead.mockReturnValue(of({ params: { status: 'failed' } }))
      const component = build()
      component.ngOnInit()
      expect(component.courseEdited).toBe(false)
    })

    it('records a failed course read', () => {
      editorService.contentRead.mockReturnValue(throwError(() => 'boom'))
      const component = build()
      component.ngOnInit()
      expect(component.courseEdited).toBe(false)
    })

    it('offers the publish buttons once every resource is live', () => {
      const component = build(meta({ children: [live(), unit([live()])] }))
      component.ngOnInit()
      expect(component.showPublishCBPBtn).toBe(true)
      expect(component.canPublishResources).toBe(false)
    })

    it('hides the publish buttons while a resource is still draft', () => {
      const component = build(meta({ children: [live(), unit([{ status: 'Draft' }])] }))
      component.ngOnInit()
      expect(component.showPublishCBPBtn).toBe(false)
    })

    it('hides the publish buttons for an empty course', () => {
      const component = build()
      component.ngOnInit()
      expect(component.showPublishCBPBtn).toBe(false)
    })
  })

  describe('updateUI', () => {
    it('offers the publish buttons once every resource is live', async () => {
      const component = build()
      await component.updateUI(meta({ children: [live(), unit([live()])] }))
      expect(component.showPublishCBPBtn).toBe(true)
      expect(component.canPublishResources).toBe(false)
      expect(component.publishState).toBe('ready')
    })

    it('follows the resources to Live instead of waiting for Refresh', async () => {
      const component = build()
      const spy = jest.spyOn(component, 'startWatching').mockImplementation(() => {})
      await component.updateUI(meta({ children: [{ status: 'Processing', contentType: 'Resource' }] }))
      expect(spy).toHaveBeenCalled()
      expect(component.showPublishCBPBtn).toBe(false)
    })

    it('does nothing for an empty payload', async () => {
      const component = build()
      const spy = jest.spyOn(component, 'startWatching').mockImplementation(() => {})
      await component.updateUI(null)
      expect(spy).not.toHaveBeenCalled()
    })

    it('runs from the publish message', async () => {
      const component = build()
      const spy = jest.spyOn(component, 'startWatching').mockImplementation(() => {})
      publishMessage.next(meta({ children: [{ status: 'Draft', contentType: 'Resource' }] }))
      await Promise.resolve()
      expect(spy).toHaveBeenCalled()
    })

    it('ignores a falsy publish message', async () => {
      const component = build()
      const spy = jest.spyOn(component, 'startWatching').mockImplementation(() => {})
      publishMessage.next(null)
      await Promise.resolve()
      expect(spy).not.toHaveBeenCalled()
    })

    it('stops answering publish messages once the dialog is closed', async () => {
      const component = build()
      const spy = jest.spyOn(component, 'updateUI')
      component.ngOnDestroy()
      publishMessage.next(meta({ children: [live()] }))
      await Promise.resolve()
      expect(spy).not.toHaveBeenCalled()
    })
  })

  describe('naming what is published', () => {
    it('calls a course a course', () => {
      const component = build()
      component.contentMeta = meta()
      expect(component.itemNoun).toBe('course')
      expect(component.itemTitle).toBe('Course')
    })

    it('calls a self assessment a self assessment, not a course', () => {
      const component = build()
      component.contentMeta = meta({ competency: true })
      expect(component.itemNoun).toBe('self assessment')
      expect(component.itemTitle).toBe('Self Assessment')
    })
  })

  describe('refreshCourse', () => {
    it('re-reads the course from the route id', () => {
      const component = build()
      component.contentMeta = meta()
      component.refreshCourse()
      expect(editorService.readcontentV3).toHaveBeenCalledWith('do_1')
    })

    it('reveals the publish buttons once everything is live', () => {
      editorService.readcontentV3.mockReturnValue(of(meta({ children: [live(), unit([live()])] })))
      const component = build()
      component.contentMeta = meta()
      component.refreshCourse()
      expect(component.showPublishCBPBtn).toBe(true)
      expect(component.refreshing).toBe(false)
    })

    it('decides on the course it just read, not the copy it had before', () => {
      // The old Refresh counted the previous copy, so the first click after the last resource
      // went Live left Publish Course disabled.
      editorService.readcontentV3.mockReturnValue(of(meta({ children: [live()] })))
      const component = build(meta({ children: [{ status: 'Processing', contentType: 'Resource' }] }))
      component.ngOnInit()
      component.stopWatching()
      component.refreshCourse()
      expect(component.showPublishCBPBtn).toBe(true)
    })

    it('keeps the publish buttons hidden while work remains', () => {
      editorService.readcontentV3.mockReturnValue(of(meta({ children: [unit([{ status: 'Review' }])] })))
      const component = build()
      component.contentMeta = meta()
      component.refreshCourse()
      expect(component.showPublishCBPBtn).toBe(false)
    })

    it('starts following resources that are still processing', () => {
      editorService.readcontentV3.mockReturnValue(of(meta({ children: [{ status: 'Processing', contentType: 'Resource' }] })))
      const component = build()
      const spy = jest.spyOn(component, 'startWatching').mockImplementation(() => {})
      component.refreshCourse()
      expect(spy).toHaveBeenCalled()
    })

    it('shows the button as checking while it reads, and recovers from a failed read', () => {
      const pending = new Subject<any>()
      editorService.readcontentV3.mockReturnValue(pending)
      const component = build()
      component.refreshCourse()
      expect(component.refreshing).toBe(true)
      pending.error(new Error('read failed'))
      expect(component.refreshing).toBe(false)
    })

    it('ignores an empty read', () => {
      editorService.readcontentV3.mockReturnValue(of(null))
      const component = build(meta({ children: [live()] }))
      component.ngOnInit()
      component.refreshCourse()
      expect(component.contentMeta.children.length).toBe(1)
    })
  })

  describe('resourceReadiness', () => {
    it('counts the resources of a course, inside and outside its modules', () => {
      const children = [
        live(),
        { status: 'Processing', contentType: 'Resource' },
        unit([live(), { status: 'Failed' }, { status: 'Review' }]),
        { status: 'Live', contentType: 'Collection', children: [{ status: 'Draft' }] },
        null,
      ]
      expect(resourceReadiness(children)).toEqual({ total: 6, live: 2, processing: 1, failed: 1, waiting: 2, allLive: false })
    })

    it('is ready only when every resource is Live', () => {
      expect(resourceReadiness([live(), unit([live()])]).allLive).toBe(true)
      expect(resourceReadiness([unit([])]).allLive).toBe(false)
      expect(resourceReadiness(undefined).total).toBe(0)
    })
  })

  describe('publishing resources', () => {
    const publishing = (children: any[]) => meta({ status: 'Review', reviewStatus: 'Reviewed', children })
    const processing = (over: any = {}) => ({ status: 'Processing', contentType: 'Resource', ...over })

    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('asks the builder to publish, once, and follows the resources until every one is Live', () => {
      const component = build(publishing([{ status: 'Review', contentType: 'Resource' }, live()]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(of(publishing([processing(), live()])))

      component.publishResources()
      component.publishResources()
      expect(authInitService.changeMessage).toHaveBeenCalledTimes(1)
      expect(authInitService.changeMessage).toHaveBeenCalledWith('publishResources')
      expect(component.publishState).toBe('sending')
      expect(component.canPublishResources).toBe(false)

      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.readiness.live).toBe(1)
      expect(component.publishProgress).toBe(50)
      expect(component.publishNote.text).toContain('1 of 2 Live')

      component.updateUI(publishing([processing(), live()]))
      expect(component.publishState).toBe('sending')
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.publishState).toBe('watching')
      expect(component.publishNote.tone).toBe('progress')

      editorService.readcontentV3.mockReturnValue(of(publishing([live(), live()])))
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.publishState).toBe('ready')
      expect(component.showPublishCBPBtn).toBe(true)
      expect(component.publishNote).toEqual({ tone: 'success', text: 'Every resource is Live. Publish the course to finish.' })

      const reads = editorService.readcontentV3.mock.calls.length
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS * 3)
      expect(editorService.readcontentV3.mock.calls.length).toBe(reads)
    })

    it('says which resources did not publish and offers Publish Resources again', () => {
      const component = build(publishing([processing()]))
      component.ngOnInit()
      component.updateUI(publishing([processing(), processing()]))
      editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Failed', contentType: 'Resource' }, live()])))
      jest.advanceTimersByTime(PUBLISH_WATCH_GRACE_MS)
      expect(component.publishState).toBe('attention')
      expect(component.canPublishResources).toBe(true)
      expect(component.publishNote).toEqual({ tone: 'error', text: '1 resource was not published. Publish Resources tries it again.' })
    })

    it('gives the server a moment to mark published resources Processing before calling them stuck', () => {
      const component = build(publishing([processing()]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Review', contentType: 'Resource' }])))
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.publishState).toBe('watching')
      jest.advanceTimersByTime(PUBLISH_WATCH_GRACE_MS)
      expect(component.publishState).toBe('attention')
      expect(component.publishNote.text).toBe('1 resource was not published. Publish Resources tries it again.')
    })

    it('does not call resources stuck while the builder is still sending them', () => {
      const component = build(publishing([{ status: 'Review', contentType: 'Resource' }]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Review', contentType: 'Resource' }])))
      component.publishResources()
      jest.advanceTimersByTime(PUBLISH_WATCH_GRACE_MS * 2)
      expect(component.publishState).toBe('sending')
      expect(component.publishNote.text).toContain('0 of 1 Live')
    })

    it('stops after the time limit and points to Refresh', () => {
      const component = build(publishing([processing()]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(of(publishing([processing(), live()])))
      jest.advanceTimersByTime(PUBLISH_WATCH_LIMIT_MS)
      expect(component.publishState).toBe('slow')
      // Only a Processing one is left: nothing to publish again, just wait or Refresh.
      expect(component.canPublishResources).toBe(false)
      expect(component.publishNote).toEqual({
        tone: 'info',
        text: 'Still publishing: 1 of 2 Live. It can take a few more minutes. Use Refresh to check again.',
      })
      const reads = editorService.readcontentV3.mock.calls.length
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS * 2)
      expect(editorService.readcontentV3.mock.calls.length).toBe(reads)
    })

    it('re-enables Publish Resources at the time limit when nothing is processing any more', () => {
      const component = build(publishing([{ status: 'Review', contentType: 'Resource' }]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Review', contentType: 'Resource' }])))
      component.publishResources()
      jest.advanceTimersByTime(PUBLISH_WATCH_LIMIT_MS)
      expect(component.publishState).toBe('slow')
      expect(component.canPublishResources).toBe(true)
    })

    it('keeps following through a failed read', () => {
      const component = build(publishing([processing()]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(throwError(() => new Error('read failed')))
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.publishState).toBe('watching')
      editorService.readcontentV3.mockReturnValue(of(publishing([live()])))
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.publishState).toBe('ready')
    })

    it('only follows on its own in the publishing view', () => {
      const component = build(meta({ status: 'Draft', children: [processing()] }))
      component.ngOnInit()
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS * 2)
      expect(editorService.readcontentV3).not.toHaveBeenCalled()
    })

    it('stops reading when the dialog closes', () => {
      const component = build(publishing([processing()]))
      component.ngOnInit()
      component.ngOnDestroy()
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS * 3)
      expect(editorService.readcontentV3).not.toHaveBeenCalled()
    })

    it('uses the default note before anything is published, and handles plural counts', () => {
      const component = build(publishing([{ status: 'Review', contentType: 'Resource' }]))
      component.ngOnInit()
      expect(component.publishNote).toEqual({
        tone: 'info',
        text: '0 of 1 resources are Live. Publish the resources first; the course can be published once every one is Live.',
      })
      expect(component.publishProgress).toBe(0)
      component.readiness = resourceReadiness([{ status: 'Failed' }, { status: 'Draft' }])
      component.publishState = 'attention'
      expect(component.publishNote.text).toBe('2 resources were not published. Publish Resources tries them again.')
      component.readiness = resourceReadiness([])
      expect(component.publishProgress).toBe(0)
    })

    it('says so when the course has no resources', () => {
      const component = build(publishing([]))
      component.ngOnInit()
      expect(component.publishNote.text).toBe('This course has no resources yet, so it cannot be published.')
      expect(component.canPublishResources).toBe(false)
      expect(component.showPublishCBPBtn).toBe(false)
    })

    it('does nothing on Publish Resources when there is nothing to publish', () => {
      const component = build(publishing([live()]))
      component.ngOnInit()
      component.publishResources()
      expect(authInitService.changeMessage).not.toHaveBeenCalled()
    })

    it('stops waiting on the builder when it reports its calls ended without a course', () => {
      const component = build(publishing([{ status: 'Review', contentType: 'Resource' }]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Failed', contentType: 'Resource' }])))
      component.publishResources()
      publishMessage.next(PUBLISH_CALLS_ENDED)
      expect(component.publishState).toBe('watching')
      jest.advanceTimersByTime(PUBLISH_WATCH_GRACE_MS)
      expect(component.publishState).toBe('attention')
      expect(component.canPublishResources).toBe(true)
    })

    it('ignores other messages on the publish channel', () => {
      const component = build(publishing([live()]))
      component.ngOnInit()
      const before = component.contentMeta
      publishMessage.next('backToCourseDetailsPage')
      expect(component.contentMeta).toBe(before)
      expect(component.publishState).toBe('ready')
    })

    it('gives up a watch read that never answers and keeps following', () => {
      const component = build(publishing([processing()]))
      component.ngOnInit()
      editorService.readcontentV3.mockReturnValue(new Subject<any>())
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS + PUBLISH_READ_TIMEOUT_MS)
      editorService.readcontentV3.mockReturnValue(of(publishing([live()])))
      jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
      expect(component.publishState).toBe('ready')
    })

    describe('Refresh', () => {
      it('records when it checked, so a check that finds no change still answers', () => {
        const component = build(publishing([processing()]))
        component.ngOnInit()
        editorService.readcontentV3.mockReturnValue(of(publishing([processing()])))
        component.refreshCourse()
        expect(component.lastCheckedAt).toBeInstanceOf(Date)
        expect(component.refreshing).toBe(false)
        expect(component.publishState).toBe('watching')
      })

      it('after the time limit, follows resources that are still processing again', () => {
        const component = build(publishing([processing()]))
        component.ngOnInit()
        editorService.readcontentV3.mockReturnValue(of(publishing([processing()])))
        jest.advanceTimersByTime(PUBLISH_WATCH_LIMIT_MS)
        expect(component.publishState).toBe('slow')
        component.refreshCourse()
        expect(component.publishState).toBe('watching')
        editorService.readcontentV3.mockReturnValue(of(publishing([live()])))
        jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS)
        expect(component.publishState).toBe('ready')
      })

      it('after the time limit, offers Publish Resources again when one failed', () => {
        const component = build(publishing([processing()]))
        component.ngOnInit()
        editorService.readcontentV3.mockReturnValue(of(publishing([processing()])))
        jest.advanceTimersByTime(PUBLISH_WATCH_LIMIT_MS)
        expect(component.publishState).toBe('slow')
        editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Failed', contentType: 'Resource' }])))
        component.refreshCourse()
        expect(component.publishState).toBe('attention')
        expect(component.canPublishResources).toBe(true)
      })

      it('follows resources that an earlier publish left processing', () => {
        const component = build(publishing([{ status: 'Failed', contentType: 'Resource' }]))
        component.ngOnInit()
        expect(component.publishState).toBe('idle')
        editorService.readcontentV3.mockReturnValue(of(publishing([processing()])))
        component.refreshCourse()
        expect(component.publishState).toBe('watching')
        expect(component.canPublishResources).toBe(false)
      })

      it('ignores a second click while it reads, and gives up a read that never answers', () => {
        const pending = new Subject<any>()
        editorService.readcontentV3.mockReturnValue(pending)
        const component = build(publishing([processing()]))
        component.refreshCourse()
        component.refreshCourse()
        expect(editorService.readcontentV3).toHaveBeenCalledTimes(1)
        jest.advanceTimersByTime(PUBLISH_READ_TIMEOUT_MS)
        expect(component.refreshing).toBe(false)
        expect(component.checkFailed).toBe(true)
      })

      it('redraws the dialog when an answer arrives, even outside the Angular zone', () => {
        const pending = new Subject<any>()
        editorService.readcontentV3.mockReturnValue(pending)
        const component = build(publishing([processing()]))
        cdr.markForCheck.mockClear()
        component.refreshCourse()
        expect(cdr.markForCheck).not.toHaveBeenCalled()
        pending.next(publishing([live()]))
        pending.complete()
        expect(component.refreshing).toBe(false)
        expect(cdr.markForCheck).toHaveBeenCalled()
      })

      it('redraws after every automatic check, and checks every 5 seconds', () => {
        expect(PUBLISH_WATCH_INTERVAL_MS).toBe(5000)
        const component = build(publishing([processing()]))
        component.ngOnInit()
        editorService.readcontentV3.mockReturnValue(of(publishing([processing(), live()])))
        jest.advanceTimersByTime(PUBLISH_WATCH_INTERVAL_MS - 1)
        expect(editorService.readcontentV3).not.toHaveBeenCalled()
        jest.advanceTimersByTime(1)
        expect(editorService.readcontentV3).toHaveBeenCalledTimes(1)
        expect(component.publishProgress).toBe(50)
        expect(cdr.markForCheck).toHaveBeenCalled()
      })

      it('goes back to idle if a resource is no longer Live', () => {
        const component = build(publishing([live()]))
        component.ngOnInit()
        expect(component.publishState).toBe('ready')
        editorService.readcontentV3.mockReturnValue(of(publishing([{ status: 'Draft', contentType: 'Resource' }])))
        component.refreshCourse()
        expect(component.publishState).toBe('idle')
        expect(component.showPublishCBPBtn).toBe(false)
        expect(component.canPublishResources).toBe(true)
      })
    })
  })

  describe('getQualityPercent', () => {
    it('formats the score to one decimal for a publisher', () => {
      const component = build()
      component.role = true
      component.qualityResponse = { finalWeightedScore: 82.38 } as any
      expect(component.getQualityPercent).toBe('82.4')
    })

    it('formats a missing score as zero', () => {
      const component = build()
      component.role = true
      component.qualityResponse = { finalWeightedScore: 0 } as any
      expect(component.getQualityPercent).toBe('0.0')
    })

    it('returns nothing for a non-publisher', () => {
      const component = build()
      component.role = false
      expect(component.getQualityPercent).toBeUndefined()
    })
  })

  describe('showError', () => {
    it('is false for a pristine control', () => {
      const component = build()
      component.ngOnInit()
      expect(component.showError(component.commentsForm.controls.comments)).toBe(false)
    })

    it('is true for a dirty invalid control after submit', () => {
      const component = build()
      component.ngOnInit()
      component.isSubmitPressed = true
      component.commentsForm.controls.comments.markAsDirty()
      expect(component.showError(component.commentsForm.controls.comments)).toBe(true)
    })

    it('is false for a dirty invalid control before submit', () => {
      const component = build()
      component.ngOnInit()
      component.commentsForm.controls.comments.markAsDirty()
      expect(component.showError(component.commentsForm.controls.comments)).toBe(false)
    })

    it('is false once the control is valid', () => {
      const component = build()
      component.ngOnInit()
      component.isSubmitPressed = true
      component.commentsForm.controls.comments.setValue('ok')
      expect(component.showError(component.commentsForm.controls.comments)).toBe(false)
    })
  })

  describe('submitData', () => {
    it('closes the dialog with the form once a comment is entered', () => {
      const component = build()
      component.ngOnInit()
      component.commentsForm.controls.comments.setValue('looks good')
      component.submitData()
      expect(dialogRef.close).toHaveBeenCalledWith(component.commentsForm)
    })

    it('marks the field touched when no comment was entered', () => {
      const component = build()
      component.ngOnInit()
      component.submitData()
      expect(dialogRef.close).not.toHaveBeenCalled()
      expect(component.commentsForm.controls.comments.touched).toBe(true)
    })
  })

  describe('actions', () => {
    it('viewDetails closes the dialog and opens the checklist', () => {
      const component = build()
      component.ngOnInit()
      component.viewDetails()
      expect(dialogRef.close).toHaveBeenCalled()
      expect(router.navigate).toHaveBeenCalledWith(['/author/reviewerChecklist/do_1'])
    })

    it('publishCourse broadcasts the publish message, once', () => {
      const component = build(meta({ status: 'Review', reviewStatus: 'Reviewed', children: [live()] }))
      component.ngOnInit()
      component.publishCourse()
      component.publishCourse()
      expect(authInitService.changeMessage).toHaveBeenCalledTimes(1)
      expect(authInitService.changeMessage).toHaveBeenCalledWith('PublishCBP')
      expect(component.publishingCourse).toBe(true)
    })

    it('offers Publish Course again when the builder ends without publishing', () => {
      const component = build(meta({ status: 'Review', reviewStatus: 'Reviewed', children: [live()] }))
      component.ngOnInit()
      component.publishCourse()
      loader.changeLoad.next(true)
      expect(component.publishingCourse).toBe(true)
      loader.changeLoad.next(false)
      expect(component.publishingCourse).toBe(false)
    })

    it('does not publish the course before every resource is Live', () => {
      const component = build(meta({ status: 'Review', reviewStatus: 'Reviewed', children: [{ status: 'Review' }] }))
      component.ngOnInit()
      component.publishCourse()
      expect(authInitService.changeMessage).not.toHaveBeenCalled()
    })

    it('click relays an arbitrary action', () => {
      const component = build()
      component.click('publishResources')
      expect(authInitService.changeMessage).toHaveBeenCalledWith('publishResources')
    })
  })

  describe('moveCourseToDraft', () => {
    it('records a publisher rejection and moves the course to draft', () => {
      accessService.hasRole.mockImplementation((r: string[]) => r[0] === 'content_publisher')
      const component = build()
      component.ngOnInit()
      component.commentsForm.controls.comments.setValue('needs work')
      component.moveCourseToDraft()
      const payload = progressSvc.addComment.mock.calls[0][0]
      expect(payload.role).toBe('publisher')
      expect(payload.currentStatus).toBe('Sent for Publish')
      expect(payload.nextStatus).toBe('Draft')
      expect(payload.comments).toBe('needs work')
      expect(payload.courseId).toBe('do_1')
      expect(authInitService.changeMessage).toHaveBeenCalledWith('MoveCourseToDraft')
    })

    it('records a reviewer rejection', () => {
      accessService.hasRole.mockImplementation((r: string[]) => r[0] === 'content_reviewer')
      const component = build()
      component.ngOnInit()
      component.moveCourseToDraft()
      const payload = progressSvc.addComment.mock.calls[0][0]
      expect(payload.role).toBe('reviewer')
      expect(payload.currentStatus).toBe('Sent for Review')
    })

    it('falls back to the creator role', () => {
      const component = build()
      component.ngOnInit()
      component.moveCourseToDraft()
      expect(progressSvc.addComment.mock.calls[0][0].role).toBe('creator')
    })

    it('substitutes a default comment when none was typed', () => {
      const component = build()
      component.ngOnInit()
      component.commentsForm.controls.comments.setValue('')
      component.moveCourseToDraft()
      expect(progressSvc.addComment.mock.calls[0][0].comments).toBe('Sending the course back to draft status from creator')
    })

    it('still moves the course to draft when the comment fails to save', () => {
      progressSvc.addComment.mockReturnValue(throwError(() => 'boom'))
      const component = build()
      component.ngOnInit()
      component.moveCourseToDraft()
      expect(authInitService.changeMessage).toHaveBeenCalledWith('MoveCourseToDraft')
    })

    it('does not move the course when the comment save reports nothing', () => {
      progressSvc.addComment.mockReturnValue(of(null))
      const component = build()
      component.ngOnInit()
      component.moveCourseToDraft()
      expect(authInitService.changeMessage).not.toHaveBeenCalled()
    })

    it('does nothing without content metadata', () => {
      const component = build()
      component.contentMeta = undefined as any
      component.moveCourseToDraft()
      expect(progressSvc.addComment).not.toHaveBeenCalled()
    })

    it('sends a course back once, even when clicked again while the first request is on its way', () => {
      const pending = new Subject<any>()
      progressSvc.addComment.mockReturnValue(pending)
      const component = build()
      component.ngOnInit()
      component.moveCourseToDraft()
      component.moveCourseToDraft()
      expect(progressSvc.addComment).toHaveBeenCalledTimes(1)
      expect(component.sendingBack).toBe(true)
      pending.next({ ok: true })
      expect(component.sendingBack).toBe(false)
      expect(authInitService.changeMessage).toHaveBeenCalledTimes(1)
    })

    it('lets the author try again after a failed send-back', () => {
      progressSvc.addComment.mockReturnValue(throwError(() => new Error('down')))
      const component = build()
      component.ngOnInit()
      component.moveCourseToDraft()
      expect(component.sendingBack).toBe(false)
      expect(authInitService.changeMessage).toHaveBeenCalledWith('MoveCourseToDraft')
    })
  })

  describe('hasMatchingView', () => {
    it.each([
      [{ status: 'Draft' }, true],
      [{ status: 'Review', reviewStatus: 'InReview' }, true],
      [{ status: 'Review', reviewStatus: 'Reviewed' }, true],
      [{ status: 'Review' }, false],
      [{ status: 'Live' }, false],
    ])('%o has a version to show: %s', (over, expected) => {
      const component = build(meta(over))
      component.ngOnInit()
      expect(component.hasMatchingView()).toBe(expected)
    })

    it('has nothing to show without course data', () => {
      const component = build()
      component.contentMeta = undefined as any
      expect(component.hasMatchingView()).toBe(false)
    })
  })
})
