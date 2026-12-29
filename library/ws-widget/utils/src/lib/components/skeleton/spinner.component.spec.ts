import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'

import { SkeletonModule } from './skeleton.module'

@Component({
  standalone: false,
  template: `<ws-spinner [size]="size()" [label]="label()" />`,
})
class HostComponent {
  readonly size = signal<number | string>(20)
  readonly label = signal('')
}

describe('SpinnerComponent (ws-spinner)', () => {
  const render = (size: number | string = 20, label = '') => {
    TestBed.configureTestingModule({ imports: [SkeletonModule], declarations: [HostComponent] })
    const fixture = TestBed.createComponent(HostComponent)
    fixture.componentInstance.size.set(size)
    fixture.componentInstance.label.set(label)
    fixture.detectChanges()
    const host = fixture.nativeElement.querySelector('ws-spinner') as HTMLElement
    return { fixture, host }
  }

  it('draws a track and a moving arc in an svg of the given size', () => {
    const { host } = render(32)
    const svg = host.querySelector('svg') as SVGElement
    expect(svg.getAttribute('width')).toBe('32')
    expect(svg.getAttribute('height')).toBe('32')
    expect(host.querySelector('.ws-spinner__track')).toBeTruthy()
    expect(host.querySelector('.ws-spinner__arc')).toBeTruthy()
    expect(host.style.width).toBe('32px')
    expect(host.style.height).toBe('32px')
  })

  it('accepts the size as a string attribute', () => {
    const { host } = render('18')
    expect(host.querySelector('svg')!.getAttribute('width')).toBe('18')
  })

  it.each([0, -4, 'abc'])('falls back to 20px for an unusable size (%p)', size => {
    const { host } = render(size)
    expect(host.querySelector('svg')!.getAttribute('width')).toBe('20')
  })

  it('uses a thicker line on small rings and a thinner one on large rings', () => {
    expect(render(16).host.querySelector('.ws-spinner__arc')!.getAttribute('stroke-width')).toBe('3')
    TestBed.resetTestingModule()
    expect(render(32).host.querySelector('.ws-spinner__arc')!.getAttribute('stroke-width')).toBe('2.5')
    TestBed.resetTestingModule()
    expect(render(40).host.querySelector('.ws-spinner__arc')!.getAttribute('stroke-width')).toBe('2')
  })

  it('is decoration, hidden from screen readers, when it has no label', () => {
    const { host } = render()
    expect(host.getAttribute('aria-hidden')).toBe('true')
    expect(host.getAttribute('role')).toBeNull()
    expect(host.querySelector('.ws-spinner__sr')).toBeNull()
  })

  it('announces what is loading when given a label', () => {
    const { host } = render(40, 'Loading results')
    expect(host.getAttribute('role')).toBe('status')
    expect(host.getAttribute('aria-hidden')).toBeNull()
    expect(host.querySelector('.ws-spinner__sr')!.textContent).toBe('Loading results')
  })

  it('carries the ws-spinner class for styling', () => {
    expect(render().host.classList).toContain('ws-spinner')
  })
})
