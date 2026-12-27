import { BehaviorSubject } from 'rxjs'

import { Injectable } from '@angular/core'

export type LoaderStepState = 'pending' | 'active' | 'done' | 'failed'

/** One step of a long operation, as the loading overlay lists it. */
export interface LoaderStep {
  id: string
  label: string
  state: LoaderStepState
}

/** A long operation shown step by step instead of a bare "Please wait". */
export interface LoaderProgress {
  title: string
  /** A second line under the title, e.g. the competency being worked on. */
  detail?: string
  steps: LoaderStep[]
}

/**
 * working: the call is running. ending: it has ended, and the card stays up for its minimum time.
 * done: every step finished; a tick is shown briefly. leaving: fading out.
 */
export type LoaderPhase = 'working' | 'ending' | 'done' | 'leaving'

/**
 * What the loading overlay draws. The overlay is mounted for as long as this is not null and
 * blocks clicks the whole time -- including the short wait before it is drawn -- so nothing can
 * be submitted twice while a call is running.
 */
export interface LoaderView {
  /**
   * False for the first moments of a call: the overlay blocks clicks but draws nothing, so a call
   * that ends quickly never flashes a card. A step list is drawn at once.
   */
  visible: boolean
  phase: LoaderPhase
  /** The compact card's text, e.g. "Saving the course". */
  label: string
  /** The step list, or null for the compact card. */
  progress: LoaderProgress | null
  /** The call has run long; the card says it is still working. */
  slow: boolean
  /**
   * The share of a file sent so far (0-100) while it uploads (uploadProgress): the compact card
   * then shows it on a filling bar. Absent for every other call.
   */
  percent?: number
  /** The file being sent, e.g. "lesson-1.mp4" (uploadProgress). */
  file?: string
  /** How much is sent, e.g. "12.4 MB of 48 MB"; once all is sent, what the server is doing. */
  detail?: string
}

/** What UploadService.upload reports with each progress event. */
export interface UploadSent {
  /** Bytes sent so far. */
  loaded: number
  /** The request's size in bytes, when the browser knows it. */
  total?: number
  /** The file's name as the author picked it. */
  name?: string
}

/** "840 KB", "12.4 MB", "1.2 GB": short, for the upload card. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return ''
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  const units = ['MB', 'GB']
  let value = bytes / (1024 * 1024)
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value >= 100 ? Math.round(value) : Number(value.toFixed(1))} ${units[unit]}`
}

/** What the compact card says while a file is sent, and once it is all sent and the server stores it. */
export const UPLOADING_LABEL = 'Uploading the file'
export const PROCESSING_LABEL = 'Finishing the upload'
/** What the compact card says before the file starts to go, while the resource is saved first. */
export const PREPARING_UPLOAD_LABEL = 'Preparing the upload'
/** The line under "Finishing the upload": plain words, no file name or server talk. */
export const PROCESSING_DETAIL = 'Almost done. Please keep this page open.'

/** While the saved course is read before the send-for-review dialog opens. */
export const OPENING_REVIEW_LABEL = 'Opening the review'

/** The compact card's text when the caller gave none. */
export const DEFAULT_LOADER_LABEL = 'Please wait...'

/**
 * sessionStorage key the startup screen (src/index.html) reads after a full page load started by
 * LoaderService.reloadTo, so it carries on with the same words instead of a bare "Loading".
 * Keep in sync with the inline script in src/index.html.
 */
export const BOOT_LABEL_KEY = 'ws-boot-loader-label'

/** Timings of the overlay, in milliseconds. */
export const LOADER_TIMING = {
  /** A call that ends sooner than this shows no card at all. */
  showDelay: 300,
  /** Once drawn, the card stays at least this long, so it never flickers. */
  minVisible: 500,
  /** How long the "done" state of a finished step list is shown. */
  doneHold: 700,
  /** The fade-out; matches the stylesheet. */
  leave: 160,
  /** After this the card adds "Still working". */
  slowAfter: 15000,
  /** A hold (LoaderService.hold) not released by then is let go, so the overlay can never stay up for good. */
  holdLimit: 180000,
}

