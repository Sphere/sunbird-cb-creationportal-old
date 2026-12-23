import { readFileSync } from 'fs'
import { join } from 'path'

describe('CertificateUploadDialogComponent template', () => {
  const html = readFileSync(join(__dirname, 'certificate-upload-dialog.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'certificate-upload-dialog.component.scss'), 'utf8')

  it('uses the shared header, body and footer, outside the scrolling body', () => {
    expect(html).toContain('<header class="ws-dialog__header cert-header">')
    expect(html).toContain('<div class="ws-dialog__body upload-main-block">')
    expect(html).toContain('<footer class="ws-dialog__footer cert-block">')
    expect(html).not.toContain('mat-dialog-content')
    expect(html).not.toContain('mat-dialog-actions')
    expect(html).not.toMatch(/mat-(raised|stroked|flat)-button/)
  })

  it('stays square in full screen: no .ws-dialog wrapper', () => {
    expect(html).not.toMatch(/class="ws-dialog[ "]/)
  })

  it('routes every way out through requestClose, hidden while attaching', () => {
    expect(html).toContain('@if (!attaching) { <button type="button" class="ws-dialog__close" aria-label="Close" (click)="requestClose()">')
    expect(html).toContain('class="ws-btn ws-btn--ghost" (click)="requestClose()">Cancel')
  })

  it('keeps Preview and Attach with their conditions and progress', () => {
    expect(html).toContain("@if (svgText && step === 'place')")
    expect(html).toContain('[disabled]="attaching" (click)="goToPreview()"')
    expect(html).toContain('[class.is-attaching]="attaching"')
    expect(html).toContain('[disabled]="!file || attaching" (click)="createTemplate()"')
    expect(html).toContain('<ws-spinner class="attach-spinner" size="18" />')
    expect(html).toContain('Choose or upload a design to continue.')
  })

  it('keeps the course name and artwork spec in the header', () => {
    expect(html).toContain('{{ data?.name }}')
    expect(html).toContain('Artwork: SVG, 1350 &times; 808 px')
  })

  it('keeps the body flows: file input, designs, placer and preview', () => {
    expect(html).toContain('(change)="onFileSelected($event)"')
    expect(html).toContain('(click)="browseTemplates()"')
    expect(html).toContain('(click)="useTemplate(template)"')
    expect(html).toContain('(templateChange)="onTemplateChange($event)"')
    expect(html).toContain('(validityChange)="onValidityChange($event)"')
    expect(html).toContain('(click)="requestChangeDesign()"')
  })

  it('no longer fights the shell body padding with !important', () => {
    expect(scss).not.toMatch(/\.upload-main-block\s*\{[^}]*!important/)
  })
})
