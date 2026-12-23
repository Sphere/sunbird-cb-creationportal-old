import { readFileSync } from 'fs'
import { join } from 'path'

import { AppTocDialogIntroVideoComponent } from './app-toc-dialog-intro-video.component'

describe('AppTocDialogIntroVideoComponent', () => {
  const html = readFileSync(join(__dirname, 'app-toc-dialog-intro-video.component.html'), 'utf8').replace(/\s+/g, ' ')
  const scss = readFileSync(join(__dirname, 'app-toc-dialog-intro-video.component.scss'), 'utf8').replace(/\/\/.*$/gm, '')

  it('plays the video through the widget resolver inside the shared shell', () => {
    expect(html).toContain('class="ws-dialog intro-video"')
    expect(html).toContain('[wsResolverWidget]="introVideoRenderConfig"')
  })

  it('has a labelled close button that closes the dialog', () => {
    expect(html).toMatch(
      /<button type="button" class="ws-dialog__close intro-video__close" \(click\)="closeDialog\(\)" aria-label="Close">/,
    )
    expect(html).toContain('aria-hidden="true"')
  })

  it('no longer pulls the player out of the dialog with the pre-MDC negative margin', () => {
    expect(scss).not.toContain('margin: -24px')
    expect(scss).not.toContain('!important')
  })

  it('builds an autoplaying video config from the url and closes on request', () => {
    const dialogRef = { close: jest.fn() }
    const c = new AppTocDialogIntroVideoComponent('https://x/intro.mp4', dialogRef as any)
    c.ngOnInit()
    expect(c.introVideoRenderConfig?.widgetData).toEqual({ url: 'https://x/intro.mp4', autoplay: true })
    c.closeDialog()
    expect(dialogRef.close).toHaveBeenCalled()
  })
})
