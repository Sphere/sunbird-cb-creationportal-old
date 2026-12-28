import { FormBuilder } from '@angular/forms'
import { EMPTY, of, Subject, throwError } from 'rxjs'

import { CreateCourseComponent } from './create-course.component'

/**
 * Covers the content-creation paths the sibling create-course.component.spec.ts
 * leaves out: langSelected, the contentClicked failure branches, and setContentType.
 */
describe('CreateCourseComponent (content creation)', () => {
  const build = (overrides: Partial<Record<string, any>> = {}) => {
    const fb = new FormBuilder()
    const mocks: any = {
      snackBar: { openFromComponent: jest.fn(), open: jest.fn() },
      svc: {},
      router: { navigateByUrl: jest.fn().mockResolvedValue(true) },
      loaderService: {
        changeLoad: { next: jest.fn() },
        setLabel: jest.fn(),
        addSteps: jest.fn(),
        progress: { value: null },
        changeLoadState: jest.fn(),
        startProgress: jest.fn(),
        setStep: jest.fn(),
        endProgress: jest.fn(),
        handOff: jest.fn(),
      },
      dialog: { open: jest.fn().mockReturnValue({ afterClosed: () => EMPTY }) },
      authInitService: { creationEntity: [] },
      accessControlSvc: { locale: 'en', userId: 'u1', userName: 'User One' },
      editorService: { getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })) },
      configSvc: { instanceConfig: { logos: { defaultContent: 'default.png' } }, userProfile: { userId: 'u1', userName: 'User One' } },
      loader: {
        changeLoad: { next: jest.fn() },
        setLabel: jest.fn(),
        startProgress: jest.fn(),
        addSteps: jest.fn(),
        setStep: jest.fn(),
        endProgress: jest.fn(),
        handOff: jest.fn(),
        progress: { value: null },
      },
      http: { post: jest.fn().mockReturnValue(EMPTY) },
      route: { queryParams: of({}) },
      uploadService: { upload: jest.fn().mockReturnValue(EMPTY) },
      storeService: { parentNode: [] },
      editorStore: {},
      resolverService: {},
      progressSvc: {},
      cdr: { detectChanges: jest.fn() },
      ...overrides,
    }
    const component = new CreateCourseComponent(
      fb,
      mocks.snackBar,
      mocks.svc,
      mocks.router,
      mocks.loaderService,
      mocks.dialog,
      mocks.authInitService,
      mocks.accessControlSvc,
      mocks.editorService,
      fb,
      mocks.configSvc,
      mocks.loader,
      mocks.http,
      mocks.route,
      mocks.uploadService,
      mocks.storeService,
      mocks.editorStore,
      mocks.resolverService,
      mocks.progressSvc,
      mocks.cdr,
    )
    return { component, mocks }
  }

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => jest.restoreAllMocks())

  describe('langSelected', () => {
    it('reloads the proficiency list for the chosen language', () => {
      const editorService = {
        getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [{ entityId: '1', name: 'Comp' }] } })),
      }
      const { component } = build({ editorService })
      component.ngOnInit()

      component.langSelected('hi')

      expect(component.lang).toBe('hi')
      expect(component.proficiency).toBeNull()
      expect(editorService.getAllEntities).toHaveBeenLastCalledWith('hi')
      expect(component.proficiencyList).toEqual([{ entityId: '1', name: 'Comp' }])
      expect(component.searchComp).toEqual([{ entityId: '1', name: 'Comp' }])
    })

    it('clears the proficiency control so the autocomplete text resets', () => {
      const { component } = build()
      component.ngOnInit()
      component.createSelfAssessmentForm.controls['proficiency'].setValue('stale')

      component.langSelected('en')

      expect(component.createSelfAssessmentForm.controls['proficiency'].value).toBe('')
    })
  })

  describe('competency list states', () => {
    it('starts loading, then is ready with the list in the portal language', () => {
      const { component, mocks } = build({
        editorService: { getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [{ name: 'A' }] } })) },
      })
      expect(component.competencyListState()).toBe('loading')

      component.ngOnInit()

      expect(mocks.editorService.getAllEntities).toHaveBeenCalledWith('en')
      expect(component.competencyListState()).toBe('ready')
      expect(component.searchComp).toEqual([{ name: 'A' }])
    })

    it('defaults the language control to the portal language so the saved language matches the list', () => {
      const { component, mocks } = build({
        configSvc: { activeLocale: { locals: ['hi'] }, instanceConfig: { logos: { defaultContent: '' } } },
      })
      component.ngOnInit()

      expect(component.createSelfAssessmentForm.controls['lang'].value).toBe('hi')
      expect(component.lang).toBe('hi')
      expect(mocks.editorService.getAllEntities).toHaveBeenCalledWith('hi')
      expect(component.selectedLanguageName).toBe('Hindi')
    })

    it('falls back to English when the portal language is not offered', () => {
      const { component, mocks } = build({
        configSvc: { activeLocale: { locals: ['ta'] }, instanceConfig: { logos: { defaultContent: '' } } },
      })
      component.ngOnInit()

      expect(component.createSelfAssessmentForm.controls['lang'].value).toBe('en')
      expect(mocks.editorService.getAllEntities).toHaveBeenCalledWith('en')
    })

    it('shows the error state when the list fails, and retry loads it again', () => {
      const getAllEntities = jest
        .fn()
        .mockReturnValueOnce(throwError(() => new Error('down')))
        .mockReturnValue(of({ result: { entity: [{ name: 'B' }] } }))
      const { component } = build({ editorService: { getAllEntities } })
      component.ngOnInit()

      expect(component.competencyListState()).toBe('error')
      expect(component.proficiencyList).toEqual([])

      component.retryCompetencies()

      expect(getAllEntities).toHaveBeenCalledTimes(2)
      expect(getAllEntities).toHaveBeenLastCalledWith('en')
      expect(component.competencyListState()).toBe('ready')
      expect(component.proficiencyList).toEqual([{ name: 'B' }])
    })

    it('treats a response without a list as an empty list instead of throwing', () => {
      const { component } = build({ editorService: { getAllEntities: jest.fn().mockReturnValue(of({})) } })
      component.ngOnInit()

      expect(component.competencyListState()).toBe('ready')
      expect(component.searchComp).toEqual([])
    })

    it('ignores a slower response for a language the author already left', () => {
      const english = new Subject<any>()
      const hindi = new Subject<any>()
      const getAllEntities = jest.fn((lang: string) => (lang === 'hi' ? hindi : english))
      const { component } = build({ editorService: { getAllEntities } })
      component.ngOnInit()

      component.langSelected('hi')
      hindi.next({ result: { entity: [{ name: 'हिंदी' }] } })
      english.next({ result: { entity: [{ name: 'English' }] } })

      expect(component.searchComp).toEqual([{ name: 'हिंदी' }])
      expect(component.competencyListState()).toBe('ready')
    })

    it('keeps what the author typed while the list was loading', () => {
      const list = new Subject<any>()
      const { component } = build({ editorService: { getAllEntities: jest.fn().mockReturnValue(list) } })
      component.ngOnInit()

      component.createSelfAssessmentForm.controls['proficiency'].setValue('han')
      list.next({ result: { entity: [{ name: 'Hand hygiene' }, { name: 'Triage' }] } })

      expect(component.proficiencyList).toEqual([{ name: 'Hand hygiene' }])
    })

    it('search does not throw before the list arrives', () => {
      const { component } = build()

      expect(component.search('abc')).toEqual([])
      expect(component.search('')).toEqual([])
    })
  })

  describe('contentClicked failure handling', () => {
    const readyComponent = (svc: any, extra: any = {}) => {
      const { component, mocks } = build({ svc, ...extra })
      component.content = { contentType: 'Course', mimeType: 'm', primaryCategory: 'Course' }
      component.courseData = { courseName: 'My Course' }
      return { component, mocks }
    }

    it('does nothing when there is no content selected', () => {
      const svc = { createV2: jest.fn() }
      const { component } = build({ svc })
      component.content = null
      component.courseData = { courseName: 'X' }
      component.contentClicked()
      expect(svc.createV2).not.toHaveBeenCalled()
    })

    it('takes the loader down when there is nothing to create, instead of leaving it up', () => {
      const svc = { createV2: jest.fn() }
      const { component, mocks } = build({ svc })
      component.content = null
      component.courseData = { courseName: 'X' }
      component.contentClicked()
      expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
      expect(mocks.loaderService.startProgress).not.toHaveBeenCalled()
    })

    it('does nothing when the course has no name', () => {
      const svc = { createV2: jest.fn() }
      const { component } = build({ svc })
      component.content = { contentType: 'Course' }
      component.courseData = {}
      component.contentClicked()
      expect(svc.createV2).not.toHaveBeenCalled()
    })

    it('notifies and clears the loader when creation fails', () => {
      const svc = { createV2: jest.fn().mockReturnValue(throwError(() => ({ status: 500 }))), createForum: jest.fn() }
      const { component, mocks } = readyComponent(svc)

      component.contentClicked()

      expect(mocks.dialog.open).not.toHaveBeenCalled()
      expect(mocks.snackBar.openFromComponent).toHaveBeenCalled()
      expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
    })

    it('opens the error parser on a 409 conflict', () => {
      const svc = {
        createV2: jest.fn().mockReturnValue(throwError(() => ({ status: 409, error: { detail: 'dup' } }))),
        createForum: jest.fn(),
      }
      const { component, mocks } = readyComponent(svc)

      component.contentClicked()

      expect(mocks.dialog.open).toHaveBeenCalled()
      expect(mocks.dialog.open.mock.calls[0][1].data.errorFromBackendData).toEqual({ detail: 'dup' })
    })

    it('sends the extra metadata declared on the content type', () => {
      const svc = {
        createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
        createForum: jest.fn().mockReturnValue(EMPTY),
      }
      const { component } = readyComponent(svc)
      component.content = { contentType: 'Course', mimeType: 'm', primaryCategory: 'Course', additionalMeta: { extra: true } }

      component.contentClicked()

      expect(svc.createV2.mock.calls[0][0].extra).toBe(true)
    })

    it('carries on when the follow-up content update fails', async () => {
      const svc = {
        createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
        createForum: jest.fn().mockReturnValue(of({})),
      }
      const editorService = {
        getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
        updateNewContentV3: jest.fn().mockReturnValue(throwError(() => new Error('nope'))),
      }
      const progressSvc = { addComment: jest.fn().mockReturnValue(of({})) }
      const { component, mocks } = readyComponent(svc, { editorService, progressSvc })

      component.contentClicked()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(mocks.router.navigateByUrl).toHaveBeenCalledWith('/author/editor/id1')
    })

    describe('the step-by-step loader', () => {
      const run = async (editorUpdate: any, comment: any) => {
        const svc = {
          createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
          createForum: jest.fn().mockReturnValue(of({})),
        }
        const editorService = {
          getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
          updateNewContentV3: jest.fn().mockReturnValue(editorUpdate),
        }
        const progressSvc = { addComment: jest.fn().mockReturnValue(comment) }
        const { component, mocks } = readyComponent(svc, { editorService, progressSvc })
        component.contentClicked()
        await new Promise(resolve => setTimeout(resolve, 0))
        return mocks
      }
      const states = (mocks: any) => mocks.loaderService.setStep.mock.calls.map((call: any[]) => `${call[0]}:${call[1]}`)

      it('lists the steps under the course name and marks each one off before the loader turns off', async () => {
        const mocks = await run(of({}), of({}))
        expect(mocks.loaderService.startProgress).toHaveBeenCalledWith(
          'Creating your course',
          [
            { id: 'create', label: 'Creating the course' },
            { id: 'details', label: 'Saving its details' },
            { id: 'history', label: 'Recording it in the course history' },
            { id: 'open', label: 'Opening the editor' },
          ],
          'My Course',
        )
        expect(states(mocks)).toEqual(['create:active', 'create:done', 'details:active', 'details:done', 'history:active', 'history:done'])
        // "Opening the editor" is handed to the loader (ticked when the card closes), then the
        // editor opens, then the loader is turned off, then the success message shows.
        expect(mocks.loaderService.handOff).toHaveBeenCalledWith('open')
        expect(mocks.loaderService.endProgress).not.toHaveBeenCalled()
        const order = (fn: jest.Mock) => fn.mock.invocationCallOrder.at(-1) as number
        expect(order(mocks.loaderService.handOff)).toBeLessThan(order(mocks.router.navigateByUrl))
        expect(order(mocks.router.navigateByUrl)).toBeLessThan(order(mocks.loaderService.changeLoad.next))
        expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
        expect(order(mocks.loaderService.changeLoad.next)).toBeLessThan(order(mocks.snackBar.openFromComponent))
      })

      it('marks "Opening the editor" failed when the editor route is refused, and still ends the loader', async () => {
        const svc = {
          createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
          createForum: jest.fn().mockReturnValue(of({})),
        }
        const editorService = {
          getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
          updateNewContentV3: jest.fn().mockReturnValue(of({})),
        }
        const progressSvc = { addComment: jest.fn().mockReturnValue(of({})) }
        const { component, mocks } = readyComponent(svc, { editorService, progressSvc })
        mocks.router.navigateByUrl.mockResolvedValue(false)
        component.contentClicked()
        await new Promise(resolve => setTimeout(resolve, 0))
        expect(states(mocks)).toContain('open:failed')
        expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
      })

      it('shows a failed update or comment as failed, and still opens the course as before', async () => {
        const mocks = await run(
          throwError(() => new Error('nope')),
          throwError(() => new Error('nope')),
        )
        expect(states(mocks)).toEqual(expect.arrayContaining(['details:failed', 'history:failed']))
        expect(mocks.router.navigateByUrl).toHaveBeenCalledWith('/author/editor/id1')
      })
    })

    it('carries on when the activity comment fails', async () => {
      const svc = {
        createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
        createForum: jest.fn().mockReturnValue(of({})),
      }
      const editorService = {
        getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
        updateNewContentV3: jest.fn().mockReturnValue(of({})),
      }
      const progressSvc = { addComment: jest.fn().mockReturnValue(throwError(() => new Error('nope'))) }
      const { component, mocks } = readyComponent(svc, { editorService, progressSvc })

      component.contentClicked()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(mocks.router.navigateByUrl).toHaveBeenCalledWith('/author/editor/id1')
    })

    it('records the creator against the new course', async () => {
      const svc = {
        createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
        createForum: jest.fn().mockReturnValue(of({})),
      }
      const editorService = {
        getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
        updateNewContentV3: jest.fn().mockReturnValue(of({})),
      }
      const progressSvc = { addComment: jest.fn().mockReturnValue(of({})) }
      const { component } = readyComponent(svc, { editorService, progressSvc })

      component.contentClicked()
      await new Promise(resolve => setTimeout(resolve, 0))

      const comment = progressSvc.addComment.mock.calls[0][0]
      expect(comment.userId).toBe('u1')
      expect(comment.courseId).toBe('id1')
      expect(comment.role).toBe('creator')
      expect(comment.nextStatus).toBe('Draft')
    })

    it('carries on when the forum creation fails', async () => {
      // Sunbird Spark has no Kong route for the forum API, so this 404s. The forum is
      // ancillary -- the author must still reach the editor for the new course.
      const svc = {
        createV2: jest.fn().mockReturnValue(of({ identifier: 'id1', versionKey: 'v1' })),
        createForum: jest.fn().mockReturnValue(throwError(() => ({ status: 404 }))),
      }
      const editorService = {
        getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
        updateNewContentV3: jest.fn().mockReturnValue(of({})),
      }
      const progressSvc = { addComment: jest.fn().mockReturnValue(of({})) }
      const { component, mocks } = readyComponent(svc, { editorService, progressSvc })

      component.contentClicked()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(svc.createForum).toHaveBeenCalled()
      expect(mocks.router.navigateByUrl).toHaveBeenCalledWith('/author/editor/id1')
      expect(mocks.snackBar.openFromComponent.mock.calls[0][1].data.type).toBe('CONTENT_CREATE_SUCCESS')
    })
  })

  describe('setContentType', () => {
    const wire = (over: any = {}) => {
      const storeService = {
        parentNode: ['course1'],
        currentParentNode: 1,
        currentSelectedNode: 1,
        lexIdMap: new Map<string, number[]>([['newLex', [7]]]),
        selectedNodeChange: { next: jest.fn() },
        uploadFileType: { next: jest.fn() },
        createChildOrSibling: jest.fn().mockResolvedValue(true),
        getNewTreeHierarchys: jest.fn().mockReturnValue({ course1: { root: true, children: [] } }),
        parentData: null,
        ...over.storeService,
      }
      const editorService = {
        getAllEntities: jest.fn().mockReturnValue(of({ result: { entity: [] } })),
        readcontentV3: jest.fn().mockReturnValue(of({ identifier: 'course1', children: [] })),
        updateContentV4: jest.fn().mockReturnValue(of({ identifier: 'course1', children: [] })),
        newCreatedLexid: 'newLex',
        resourseID: 'res1',
        ...over.editorService,
      }
      const editorStore = { parentContent: 'course1', getNodeModifyData: jest.fn().mockReturnValue({}), currentContent: '' }
      const { component, mocks } = build({ storeService, editorService, editorStore })
      component.courseData = { identifier: 'course1', children: [] }
      return { component, mocks, storeService, editorService, editorStore }
    }

    it('creates the child and refreshes the course tree', async () => {
      const { component, storeService, editorService } = wire()

      await component.setContentType('upload', { level: 1, name: 'Res' })

      expect(component.resourseSelected).toBe('upload')
      expect(storeService.createChildOrSibling).toHaveBeenCalled()
      expect(editorService.readcontentV3).toHaveBeenCalledWith('course1')
      expect(editorService.updateContentV4).toHaveBeenCalled()
    })

    it('publishes the chosen upload file type', async () => {
      const { component, storeService } = wire()

      await component.setContentType('upload', { level: 1 }, 'application/pdf')

      expect(storeService.uploadFileType.next).toHaveBeenCalledWith('application/pdf')
    })

    it('names the new node from the level and falls back to Resource', async () => {
      const { component, storeService } = wire()

      await component.setContentType('upload', { level: 2 })

      const newData = storeService.createChildOrSibling.mock.calls[0][4]
      expect(newData.topicName).toBe('Level 2 : Resource')
      expect(newData.topicDescription).toBe('')
      expect(newData.isAssessment).toBe(true)
    })

    it('uses the level name and description when present', async () => {
      const { component, storeService } = wire()

      await component.setContentType('upload', { level: 3, name: 'Intro', description: 'About' })

      const newData = storeService.createChildOrSibling.mock.calls[0][4]
      expect(newData.topicName).toBe('Level 3 : Intro')
      expect(newData.topicDescription).toBe('About')
    })

    it('names a level child on one line when the official level name has line breaks', async () => {
      const { component, storeService } = wire()

      await component.setContentType('upload', { level: 5, name: 'Administers TD/booster \r\n -Maintains a line-list' })

      const newData = storeService.createChildOrSibling.mock.calls[0][4]
      expect(newData.topicName).toBe('Level 5 : Administers TD/booster -Maintains a line-list')
    })

    it('marks a web resource as a link', async () => {
      const { component, storeService } = wire()

      await component.setContentType('web', { level: 1 })

      expect(storeService.createChildOrSibling.mock.calls[0][5]).toBe('link')
    })

    it('seeds the store parent data for a collection', async () => {
      const { component, storeService } = wire()

      await component.setContentType({ type: 'collection' }, { level: 1 })

      expect(storeService.parentData).toEqual({ identifier: 'course1', children: [] })
    })

    it('grafts the new resource into the hierarchy under the course', async () => {
      const { component, editorService } = wire()

      await component.setContentType('upload', { level: 1 })

      const hierarchy = editorService.updateContentV4.mock.calls[0][0].request.data.hierarchy
      expect(hierarchy.res1).toEqual({ root: false, name: 'Resource 1', children: [] })
      expect(hierarchy.course1.children).toContain('res1')
    })

    it('names an assessment node accordingly', async () => {
      const { component, editorService } = wire()

      await component.setContentType('assessment', { level: 1 })

      expect(editorService.updateContentV4.mock.calls[0][0].request.data.hierarchy.res1.name).toBe('Assessment')
    })

    it('selects the freshly created node', async () => {
      const { component, storeService, editorStore } = wire()

      await component.setContentType('upload', { level: 1 })

      expect(storeService.currentSelectedNode).toBe(7)
      expect(storeService.selectedNodeChange.next).toHaveBeenCalledWith(7)
      expect(component.currentContent).toBe('newLex')
      expect(editorStore.currentContent).toBe('newLex')
    })

    it('does nothing further when the child could not be created', async () => {
      const { component, editorService } = wire({ storeService: { createChildOrSibling: jest.fn().mockResolvedValue(false) } })

      await component.setContentType('upload', { level: 1 })

      expect(editorService.updateContentV4).not.toHaveBeenCalled()
    })

    it('swallows an error from the create call and reports the level as not created', async () => {
      const { component } = wire({ storeService: { createChildOrSibling: jest.fn().mockRejectedValue(new Error('boom')) } })

      await expect(component.setContentType('upload', { level: 1 })).resolves.toBe(false)
    })

    describe('competencyInfo (which child is which level)', () => {
      const competency = { id: '42', name: 'Immunisation' }
      const rootEntry = { isNew: false, root: true, objectType: 'Content', contentType: 'Course' }
      const withRoot = () => ({ getNodeModifyData: jest.fn(() => ({ course1: { ...rootEntry } })) })
      const sentRoot = (editorService: any, call = 0) =>
        editorService.updateContentV4.mock.calls[call][0].request.data.nodesModified.course1
      const rootInfo = (levels: unknown[]) => [{ ...competency, levels }]

      const wireWithRoot = (over: any = {}) => {
        const wired = wire(over)
        wired.editorStore.getNodeModifyData = withRoot().getNodeModifyData
        ;(wired.component as any).competency = competency
        return wired
      }

      it('creates the level child with its own competency and level (an array, no identifier)', async () => {
        const { component, storeService } = wireWithRoot()

        await component.setContentType('assessment', { level: 3, name: 'Counsels \r\n PW' }, '')

        expect(storeService.createChildOrSibling.mock.calls[0][4].competencyInfo).toEqual([
          { ...competency, levels: [{ level: 3, name: 'Counsels PW' }] },
        ])
      })

      it('records the new child on the root in the same hierarchy save', async () => {
        const { component, editorService } = wireWithRoot()

        await expect(component.setContentType('assessment', { level: 1, name: 'Basic' }, '')).resolves.toBe(true)

        expect(sentRoot(editorService)).toEqual({
          ...rootEntry,
          metadata: { competencyInfo: rootInfo([{ level: 1, name: 'Basic', identifier: 'res1' }]) },
        })
      })

      it('carries the earlier levels forward as each level is added', async () => {
        const { component, editorService } = wireWithRoot()

        await component.setContentType('assessment', { level: 1, name: 'Basic' }, '')
        editorService.resourseID = 'res2'
        await component.setContentType('assessment', { level: 3, name: 'Advanced' }, '')

        expect(sentRoot(editorService, 1).metadata.competencyInfo).toEqual(
          rootInfo([
            { level: 1, name: 'Basic', identifier: 'res1' },
            { level: 3, name: 'Advanced', identifier: 'res2' },
          ]),
        )
      })

      it('records a level with no name under the generic name the child is given', async () => {
        const { component, editorService } = wireWithRoot()

        await component.setContentType('assessment', { level: 2 }, '')

        expect(sentRoot(editorService).metadata.competencyInfo).toEqual(rootInfo([{ level: 2, name: 'Resource', identifier: 'res1' }]))
      })

      it('keeps any other root metadata in the save', async () => {
        const { component, editorService, editorStore } = wire()
        ;(component as any).competency = competency
        editorStore.getNodeModifyData = jest.fn(() => ({ course1: { ...rootEntry, metadata: { name: 'Course' } } }))

        await component.setContentType('assessment', { level: 1, name: 'Basic' }, '')

        expect(sentRoot(editorService).metadata).toEqual({
          name: 'Course',
          competencyInfo: rootInfo([{ level: 1, name: 'Basic', identifier: 'res1' }]),
        })
      })

      it('adds the root entry when the save has none', async () => {
        const { component, editorService } = wire()
        ;(component as any).competency = competency

        await component.setContentType('assessment', { level: 1, name: 'Basic' }, '')

        expect(sentRoot(editorService)).toEqual({
          isNew: false,
          root: true,
          metadata: { competencyInfo: rootInfo([{ level: 1, name: 'Basic', identifier: 'res1' }]) },
        })
      })

      it('writes no competencyInfo when there is no competency', async () => {
        const { component, editorService, storeService } = wire()

        await component.setContentType('assessment', { level: 1, name: 'Basic' }, '')

        expect(editorService.updateContentV4.mock.calls[0][0].request.data.nodesModified).toEqual({})
        expect(storeService.createChildOrSibling.mock.calls[0][4].competencyInfo).toBeUndefined()
      })

      it('adds no level when the new child has no id', async () => {
        const { component, editorService } = wireWithRoot({ editorService: { resourseID: undefined } })

        await component.setContentType('assessment', { level: 1, name: 'Basic' }, '')

        expect(sentRoot(editorService)).toEqual({ ...rootEntry, metadata: { competencyInfo: rootInfo([]) } })
      })

      it('reports a failed hierarchy save instead of hanging, and does not keep its level', async () => {
        const { component, editorService } = wireWithRoot({
          editorService: { updateContentV4: jest.fn().mockReturnValue(throwError(() => new Error('save failed'))) },
        })
        jest.spyOn(console, 'error').mockImplementation(() => undefined)

        await expect(component.setContentType('assessment', { level: 1, name: 'Basic' }, '')).resolves.toBe(false)

        editorService.updateContentV4.mockReturnValue(of({ identifier: 'course1', children: [] }))
        editorService.resourseID = 'res2'
        await component.setContentType('assessment', { level: 2, name: 'Advanced' }, '')
        expect(sentRoot(editorService, 1).metadata.competencyInfo).toEqual(rootInfo([{ level: 2, name: 'Advanced', identifier: 'res2' }]))
      })

      it('counts the level as created when only the tree refresh after the save throws', async () => {
        const { component } = wireWithRoot({ editorService: { newCreatedLexid: 'not-in-the-tree' } })
        jest.spyOn(console, 'error').mockImplementation(() => undefined)

        await expect(component.setContentType('assessment', { level: 1, name: 'Basic' }, '')).resolves.toBe(true)
      })
    })
  })

  describe('openEditor', () => {
    it('opens the editor with the card still up, then ends the loader', async () => {
      const { component, mocks } = build()
      await component.openEditor('/author/editor/id1/collection', { state: { a: 1 } })
      expect(mocks.loaderService.handOff).toHaveBeenCalledWith('open')
      expect(mocks.router.navigateByUrl).toHaveBeenCalledWith('/author/editor/id1/collection', { state: { a: 1 } })
      expect(mocks.loaderService.setStep).not.toHaveBeenCalled()
      expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
    })

    it('marks the last step failed when the editor did not open', async () => {
      const { component, mocks } = build()
      mocks.router.navigateByUrl.mockResolvedValue(false)
      await component.openEditor('/author/editor/id1')
      expect(mocks.loaderService.setStep).toHaveBeenCalledWith('open', 'failed')
      expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
    })

    it('marks the last step failed, and does not throw, when the navigation fails', async () => {
      const { component, mocks } = build()
      mocks.router.navigateByUrl.mockRejectedValue(new Error('guard'))
      await expect(component.openEditor('/author/editor/id1')).resolves.toBeUndefined()
      expect(mocks.loaderService.setStep).toHaveBeenCalledWith('open', 'failed')
      expect(mocks.loaderService.changeLoad.next).toHaveBeenLastCalledWith(false)
    })
  })
})