@Injectable({ providedIn: 'root' })
export class LoaderService {
  /**
   * On while a call is running. Callers turn it on and off exactly as before; when and how the
   * overlay is drawn is worked out from it here (see `view`).
   */
  changeLoad = new BehaviorSubject<boolean>(false)

  /**
   * The steps of the operation the overlay is showing, or null for the compact card. Turning the
   * loader off clears it, so a forgotten `endProgress` can never show stale steps on the next load.
   */
  readonly progress = new BehaviorSubject<LoaderProgress | null>(null)

  /** What the compact card says. Cleared when the loader turns off. */
  readonly label = new BehaviorSubject<string | null>(null)

  /** What the overlay draws, or null when there is no overlay. */
  readonly view = new BehaviorSubject<LoaderView | null>(null)

  private doubleBack = new BehaviorSubject(false)
  currentState = this.doubleBack.asObservable()

  private showTimer: ReturnType<typeof setTimeout> | null = null
  private slowTimer: ReturnType<typeof setTimeout> | null = null
  private hideTimer: ReturnType<typeof setTimeout> | null = null
  private shownAt = 0
  /** A last step handed to the next page (handOff): it is done when the loader turns off. */
  private handoffStep: string | null = null
  /** Jobs holding the loader on (hold); a "loader off" from anywhere else waits for them. */
  private holds = new Set<symbol>()

  constructor() {
    this.changeLoad.subscribe(on => (on ? this.loadStarted() : this.loadEnded()))
    this.progress.subscribe(progress => this.patchView({ progress }, progress !== null))
    this.label.subscribe(label => this.patchView({ label: label || DEFAULT_LOADER_LABEL }))
  }

  changeLoadState(state: boolean) {
    this.doubleBack.next(state)
  }

  /** Say what the call is doing, e.g. "Saving the course". Call it before turning the loader on. */
  setLabel(label: string): void {
    if (this.label.value !== label) {
      this.label.next(label)
      // A new step of the work: the upload's bar, file and "Almost done" line belong to the upload
      // (uploadProgress sets them again after this). They used to stay under "Saving the course".
      const view = this.view.value
      if (view && (view.percent !== undefined || view.file !== undefined || view.detail !== undefined)) {
        this.patchView({ percent: undefined, file: undefined, detail: undefined })
      }
    }
  }

  /** Show the loader with these steps, all pending. */
  startProgress(title: string, steps: Array<{ id: string; label: string }>, detail?: string): void {
    this.handoffStep = null
    this.progress.next({ title, detail, steps: steps.map(step => ({ ...step, state: 'pending' as const })) })
    if (!this.changeLoad.value) {
      this.changeLoad.next(true)
    }
  }

  /** Add steps learnt along the way (e.g. the levels to rename, known after a read); an id already listed is skipped. */
  addSteps(steps: Array<{ id: string; label: string }>): void {
    const current = this.progress.value
    if (!current) {
      return
    }
    const known = new Set(current.steps.map(step => step.id))
    const added = steps.filter(step => !known.has(step.id)).map(step => ({ ...step, state: 'pending' as const }))
    if (added.length > 0) {
      this.progress.next({ ...current, steps: [...current.steps, ...added] })
    }
  }

  /** Set one step's state (and, optionally, a new label). Other steps are left as they are. */
  setStep(id: string, state: LoaderStepState, label?: string): void {
    const current = this.progress.value
    if (!current || !current.steps.some(step => step.id === id)) {
      return
    }
    this.progress.next({
      ...current,
      steps: current.steps.map(step => (step.id === id ? { ...step, state, label: label ?? step.label } : step)),
    })
  }

  /** Mark the running step(s) failed, e.g. when a call errors part-way through an operation. */
  failActiveStep(): void {
    const current = this.progress.value
    if (current && current.steps.some(step => step.state === 'active')) {
      this.progress.next({
        ...current,
        steps: current.steps.map(step => (step.state === 'active' ? { ...step, state: 'failed' as const } : step)),
      })
    }
  }

