import { readFileSync } from 'fs'
import { join } from 'path'
import { of } from 'rxjs'
import { ModuleCreationComponent } from './module-creation.component'

/**
 * View only: a reviewer, a publisher, or the creator while the course is in review may open the
 * builder and preview everything, but nothing in it changes the course.
 */
describe('ModuleCreationComponent (view only)', () => {
  let component: ModuleCreationComponent
  let accessService: { canEditCourse: jest.Mock }
  let editorService: any
  let dialog: any
  let uploadService: any
  let contentService: any
  let storeService: any

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {})
  })
  afterAll(() => {
    ;(console.log as jest.Mock).mockRestore()
  })

  const course = { identifier: 'do_course', createdBy: 'u2', status: 'Review', children: [] }

  beforeEach(() => {
    accessService = { canEditCourse: jest.fn().mockReturnValue(false) }
    editorService = {
      updateNewContentV3: jest.fn().mockReturnValue(of({})),
      updateContentV4: jest.fn().mockReturnValue(of({})),
      readcontentV3: jest.fn().mockReturnValue(of(course)),
      createAndReadContentV2: jest.fn().mockReturnValue(of({})),
      resourceToModule: jest.fn().mockReturnValue(of({})),
    }
    dialog = { open: jest.fn(), closeAll: jest.fn() }
    uploadService = { upload: jest.fn().mockReturnValue(of({})) }
    contentService = {
      upDatedContent: { do_course: { name: 'Typed by a reviewer' } },
      parentContent: 'do_course',
      getUpdatedMeta: jest.fn().mockReturnValue({ contentType: 'Course' }),
      setUpdatedMeta: jest.fn(),
    }
    storeService = { changedHierarchy: { do_course: { children: [] } }, parentNode: ['do_course'] }

    component = Object.create(ModuleCreationComponent.prototype)
    Object.assign(component, {
      validityChange: { emit: jest.fn() },
      accessService,
      editorService,
      dialog,
      uploadService,
      contentService,
      storeService,
      courseData: course,
      content: { identifier: 'do_res', contentType: 'Resource' },
      resourseSelected: '',
      viewMode: '',
      isSettingsPage: false,
      videoQuestions: [{ question: [{ text: 'Q', options: [{ text: 'A' }] }] }],
      loader: { setLabel: jest.fn(), changeLoad: { next: jest.fn() } },
      snackBar: { open: jest.fn(), openFromComponent: jest.fn() },
    })
  })

  describe('readOnly', () => {
    it('is on for anyone the course does not let edit', () => {
      expect(component.readOnly).toBe(true)
      expect(accessService.canEditCourse).toHaveBeenCalledWith(course)
    })

    it('is off for the creator of a draft', () => {
      accessService.canEditCourse.mockReturnValue(true)
      expect(component.readOnly).toBe(false)
    })

    it('is off until the course has loaded', () => {
      ;(component as any).courseData = undefined
      expect(component.readOnly).toBe(false)
      expect(accessService.canEditCourse).not.toHaveBeenCalled()
    })
  })

  describe('every change refuses to run', () => {
    const noWrites = () => {
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
      expect(editorService.updateContentV4).not.toHaveBeenCalled()
      expect(editorService.createAndReadContentV2).not.toHaveBeenCalled()
      expect(editorService.resourceToModule).not.toHaveBeenCalled()
      expect(uploadService.upload).not.toHaveBeenCalled()
      expect(dialog.open).not.toHaveBeenCalled()
    }

    it('adding a module or a resource', async () => {
      component.addModule()
      await component.addIndependentResource()
      await component.addResModule('do_mod', 'do_course')
      component.createResourseContent('PDF', 'pdf')
      noWrites()
    })

    it('moving, renaming, saving and deleting', async () => {
      await component.drop({ previousIndex: 0, currentIndex: 1 })
      component.moduleCreate('Module', '', '')
      await component.saveDetails('Name', '', '', false, false, 'application/pdf')
      await component.saveCourseDetails()
      await component.resourceLinkSave()
      await component.resourcePdfSave()
      component.delete({ identifier: 'do_res' } as any)
      noWrites()
    })

    it('uploading or removing a file and changing the thumbnail', async () => {
      component.uploadPdf(new File(['x'], 'a.pdf', { type: 'application/pdf' }))
      component.uploadAppIcon(new File(['x'], 'a.png', { type: 'image/png' }))
      await component.deleteUploadedFile()
      noWrites()
    })

    it('opening the question builder', async () => {
      const navigate = jest.fn()
      ;(component as any).router = { navigate, navigateByUrl: navigate }
      component.editAssessmentRes({ identifier: 'do_quiz' })
      await component.addAssessment()
      expect(navigate).not.toHaveBeenCalled()
      noWrites()
    })

    it('changing an in-video quiz', () => {
      const before = JSON.stringify(component.videoQuestions)
      component.addVideoQuestion()
      component.deleteQuestion(0)
      component.addOption(0, 0)
      component.deleteOption(0, 0, 0)
      component.setCorrectOption(0, 0, 0)
      expect(JSON.stringify(component.videoQuestions)).toBe(before)
    })
  })

  describe('saving', () => {
    it('moves to the next step without writing what a reviewer typed', async () => {
      const action = jest.spyOn(component, 'action').mockImplementation(() => {})
      await component.saves('next')
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
      expect(editorService.updateContentV4).not.toHaveBeenCalled()
      expect(action).toHaveBeenCalledWith('next')
    })

    it('save() does nothing at all', async () => {
      await component.save()
      expect(editorService.readcontentV3).not.toHaveBeenCalled()
      expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
    })
  })

  describe('the template', () => {
    const html = readFileSync(join(__dirname, 'module-creation.component.html'), 'utf8').replace(/\s+/g, ' ')

    it('tells the viewer it is view only', () => {
      expect(html).toContain('@if (readOnly) { <p class="mc-readonly-note" role="note">')
    })

    it('hides the add, save and delete actions', () => {
      expect(html).toContain('<div class="model-button" *ngIf="!isSelfAssessment && !readOnly">')
      expect(html).toContain('<div class="save-btn-block" *ngIf="!isSelfAssessment && !readOnly">')
      expect(html).toContain('<div class="save-btn-block" *ngIf="!readOnly">')
      expect(html.match(/addResModule\(/g)!.length).toBe(
        html.match(/&& !readOnly" mat-raised-button class="secondary-button-outline mat-button-base addResourceBtn"/g)!.length,
      )
    })

    it('locks every field and every drag list', () => {
      const fields = html.match(/<(input|textarea)\b[^>]*>/g)!.filter(tag => !/type="file"/.test(tag))
      expect(fields.length).toBeGreaterThan(20)
      for (const field of fields) {
        expect(field).toMatch(/\[readOnly\]="readOnly"|\[attr\.disabled\]="readOnly \? '' : null"/)
      }
      expect(html.match(/cdkDropList /g)!.length).toBe(html.match(/\[cdkDropListDisabled\]="readOnly"/g)!.length)
    })

    it('hides the upload cards, the question builder and the file removal', () => {
      expect(html.match(/<ng-container \*ngIf="uploadFileName == '' && !uploadVideoUrl && !readOnly">/g)!.length).toBe(2)
      expect(html.match(/@if \(!readOnly\) \{ <button type="button" class="ws-btn qa-card__action"/g)!.length).toBe(2)
      expect(html.match(/<ws-auth-resource-file-preview \[readOnly\]="readOnly"/g)!.length).toBe(2)
    })
  })
})
