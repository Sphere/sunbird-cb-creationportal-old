import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { ResourceFileKind, ResourceFilePreviewComponent } from './resource-file-preview.component'

@Component({
  standalone: false,
  template: `
    <ws-auth-resource-file-preview
      [kind]="kind()"
      [fileName]="fileName()"
      [src]="src()"
      [packageUrl]="packageUrl()"
      [canOpenInPlayer]="canOpen()"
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
})
