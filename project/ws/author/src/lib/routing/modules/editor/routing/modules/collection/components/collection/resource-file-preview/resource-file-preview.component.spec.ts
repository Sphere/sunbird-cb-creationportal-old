import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { pdfDefaultOptions } from 'ngx-extended-pdf-viewer'
import {
  displayFileName,
  PDF_ASSETS_FOLDER,
  PDF_PREVIEW_HEIGHT,
  ResourceFileKind,
  ResourceFilePreviewComponent,
} from './resource-file-preview.component'

@Component({
  standalone: false,
  template: `
    <ws-auth-resource-file-preview
      [kind]="kind()"
      [fileName]="fileName()"
      [src]="src()"
      [packageUrl]="packageUrl()"
      [canOpenInPlayer]="canOpen()"
      [readOnly]="readOnly()"
      (remove)="removed = removed + 1"
      (openInPlayer)="opened = opened + 1"
    >
      <p class="projected-video">video player</p>
    </ws-auth-resource-file-preview>
  `,
})
class HostComponent {
  kind = signal<ResourceFileKind>('pdf')
  fileName = signal('notes.pdf')
  src = signal('')
  packageUrl = signal('')
  canOpen = signal(false)
  readOnly = signal(false)
  removed = 0
  opened = 0
}

describe('ResourceFilePreviewComponent', () => {
  let fixture: ComponentFixture<HostComponent>
  let host: HostComponent

  const el = (): HTMLElement => fixture.nativeElement
  const preview = (): ResourceFilePreviewComponent =>
    fixture.debugElement.query(By.directive(ResourceFilePreviewComponent)).componentInstance

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HostComponent, ResourceFilePreviewComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents()
    fixture = TestBed.createComponent(HostComponent)
    host = fixture.componentInstance
    fixture.detectChanges()
  })

  it('names the file and its format', () => {
    expect(el().querySelector('.rf__name')!.textContent!.trim()).toBe('notes.pdf')
    expect(el().querySelector('.rf__type')!.textContent!.trim()).toBe('PDF document')
    expect(el().querySelector('.rf__badge')!.classList).toContain('rf__badge--pdf')
  })

  it('asks the builder to remove the file', () => {
    ;(el().querySelector('.rf__remove') as HTMLButtonElement).click()
    expect(host.removed).toBe(1)
  })

  it('tells the author a PDF preview follows the upload', () => {
    expect(el().querySelector('.rf__note')!.textContent).toContain('once the upload finishes')
  })

  it('shows a failure message for a PDF that could not be read, and clears it for a new file', () => {
    host.src.set('blob:a')
    fixture.detectChanges()
    preview().onPdfFailed()
    fixture.detectChanges()
    expect(el().querySelector('.rf__note--error')).not.toBeNull()

    host.src.set('blob:b')
    fixture.detectChanges()
    expect(el().querySelector('.rf__note--error')).toBeNull()
  })

  it('plays audio in place', () => {
    host.kind.set('audio')
    host.src.set('https://cdn.example.com/talk.mp3')
    fixture.detectChanges()
    const audio = el().querySelector('audio') as HTMLAudioElement
    expect(audio.getAttribute('src')).toBe('https://cdn.example.com/talk.mp3')
    expect(audio.hasAttribute('controls')).toBe(true)
  })

  it('shows the builder video player for a video', () => {
    host.kind.set('video')
    fixture.detectChanges()
    expect(el().querySelector('.projected-video')).not.toBeNull()
    expect(el().querySelector('.rf__type')!.textContent!.trim()).toBe('Video (MP4)')
  })

  it('does not project the video player for other formats', () => {
    expect(el().querySelector('.projected-video')).toBeNull()
  })

  describe('HTML package', () => {
    beforeEach(() => {
      host.kind.set('html')
    })

    it('does not frame a proxy path that climbs out of the package folder', () => {
      host.packageUrl.set('/apis/proxies/v8/getContents/../../user/v1/read')
      fixture.detectChanges()
      expect(preview().framedPackage()).toBeNull()
    })

    it('frames only a page served by the content proxy', () => {
      host.packageUrl.set('https://evil.example.com/index.html')
      fixture.detectChanges()
      expect(preview().framedPackage()).toBeNull()
      expect(el().querySelector('.rf__note')!.textContent).toContain('page preview')

      host.packageUrl.set('/apis/proxies/v8/getContents/content/html/do_1-snapshot/index.html')
      fixture.detectChanges()
      expect(preview().framedPackage()).not.toBeNull()
      const link = el().querySelector('.rf__link') as HTMLAnchorElement
      expect(link.getAttribute('href')).toBe('/apis/proxies/v8/getContents/content/html/do_1-snapshot/index.html')
      expect(link.getAttribute('rel')).toBe('noopener')
    })
  })

  describe('SCORM package', () => {
    beforeEach(() => {
      host.kind.set('scorm')
    })

    it('explains it runs only in the course player', () => {
      fixture.detectChanges()
      expect(el().querySelector('.rf__scorm')!.textContent).toContain('needs the course player')
      expect(el().querySelector('.rf__scorm button')).toBeNull()
    })

    it('opens the course player once the package is saved', () => {
      host.canOpen.set(true)
      fixture.detectChanges()
      ;(el().querySelector('.rf__scorm button') as HTMLButtonElement).click()
      expect(host.opened).toBe(1)
    })
  })

  describe('PDF preview', () => {
    const bar = (): HTMLElement => el().querySelector('.rf__pdfbar') as HTMLElement
    const button = (label: string): HTMLButtonElement => bar().querySelector(`[aria-label="${label}"]`) as HTMLButtonElement

    beforeEach(() => {
      host.src.set('blob:notes')
      fixture.detectChanges()
    })

    it('keeps the preview short so the fields below stay in view', () => {
      expect(preview().pdfHeight).toBe(PDF_PREVIEW_HEIGHT)
      expect(parseInt(PDF_PREVIEW_HEIGHT, 10)).toBeLessThanOrEqual(260)
    })

    it('points the viewer at the PDF engine the build ships, as the course player does', () => {
      expect(PDF_ASSETS_FOLDER).toBe('bleeding-edge')
      expect(pdfDefaultOptions.assetsFolder).toBe('bleeding-edge')
    })

    it('shows its own page bar, waiting for the document', () => {
      expect(bar().querySelector('.rf__pages')!.textContent!.trim()).toBe('Loading…')
      expect(button('Previous page').disabled).toBe(true)
      expect(button('Next page').disabled).toBe(true)
      expect(button('Zoom in').disabled).toBe(true)
    })

    it('counts the pages once loaded and pages through them within bounds', () => {
      preview().onPagesLoaded({ pagesCount: 3 })
      fixture.detectChanges()
      expect(bar().querySelector('.rf__pages')!.textContent!.trim()).toBe('Page 1 of 3')
      expect(button('Previous page').disabled).toBe(true)

      button('Next page').click()
      button('Next page').click()
      fixture.detectChanges()
      expect(preview().pdfPage()).toBe(3)
      expect(button('Next page').disabled).toBe(true)

      preview().goToPage(4)
      preview().goToPage(0)
      expect(preview().pdfPage()).toBe(3)
      button('Previous page').click()
      expect(preview().pdfPage()).toBe(2)
    })

    it('ignores a page count it cannot use', () => {
      preview().onPagesLoaded({ pagesCount: 0 })
      expect(preview().pdfPages()).toBe(0)
      preview().goToPage(2)
      expect(preview().pdfPage()).toBe(1)
    })

    it('zooms in steps between 25% and 300%, and back to the whole page', () => {
      preview().onPagesLoaded({ pagesCount: 1 })
      fixture.detectChanges()
      expect(preview().zoomLabel()).toBe('Fit page')
      button('Zoom in').click()
      expect(preview().pdfZoom()).toBe(50)
      expect(preview().zoomLabel()).toBe('50%')
      for (let i = 0; i < 20; i += 1) {
        preview().zoomBy(1)
      }
      expect(preview().pdfZoom()).toBe(300)
      for (let i = 0; i < 20; i += 1) {
        preview().zoomBy(-1)
      }
      expect(preview().pdfZoom()).toBe(25)
      ;(bar().querySelector('.rf__zoom') as HTMLButtonElement).click()
      expect(preview().pdfZoom()).toBe('page-fit')
    })

    it('starts a new file at its first page, with the whole page in view', () => {
      preview().onPagesLoaded({ pagesCount: 5 })
      preview().goToPage(4)
      preview().zoomBy(1)
      host.src.set('blob:other')
      fixture.detectChanges()
      expect(preview().pdfPage()).toBe(1)
      expect(preview().pdfPages()).toBe(0)
      expect(preview().pdfZoom()).toBe('page-fit')
    })
  })

  describe('file name', () => {
    it('shows the name the author uploaded, not the stored one, and keeps the full name as a tooltip', () => {
      const stored = 'do_2147285016198594561568_1797912806383_testbihar14122026822da145certificate21797912805061.pdf'
      host.fileName.set(stored)
      fixture.detectChanges()
      const name = el().querySelector('.rf__name') as HTMLElement
      expect(name.textContent!.trim()).toBe('testbihar14122026822da145certificate2.pdf')
      expect(name.title).toBe(stored)
    })

    it('leaves any other name as it is', () => {
      expect(displayFileName('Week 1 notes.pdf')).toBe('Week 1 notes.pdf')
      expect(displayFileName('do_123_notes.pdf')).toBe('do_123_notes.pdf')
      expect(displayFileName(undefined)).toBe('')
      expect(displayFileName('  do_1_1797912806383_lesson.mp3 ')).toBe('lesson.mp3')
    })
  })

  describe('view only', () => {
    it('offers Remove file to someone who can edit', () => {
      expect(el().querySelector('.rf__remove')).not.toBeNull()
    })

    it('hides Remove file from a reviewer or publisher, and keeps the preview', () => {
      host.readOnly.set(true)
      fixture.detectChanges()
      expect(el().querySelector('.rf__remove')).toBeNull()
      expect(el().querySelector('.rf__name')!.textContent!.trim()).toBe('notes.pdf')
    })
  })
})
