import { readFileSync } from 'fs'
import { join } from 'path'
import { of, Subject } from 'rxjs'

import { QuizComponent } from './quiz.component'

describe('QuizComponent', () => {
  let component: QuizComponent
  let activatedRoute: any
  let viewerDataSvc: { playerState: any }

  const buildRoute = (queryParams: any = {}) => ({
    snapshot: { queryParams },
  })

  const buildPlayerState = (prevResource: string | null = 'prev-url', nextResource: string | null = 'next-url') => ({
    playerState: of({
      tocAvailable: true,
      prevResource,
      nextResource,
    }),
  })

  beforeEach(() => {
    activatedRoute = buildRoute()
    viewerDataSvc = buildPlayerState()
    component = new QuizComponent(activatedRoute, viewerDataSvc as any)
  })

  it('should create with default input values', () => {
    expect(component).toBeTruthy()
    expect(component.isFetchingDataComplete).toBe(false)
    expect(component.isTypeOfCollection).toBe(false)
    expect(component.collectionId).toBeNull()
    expect(component.quizJson).toEqual({ timeLimit: 0, questions: [], isAssessment: false })
  })

  describe('ngOnInit', () => {
    it('should not flag collection and leave collectionId null when no collectionType query param', () => {
      component.ngOnInit()

      expect(component.isTypeOfCollection).toBe(false)
      expect(component.collectionId).toBeNull()
    })

    it('should set collection flag and id when collectionType query param present', () => {
      activatedRoute.snapshot.queryParams = {
        collectionType: 'course',
        collectionId: 'do_123',
      }

      component.ngOnInit()

      expect(component.isTypeOfCollection).toBe(true)
      expect(component.collectionId).toBe('do_123')
    })

    it('should populate prev/next resource urls from the player state stream', () => {
      component.ngOnInit()

      expect(component.prevResourceUrl).toBe('prev-url')
      expect(component.nextResourceUrl).toBe('next-url')
      expect(component.viewerDataServiceSubscription).toBeDefined()
    })

    it('should handle null prev/next resources', () => {
      viewerDataSvc.playerState = of({
        tocAvailable: false,
        prevResource: null,
        nextResource: null,
      })
      component = new QuizComponent(activatedRoute, viewerDataSvc as any)

      component.ngOnInit()

      expect(component.prevResourceUrl).toBeNull()
      expect(component.nextResourceUrl).toBeNull()
    })
  })

  it('ends the player-state subscription with the page', () => {
    const state$ = new Subject<any>()
    viewerDataSvc.playerState = state$
    component = new QuizComponent(activatedRoute, viewerDataSvc as any)
    component.ngOnInit()
    component.ngOnDestroy()
    expect(state$.observed).toBe(false)
  })

  it('Try again reloads the page', () => {
    const reload = jest.fn()
    const original = window.location
    Object.defineProperty(window, 'location', { configurable: true, value: { reload } })
    try {
      component.reload()
      expect(reload).toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  describe('template', () => {
    const html = readFileSync(join(__dirname, 'quiz.component.html'), 'utf8').replace(/\s+/g, ' ')
    const scss = readFileSync(join(__dirname, 'quiz.component.scss'), 'utf8')

    // Same frame as PDF / video / HTML, so Previous / Next sit on the box's bottom edge
    // instead of halfway down the page under a fixed 400px stage.
    it('uses the shared player box', () => {
      expect(html).toContain('class="player-layout quiz-layout"')
      expect(html).toContain('<div class="player-box">')
      expect(html).toContain('class="player-stage quiz-stage"')
      expect(html).toContain('<div class="player-nav-links"> <app-player-navigation-widget>')
      expect(scss).toContain("@import '../player-layout';")
      expect(scss).toContain('@include player-layout;')
      expect(scss).not.toContain('min-height: 400px')
    })

    it('shows an error with Try again when the questions could not be read', () => {
      expect(html).toContain('@if (isErrorOccured)')
      expect(html).toContain('Could not load the questions')
      expect(html).toContain('(click)="reload()"')
      expect(html).toContain('*ngIf="isFetchingDataComplete && !isErrorOccured"')
    })
  })
})
