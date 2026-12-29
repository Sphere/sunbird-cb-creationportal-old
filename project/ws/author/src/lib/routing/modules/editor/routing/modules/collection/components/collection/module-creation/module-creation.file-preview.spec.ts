import { FormControl, FormGroup } from '@angular/forms'
import { readFileSync } from 'fs'
import { join } from 'path'
import { ModuleCreationComponent } from './module-creation.component'

/**
 * The uploaded file of a resource is shown in one card for every format, with a preview, and a
 * new resource takes its file's name unless the author already named it. The component is built
 * without its constructor (it has two dozen collaborators); only what these methods touch is set.
 */
describe('ModuleCreationComponent: uploaded file preview and naming', () => {
  let component: any
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL

  beforeEach(() => {
    ;(window as any).env = { azureBucket: 'content-bucket' }
    URL.createObjectURL = jest.fn(() => 'blob:local-1')
    URL.revokeObjectURL = jest.fn()
    component = Object.create(ModuleCreationComponent.prototype)
    Object.assign(component, {
      validityChange: { emit: jest.fn() },
      previewSrc: '',
      previewPackageUrl: '',
      localPreviewUrl: '',
      acceptType: '',
      zipPackageType: 'scorm',
      mimeType: '',
      moduleName: '',
      isOnClickOfResourceTypeEnabled: false,
      resourcePdfForm: new FormGroup({ name: new FormControl('') }),
      router: { navigateByUrl: jest.fn() },
      courseData: { identifier: 'do_course' },
      content: null,
    })
  })

  afterEach(() => {
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  })

  describe('resourceFileKind', () => {
    it.each([
      ['.pdf', 'scorm', 'pdf'],
      ['.mp3', 'scorm', 'audio'],
      ['.mp4, .m4v', 'scorm', 'video'],
      ['.zip', 'html', 'html'],
      ['.zip', 'scorm', 'scorm'],
      ['', 'scorm', null],
    ])('accept %p with package %p is %p', (acceptType, zipPackageType, kind) => {
      component.acceptType = acceptType
      component.zipPackageType = zipPackageType
      expect(component.resourceFileKind).toBe(kind)
    })
  })

  describe('showSavedFilePreview', () => {
    it('previews a saved PDF and a saved audio file from their URL', () => {
      const url = 'https://s3.example.com/content-bucket/content/do_1/artifact/notes.pdf'
      component.showSavedFilePreview({ mimeType: 'application/pdf', artifactUrl: url })
      expect(component.previewSrc).toBe(url)

      const audio = 'https://s3.example.com/content-bucket/content/do_2/artifact/talk.mp3'
      component.showSavedFilePreview({ mimeType: 'audio/mpeg', artifactUrl: audio })
      expect(component.previewSrc).toBe(audio)
      expect(component.previewPackageUrl).toBe('')
    })

    it('frames a saved HTML or SCORM package through the content proxy', () => {
      component.showSavedFilePreview({
        mimeType: 'application/vnd.ekstep.html-archive',
        artifactUrl: 'https://s3.example.com/content-bucket/content/do_3/artifact/pack.zip',
        streamingUrl: 'https://s3.example.com/content-bucket/content/html/do_3-snapshot',
        entryPoint: '/index.html',
      })
      expect(component.previewPackageUrl).toBe('/apis/proxies/v8/getContents/content/html/do_3-snapshot/index.html')
      expect(component.previewSrc).toBe('')
    })

    it('shows nothing for a resource without a file, or a package not yet unzipped', () => {
      component.previewSrc = 'old'
      component.showSavedFilePreview({ mimeType: 'application/pdf' })
      expect(component.previewSrc).toBe('')
      component.showSavedFilePreview({ mimeType: 'application/vnd.ekstep.html-archive', artifactUrl: 'x.zip' })
      expect(component.previewPackageUrl).toBe('')
      component.showSavedFilePreview(null)
      expect(component.previewSrc).toBe('')
    })
  })

  describe('showPickedFilePreview and clearFilePreview', () => {
    it('shows a picked PDF at once from a local URL, and releases it when cleared', () => {
      component.mimeType = 'application/pdf'
      component.showPickedFilePreview(new File(['x'], 'a.pdf'))
      expect(component.previewSrc).toBe('blob:local-1')

      component.clearFilePreview()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-1')
      expect(component.previewSrc).toBe('')
      expect(component.previewPackageUrl).toBe('')
    })

    it('makes no local URL for a video or a zip, which preview after the upload', () => {
      component.mimeType = 'video/mp4'
      component.showPickedFilePreview(new File(['x'], 'a.mp4'))
      component.mimeType = 'application/vnd.ekstep.html-archive'
      component.showPickedFilePreview(new File(['x'], 'a.zip'))
      expect(URL.createObjectURL).not.toHaveBeenCalled()
      expect(component.previewSrc).toBe('')
    })

    it('releases the previous local URL before showing the next file', () => {
      component.mimeType = 'audio/mpeg'
      component.showPickedFilePreview(new File(['x'], 'a.mp3'))
      component.showPickedFilePreview(new File(['y'], 'b.mp3'))
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-1')
    })
  })

  describe('nameResourceFromFile', () => {
    it('names a new resource (add-resource form) after its file', () => {
      component.isOnClickOfResourceTypeEnabled = true
      component.nameResourceFromFile('Hand_washing-steps.pdf')
      expect(component.resourcePdfForm.value.name).toBe('Hand washing steps')
      expect(component.resourcePdfForm.get('name').dirty).toBe(true)
    })

    it('replaces the placeholder name of an open resource', () => {
      component.moduleName = 'Resource'
      component.nameResourceFromFile('week_2.mp4')
      expect(component.moduleName).toBe('week 2')
    })

    it('keeps a name the author typed, in either form', () => {
      component.moduleName = 'PDF'
      component.nameResourceFromFile('week_2.pdf')
      expect(component.moduleName).toBe('PDF')

      component.isOnClickOfResourceTypeEnabled = true
      component.resourcePdfForm.get('name').setValue('Safety rules')
      component.nameResourceFromFile('week_2.pdf')
      expect(component.resourcePdfForm.value.name).toBe('Safety rules')
    })

    it('changes only the form on screen', () => {
      component.isOnClickOfResourceTypeEnabled = true
      component.nameResourceFromFile('notes.pdf')
      expect(component.moduleName).toBe('')
    })
  })

  describe('opening a package in the course player', () => {
    it('is offered only for an uploaded, saved resource', () => {
      expect(component.canOpenFileInPlayer).toBe(false)
      component.previewPackageUrl = '/apis/proxies/v8/getContents/content/html/do_3-snapshot/index.html'
      component.content = { identifier: 'do_3', mimeType: 'application/vnd.ekstep.html-archive', contentType: 'Resource' }
      expect(component.canOpenFileInPlayer).toBe(true)
    })

    it('opens the html player for the resource inside its course', () => {
      component.previewPackageUrl = '/apis/proxies/v8/getContents/content/html/do_3-snapshot/index.html'
      component.content = { identifier: 'do_3', mimeType: 'application/vnd.ekstep.html-archive', contentType: 'Resource' }
      component.openFileInPlayer()
      expect(component.router.navigateByUrl).toHaveBeenCalledWith('/author/viewer/html/do_3?collectionId=do_course&collectionType=Course')
    })

    it('does nothing when the package is not uploaded yet', () => {
      component.content = { identifier: 'do_3', mimeType: 'application/vnd.ekstep.html-archive', contentType: 'Resource' }
      component.openFileInPlayer()
      expect(component.router.navigateByUrl).not.toHaveBeenCalled()
    })
  })

  describe('template', () => {
    const html = readFileSync(join(__dirname, 'module-creation.component.html'), 'utf8')

    it('uses the shared uploaded-file card in both resource panels, with the video player inside it', () => {
      expect(html.match(/<ws-auth-resource-file-preview/g)).toHaveLength(2)
      expect(html).toContain('#videoPlayer\n')
      expect(html).toContain('#videoPlayer2\n')
      expect(html.match(/\(remove\)="deleteUploadedFile\(\)"/g)).toHaveLength(2)
    })

    it('has no old file row or detached re-upload button left', () => {
      expect(html).not.toContain('mc-uploaded-row')
      expect(html).not.toContain('re-upload-btn')
    })

    it('shows assessments and quizzes as one Questions card in both panels, with the same actions as before', () => {
      expect(html.match(/<section class="qa-card"/g)).toHaveLength(2)
      expect(html).toContain('(click)="editAssessmentRes(content)"')
      expect(html).toContain('(click)="addAssessment()"')
      expect(html).toContain("{{ isAddOrEdit ? 'Edit questions' : 'Add questions' }}")
      expect(html.match(/\[\(ngModel\)\]="content.isCorrectAnswerPopUp"/g)).toHaveLength(2)
    })

    it('keeps the answer popup label the learner portal means: View Answers on the result, after submitting', () => {
      // eagle-fusion assesment-modal canShowViewAnswers(): false hides "View Answers" on the result screen.
      expect(html.match(/<span>Show Correct Answer Popup<\/span>/g)).toHaveLength(2)
      expect(html).not.toContain('after each question')
    })

    it('no longer warns to save first, because opening the builder saves the name and the setting', () => {
      expect(html).not.toContain('assessmentWarningTpl')
      expect(html).not.toContain('before clicking on add Questions')
    })

    it('shows the name error only after the field is touched or a save is tried', () => {
      expect(html.replace(/\s+/g, ' ')).toContain(
        "resourceLinkForm.get('name').hasError('required') && (resourceLinkForm.get('name').touched || resourceLinkForm.get('name').dirty)",
      )
    })

    it('labels every hours, minutes and seconds box with its unit, without bare colons', () => {
      expect(html).not.toContain('colon-block')
      expect(html.match(/class="time-unit"/g)).toHaveLength(12)
      expect(html).not.toMatch(/Duration:<\/span><br/)
    })
  })
})
