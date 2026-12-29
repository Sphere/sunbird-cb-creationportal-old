import { TestBed, fakeAsync, tick } from '@angular/core/testing'
import { FormBuilder, ReactiveFormsModule } from '@angular/forms'
import { BehaviorSubject, of, Subject, throwError } from 'rxjs'

import { CourseSettingsComponent } from './course-settings.component'

/**
 * Wave 18 — the contact autocompletes wired up in the constructor, the
 * competency/language selection (`eventSelection`), the creator-logo upload and the
 * remaining form-wiring branches of CourseSettingsComponent.
 */
describe('CourseSettingsComponent (autocomplete, competency and logo upload)', () => {
  let component: CourseSettingsComponent
  let fb: FormBuilder

  let editorService: any
  let contentService: any
  let configSvc: any
  let ref: any
  let loader: any
  let authInitService: any
  let accessService: any
  let http: any
  let router: any
  let storeService: any
  let snackBar: any
  let dialog: any
  let uploadService: any
  let afterClosed: BehaviorSubject<any>

  const fullOrdinals = () => ({
    audience: ['Employee', 'Manager'],
    jobProfile: ['Engineer', 'Analyst'],
    complexityLevel: ['easy'],
    resourceType: ['R1'],
    categoryType: ['C1'],
    region: ['North', 'South'],
    accessPaths: ['pathA', 'pathB'],
    'Offering Mode': ['Online'],
  })

  const build = () => {
    afterClosed = new BehaviorSubject<any>(undefined)
    editorService = {
      getAllEntities: jest.fn(() => of({ result: { entity: [] } })),
      readcontentV3: jest.fn(() => of({ duration: 0, identifier: 'id', name: 'n', children: [] })),
      rolesMapped: jest.fn(() => of([])),
      sourceNames: jest.fn(() => of([])),
      fetchEmployeeList: jest.fn(() => of([{ id: 'u9', name: 'Someone' }])),
      updateNewContentV3: jest.fn(() => of({})),
      checkRole: jest.fn(() => of(['admin'])),
    }
    contentService = {
      parentUpdatedMeta: jest.fn(() => ({ identifier: 'parent1' })),
      getUpdatedMeta: jest.fn(() => ({ identifier: 'id' })),
      getOriginalMeta: jest.fn(() => undefined),
      setUpdatedMeta: jest.fn(),
      hasAccess: jest.fn(() => true),
      checkCondition: jest.fn(() => true),
      isPresent: jest.fn(() => false),
      changeActiveCont: new BehaviorSubject<string>('id'),
      currentContentID: '',
      currentContentData: null,
      parentContent: 'parent1',
    }
    configSvc = {
      userProfile: { userId: 'u1', givenName: 'User One' },
      instanceConfig: { authoring: { urlPatternMatching: [] }, logos: { defaultContent: 'default.png' } },
      activeLocale: { locals: ['en'] },
    }
    ref = { detach: jest.fn(), detectChanges: jest.fn() }
    loader = {
      changeLoad: { next: jest.fn() },
      setLabel: jest.fn(),
      endProgress: jest.fn(),
      progress: { value: null },
      startProgress: jest.fn(),
      addSteps: jest.fn(),
      setStep: jest.fn(),
      reloadTo: jest.fn(),
    }
    authInitService = {
      ordinals: fullOrdinals(),
      currentPageAction: jest.fn(),
      saveData: jest.fn(),
      authConfig: {},
      isEditMetaPageAction: jest.fn(),
      uploadData: jest.fn(),
    }
    accessService = {
      canEditCourse: jest.fn().mockReturnValue(true),
      rootOrg: 'other',
      userId: 'u1',
      userName: 'User One',
      authoringConfig: { doUniqueCheck: false },
    }
    http = { post: jest.fn(() => of({ result: { identifier: 'newId' } })) }
    router = { url: '/author/editor/abc/collection', navigate: jest.fn(() => Promise.resolve(true)), events: of() }
    storeService = { parentData: null }
    snackBar = { open: jest.fn(), openFromComponent: jest.fn() }
    dialog = { open: jest.fn(() => ({ afterClosed: () => afterClosed.asObservable() })) }
    uploadService = { upload: jest.fn(() => of({ result: { artifactUrl: 'https://cdn/logo.png' } })) }

    return new CourseSettingsComponent(
      fb,
      uploadService,
      snackBar,
      dialog,
      editorService,
      contentService,
      configSvc,
      ref,
      loader,
      authInitService,
      accessService,
      http,
      router,
      storeService,
    )
  }

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    TestBed.configureTestingModule({ imports: [ReactiveFormsModule] })
    fb = TestBed.inject(FormBuilder)
    component = build()
  })

  afterEach(() => {
    if (component && component.timer) {
      clearInterval(component.timer)
    }
    jest.restoreAllMocks()
  })

  // -------------------------------------------------- contact autocompletes --

  describe('contact autocompletes', () => {
    // The autocomplete controls are created in ngOnInit.
    beforeEach(() => component.ngOnInit())

    /** Each control debounces 500ms before hitting the employee search. */
    const type = (control: any, value: any) => {
      control.setValue(value)
      tick(600)
    }

    it('searches all employees for a creator contact', fakeAsync(() => {
      type(component.creatorContactsCtrl, 'som')
      expect(editorService.fetchEmployeeList).toHaveBeenCalledWith('som')
      expect(component.employeeList).toEqual([{ id: 'u9', name: 'Someone' }])
      expect(component.fetchTagsStatus).toBe('done')
    }))

    it('searches reviewers for a track contact', fakeAsync(() => {
      type(component.trackContactsCtrl, 'som')
      expect(editorService.fetchEmployeeList).toHaveBeenCalledWith('som', 'CONTENT_REVIEWER')
    }))

    it('searches publishers for a publisher contact', fakeAsync(() => {
      type(component.publisherDetailsCtrl, 'som')
      expect(editorService.fetchEmployeeList).toHaveBeenCalledWith('som', 'CONTENT_PUBLISHER')
    }))

    it('searches all employees for an editor', fakeAsync(() => {
      type(component.editorsCtrl, 'som')
      expect(editorService.fetchEmployeeList).toHaveBeenCalledWith('som')
    }))

    it('searches any role for a creator detail', fakeAsync(() => {
      type(component.creatorDetailsCtrl, 'som')
      expect(editorService.fetchEmployeeList).toHaveBeenCalledWith('som', 'ANY_ROLE')
    }))

    it('does not search on an empty string', fakeAsync(() => {
      type(component.creatorContactsCtrl, '')
      expect(editorService.fetchEmployeeList).not.toHaveBeenCalled()
      expect(component.employeeList).toEqual([])
    }))

    it('ignores a selected object rather than a typed string', fakeAsync(() => {
      type(component.creatorContactsCtrl, { id: 'u9' })
      expect(editorService.fetchEmployeeList).not.toHaveBeenCalled()
    }))

    it('falls back to an empty list when the search returns nothing', fakeAsync(() => {
      editorService.fetchEmployeeList.mockReturnValue(of(null))
      type(component.creatorContactsCtrl, 'som')
      expect(component.employeeList).toEqual([])
      expect(component.fetchTagsStatus).toBe('done')
    }))

    it('stops fetching when the search fails', fakeAsync(() => {
      editorService.fetchEmployeeList.mockReturnValue(throwError(() => new Error('down')))
      type(component.trackContactsCtrl, 'som')
      expect(component.fetchTagsStatus).toBe('done')
    }))
  })

  // ------------------------------------------------------- ordinal pickers --

  describe('ordinal pickers', () => {
    beforeEach(() => component.ngOnInit())

    it('filters the audience list as the author types', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchAudience')
      component.audienceCtrl.setValue('Emp')
      tick(600)
      expect(fetch).toHaveBeenCalled()
    }))

    it('filters the roles list as the author types', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchRolesMapped')
      component.rolesMappedCtrl.setValue('Man')
      tick(600)
      expect(fetch).toHaveBeenCalled()
    }))

    it('filters the job profile list as the author types', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchJobProfile')
      component.jobProfileCtrl.setValue('Eng')
      tick(600)
      expect(fetch).toHaveBeenCalled()
    }))

    it('filters the region list as the author types', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchRegion')
      component.regionCtrl.setValue('Nor')
      tick(600)
      expect(fetch).toHaveBeenCalled()
    }))

    it('ignores an emptied region box', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchRegion')
      component.regionCtrl.setValue('')
      tick(600)
      expect(fetch).not.toHaveBeenCalled()
    }))

    it('filters the access paths as the author types', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchAccessRestrictions')
      component.accessPathsCtrl.setValue('path')
      tick(600)
      expect(fetch).toHaveBeenCalled()
    }))

    it('ignores an emptied access path box', fakeAsync(() => {
      const fetch = jest.spyOn(component, 'fetchAccessRestrictions')
      component.accessPathsCtrl.setValue('')
      tick(600)
      expect(fetch).not.toHaveBeenCalled()
    }))
  })

  // ------------------------------------------------------ active content --

  describe('active content changes', () => {
    beforeEach(() => component.ngOnInit())

    it('saves the open form before switching content', () => {
      const store = jest.spyOn(component, 'storeData').mockImplementation(() => undefined)
      component.contentMeta = { identifier: 'id' } as any
      component.canUpdate = true
      contentService.changeActiveCont.next('do_2')
      expect(store).toHaveBeenCalled()
      expect(contentService.getUpdatedMeta).toHaveBeenCalledWith('do_2')
    })
  })

  // -------------------------------------------------------- eventSelection --

  describe('eventSelection', () => {
    // Picking a competency is an edit: the creator of a draft makes it.
    beforeEach(() => {
      component.isEditEnabled = true
    })

    const competency = (over: any = {}) => ({
      name: 'Immunisation',
      description: 'About immunisation',
      entityId: 42,
      levels: [
        { levelNumber: 1, levelName: 'Basic', description: 'Level one' },
        { levelNumber: 2, levelName: 'Advanced', description: 'Level two' },
      ],
      ...over,
    })
    const twoChildren = () => [
      { identifier: 'do_m1', versionKey: 'vk1' },
      { identifier: 'do_m2', versionKey: 'vk2' },
    ]
    /** The fresh hierarchy read the change works from. */
    const stored = (children: any[], over: any = {}) =>
      editorService.readcontentV3.mockReturnValue(of({ identifier: 'do_course', versionKey: 'vkRoot', children, ...over }))
    const updates = () => editorService.updateNewContentV3.mock.calls
    /** competencyInfo of the Immunisation competency with these levels -- an array of objects. */
    const info = (levels: unknown[], name = 'Immunisation') => [{ id: '42', name, levels }]
    const updatedIds = () => updates().map((call: any[]) => call[1])
    const rootCall = () => updates().at(-1)
    let dismissed: BehaviorSubject<any>

    beforeEach(() => {
      component.contentMeta = { identifier: 'do_course', children: twoChildren() } as any
      component.courseData = { name: '', description: '' } as any
      stored(twoChildren())
      editorService.createV2 = jest.fn().mockReturnValue(of('do_new'))
      editorService.updateContentV4 = jest.fn().mockReturnValue(of({}))
      authInitService.creationEntity = new Map([
        ['assessment', { mimeType: 'application/json', contentType: 'Resource', primaryCategory: 'Learning Resource' }],
      ])
      dismissed = new BehaviorSubject<any>(undefined)
      snackBar.open.mockReturnValue({ afterDismissed: () => dismissed.asObservable() })
    })

    it('does nothing for a competency with no levels', async () => {
      await component.eventSelection('en', competency({ levels: [] }))
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
    })

    it('does nothing when the competency has no levels at all', async () => {
      await component.eventSelection('en', {})
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
    })

    it('renames each module after the competency level and reloads', async () => {
      await component.eventSelection('en', competency())
      const calls = updates()
      expect(calls[0][0].request.content.name).toBe('Level 1 : Basic')
      expect(calls[0][1]).toBe('do_m1')
      expect(calls[0][0].request.content.versionKey).toBe('vk1')
      expect(calls[1][0].request.content.name).toBe('Level 2 : Advanced')
      expect(calls[2][0].request.content).toEqual(
        expect.objectContaining({
          name: 'Immunisation',
          description: 'About immunisation',
          lang: 'en',
          competencies_v1: [{ competencyName: 'Immunisation', competencyId: '42' }],
        }),
      )
      expect(snackBar.open).not.toHaveBeenCalled()
      // One card into a full load of the builder: no in-app navigation (a second loader) first.
      expect(loader.reloadTo).toHaveBeenCalledWith('/author/editor/do_course/collection', 'Opening the updated self assessment')
      expect(router.navigate).not.toHaveBeenCalled()
    })

    it('gives each renamed child its own competencyInfo in the same write as its name', async () => {
      await component.eventSelection('en', competency())
      expect(updates()[0][0].request.content.competencyInfo).toEqual(info([{ level: 1, name: 'Basic' }]))
      expect(updates()[1][0].request.content.competencyInfo).toEqual(info([{ level: 2, name: 'Advanced' }]))
    })

    it('names the competency in competencyInfo as competencies_v1 does, Hindi included', async () => {
      await component.eventSelection('hi', competency({ 'lang-hi-name': 'टीकाकरण' }))
      expect(updates()[0][0].request.content.competencyInfo).toEqual(info([{ level: 1, name: 'Basic' }], 'टीकाकरण'))
      expect(rootCall()[0].request.content.competencyInfo).toEqual(
        info(
          [
            { level: 1, name: 'Basic', identifier: 'do_m1' },
            { level: 2, name: 'Advanced', identifier: 'do_m2' },
          ],
          'टीकाकरण',
        ),
      )
    })

    it('falls back to a generic level name and the level number', async () => {
      await component.eventSelection('en', competency({ levels: [{ level: 3, description: '' }] }))
      const [body] = updates()[0]
      expect(body.request.content.name).toBe('Level 3 : Resource')
      expect(body.request.content.description).toBe('')
    })

    it('prefers the Hindi wording for a Hindi course', async () => {
      await component.eventSelection('hi', competency({ 'lang-hi-name': 'टीकाकरण', 'lang-hi-description': 'टीकाकरण के बारे में' }))
      expect(rootCall()[0].request.content).toEqual(
        expect.objectContaining({
          name: 'टीकाकरण',
          description: 'टीकाकरण के बारे में',
          lang: 'hi',
          competencies_v1: [{ competencyName: 'टीकाकरण', competencyId: '42' }],
        }),
      )
    })

    it('falls back to the default wording when no Hindi text exists', async () => {
      await component.eventSelection('hi', competency())
      expect(rootCall()[0].request.content.name).toBe('Immunisation')
    })

    it('survives a level rename failure', async () => {
      editorService.updateNewContentV3.mockReturnValue(throwError(() => new Error('boom')))
      await expect(component.eventSelection('en', competency())).resolves.toBeUndefined()
    })

    describe('matching children by level number', () => {
      it('keeps each child at its level and adds the level that was missing', async () => {
        stored([
          { identifier: 'do_A', versionKey: 'vA', name: 'Level 1 : Basic' },
          { identifier: 'do_B', versionKey: 'vB', name: 'Level 3 : Proficient' },
        ])
        editorService.createV2.mockReturnValue(of('do_L2'))
        await component.eventSelection(
          'en',
          competency({
            levels: [
              { levelNumber: 1, levelName: 'Aware' },
              { levelNumber: 2, levelName: 'Informed', description: 'Two' },
              { levelNumber: 3, levelName: 'Skilled' },
            ],
          }),
        )
        expect(updates()[0][0].request.content.name).toBe('Level 1 : Aware')
        expect(updates()[1][1]).toBe('do_B')
        expect(updates()[1][0].request.content.name).toBe('Level 3 : Skilled')
        expect(editorService.createV2).toHaveBeenCalledWith({
          name: 'Level 2 : Informed',
          description: 'Two',
          mimeType: 'application/json',
          contentType: 'Resource',
          primaryCategory: 'Learning Resource',
          isAssessment: true,
          competencyInfo: info([{ level: 2, name: 'Informed' }]),
        })
        expect(rootCall()[0].request.content.competencyInfo).toEqual(
          info([
            { level: 1, name: 'Aware', identifier: 'do_A' },
            { level: 2, name: 'Informed', identifier: 'do_L2' },
            { level: 3, name: 'Skilled', identifier: 'do_B' },
          ]),
        )
      })

      it('links an added level in one hierarchy save that lists every child in level order', async () => {
        stored([
          { identifier: 'do_A', name: 'Level 1 : Basic' },
          { identifier: 'do_B', name: 'Level 3 : Proficient' },
        ])
        editorService.createV2.mockReturnValue(of('do_L2'))
        await component.eventSelection(
          'en',
          competency({
            levels: [
              { levelNumber: 1, levelName: 'Aware' },
              { levelNumber: 2, levelName: 'Informed' },
              { levelNumber: 3, levelName: 'Skilled' },
            ],
          }),
        )
        const data = editorService.updateContentV4.mock.calls[0][0].request.data
        expect(data.hierarchy.do_course).toEqual({ root: true, children: ['do_A', 'do_L2', 'do_B'] })
        expect(data.hierarchy.do_L2).toEqual({ root: false, name: 'Level 2 : Informed', children: [] })
        expect(data.hierarchy.do_B).toEqual({ root: false, name: 'Level 3 : Skilled', children: [] })
        expect(data.nodesModified).toEqual({
          do_course: {
            isNew: false,
            root: true,
            metadata: {
              competencyInfo: info([
                { level: 1, name: 'Aware', identifier: 'do_A' },
                { level: 2, name: 'Informed', identifier: 'do_L2' },
                { level: 3, name: 'Skilled', identifier: 'do_B' },
              ]),
            },
          },
        })
      })

      it('tells the author about the added level and reloads only once they dismiss it', async () => {
        stored([{ identifier: 'do_A', name: 'Level 1 : Basic' }])
        const closed = new Subject<void>()
        snackBar.open.mockReturnValue({ afterDismissed: () => closed.asObservable() })
        await component.eventSelection('en', competency())
        expect(snackBar.open).toHaveBeenCalledWith('Added Level 2 for this competency. Add questions to it.', 'OK', expect.anything())
        expect(loader.reloadTo).not.toHaveBeenCalled()
        // The card is taken down so the message can be read...
        expect(loader.changeLoad.next).toHaveBeenLastCalledWith(false)
        closed.next()
        // ...and put back up with the same words the startup screen will carry on with.
        expect(loader.setLabel).toHaveBeenLastCalledWith('Opening the updated self assessment')
        expect(loader.changeLoad.next).toHaveBeenLastCalledWith(true)
        expect(loader.reloadTo).toHaveBeenCalledWith('/author/editor/do_course/collection', 'Opening the updated self assessment')
      })

      it('keeps a child whose level the new competency does not have, and says so', async () => {
        stored([
          { identifier: 'do_A', name: 'Level 1 : Basic' },
          { identifier: 'do_E', name: 'Level 5 : Master' },
        ])
        await component.eventSelection('en', competency({ levels: [{ levelNumber: 1, levelName: 'Aware' }] }))
        expect(updatedIds()).toEqual(['do_A', 'do_course'])
        expect(rootCall()[0].request.content.competencyInfo).toEqual(
          info([
            { level: 1, name: 'Aware', identifier: 'do_A' },
            { level: 5, name: 'Master', identifier: 'do_E' },
          ]),
        )
        expect(snackBar.open.mock.calls[0][0]).toContain('"Level 5 : Master" is not a level of this competency')
      })

      it('takes the level from the stored competencyInfo for a child without a level name', async () => {
        stored([{ identifier: 'do_X', name: 'Assessment' }], {
          competencyInfo: [{ id: '9', name: 'Old', levels: [{ level: 2, name: 'Old', identifier: 'do_X' }] }],
        })
        await component.eventSelection('en', competency())
        expect(updates()[0][0].request.content.name).toBe('Level 2 : Advanced')
        expect(editorService.createV2.mock.calls[0][0].name).toBe('Level 1 : Basic')
      })
    })

    describe('competencyInfo and the root update', () => {
      it('records the renamed children on the root, next to an unchanged-shape competencies_v1', async () => {
        await component.eventSelection('en', competency())
        const [body, id] = rootCall()
        expect(id).toBe('do_course')
        expect(body.request.content.competencyInfo).toEqual(
          info([
            { level: 1, name: 'Basic', identifier: 'do_m1' },
            { level: 2, name: 'Advanced', identifier: 'do_m2' },
          ]),
        )
        expect(body.request.content.competencies_v1).toEqual([{ competencyName: 'Immunisation', competencyId: '42' }])
      })

      it('updates the root with its current versionKey, read after the hierarchy save', async () => {
        stored([{ identifier: 'do_A', name: 'Level 1 : Basic' }])
        editorService.updateContentV4.mockImplementation(() => {
          stored([], { versionKey: 'vkAfterSave' })
          return of({})
        })
        await component.eventSelection('en', competency())
        expect(rootCall()[0].request.content.versionKey).toBe('vkAfterSave')
      })

      it('uses the current versionKey on a Hindi course too', async () => {
        await component.eventSelection('hi', competency())
        expect(rootCall()[0].request.content.versionKey).toBe('vkRoot')
      })

      it('keeps the old level of a child whose rename failed, and reports it', async () => {
        stored([
          { identifier: 'do_m1', versionKey: 'vk1', name: 'Level 1 : Old basic' },
          { identifier: 'do_m2', versionKey: 'vk2', name: 'Level 2 : Old advanced' },
        ])
        editorService.updateNewContentV3.mockImplementation((_body: any, id: string) =>
          id === 'do_m2' ? throwError(() => new Error('rename failed')) : of({}),
        )
        await component.eventSelection('en', competency())
        expect(rootCall()[0].request.content.competencyInfo).toEqual(
          info([
            { level: 1, name: 'Basic', identifier: 'do_m1' },
            { level: 2, name: 'Old advanced', identifier: 'do_m2' },
          ]),
        )
        expect(snackBar.open.mock.calls[0][0]).toContain('Level 2 could not be updated')
      })

      it('records the competency with no levels when no child has a level name', async () => {
        editorService.updateNewContentV3.mockImplementation((_body: any, id: string) =>
          id === 'do_course' ? of({}) : throwError(() => new Error('rename failed')),
        )
        await component.eventSelection('en', competency())
        expect(rootCall()[0].request.content.competencyInfo).toEqual(info([]))
      })
    })

    describe('adding levels safely', () => {
      it('adds nothing when the fresh read fails, and falls back to the loaded children for renames', async () => {
        editorService.readcontentV3.mockReturnValue(throwError(() => new Error('read failed')))
        component.contentMeta = { identifier: 'do_course', children: [{ identifier: 'do_m1', versionKey: 'vk1' }] } as any
        await component.eventSelection('en', competency())
        expect(updatedIds()).toEqual(['do_m1', 'do_course'])
        expect(editorService.createV2).not.toHaveBeenCalled()
        expect(editorService.updateContentV4).not.toHaveBeenCalled()
        expect(rootCall()[0].request.content.versionKey).toBe('do_course')
        expect(snackBar.open.mock.calls[0][0]).toContain('Level 2 could not be updated')
        expect(loader.changeLoad.next).toHaveBeenCalledWith(false)
        expect(loader.reloadTo).toHaveBeenCalledWith('/author/editor/do_course/collection', 'Opening the updated self assessment')
      })

      it('still updates the course when it has no children loaded and the read fails', async () => {
        editorService.readcontentV3.mockReturnValue(throwError(() => new Error('read failed')))
        component.contentMeta = { identifier: 'do_course' } as any
        await component.eventSelection('en', competency())
        expect(updatedIds()).toEqual(['do_course'])
        expect(rootCall()[0].request.content.competencyInfo).toEqual(info([]))
      })

      it('adds every level to a self assessment with no children', async () => {
        stored([])
        editorService.createV2.mockReturnValueOnce(of('do_L1')).mockReturnValueOnce(of('do_L2'))
        await component.eventSelection('en', competency())
        expect(editorService.updateContentV4.mock.calls[0][0].request.data.hierarchy.do_course.children).toEqual(['do_L1', 'do_L2'])
      })

      it('reports a level whose create failed and leaves it out of competencyInfo', async () => {
        stored([{ identifier: 'do_A', name: 'Level 1 : Basic' }])
        editorService.createV2.mockReturnValue(throwError(() => new Error('create failed')))
        await component.eventSelection('en', competency())
        expect(editorService.updateContentV4).not.toHaveBeenCalled()
        expect(rootCall()[0].request.content.competencyInfo).toEqual(info([{ level: 1, name: 'Basic', identifier: 'do_A' }]))
        expect(snackBar.open.mock.calls[0][0]).toContain('Level 2 could not be updated')
      })

      it('reports created levels whose hierarchy save failed and leaves them out of competencyInfo', async () => {
        stored([{ identifier: 'do_A', name: 'Level 1 : Basic' }])
        editorService.updateContentV4.mockReturnValue(throwError(() => new Error('save failed')))
        await component.eventSelection('en', competency())
        expect(rootCall()[0].request.content.competencyInfo).toEqual(info([{ level: 1, name: 'Basic', identifier: 'do_A' }]))
        expect(snackBar.open.mock.calls[0][0]).toContain('Level 2 could not be updated')
      })

      it('adds nothing when the assessment content type is not configured', async () => {
        stored([{ identifier: 'do_A', name: 'Level 1 : Basic' }])
        authInitService.creationEntity = new Map()
        await component.eventSelection('en', competency())
        expect(editorService.createV2).not.toHaveBeenCalled()
        expect(snackBar.open.mock.calls[0][0]).toContain('Level 2 could not be updated')
      })

      it('adds nothing when a child has children of its own, which the save would not carry', async () => {
        stored([{ identifier: 'do_A', name: 'Level 1 : Basic', children: [{ identifier: 'do_inner' }] }])
        await component.eventSelection('en', competency())
        expect(editorService.createV2).not.toHaveBeenCalled()
        expect(editorService.updateContentV4).not.toHaveBeenCalled()
      })
    })

    describe('the step-by-step loader', () => {
      const states = () => loader.setStep.mock.calls.map((call: any[]) => `${call[0]}:${call[1]}`)

      it('lists the read, each rename, each added level and the save, and marks each one off', async () => {
        stored([{ identifier: 'do_A', versionKey: 'vkA', name: 'Level 1 : Old' }])
        editorService.createV2.mockReturnValue(of('do_L2'))
        await component.eventSelection('en', competency())
        expect(loader.startProgress).toHaveBeenCalledWith('Changing the competency', [], 'Immunisation')
        expect(loader.addSteps).toHaveBeenNthCalledWith(1, [{ id: 'read', label: 'Reading the self assessment' }])
        expect(loader.addSteps).toHaveBeenNthCalledWith(2, [
          { id: 'rename-do_A', label: 'Level 1 : Basic' },
          { id: 'add-2', label: 'Adding Level 2 : Advanced' },
          { id: 'save', label: 'Saving the competency' },
          { id: 'open', label: 'Opening the updated self assessment' },
        ])
        expect(states()).toEqual([
          'read:active',
          'read:done',
          'rename-do_A:active',
          'rename-do_A:done',
          'add-2:active',
          'add-2:done',
          'save:active',
          'save:done',
          'open:active',
        ])
        // Adding a level is reported, so the card comes down for the message and goes back up
        // for the reload once it is dismissed (the default snackbar here dismisses at once).
        expect(loader.changeLoad.next.mock.calls.map((call: any[]) => call[0])).toEqual([true, false, true])
        expect(loader.reloadTo).toHaveBeenCalledWith('/author/editor/do_course/collection', 'Opening the updated self assessment')
      })

      it('keeps the card up into the reload when there is nothing to report', async () => {
        await component.eventSelection('en', competency())
        expect(snackBar.open).not.toHaveBeenCalled()
        expect(states()).toContain('open:active')
        expect(loader.changeLoad.next).not.toHaveBeenCalledWith(false)
        expect(loader.reloadTo).toHaveBeenCalledTimes(1)
      })

      it('marks a level that could not be added as failed', async () => {
        stored([{ identifier: 'do_A', versionKey: 'vkA', name: 'Level 1 : Old' }])
        editorService.createV2.mockReturnValue(throwError(() => new Error('create failed')))
        await component.eventSelection('en', competency())
        expect(states()).toEqual(expect.arrayContaining(['add-2:active', 'add-2:failed', 'save:done']))
        expect(states()).not.toContain('add-2:done')
      })

      it('keeps the steps a language switch already started', async () => {
        loader.progress.value = { title: 'Switching to Hindi', steps: [] }
        await component.eventSelection('hi', competency())
        expect(loader.startProgress).not.toHaveBeenCalled()
        expect(loader.addSteps).toHaveBeenCalledWith([{ id: 'read', label: 'Reading the self assessment' }])
      })

      it('marks a failed read, rename and save as failed and still ends the loader', async () => {
        editorService.readcontentV3.mockReturnValue(throwError(() => new Error('read failed')))
        editorService.updateNewContentV3.mockReturnValue(throwError(() => new Error('save failed')))
        await component.eventSelection('en', competency())
        expect(states()).toEqual(expect.arrayContaining(['read:failed', 'rename-do_m1:failed', 'rename-do_m2:failed', 'save:failed']))
        expect(states()).not.toContain('save:done')
        // The failures are reported, the card is taken down for the message, and the builder
        // still opens once it is dismissed.
        expect(loader.changeLoad.next).toHaveBeenCalledWith(false)
        expect(loader.reloadTo).toHaveBeenCalledWith('/author/editor/do_course/collection', 'Opening the updated self assessment')
      })

      it('takes the card down when a language switch lands on a competency with no levels', async () => {
        loader.progress.value = { title: 'Switching to Hindi', steps: [] }
        await component.eventSelection('hi', competency({ levels: [] }))
        expect(loader.changeLoad.next).toHaveBeenCalledWith(false)
        expect(loader.reloadTo).not.toHaveBeenCalled()
      })

      it('leaves the loader alone for a competency with no levels when nothing put a card up', async () => {
        await component.eventSelection('en', competency({ levels: [] }))
        expect(loader.changeLoad.next).not.toHaveBeenCalled()
      })

      it('still opens the builder when the last read fails', async () => {
        stored([{ identifier: 'do_A', versionKey: 'vkA', name: 'Level 1 : Old' }])
        editorService.createV2.mockReturnValue(of('do_L2'))
        const read = editorService.readcontentV3.getMockImplementation()
        let calls = 0
        editorService.readcontentV3.mockImplementation((...args: any[]) => {
          calls += 1
          return calls > 2 ? throwError(() => new Error('read failed')) : read(...args)
        })
        await component.eventSelection('en', competency())
        expect(states()).toContain('open:active')
        expect(loader.reloadTo).toHaveBeenCalledWith('/author/editor/do_course/collection', 'Opening the updated self assessment')
      })
    })
  })
  // ------------------------------------------------------ onLanguageSelected --

  describe('onLanguageSelected (switching a self assessment language)', () => {
    const english = (over: any = {}) => ({
      entityId: 'UP-C2',
      name: 'Pregnancy Identification',
      description: 'English description',
      levels: [{ levelNumber: 1, levelName: 'Understands anatomy' }],
      ...over,
    })
    const hindi = (over: any = {}) => ({
      entityId: 'UP-C2',
      name: 'गर्भावस्था की पहचान',
      description: 'हिंदी विवरण',
      levels: [{ levelNumber: 1, levelName: 'शारीरिक रचना को समझना' }],
      ...over,
    })
    const list = (entity: unknown) => editorService.getAllEntities.mockReturnValue(of({ result: { entity } }))

    beforeEach(() => {
      component.contentForm = fb.group({ lang: 'hi', competencies_v1: null })
      component.courseData = { lang: 'en' } as any
      component.contentMeta = { identifier: 'do_sa', lang: 'en' } as any
      component.proficiencyList = [english()]
      component.competencies_v1 = english()
      jest.spyOn(component, 'eventSelection').mockResolvedValue(undefined)
    })

    it('takes the same competency from the new language list, so its name and levels are in that language', async () => {
      list([hindi(), { entityId: 'UP-C9', name: 'अन्य' }])
      await component.onLanguageSelected('hi')
      expect(editorService.getAllEntities).toHaveBeenCalledWith('hi')
      expect(component.eventSelection).toHaveBeenCalledWith('hi', hindi())
      expect(component.competencies_v1).toEqual(hindi())
      expect(component.proficiencyList).toHaveLength(2)
      expect(component.searchComp).toBe(component.proficiencyList)
      expect(component.competencySearchCtrl.value).toEqual(hindi())
      expect(component.contentForm.controls['competencies_v1'].value).toEqual(hindi())
      expect(component.contentForm.controls['lang'].value).toBe('hi')
      expect(snackBar.open).not.toHaveBeenCalled()
    })

    it('matches on entityId whether it is a number or a string', async () => {
      component.competencies_v1 = english({ entityId: 42 })
      list([hindi({ entityId: '42' })])
      await component.onLanguageSelected('hi')
      expect(component.eventSelection).toHaveBeenCalledWith('hi', hindi({ entityId: '42' }))
    })

    it('keeps the language when the competency has no version in the new language, and says why', async () => {
      list([hindi({ entityId: 'UP-C9' })])
      await component.onLanguageSelected('hi')
      expect(component.eventSelection).not.toHaveBeenCalled()
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
      expect(component.contentForm.controls['lang'].value).toBe('en')
      expect(component.competencies_v1).toEqual(english())
      expect(component.proficiencyList).toEqual([english()])
      expect(snackBar.open.mock.calls[0][0]).toBe(
        '"Pregnancy Identification" has no Hindi version in the competency list, so the language stays English.',
      )
    })

    it('keeps the language when the new list cannot be loaded', async () => {
      editorService.getAllEntities.mockReturnValue(throwError(() => new Error('down')))
      await component.onLanguageSelected('hi')
      expect(component.eventSelection).not.toHaveBeenCalled()
      expect(component.contentForm.controls['lang'].value).toBe('en')
      expect(snackBar.open.mock.calls[0][0]).toContain('could not be loaded')
    })

    it('keeps the language when the new list comes back empty', async () => {
      list([])
      await component.onLanguageSelected('hi')
      expect(component.eventSelection).not.toHaveBeenCalled()
      expect(component.contentForm.controls['lang'].value).toBe('en')
    })

    it('falls back to the loaded content language, then English, as the language to keep', async () => {
      component.courseData = {} as any
      component.contentMeta = { identifier: 'do_sa' } as any
      component.contentForm.controls['lang'].setValue('en')
      list([])
      await component.onLanguageSelected('hi')
      expect(component.contentForm.controls['lang'].value).toBe('en')
    })

    it('with no competency picked yet, changes only the language and offers that language list', async () => {
      component.competencies_v1 = null
      list([hindi()])
      await component.onLanguageSelected('hi')
      expect(editorService.getAllEntities).toHaveBeenLastCalledWith('hi')
      expect(component.proficiencyList).toEqual([hindi()])
      expect(component.eventSelection).not.toHaveBeenCalled()
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
      expect(component.contentForm.controls['lang'].value).toBe('hi')
    })

    it('after a switch, the list is not loaded again for the same language', async () => {
      list([hindi()])
      await component.onLanguageSelected('hi')
      editorService.getAllEntities.mockClear()
      component.competencies_v1 = null
      await component.onLanguageSelected('hi')
      expect(editorService.getAllEntities).not.toHaveBeenCalled()
    })

    it('switches back to English the same way', async () => {
      component.courseData = { lang: 'hi' } as any
      component.competencies_v1 = hindi()
      component.contentForm.controls['lang'].setValue('en')
      list([english()])
      await component.onLanguageSelected('en')
      expect(component.eventSelection).toHaveBeenCalledWith('en', english())
    })

    describe('the step-by-step loader', () => {
      it('shows the list step, then hands over to the competency change once it matches', async () => {
        list([hindi()])
        await component.onLanguageSelected('hi')
        expect(loader.startProgress).toHaveBeenCalledWith(
          'Switching to Hindi',
          [{ id: 'list', label: 'Loading the Hindi competency list' }],
          'Pregnancy Identification',
        )
        expect(loader.setStep).toHaveBeenCalledWith('list', 'active')
        expect(loader.setStep).toHaveBeenLastCalledWith('list', 'done')
        expect(loader.changeLoad.next).not.toHaveBeenCalledWith(false)
      })

      it('turns the loader off when the language is kept', async () => {
        list([hindi({ entityId: 'UP-C9' })])
        await component.onLanguageSelected('hi')
        expect(loader.setStep).not.toHaveBeenCalledWith('list', 'done')
        expect(loader.changeLoad.next).toHaveBeenLastCalledWith(false)
      })

      it('turns the loader off when the list fails to load', async () => {
        editorService.getAllEntities.mockReturnValue(throwError(() => new Error('down')))
        await component.onLanguageSelected('hi')
        expect(loader.changeLoad.next).toHaveBeenLastCalledWith(false)
      })

      it('shows no steps when only the language changes (no competency picked)', async () => {
        component.competencies_v1 = null
        list([hindi()])
        await component.onLanguageSelected('hi')
        expect(loader.startProgress).not.toHaveBeenCalled()
      })
    })
  })

  // ----------------------------------------------------- uploadCreatorLogo --

  describe('creator logo upload', () => {
    const imageFile = (name = 'logo.png', size = 1000) => ({ name, size }) as File
    const cropped = () => new File(['bytes'], 'logo.png', { type: 'image/png' })

    beforeEach(() => {
      component.createForm()
      component.contentMeta = { identifier: 'do_course' } as any
    })

    it('rejects a file that is not an image', () => {
      component.uploadSourceIcon(imageFile('notes.txt'))
      expect(snackBar.openFromComponent).toHaveBeenCalled()
      expect(dialog.open).not.toHaveBeenCalled()
    })

    it('rejects an oversized image', () => {
      component.uploadSourceIcon(imageFile('logo.png', 100 * 1024 * 1024))
      expect(snackBar.openFromComponent).toHaveBeenCalled()
      expect(dialog.open).not.toHaveBeenCalled()
    })

    it('stores the cropped logo on the form', () => {
      const store = jest.spyOn(component, 'storeData').mockImplementation(() => undefined)
      component.uploadSourceIcon(imageFile())
      afterClosed.next(cropped())
      expect(uploadService.upload).toHaveBeenCalled()
      expect(component.contentForm.controls.creatorLogo.value).toBe('https://cdn/logo.png')
      expect(component.contentForm.controls.creatorThumbnail.value).toBe('https://cdn/logo.png')
      expect(component.contentForm.controls.creatorPosterImage.value).toBe('https://cdn/logo.png')
      expect(component.canUpdate).toBe(true)
      expect(store).toHaveBeenCalled()
    })

    it('does nothing when the crop is cancelled', () => {
      component.uploadSourceIcon(imageFile())
      afterClosed.next(undefined)
      expect(uploadService.upload).not.toHaveBeenCalled()
    })

    it('reports a failed upload when it returns no result', () => {
      uploadService.upload.mockReturnValue(of({}))
      component.uploadSourceIcon(imageFile())
      afterClosed.next(cropped())
      expect(component.contentForm.controls.creatorLogo.value).toBeFalsy()
      expect(loader.changeLoad.next).toHaveBeenLastCalledWith(false)
      expect(snackBar.openFromComponent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { type: 'UPLOAD_FAIL' } }))
    })

    it('reports a failed upload', () => {
      uploadService.upload.mockReturnValue(throwError(() => new Error('network')))
      component.uploadSourceIcon(imageFile())
      afterClosed.next(cropped())
      expect(snackBar.openFromComponent).toHaveBeenCalled()
      expect(loader.changeLoad.next).toHaveBeenCalledWith(false)
    })
  })

  // --------------------------------------------------------- form wiring --

  describe('form wiring', () => {
    beforeEach(() => {
      component.createForm()
    })

    it('filters the competency list as the author types', () => {
      const onKey = jest.spyOn(component, 'onKey').mockImplementation(() => undefined)
      component.competencySearchCtrl.setValue('imm')
      expect(onKey).toHaveBeenCalledWith('imm')
    })

    it('clears the stored competency when the box is emptied', () => {
      jest.spyOn(component, 'onKey').mockImplementation(() => undefined)
      component.competencies_v1 = { name: 'x' } as any
      component.competencySearchCtrl.setValue('')
      expect(component.competencies_v1).toBeNull()
      expect(component.contentForm.controls.competencies_v1.value).toBeNull()
    })

    it('ignores a selected competency object', () => {
      const onKey = jest.spyOn(component, 'onKey').mockImplementation(() => undefined)
      component.competencySearchCtrl.setValue({ name: 'Immunisation' })
      expect(onKey).not.toHaveBeenCalled()
    })

    it('re-derives the resource fields when the content type changes', () => {
      const changeResourceType = jest.spyOn(component, 'changeResourceType').mockImplementation(() => undefined)
      const filterOrdinals = jest.spyOn(component, 'filterOrdinals').mockImplementation(() => undefined)
      const changeMimeType = jest.spyOn(component, 'changeMimeType').mockImplementation(() => undefined)
      component.contentForm.controls.contentType.setValue('Course')
      expect(changeResourceType).toHaveBeenCalled()
      expect(filterOrdinals).toHaveBeenCalled()
      expect(changeMimeType).toHaveBeenCalled()
      expect(component.contentForm.controls.category.value).toBe('Course')
    })

    it('mirrors the resource type into the category type', () => {
      component.contentForm.controls.resourceType.setValue('R1')
      expect(component.contentForm.controls.categoryType.value).toBe('R1')
    })

    it('mirrors the resource category into the custom classifiers', () => {
      component.contentForm.controls.resourceCategory.setValue('C1')
      expect(component.contentForm.controls.customClassifiers.value).toBe('C1')
    })

    it('copies the creators into the publishers on the first stage', () => {
      component.stage = 1
      component.createForm()
      component.contentForm.controls.creatorContacts.setValue([{ id: 'u1' }])
      expect(component.contentForm.controls.publisherDetails.value).toEqual([{ id: 'u1' }])
    })

    it('seeds a default publisher', () => {
      // A list of publishers, like the one a creator picks -- not a bare object.
      expect(component.contentForm.controls.publisherDetails.value).toEqual([expect.objectContaining({ name: 'Publisher Aastrika' })])
    })

    it('seeds the Aastrika publisher id, the same one on every environment', () => {
      // The id used to be chosen from window.location.origin because the publisher
      // account had a separate userId on staging. Staging now runs migrated
      // production users, so one id applies everywhere -- assert it explicitly so a
      // reintroduced per-environment branch fails here.
      component.contentMeta = { ...component.contentMeta, publisherDetails: [] } as any
      component.assignFields()
      expect(component.contentForm.controls.publisherDetails.value).toEqual([
        { id: 'b4509d72-87cc-4317-9012-d4b03e307fa5', name: 'Publisher Aastrika' },
      ])
    })

    it('sets the purpose from a chosen subtitle', () => {
      component.setPurposeValue('Some purpose')
      expect(component.contentForm.controls.purpose.value).toBe('Some purpose')
    })
  })
})
