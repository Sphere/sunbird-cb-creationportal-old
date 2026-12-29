import { readFileSync } from 'fs'
import { join } from 'path'

describe('UploadAudioComponent template', () => {
  const html = readFileSync(join(__dirname, 'upload-audio.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('sits on the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog ua-dialog"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__body"')
    expect(html).not.toMatch(/mat-(raised|stroked|flat)-button/)
    expect(html).not.toContain('mat-icon-button')
  })

  it('has a labelled close button', () => {
    expect(html).toContain('class="ws-dialog__close" mat-dialog-close aria-label="Close dialog"')
  })

  it('keeps the language dropdown bound and required', () => {
    expect(html).toContain('class="ws-input ws-dropdown" [(ngModel)]="uploadedAudio.srclang" required')
    expect(html).toContain('@for (lang of allLanguages; track lang.srclang)')
  })

  it('keeps the file picker, its click and keyboard routes and the upload handler', () => {
    expect(html).toContain('(click)="fileInput.click()"')
    expect(html).toContain('(keydown)="isActivationKey($event) && fileInput.click()"')
    expect(html).toContain('(change)="onDrop($event.target.files[0]); fileInput.value = null"')
    expect(html).toContain('accept="audio/mp3,audio/*;capture=microphone"')
    expect(html).toContain('[class.is-uploading]="isUploading"')
  })
})