  /**
   * Leave for a full page load with the card still up, and have the startup screen of the next
   * page say the same thing (BOOT_LABEL_KEY), so the author sees one wait, not a card, a blank
   * page and a different loader. Resolves `path` (an app route) against the page's <base>.
   */
  reloadTo(path: string, label: string): void {
    try {
      sessionStorage.setItem(BOOT_LABEL_KEY, JSON.stringify({ label, at: Date.now() }))
    } catch {
      // Storage can be unavailable (private mode, quota); the startup screen then says "Loading".
    }
    this.navigateAway(new URL(path.replace(/^\//, ''), document.baseURI).href)
  }

  /** The browser navigation itself, apart so tests can replace it. */
  navigateAway(href: string): void {
    window.location.assign(href)
  }

  /**
   * Start the last step, the one that opens the next page, and count it done when the loader
   * turns off -- whether the caller turns it off after navigating or the page that opens does
   * it first. Either way the card ends on its tick instead of fading with the step still
   * turning. Mark it 'failed' (setStep) before then if the page did not open.
   */
  handOff(id: string): void {
    this.handoffStep = id
    this.setStep(id, 'active')
  }

  /**
   * Keep the loader on until the returned release is called, whatever else turns it off in
   * the meantime. Many components turn the shared loader off when they close or after a fixed
   * time, without knowing whose it is; a job that holds it is not cut short by them, so the
   * card does not vanish while the job is still running. Release in a `finally`. The loader
   * then ends (with its steps' final states) unless another hold is still on. A hold left
   * unreleased is let go after LOADER_TIMING.holdLimit.
   */
  hold(): () => void {
    const token = Symbol('loader-hold')
    this.holds.add(token)
    if (!this.changeLoad.value) {
      this.changeLoad.next(true)
    }
    const limit = setTimeout(() => release(), LOADER_TIMING.holdLimit)
    const release = (): void => {
      clearTimeout(limit)
      if (!this.holds.delete(token) || this.holds.size > 0) {
        return
      }
      // Ended for real now: through changeLoad, so every listener sees it.
      if (this.changeLoad.value) {
        this.changeLoad.next(false)
      } else {
        this.loadEnded()
      }
    }
    return release
  }

  /**
   * Show how much of a file has been sent (0-100) on the compact card. At 100 the file is all
   * sent but the server is still storing it (and unpacking a zip), so the card says so and goes
   * back to its moving bar until the call ends. Call it from UploadService.upload's onProgress.
   */
  uploadProgress(percent: number, sent?: UploadSent): void {
    const value = Math.max(0, Math.min(100, Math.floor(Number.isFinite(percent) ? percent : 0)))
    const file = sent?.name || undefined
    if (value >= 100) {
      if (this.view.value?.percent !== undefined) {
        // Counted afresh from here: the bytes were moving until now.
        this.startSlowTimer()
      }
      this.setLabel(PROCESSING_LABEL)
      this.patchView({ percent: undefined, file: undefined, detail: PROCESSING_DETAIL })
      return
    }
    const total = sent?.total
    const detail = sent && total ? `${formatBytes(sent.loaded)} of ${formatBytes(total)}` : undefined
    if (!this.label.value?.startsWith('Uploading')) {
      // Keep a caller's own words ("Uploading the image"); otherwise say a file is going.
      this.setLabel(UPLOADING_LABEL)
    }
    // A real upload is worth showing at once, and it is not "slow" while bytes are moving.
    this.patchView({ percent: value, slow: false, file, detail }, true)
  }

  /** Drop the steps; the compact card (if the loader is still on) shows again. Turning the loader off is left to the caller, as before. */
  endProgress(): void {
    if (this.progress.value) {
      this.progress.next(null)
    }
  }

  private loadStarted(): void {
    const current = this.view.value
    if (current && current.phase === 'working') {
      return
    }
    this.clearTimer('hide')
    this.startSlowTimer()
    const progress = this.progress.value
    const label = this.label.value || DEFAULT_LOADER_LABEL
    if (current) {
      // A call that starts while the last card is still closing takes it over, so the overlay
      // does not close and open again between two calls made one after the other.
      this.view.next({ ...current, phase: 'working', label, progress, slow: false, percent: undefined, file: undefined, detail: undefined })
      return
    }
    this.view.next({ visible: progress !== null, phase: 'working', label, progress, slow: false })
    if (progress !== null) {
      this.shownAt = Date.now()
    } else {
      this.showTimer = setTimeout(() => this.reveal(), LOADER_TIMING.showDelay)
    }
  }

  private loadEnded(): void {
    if (this.holds.size > 0) {
      // Someone else turned it off while a job holds it: the card stays, as it is.
      return
    }
    this.clearTimer('show')
    this.clearTimer('slow')
    const current = this.view.value
    const finished = this.withHandoffDone(this.progress.value)
    this.handoffStep = null
    if (current && current.phase === 'working') {
      this.takeDown(current, finished)
    }
    // Cleared after the view has stopped following them, so a closing card keeps what it showed.
    if (finished) {
      this.progress.next(null)
    }
    if (this.label.value !== null) {
      this.label.next(null)
    }
  }

  /** The steps with the handed-off step (handOff) ticked, if it is still running. */
  private withHandoffDone(progress: LoaderProgress | null): LoaderProgress | null {
    const id = this.handoffStep
    if (!progress || !id) {
      return progress
    }
    return {
      ...progress,
      steps: progress.steps.map(step => (step.id === id && step.state === 'active' ? { ...step, state: 'done' } : step)),
    }
  }

  /** Close a working card: at once if never drawn, on its tick if every step is done, else after its minimum time. */
  private takeDown(current: LoaderView, finished: LoaderProgress | null): void {
    if (!current.visible) {
      // Ended before it was drawn: there is nothing to take down.
      this.view.next(null)
      return
    }
    if (finished && finished.steps.length > 0 && finished.steps.every(step => step.state === 'done')) {
      this.view.next({ ...current, phase: 'done', progress: finished })
      this.hideTimer = setTimeout(() => this.leave(), LOADER_TIMING.doneHold)
      return
    }
    const wait = LOADER_TIMING.minVisible - (Date.now() - this.shownAt)
    if (wait > 0) {
      this.view.next({ ...current, phase: 'ending' })
      this.hideTimer = setTimeout(() => this.leave(), wait)
    } else {
      this.leave()
    }
  }

  private reveal(): void {
    this.showTimer = null
    const current = this.view.value
    if (current && current.phase === 'working' && !current.visible) {
      this.shownAt = Date.now()
      this.view.next({ ...current, visible: true })
    }
  }

  private leave(): void {
    const current = this.view.value
    if (!current) {
      return
    }
    this.view.next({ ...current, phase: 'leaving' })
    this.hideTimer = setTimeout(() => {
      this.hideTimer = null
      this.view.next(null)
    }, LOADER_TIMING.leave)
  }

  /** Update the overlay while a call is running; `revealNow` draws it at once (a step list). */
  private patchView(change: Partial<LoaderView>, revealNow = false): void {
    const current = this.view.value
    if (!current || current.phase !== 'working') {
      return
    }
    const next: LoaderView = { ...current, ...change }
    if (revealNow && !current.visible) {
      this.clearTimer('show')
      this.shownAt = Date.now()
      next.visible = true
    }
    this.view.next(next)
  }

  /** After LOADER_TIMING.slowAfter the card adds "Still working" -- unless a file is visibly uploading. */
  private startSlowTimer(): void {
    this.clearTimer('slow')
    this.slowTimer = setTimeout(() => {
      if (this.view.value?.percent === undefined) {
        this.patchView({ slow: true })
      }
    }, LOADER_TIMING.slowAfter)
  }

  private clearTimer(which: 'show' | 'slow' | 'hide'): void {
    const key = `${which}Timer` as 'showTimer' | 'slowTimer' | 'hideTimer'
    const timer = this[key]
    if (timer !== null) {
      clearTimeout(timer)
      this[key] = null
    }
  }
}
