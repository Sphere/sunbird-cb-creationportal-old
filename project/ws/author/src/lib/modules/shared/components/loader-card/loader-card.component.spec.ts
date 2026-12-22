import { NO_ERRORS_SCHEMA } from '@angular/core'
import { TestBed } from '@angular/core/testing'

import { LOADER_TIMING, LoaderService } from '@ws/author/src/lib/services/loader.service'

import { LoaderCardComponent } from './loader-card.component'

/**
 * The markup moved here from the author root component so a dialog can render
 * it too. These pin the parts that matter: the class names the styles hang off,
 * and the accessible labelling -- for the plain loader and for the step list a
 * long operation shows instead.
 */
describe('LoaderCardComponent', () => {
  let loader: LoaderService

  const render = () => {
    TestBed.configureTestingModule({ declarations: [LoaderCardComponent], schemas: [NO_ERRORS_SCHEMA] })
    loader = TestBed.inject(LoaderService)
    const fixture = TestBed.createComponent(LoaderCardComponent)
    fixture.detectChanges()
    return { fixture, el: fixture.nativeElement as HTMLElement }
  }

  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  /** Turn the loader on and let the card be drawn. */
  const load = (view: ReturnType<typeof render>, label?: string) => {
    if (label) {
      loader.setLabel(label)
    }
    loader.changeLoad.next(true)
    jest.advanceTimersByTime(LOADER_TIMING.showDelay)
    view.fixture.detectChanges()
    return view.el
  }

  it('renders nothing while nothing is loading', () => {
    expect(render().el.querySelector('.overlay')).toBeNull()
  })

  describe('the compact card', () => {
    it('blocks clicks at once but draws no card for the first moments of a call', () => {
      const view = render()
      loader.changeLoad.next(true)
      view.fixture.detectChanges()
      const overlay = view.el.querySelector('.overlay') as HTMLElement
      expect(overlay.classList).toContain('overlay--waiting')
      expect(overlay.getAttribute('aria-busy')).toBe('true')
      expect(view.el.querySelector('.loader-card')).toBeNull()
    })

    it('then draws the card: a turning ring and its label, the one moving element', () => {
      const el = load(render())
      const overlay = el.querySelector('.overlay') as HTMLElement
      expect(overlay.classList).not.toContain('overlay--waiting')
      expect(overlay.querySelector('.loader-card__icon ws-spinner')).toBeTruthy()
      expect(overlay.querySelector('.loader-text')!.textContent).toContain('Please wait')
      expect(overlay.querySelector('.loader-card__track')).toBeNull()
      expect(overlay.querySelector('.loader-card__runner')).toBeNull()
      expect(el.querySelector('.progress-card')).toBeNull()
    })

    it('says what the call is doing', () => {
      const el = load(render(), 'Saving the course')
      expect(el.querySelector('.loader-text')!.textContent!.trim()).toBe('Saving the course')
    })

    it('announces itself to assistive technology', () => {
      const overlay = load(render()).querySelector('.overlay') as HTMLElement
      expect(overlay.getAttribute('aria-live')).toBe('polite')
      expect(overlay.getAttribute('aria-label')).toBe('Loading')
      expect(overlay.getAttribute('role')).toBeNull()
    })

    it('says it is still working when the call runs long', () => {
      const view = render()
      load(view)
      expect(view.el.querySelector('.loader-slow')).toBeNull()
      jest.advanceTimersByTime(LOADER_TIMING.slowAfter)
      view.fixture.detectChanges()
      expect(view.el.querySelector('.loader-slow')!.textContent).toContain('Still working')
    })

    it('keeps moving, with no tick (it cannot tell success from failure), and fades out when the call ends', () => {
      const view = render()
      load(view)
      jest.advanceTimersByTime(LOADER_TIMING.minVisible)
      loader.changeLoad.next(false)
      view.fixture.detectChanges()
      expect(view.el.querySelector('.overlay')!.classList).toContain('overlay--leaving')
      expect(view.el.querySelector('.loader-card__icon ws-spinner')).toBeTruthy()
      expect(view.el.querySelector('.loader-card__icon path')).toBeNull()
      jest.advanceTimersByTime(LOADER_TIMING.leave)
      view.fixture.detectChanges()
      expect(view.el.querySelector('.overlay')).toBeNull()
    })

    describe('while a file is sent', () => {
      const sending = (percent: number, sent?: { loaded: number; total?: number; name?: string }) => {
        const view = render()
        load(view)
        loader.uploadProgress(percent, sent)
        view.fixture.detectChanges()
        return view
      }

      it('shows a still upload icon, the percentage and a bar filled to it, instead of the ring', () => {
        const { el } = sending(42, { loaded: 42 * 1024 * 1024, total: 100 * 1024 * 1024, name: 'lesson-1.mp4' })
        expect(el.querySelector('.loader-card--upload')).toBeTruthy()
        expect(el.querySelector('.loader-card__icon ws-spinner')).toBeNull()
        expect(el.querySelector('.loader-card__icon svg')).toBeTruthy()
        expect(el.querySelector('.loader-card__percent')!.textContent).toBe('42%')
        const bar = el.querySelector('.loader-card__track') as HTMLElement
        expect(bar.getAttribute('role')).toBe('progressbar')
        expect(bar.getAttribute('aria-valuenow')).toBe('42')
        expect((el.querySelector('.loader-card__fill') as HTMLElement).style.transform).toBe('scaleX(0.42)')
      })

      it('names the file and how much of it is sent', () => {
        const { el } = sending(42, { loaded: 42 * 1024 * 1024, total: 100 * 1024 * 1024, name: 'lesson-1.mp4' })
        expect(el.querySelector('.loader-card__file')!.textContent).toBe('lesson-1.mp4')
        expect(el.querySelector('.loader-card__file')!.getAttribute('title')).toBe('lesson-1.mp4')
        expect(el.querySelector('.loader-card__sent')!.textContent).toBe('42 MB of 100 MB')
        expect(el.querySelector('.loader-card__detail--split')).toBeTruthy()
      })

      it('shows only the percentage when the size is unknown', () => {
        const { el } = sending(10)
        expect(el.querySelector('.loader-card__detail')).toBeNull()
      })

      it('goes back to the ring and says the upload is finishing once it is all sent', () => {
        const { el, fixture } = sending(60, { loaded: 6, total: 10, name: 'notes.pdf' })
        loader.uploadProgress(100, { loaded: 10, total: 10, name: 'notes.pdf' })
        fixture.detectChanges()
        expect(el.querySelector('.loader-card__icon ws-spinner')).toBeTruthy()
        expect(el.querySelector('.loader-card__track')).toBeNull()
        expect(el.querySelector('.loader-text')!.textContent).toContain('Finishing the upload')
        expect(el.querySelector('.loader-card__sent')!.textContent).toBe('Almost done. Please keep this page open.')
        // Plain words for creators: no file name (it may be an id like do_2134...) and no server talk.
        expect(el.querySelector('.loader-card__file')).toBeNull()
        expect(el.querySelector('.loader-card__detail')!.textContent).not.toMatch(/server|do_/i)
      })
    })
  })

  describe('the step list', () => {
    const start = () => {
      const view = render()
      loader.startProgress(
        'Creating your self assessment',
        [
          { id: 'create', label: 'Creating the self assessment' },
          { id: 'details', label: 'Saving its competency and language' },
          { id: 'level-0', label: 'Level 1 : Basic' },
          { id: 'open', label: 'Opening the editor' },
        ],
        'Immunisation · 1 level',
      )
      view.fixture.detectChanges()
      return view
    }
    const refresh = (view: ReturnType<typeof render>) => {
      view.fixture.detectChanges()
      return view.el
    }

    it('replaces the spinner with the title, detail and every step, all waiting', () => {
      const { el } = start()
      expect(el.querySelector('.loader-card')).toBeNull()
      expect(el.querySelector('.progress-card__title')!.textContent).toBe('Creating your self assessment')
      expect(el.querySelector('.progress-card__detail')!.textContent).toBe('Immunisation · 1 level')
      const steps = Array.from(el.querySelectorAll('.progress-step'))
      expect(steps.map(step => step.querySelector('.progress-step__label')!.textContent)).toEqual([
        'Creating the self assessment',
        'Saving its competency and language',
        'Level 1 : Basic',
        'Opening the editor',
      ])
      expect(steps.every(step => step.getAttribute('data-state') === 'pending')).toBe(true)
      expect(el.querySelector('.progress-card__count')!.textContent).toBe('Step 1 of 4')
      expect(el.querySelector('.progress-card__percent')!.textContent).toBe('0% complete')
    })

    it('turns a ring on the running step only, highlights it and says it to screen readers', () => {
      const view = start()
      loader.setStep('create', 'done')
      loader.setStep('details', 'active')
      const el = refresh(view)
      const steps = Array.from(el.querySelectorAll('.progress-step'))
      expect(steps.map(step => step.getAttribute('data-state'))).toEqual(['done', 'active', 'pending', 'pending'])
      expect(el.querySelectorAll('.progress-step__spinner')).toHaveLength(1)
      expect(steps[1].querySelector('.progress-step__spinner')).toBeTruthy()
      expect(steps[1].getAttribute('aria-current')).toBe('step')
      expect(steps.filter(step => step.hasAttribute('aria-current'))).toHaveLength(1)
      expect(steps[1].querySelector('.progress-step__label')!.getAttribute('title')).toBe('Saving its competency and language')
      expect(el.querySelector('.loader-sr')!.textContent).toBe('Saving its competency and language')
      expect(el.querySelector('.progress-card__count')!.textContent).toBe('Step 2 of 4')
      expect(el.querySelector('.progress-card__percent')!.textContent).toBe('25% complete')
    })

    it('scrolls the list so the running step stays in sight', () => {
      const scroll = jest.fn()
      const original = HTMLElement.prototype.scrollIntoView
      HTMLElement.prototype.scrollIntoView = scroll
      try {
        const view = start()
        loader.setStep('create', 'done')
        loader.setStep('level-0', 'active')
        refresh(view)
        TestBed.tick()

        expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
        const row = scroll.mock.contexts[scroll.mock.contexts.length - 1] as HTMLElement
        expect(row.getAttribute('data-state')).toBe('active')
        expect(row.textContent).toContain('Level 1 : Basic')
      } finally {
        HTMLElement.prototype.scrollIntoView = original
      }
    })

    it('does not scroll when no step is running', () => {
      const scroll = jest.fn()
      const original = HTMLElement.prototype.scrollIntoView
      HTMLElement.prototype.scrollIntoView = scroll
      try {
        refresh(start())
        TestBed.tick()
        expect(scroll).not.toHaveBeenCalled()
      } finally {
        HTMLElement.prototype.scrollIntoView = original
      }
    })

    it('counts a failed step as finished and fills the bar to match', () => {
      const view = start()
      loader.setStep('create', 'done')
      loader.setStep('details', 'done')
      loader.setStep('level-0', 'failed')
      const el = refresh(view)
      expect(el.querySelector('.progress-step[data-state="failed"]')).toBeTruthy()
      expect(el.querySelector('.progress-card__count')!.textContent).toBe('Step 4 of 4')
      const bar = el.querySelector('[role="progressbar"]') as HTMLElement
      expect(bar.getAttribute('aria-valuenow')).toBe('75')
      expect((el.querySelector('.progress-card__fill') as HTMLElement).style.transform).toBe('scaleX(0.75)')
    })

    it('stays on the last step once every step is finished', () => {
      const view = start()
      ;['create', 'details', 'level-0', 'open'].forEach(id => loader.setStep(id, 'done'))
      const el = refresh(view)
      expect(el.querySelector('.progress-card__count')!.textContent).toBe('Step 4 of 4')
      expect(el.querySelector('.progress-card__percent')!.textContent).toBe('100% complete')
    })

    it('is a labelled modal dialog', () => {
      const overlay = start().el.querySelector('.overlay--progress') as HTMLElement
      expect(overlay.getAttribute('role')).toBe('dialog')
      expect(overlay.getAttribute('aria-modal')).toBe('true')
      expect(overlay.getAttribute('aria-label')).toBe('Creating your self assessment')
    })

    it('goes back to the compact card when the steps end while the loader stays on', () => {
      const view = start()
      loader.endProgress()
      const el = refresh(view)
      expect(el.querySelector('.progress-card')).toBeNull()
      expect(el.querySelector('.loader-card')).toBeTruthy()
    })

    it('shows a tick and "Done" when every step finished, with no spinner', () => {
      const view = start()
      ;['create', 'details', 'level-0', 'open'].forEach(id => loader.setStep(id, 'done'))
      loader.changeLoad.next(false)
      const el = refresh(view)
      expect(el.querySelector('.progress-card--done')).toBeTruthy()
      expect(el.querySelector('.progress-card__count')!.textContent).toBe('Done')
      expect(el.querySelector('.loader-sr')!.textContent).toBe('Done')
      expect(el.querySelector('.progress-step__spinner')).toBeNull()
    })

    it('keeps a failed step on screen, with no tick, while the card closes', () => {
      const view = start()
      loader.setStep('create', 'failed')
      loader.changeLoad.next(false)
      const el = refresh(view)
      expect(el.querySelector('.progress-card--done')).toBeNull()
      expect(el.querySelector('.progress-step[data-state="failed"]')).toBeTruthy()
      expect(el.querySelector('.progress-step__spinner')).toBeNull()
    })
  })
})
