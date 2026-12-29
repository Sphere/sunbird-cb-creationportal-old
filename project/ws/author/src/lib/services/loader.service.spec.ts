import {
  BOOT_LABEL_KEY,
  DEFAULT_LOADER_LABEL,
  LOADER_TIMING,
  LoaderService,
  PROCESSING_DETAIL,
  PROCESSING_LABEL,
  UPLOADING_LABEL,
  formatBytes,
} from './loader.service'

describe('LoaderService', () => {
  let service: LoaderService

  beforeEach(() => (service = new LoaderService()))

  it('is created', () => {
    expect(service).toBeTruthy()
  })

  it('starts with changeLoad emitting false', () => {
    expect(service.changeLoad.value).toBe(false)
  })

  it('emits the new value when changeLoad is pushed', () => {
    const seen: boolean[] = []
    service.changeLoad.subscribe(v => seen.push(v))
    service.changeLoad.next(true)
    expect(seen).toEqual([false, true])
  })

  it('currentState starts false and reflects changeLoadState', () => {
    const seen: boolean[] = []
    service.currentState.subscribe(v => seen.push(v))
    service.changeLoadState(true)
    service.changeLoadState(false)
    expect(seen).toEqual([false, true, false])
  })

  describe('progress steps', () => {
    const steps = [
      { id: 'a', label: 'First' },
      { id: 'b', label: 'Second' },
    ]

    it('has no steps to start with', () => {
      expect(service.progress.value).toBeNull()
    })

    it('starts with every step waiting and turns the loader on', () => {
      service.startProgress('Working', steps, 'Detail')
      expect(service.progress.value).toEqual({
        title: 'Working',
        detail: 'Detail',
        steps: [
          { id: 'a', label: 'First', state: 'pending' },
          { id: 'b', label: 'Second', state: 'pending' },
        ],
      })
      expect(service.changeLoad.value).toBe(true)
    })

    it('does not emit the loader again when it is already on', () => {
      service.changeLoad.next(true)
      const seen: boolean[] = []
      service.changeLoad.subscribe(v => seen.push(v))
      service.startProgress('Working', steps)
      expect(seen).toEqual([true])
    })

    it('adds steps learnt later, skipping ids already listed', () => {
      service.startProgress('Working', steps)
      service.addSteps([
        { id: 'b', label: 'Second again' },
        { id: 'c', label: 'Third' },
      ])
      expect(service.progress.value!.steps.map(step => `${step.id}:${step.label}:${step.state}`)).toEqual([
        'a:First:pending',
        'b:Second:pending',
        'c:Third:pending',
      ])
    })

    it('does not emit when every added step is already listed', () => {
      service.startProgress('Working', steps)
      const before = service.progress.value
      service.addSteps([{ id: 'a', label: 'First' }])
      expect(service.progress.value).toBe(before)
    })

    it('ignores added steps and step changes when no steps are shown', () => {
      service.addSteps(steps)
      service.setStep('a', 'done')
      expect(service.progress.value).toBeNull()
    })

    it('sets one step, optionally relabelled, leaving the others alone', () => {
      service.startProgress('Working', steps)
      service.setStep('a', 'done')
      service.setStep('b', 'failed', 'Second (failed)')
      expect(service.progress.value!.steps).toEqual([
        { id: 'a', label: 'First', state: 'done' },
        { id: 'b', label: 'Second (failed)', state: 'failed' },
      ])
    })

    it('ignores an unknown step id', () => {
      service.startProgress('Working', steps)
      const before = service.progress.value
      service.setStep('zz', 'done')
      expect(service.progress.value).toBe(before)
    })

    it('marks the running step failed, and leaves the others alone', () => {
      service.startProgress('Working', steps)
      service.setStep('a', 'done')
      service.setStep('b', 'active')
      service.failActiveStep()
      expect(service.progress.value!.steps.map(step => step.state)).toEqual(['done', 'failed'])
    })

    it('changes nothing when no step is running or no steps are shown', () => {
      service.failActiveStep()
      expect(service.progress.value).toBeNull()
      service.startProgress('Working', steps)
      const before = service.progress.value
      service.failActiveStep()
      expect(service.progress.value).toBe(before)
    })

    it('drops the steps on endProgress but leaves the loader on', () => {
      service.startProgress('Working', steps)
      service.endProgress()
      expect(service.progress.value).toBeNull()
      expect(service.changeLoad.value).toBe(true)
    })

    it('clears the steps whenever the loader is turned off, so they never show on the next plain load', () => {
      service.startProgress('Working', steps)
      service.changeLoad.next(false)
      expect(service.progress.value).toBeNull()
      service.changeLoad.next(true)
      expect(service.progress.value).toBeNull()
    })
  })

  describe('the overlay (view)', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    const view = () => service.view.value

    it('has no overlay while nothing is loading', () => {
      expect(view()).toBeNull()
    })

    it('mounts the overlay at once, to block clicks, but draws the card only after a short wait', () => {
      service.changeLoad.next(true)
      expect(view()).toEqual({ visible: false, phase: 'working', label: DEFAULT_LOADER_LABEL, progress: null, slow: false })
      jest.advanceTimersByTime(LOADER_TIMING.showDelay - 1)
      expect(view()!.visible).toBe(false)
      jest.advanceTimersByTime(1)
      expect(view()!.visible).toBe(true)
    })

    it('never draws a card for a call that ends quickly', () => {
      const drawn: boolean[] = []
      service.view.subscribe(v => v && drawn.push(v.visible))
      service.changeLoad.next(true)
      jest.advanceTimersByTime(100)
      service.changeLoad.next(false)
      expect(view()).toBeNull()
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      expect(view()).toBeNull()
      expect(drawn).not.toContain(true)
    })

    it('keeps a drawn card up for its minimum time, then fades it out', () => {
      service.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay + 100)
      service.changeLoad.next(false)
      expect(view()!.phase).toBe('ending')
      jest.advanceTimersByTime(LOADER_TIMING.minVisible - 100 - 1)
      expect(view()!.phase).toBe('ending')
      jest.advanceTimersByTime(1)
      expect(view()!.phase).toBe('leaving')
      jest.advanceTimersByTime(LOADER_TIMING.leave)
      expect(view()).toBeNull()
    })

    it('fades out at once when the card has already been up long enough', () => {
      service.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay + LOADER_TIMING.minVisible)
      service.changeLoad.next(false)
      expect(view()!.phase).toBe('leaving')
    })

    it('lets a call that starts while the card is closing take it over, without closing it', () => {
      service.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay + LOADER_TIMING.minVisible)
      service.changeLoad.next(false)
      service.setLabel('Saving the course')
      service.changeLoad.next(true)
      expect(view()).toEqual(expect.objectContaining({ visible: true, phase: 'working', label: 'Saving the course' }))
      jest.advanceTimersByTime(LOADER_TIMING.leave + LOADER_TIMING.minVisible)
      expect(view()!.phase).toBe('working')
    })

    it('ignores the loader being turned on again while it is already on', () => {
      service.changeLoad.next(true)
      const before = view()
      service.changeLoad.next(true)
      expect(view()).toBe(before)
    })

    it('ignores the loader being turned off when it is already off', () => {
      service.changeLoad.next(false)
      expect(view()).toBeNull()
    })

    it('says what the call is doing, and forgets it when the call ends', () => {
      service.setLabel('Saving the course')
      service.changeLoad.next(true)
      expect(view()!.label).toBe('Saving the course')
      service.setLabel('Sending for review')
      expect(view()!.label).toBe('Sending for review')
      service.changeLoad.next(false)
      expect(service.label.value).toBeNull()
      service.changeLoad.next(true)
      expect(view()!.label).toBe(DEFAULT_LOADER_LABEL)
    })

    it('adds "still working" when a call runs long, and drops it for the next call', () => {
      service.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.slowAfter - 1)
      expect(view()!.slow).toBe(false)
      jest.advanceTimersByTime(1)
      expect(view()!.slow).toBe(true)
      service.changeLoad.next(false)
      service.changeLoad.next(true)
      expect(view()!.slow).toBe(false)
    })

    it('does not mark a call slow once it has ended', () => {
      service.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      service.changeLoad.next(false)
      jest.advanceTimersByTime(LOADER_TIMING.slowAfter)
      expect(view()).toBeNull()
    })

    it('draws a step list at once, even when it starts on a loader still waiting to be drawn', () => {
      service.changeLoad.next(true)
      service.startProgress('Working', [{ id: 'a', label: 'First' }])
      expect(view()!.visible).toBe(true)
      expect(view()!.progress!.title).toBe('Working')
    })

    it('draws a step list started from nothing at once', () => {
      service.startProgress('Working', [{ id: 'a', label: 'First' }])
      expect(view()).toEqual(expect.objectContaining({ visible: true, phase: 'working' }))
    })

    it('shows a tick when every step finished, then fades out', () => {
      service.startProgress('Working', [
        { id: 'a', label: 'First' },
        { id: 'b', label: 'Second' },
      ])
      service.setStep('a', 'done')
      service.setStep('b', 'done')
      service.changeLoad.next(false)
      expect(view()!.phase).toBe('done')
      expect(view()!.progress!.steps.every(step => step.state === 'done')).toBe(true)
      jest.advanceTimersByTime(LOADER_TIMING.doneHold)
      expect(view()!.phase).toBe('leaving')
      jest.advanceTimersByTime(LOADER_TIMING.leave)
      expect(view()).toBeNull()
    })

    it('shows no tick when a step failed or never finished, but keeps the steps on screen while it closes', () => {
      service.startProgress('Working', [
        { id: 'a', label: 'First' },
        { id: 'b', label: 'Second' },
      ])
      service.setStep('a', 'done')
      service.setStep('b', 'failed')
      service.changeLoad.next(false)
      expect(view()!.phase).toBe('ending')
      expect(view()!.progress!.steps[1].state).toBe('failed')
      expect(service.progress.value).toBeNull()
    })

    it('goes back to the compact card when the steps end while the loader stays on', () => {
      service.startProgress('Working', [{ id: 'a', label: 'First' }])
      service.endProgress()
      expect(view()).toEqual(expect.objectContaining({ visible: true, progress: null }))
    })
  })

  describe('handing the last step to the next page (handOff)', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    const steps = [
      { id: 'save', label: 'Saving' },
      { id: 'open', label: 'Opening the editor' },
    ]
    const stateOf = (id: string) => service.view.value!.progress!.steps.find(step => step.id === id)!.state

    it('starts the step, and ticks it when the loader turns off, so the card ends on "done"', () => {
      service.startProgress('Creating', steps)
      service.setStep('save', 'done')
      service.handOff('open')
      expect(service.progress.value!.steps[1].state).toBe('active')
      service.changeLoad.next(false)
      expect(service.view.value!.phase).toBe('done')
      expect(stateOf('open')).toBe('done')
      jest.advanceTimersByTime(LOADER_TIMING.doneHold)
      expect(service.view.value!.phase).toBe('leaving')
    })

    it('keeps the step card up the whole time: no swap to the bare "Please wait..." card', () => {
      service.startProgress('Creating', steps)
      service.handOff('open')
      expect(service.view.value!.progress).not.toBeNull()
      service.changeLoad.next(true)
      expect(service.view.value!.progress).not.toBeNull()
    })

    it('respects a step marked failed before the loader turns off', () => {
      service.startProgress('Creating', steps)
      service.setStep('save', 'done')
      service.handOff('open')
      service.setStep('open', 'failed')
      service.changeLoad.next(false)
      expect(service.view.value!.phase).toBe('ending')
      expect(stateOf('open')).toBe('failed')
    })

    it('is forgotten by the next startProgress and once used', () => {
      service.startProgress('Creating', steps)
      service.handOff('open')
      service.startProgress('Again', steps)
      service.setStep('save', 'done')
      service.setStep('open', 'active')
      service.changeLoad.next(false)
      expect(service.view.value!.phase).toBe('ending')

      jest.advanceTimersByTime(LOADER_TIMING.minVisible + LOADER_TIMING.doneHold + 1000)
      service.startProgress('Third', steps)
      service.setStep('save', 'done')
      service.setStep('open', 'active')
      service.changeLoad.next(false)
      expect(service.view.value!.phase).toBe('ending')
    })
  })

  describe('leaving for a full page load (reloadTo)', () => {
    afterEach(() => {
      sessionStorage.clear()
      jest.restoreAllMocks()
    })

    it('leaves the step to the startup screen with the same words and opens the page under <base>', () => {
      const away = jest.spyOn(service, 'navigateAway').mockImplementation(() => undefined)
      jest.spyOn(Date, 'now').mockReturnValue(1234)
      service.reloadTo('/author/editor/do_1/collection', 'Opening the updated self assessment')
      expect(JSON.parse(sessionStorage.getItem(BOOT_LABEL_KEY)!)).toEqual({ label: 'Opening the updated self assessment', at: 1234 })
      expect(away).toHaveBeenCalledWith(new URL('author/editor/do_1/collection', document.baseURI).href)
    })

    it('still navigates when storage is unavailable', () => {
      const away = jest.spyOn(service, 'navigateAway').mockImplementation(() => undefined)
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError')
      })
      expect(() => service.reloadTo('/author/editor/do_1/collection', 'Opening')).not.toThrow()
      expect(away).toHaveBeenCalledTimes(1)
    })

    it('does not turn the loader off before leaving', () => {
      jest.spyOn(service, 'navigateAway').mockImplementation(() => undefined)
      service.changeLoad.next(true)
      service.reloadTo('/author/x', 'Opening')
      expect(service.changeLoad.value).toBe(true)
    })
  })

  describe('holding the loader for a job (hold)', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    const steps = [{ id: 'a', label: 'First' }]

    it('turns the loader on, and keeps the card when something else turns it off', () => {
      const release = service.hold()
      expect(service.changeLoad.value).toBe(true)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      service.changeLoad.next(false)
      expect(service.view.value).toEqual(expect.objectContaining({ visible: true, phase: 'working' }))
      release()
      expect(service.view.value!.phase).not.toBe('working')
    })

    it('keeps the steps a stray "off" would have cleared, and ends on them when released', () => {
      service.startProgress('Adding', steps)
      const release = service.hold()
      service.setStep('a', 'active')
      service.changeLoad.next(false)
      expect(service.progress.value!.steps[0].state).toBe('active')
      service.setStep('a', 'done')
      release()
      expect(service.view.value!.phase).toBe('done')
      expect(service.progress.value).toBeNull()
    })

    it('ends when the job is released even if nothing else turned it off', () => {
      const release = service.hold()
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      release()
      expect(service.changeLoad.value).toBe(false)
      expect(service.view.value!.phase).not.toBe('working')
    })

    it('waits for the last of several holds', () => {
      const first = service.hold()
      const second = service.hold()
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      first()
      expect(service.view.value!.phase).toBe('working')
      second()
      expect(service.view.value!.phase).not.toBe('working')
    })

    it('ignores a second release', () => {
      const first = service.hold()
      first()
      const second = service.hold()
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      first()
      expect(service.view.value!.phase).toBe('working')
      second()
    })

    it('lets go of a hold never released, so the overlay cannot stay up for good', () => {
      service.hold()
      jest.advanceTimersByTime(LOADER_TIMING.holdLimit)
      expect(service.changeLoad.value).toBe(false)
      jest.advanceTimersByTime(LOADER_TIMING.leave + LOADER_TIMING.minVisible)
      expect(service.view.value).toBeNull()
    })

    it('leaves the loader working normally once released', () => {
      service.hold()()
      jest.advanceTimersByTime(LOADER_TIMING.minVisible + LOADER_TIMING.leave)
      service.changeLoad.next(true)
      service.changeLoad.next(false)
      expect(service.view.value).toBeNull()
    })
  })

  describe('showing how much of a file is sent (uploadProgress)', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('shows the share sent at once, under the uploading label', () => {
      service.changeLoad.next(true)
      service.uploadProgress(42.7)
      expect(service.view.value).toEqual(expect.objectContaining({ visible: true, percent: 42, slow: false }))
      expect(service.label.value).toBe(UPLOADING_LABEL)
    })

    it('keeps the share between 0 and 99 while bytes are moving', () => {
      service.changeLoad.next(true)
      service.uploadProgress(-5)
      expect(service.view.value!.percent).toBe(0)
      service.uploadProgress(Number.NaN)
      expect(service.view.value!.percent).toBe(0)
      service.uploadProgress(99.9)
      expect(service.view.value!.percent).toBe(99)
    })

    it('says the file is being processed once it is all sent, and drops the bar', () => {
      service.changeLoad.next(true)
      service.uploadProgress(60)
      service.uploadProgress(100)
      expect(service.view.value!.percent).toBeUndefined()
      expect(service.label.value).toBe(PROCESSING_LABEL)
      service.uploadProgress(250)
      expect(service.view.value!.percent).toBeUndefined()
    })

    it('does not call an upload slow while bytes are moving', () => {
      service.changeLoad.next(true)
      service.uploadProgress(10)
      jest.advanceTimersByTime(LOADER_TIMING.slowAfter + 1)
      expect(service.view.value!.slow).toBe(false)
    })

    it('starts the slow count again once the file is all sent', () => {
      service.changeLoad.next(true)
      service.uploadProgress(10)
      jest.advanceTimersByTime(LOADER_TIMING.slowAfter - 1)
      service.uploadProgress(100)
      jest.advanceTimersByTime(LOADER_TIMING.slowAfter - 1)
      expect(service.view.value!.slow).toBe(false)
      jest.advanceTimersByTime(2)
      expect(service.view.value!.slow).toBe(true)
    })

    it('names the file and how much of it is sent', () => {
      service.changeLoad.next(true)
      service.uploadProgress(25, { loaded: 512 * 1024, total: 2 * 1024 * 1024, name: 'notes.pdf' })
      expect(service.view.value).toEqual(expect.objectContaining({ file: 'notes.pdf', detail: '512 KB of 2 MB' }))
    })

    it('leaves out the size when the browser does not know it', () => {
      service.changeLoad.next(true)
      service.uploadProgress(25, { loaded: 100, name: 'notes.pdf' })
      expect(service.view.value!.detail).toBeUndefined()
      expect(service.view.value!.file).toBe('notes.pdf')
    })

    it('says what the server is doing once the file is all sent', () => {
      service.changeLoad.next(true)
      service.uploadProgress(100, { loaded: 10, total: 10, name: 'clip.mp4' })
      expect(service.view.value).toEqual(expect.objectContaining({ file: undefined, detail: PROCESSING_DETAIL }))
    })

    it("keeps the caller's own uploading words", () => {
      service.setLabel('Uploading the image')
      service.changeLoad.next(true)
      service.uploadProgress(30)
      expect(service.label.value).toBe('Uploading the image')
    })

    it('replaces words that do not say a file is going', () => {
      service.setLabel('Preparing the upload')
      service.changeLoad.next(true)
      service.uploadProgress(30)
      expect(service.label.value).toBe(UPLOADING_LABEL)
    })

    it('does nothing when the loader is off', () => {
      service.uploadProgress(50)
      expect(service.view.value?.percent).toBeUndefined()
    })

    it('clears the share when the next call starts', () => {
      service.changeLoad.next(true)
      service.uploadProgress(50)
      service.changeLoad.next(false)
      jest.advanceTimersByTime(LOADER_TIMING.leave + LOADER_TIMING.minVisible + 1000)
      service.changeLoad.next(true)
      expect(service.view.value!.percent).toBeUndefined()
    })

    it('drops the upload line when the same card moves on to the save', () => {
      service.changeLoad.next(true)
      service.uploadProgress(40, { loaded: 4, total: 10, name: 'notes.pdf' })
      service.uploadProgress(100, { loaded: 10, total: 10, name: 'notes.pdf' })
      service.setLabel('Saving the course')
      expect(service.view.value).toEqual(
        expect.objectContaining({ label: 'Saving the course', percent: undefined, file: undefined, detail: undefined }),
      )
    })

    it('keeps the upload line while the label stays the same', () => {
      service.changeLoad.next(true)
      service.uploadProgress(100, { loaded: 10, total: 10, name: 'notes.pdf' })
      service.setLabel(PROCESSING_LABEL)
      expect(service.view.value!.detail).toBe(PROCESSING_DETAIL)
    })
  })

  describe('formatBytes', () => {
    it.each([
      [0, '1 KB'],
      [500, '1 KB'],
      [200 * 1024, '200 KB'],
      [1024 * 1024, '1 MB'],
      [12.44 * 1024 * 1024, '12.4 MB'],
      [150 * 1024 * 1024, '150 MB'],
      [1.25 * 1024 * 1024 * 1024, '1.3 GB'],
    ])('%s bytes reads %s', (bytes, text) => {
      expect(formatBytes(bytes)).toBe(text)
    })

    it('says nothing for a value that is not a size', () => {
      expect(formatBytes(-1)).toBe('')
      expect(formatBytes(Number.NaN)).toBe('')
    })
  })
})
