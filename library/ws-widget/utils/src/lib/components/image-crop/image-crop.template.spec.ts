import { readFileSync } from 'fs'
import { join } from 'path'
import { Subject } from 'rxjs'

import { ImageCropComponent } from './image-crop.component'

describe('ImageCropComponent template', () => {
  const html = readFileSync(join(__dirname, 'image-crop.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('uses the shared dialog shell for every flow', () => {
    expect(html.match(/class="ws-dialog ic-dialog"/g)?.length).toBe(2)
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toMatch(/mat-(flat|stroked|raised)-button/)
    expect(html).not.toContain('<mat-icon')
    expect(html).not.toContain('<mat-slider')
    expect(html).not.toContain('href="#"')
  })

  it('closes from a labelled button in both flows', () => {
    expect(html.match(/class="ws-dialog__close" \(click\)="close\(\)" aria-label="Close"/g)?.length).toBe(2)
  })

  it('shows the size the caller asked for, not a fixed number', () => {
    expect(html).toContain('{{ opWidth }} × {{ opHeight }} px')
    expect(html).toContain('{{ width }} × {{ height }} px')
    expect(html).not.toContain('265 * 150')
  })

  it('keeps the size warning choice', () => {
    expect(html).toContain('(click)="close()" cdkFocusInitial>No</button>')
    expect(html).toContain('(click)="continueToImageCrop()">Yes, continue</button>')
  })

  it('keeps every adjustment, the cropped size and the preview', () => {
    expect(html).toContain('(click)="rotateLeft()"')
    expect(html).toContain('(click)="rotateRight()"')
    expect(html).toContain('(click)="flipHorizontal()"')
    expect(html).toContain('(input)="zoom({ value: +$any($event.target).value })"')
    expect(html).toContain('{{ croppedWidth }} px')
    expect(html).toContain('{{ croppedHeight }} px')
    expect(html).toContain('(error)="changeToDefaultImg($event)"')
  })

  it('asks the cropper for base64, which imageCropped reads', () => {
    expect(html.match(/\[output\]="'base64'"/g)?.length).toBe(2)
  })

  it('only applies once there is a cropped image', () => {
    expect(html).toContain('[disabled]="!cropimageFile" (click)="croppingImage()"')
  })
})

describe('ImageCropComponent zoom fill', () => {
  const build = () =>
    new ImageCropComponent(
      { close: jest.fn(), updateSize: jest.fn() } as any,
      { instanceConfig: { logos: {} } } as any,
      { open: jest.fn() } as any,
      { isXSmall$: new Subject<boolean>() } as any,
      { isRoundCrop: false, width: 265, height: 150 } as any,
    )

  it('is empty at 1x, full at 2.5x and resets with the image', () => {
    const c = build()
    expect(c.zoomFill).toBe('0%')
    c.zoom({ value: 1.75 })
    expect(c.zoomFill).toBe('50%')
    c.zoom({ value: 2.5 })
    expect(c.zoomFill).toBe('100%')
    c.reset()
    expect(c.zoomFill).toBe('0%')
  })
})
