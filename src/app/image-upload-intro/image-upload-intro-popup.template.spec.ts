import { readFileSync } from 'fs'
import { join } from 'path'

describe('ImageUploadIntroPopupComponent template', () => {
  const html = readFileSync(join(__dirname, 'image-upload-intro-popup.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'image-upload-intro-popup.component.scss'), 'utf8').replace(/\/\/.*$/gm, '')

  it('uses the shared dialog shell', () => {
    expect(html).toContain('class="ws-dialog iup"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toMatch(/mat-(flat|stroked|raised|icon)-button/)
    expect(html).not.toContain('<mat-icon')
  })

  it('has a labelled close button and an Ok that closes', () => {
    expect(html).toContain('<button type="button" class="ws-dialog__close" mat-dialog-close aria-label="Close">')
    expect(html).toContain('<button type="button" class="ws-btn ws-btn--primary" mat-dialog-close>Ok</button>')
  })

  it('keeps all three steps and the empty state', () => {
    expect(html).toContain('[src]="uploadImageInto.first"')
    expect(html).toContain('[src]="uploadImageInto.second"')
    expect(html).toContain('[src]="uploadImageInto.third"')
    expect(html).toContain('No guide available.')
    expect(html).not.toMatch(/\bi18n\b/)
  })

  it('has no !important left in its styles', () => {
    expect(scss).not.toContain('!important')
  })
})
