import { TestBed } from '@angular/core/testing'
import { FormBuilder, ReactiveFormsModule } from '@angular/forms'
import { BehaviorSubject, of, Subject, throwError } from 'rxjs'

import { CourseSettingsComponent } from './course-settings.component'

/**
 * Wave 18 — the `content` setter (the stringified-contact normalisation and the
 * expiry rule) and `initializeForm`'s competency restore in CourseSettingsComponent.
 */
describe('CourseSettingsComponent (content loading)', () => {
  let component: CourseSettingsComponent
  let fb: FormBuilder
  let editorService: any
  let contentService: any
  let configSvc: any
  let authInitService: any
  let accessService: any

  const build = () => {
    editorService = {
      getAllEntities: jest.fn(() => of({ result: { entity: [] } })),
      readcontentV3: jest.fn(() => of({ duration: 0, identifier: 'id', name: 'n', children: [] })),
      rolesMapped: jest.fn(() => of([])),
      sourceNames: jest.fn(() => of([])),
      fetchEmployeeList: jest.fn(() => of([])),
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
    authInitService = {
      ordinals: {
        audience: ['Employee'],
        jobProfile: ['Engineer'],
        complexityLevel: ['easy'],
        resourceType: ['R1'],
        categoryType: ['C1'],
        region: ['North'],
        accessPaths: ['pathA'],
        'Offering Mode': ['Online'],
      },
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

    return new CourseSettingsComponent(
      fb,
      { upload: jest.fn(() => of({})) } as any,
      { open: jest.fn(), openFromComponent: jest.fn() } as any,
      { open: jest.fn(() => ({ afterClosed: () => of(false) })) } as any,
      editorService,
      contentService,
      configSvc,
      { detach: jest.fn(), detectChanges: jest.fn() } as any,
      {
        changeLoad: { next: jest.fn() },
        setLabel: jest.fn(),
        endProgress: jest.fn(),
        progress: { value: null },
        startProgress: jest.fn(),
        addSteps: jest.fn(),
        setStep: jest.fn(),
      } as any,
      authInitService,
      accessService,
      { post: jest.fn(() => of({})) } as any,
      { url: '/author/editor/abc/collection', navigate: jest.fn(() => Promise.resolve(true)), events: of() } as any,
      { parentData: null } as any,
    )
  }

  const meta = (over: any = {}) =>
    ({
      identifier: 'do_1',
      name: 'A course',
      contentType: 'Course',
      createdBy: 'u1',
      expiryDate: '99991231T235959+0000',
      ...over,
    }) as any

  /** Assigns through the private `content` setter. */
  const setContent = (value: any) => {
    ;(component as any).content = value
  }

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    TestBed.configureTestingModule({ imports: [ReactiveFormsModule] })
    fb = TestBed.inject(FormBuilder)
    component = build()
    // ngOnInit normally seeds these; the tests below drive the setter directly.
    component.ordinals = authInitService.ordinals
    component.createForm()
  })

  afterEach(() => {
    if (component && component.timer) {
      clearInterval(component.timer)
    }
    jest.restoreAllMocks()
  })

  // ------------------------------------------------------------- content --

  describe('content setter', () => {
    it('marks the signed-in author as the creator', () => {
      setContent(meta())
      expect(component.isEditEnabled).toBe(true)
    })

    it('does not treat another author as the creator', () => {
      setContent(meta({ createdBy: 'someone-else' }))
      expect(component.isEditEnabled).toBe(false)
    })

    it('blanks out the placeholder title', () => {
      setContent(meta({ name: 'Untitled Content' }))
      expect(component.contentMeta.name).toBe('')
    })

    it('keeps a real title', () => {
      setContent(meta({ name: 'A real course' }))
      expect(component.contentMeta.name).toBe('A real course')
    })

    it('parses a stringified author list', () => {
      setContent(meta({ creatorContacts: '[{"id":"c1"}]' }))
      expect(component.contentMeta.creatorContacts).toEqual([{ id: 'c1' }])
    })

    it('leaves an already-parsed author list alone', () => {
      setContent(meta({ creatorContacts: [{ id: 'c1' }] }))
      expect(component.contentMeta.creatorContacts).toEqual([{ id: 'c1' }])
    })

    it('parses a stringified reviewer list into the track contacts', () => {
      setContent(meta({ reviewer: '[{"id":"r1"}]' }))
      expect(component.contentMeta.trackContacts).toEqual([{ id: 'r1' }])
    })

    it('leaves an already-parsed reviewer list alone', () => {
      setContent(meta({ reviewer: [{ id: 'r1' }] }))
      expect(component.contentMeta.trackContacts).toBeUndefined()
    })

    it('wraps a stringified author detail in a list', () => {
      setContent(meta({ creatorDetails: '{"id":"cd1","name":"Ada"}' }))
      expect(component.contentMeta.creatorDetails).toEqual([{ id: 'cd1', name: 'Ada' }])
    })

    it('seeds the signed-in user as the default author', () => {
      setContent(meta({ creatorDetails: [] }))
      expect(component.contentMeta.creatorDetails).toEqual([{ id: component.userId, name: component.givenName }])
    })

    it('seeds the default author when the field is absent', () => {
      setContent(meta())
      expect(component.contentMeta.creatorDetails).toHaveLength(1)
    })

    it('keeps an existing author list', () => {
      setContent(meta({ creatorDetails: [{ id: 'cd1', name: 'Ada' }] }))
      expect(component.contentMeta.creatorDetails).toEqual([{ id: 'cd1', name: 'Ada' }])
    })

    it('parses a stringified publisher list', () => {
      setContent(meta({ publisherDetails: '[{"id":"p1"}]' }))
      expect(component.contentMeta.publisherDetails).toEqual([{ id: 'p1' }])
    })

    it('treats the sentinel date as no expiry', () => {
      setContent(meta())
      expect(component.canExpiry).toBe(false)
    })

    it('treats any other date as a real expiry', () => {
      setContent(meta({ expiryDate: '20261231T235959+0000' }))
      expect(component.canExpiry).toBe(true)
      expect(component.contentMeta.expiryDate).toBeTruthy()
    })

    it('blanks a malformed expiry date', () => {
      setContent(meta({ expiryDate: 'not-a-date' }))
      expect(component.canExpiry).toBe(true)
      expect(component.contentMeta.expiryDate).toBe('')
    })

    it('remembers the content it is editing', () => {
      setContent(meta())
      expect(contentService.currentContentID).toBe('do_1')
      expect(contentService.currentContentData).toBe(component.contentMeta)
    })
  })

  // ------------------------------------------------------------ isJsonString --

  describe('isJsonString', () => {
    it('recognises parseable json', () => {
      expect(component.isJsonString('{"a":1}')).toBe(true)
    })

    it('rejects anything else', () => {
      expect(component.isJsonString('nope')).toBe(false)
    })
  })

  // ------------------------------------------------- competency list language --

  describe('the competency list language', () => {
    const englishEntry = { entityId: 'UP-C2', name: 'Pregnancy Identification and Antenatal care' }
    const hindiEntry = { entityId: 'UP-C2', name: 'गर्भावस्था की पहचान और प्रसव पूर्व देखभाल' }
    const selfAssessment = (over: any = {}) => meta({ competency: true, competencies_v1: '[{"competencyId":"UP-C2"}]', ...over })

    it('starts with the English list, before the content is known', () => {
      expect(editorService.getAllEntities).toHaveBeenCalledWith('en')
    })

    it('loads the Hindi list for a Hindi self assessment and restores its competency from it', () => {
      editorService.getAllEntities.mockReturnValue(of({ result: { entity: [hindiEntry] } }))
      setContent(selfAssessment({ lang: 'hi' }))
      expect(editorService.getAllEntities).toHaveBeenLastCalledWith('hi')
      expect(component.proficiencyList).toEqual([hindiEntry])
      expect(component.searchComp).toBe(component.proficiencyList)
      expect(component.competencies_v1).toBe(hindiEntry)
    })

    it('does not load the list again for an English self assessment', () => {
      editorService.getAllEntities.mockClear()
      setContent(selfAssessment({ lang: 'en' }))
      setContent(selfAssessment())
      expect(editorService.getAllEntities).not.toHaveBeenCalled()
    })

    it('does not load a list for content that is not a self assessment', () => {
      editorService.getAllEntities.mockClear()
      setContent(meta({ lang: 'hi' }))
      expect(editorService.getAllEntities).not.toHaveBeenCalled()
    })

    it('ignores a slower earlier list that arrives after the current one', () => {
      const english = new Subject<any>()
      const hindi = new Subject<any>()
      component = build()
      component.ordinals = authInitService.ordinals
      component.createForm()
      editorService.getAllEntities.mockReturnValue(hindi)
      setContent(selfAssessment({ lang: 'hi' }))
      hindi.next({ result: { entity: [hindiEntry] } })
      english.next({ result: { entity: [englishEntry] } })
      expect(component.proficiencyList).toEqual([hindiEntry])
    })

    it('keeps the list on screen when a load fails', () => {
      component.proficiencyList = [englishEntry]
      editorService.getAllEntities.mockReturnValue(throwError(() => new Error('down')))
      setContent(selfAssessment({ lang: 'hi' }))
      expect(component.proficiencyList).toEqual([englishEntry])
    })
  })

  // ---------------------------------------------------------- initializeForm --

  describe('initializeForm', () => {
    const competency = { entityId: 42, name: 'Immunisation' }

    beforeEach(() => {
      component.proficiencyList = [competency] as any
    })

    it('does nothing for content with no stored competency', () => {
      component.contentMeta = meta()
      component.initializeForm()
      expect(component.competencies_v1).toBeFalsy()
    })

    it('restores the competency from a stringified list', () => {
      component.contentMeta = meta({ competencies_v1: '[{"competencyId":"42"}]' })
      component.initializeForm()
      expect(component.competencies_v1).toBe(competency)
      expect(component.competencySearchCtrl.value).toBe(competency)
      expect(component.contentForm.controls.competencies_v1.value).toBe(competency)
    })

    it('restores the competency from a stringified single object', () => {
      component.contentMeta = meta({ competencies_v1: '{"competencyId":"42"}' })
      component.initializeForm()
      expect(component.competencies_v1).toBe(competency)
    })

    it('restores the competency from an already-parsed list', () => {
      component.contentMeta = meta({ competencies_v1: [{ competencyId: 42 }] })
      component.initializeForm()
      expect(component.competencies_v1).toBe(competency)
    })

    it('restores the competency from a single parsed object', () => {
      component.contentMeta = meta({ competencies_v1: { competencyId: 42 } })
      component.initializeForm()
      expect(component.competencies_v1).toBe(competency)
    })

    it('does nothing when the stored entry carries no competency id', () => {
      component.contentMeta = meta({ competencies_v1: [{ competencyName: 'Immunisation' }] })
      component.initializeForm()
      expect(component.competencies_v1).toBeFalsy()
    })

    it('does nothing when the stored competency is in no language list', async () => {
      component.contentMeta = meta({ competencies_v1: [{ competencyId: '99' }] })
      component.initializeForm()
      await new Promise(resolve => setTimeout(resolve))
      expect(component.competencies_v1).toBeFalsy()
    })

    describe('a competency missing from the page language list', () => {
      const english = { entityId: 'UP-C14', name: 'Normal delivery' }
      const flush = () => new Promise(resolve => setTimeout(resolve))

      it('is shown from the other language list instead of leaving the field blank', async () => {
        // the list on screen is the Hindi one, which has no UP-C14
        ;(component as any).competencyListLanguage = 'hi'
        component.contentMeta = meta({ lang: 'hi', competencies_v1: '[{"competencyId":"UP-C14"}]' })
        editorService.getAllEntities.mockReturnValue(of({ result: { entity: [english] } }))
        component.initializeForm()
        await flush()
        expect(editorService.getAllEntities).toHaveBeenCalledWith('en')
        expect(editorService.getAllEntities).not.toHaveBeenCalledWith('hi')
        expect(component.competencies_v1).toBe(english)
        expect(component.competencySearchCtrl.value).toBe(english)
        expect(component.contentForm.controls.competencies_v1.value).toBe(english)
        // the search still offers the page language's competencies
        expect(component.proficiencyList).toEqual([competency])
      })

      it('looks in Hindi for an English page', async () => {
        component.contentMeta = meta({ competencies_v1: '[{"competencyId":"UP-C14"}]' })
        editorService.getAllEntities.mockReturnValue(of({ result: { entity: [english] } }))
        component.initializeForm()
        await flush()
        expect(editorService.getAllEntities).toHaveBeenCalledWith('hi')
        expect(component.competencies_v1).toBe(english)
      })

      it('keeps a competency the author picked while the other list was loading', async () => {
        const picked = { entityId: '7', name: 'Picked' }
        const later = new Subject<any>()
        component.contentMeta = meta({ lang: 'hi', competencies_v1: '[{"competencyId":"UP-C14"}]' })
        editorService.getAllEntities.mockReturnValue(later)
        component.initializeForm()
        component.competencies_v1 = picked
        later.next({ result: { entity: [english] } })
        later.complete()
        await flush()
        expect(component.competencies_v1).toBe(picked)
      })

      it('leaves the field empty when the other list fails to load', async () => {
        component.contentMeta = meta({ lang: 'hi', competencies_v1: '[{"competencyId":"UP-C14"}]' })
        editorService.getAllEntities.mockReturnValue(throwError(() => new Error('down')))
        component.initializeForm()
        await flush()
        expect(component.competencies_v1).toBeFalsy()
      })
    })

    it('reports rather than throws on a malformed stored competency', () => {
      component.contentMeta = meta({ competencies_v1: '{not json' })
      expect(() => component.initializeForm()).not.toThrow()
      expect(console.error).toHaveBeenCalled()
    })
  })
})
