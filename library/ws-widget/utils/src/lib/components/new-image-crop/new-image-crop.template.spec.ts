import { readFileSync } from 'fs'
import { join } from 'path'
import { of } from 'rxjs'

import { NewImageCropComponent } from './new-image-crop.component'

describe('NewImageCropComponent zoom fill', () => {
  const build = () =>
    new NewImageCropComponent(
      { close: jest.fn(), updateSize: jest.fn() } as any,
      { instanceConfig: { logos: {} } } as any,
      { open: jest.fn() } as any,
      { isXSmall$: of(false) } as any,
      { isRoundCrop: false } as any,
    )

  it('is empty at 1x and full at 2.5x', () => {
    const component = build()
    expect(component.zoomFill).toBe('0%')
    component.zoom({ value: 2.5 })
    expect(component.zoomFill).toBe('100%')
  })

  it('follows the zoom in between and resets with the image', () => {
    const component = build()
    component.zoom({ value: 1.75 })
    expect(component.zoomFill).toBe('50%')
    component.reset()
    expect(component.zoomFill).toBe('0%')
  })
})

describe('NewImageCropComponent template', () => {
  const html = readFileSync(join(__dirname, 'new-image-crop.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('uses the shared dialog shell for every flow', () => {
    expect(html.match(/class="ws-dialog nic-dialog/g)?.length).toBe(2)
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).not.toContain('mat-flat-button')
    expect(html).not.toContain('mat-stroked-button')
    expect(html).not.toContain('<mat-icon')
  })

  it('shows the sizes the caller asked for, not fixed numbers', () => {
    expect(html).toContain('{{ opWidth }} × {{ opHeight }} px')
    expect(html).toContain('[style.aspect-ratio]="opWidth && opHeight ? opWidth + \' / \' + opHeight : null"')
    expect(html).not.toContain('760 × 400')
    expect(html).not.toContain('256 × 150')
  })

  it('keeps every adjustment: rotate both ways, flip and zoom', () => {
    expect(html).toContain('(click)="rotateLeft()"')
    expect(html).toContain('(click)="rotateRight()"')
    expect(html).toContain('(click)="flipHorizontal()"')
    expect(html).toContain('(input)="zoom({ value: +$any($event.target).value })"')
  })

  it('only applies once there is a cropped image', () => {
    expect(html).toContain('[disabled]="!cropimageFile" (click)="croppingImage()"')
  })
})
