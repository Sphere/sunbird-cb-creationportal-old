import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  inject,
  viewChild,
} from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'

import { LoaderService } from '@ws/author/src/lib/services/loader.service'

/**
 * The application's loading overlay, lifted out of the author root component so
 * a dialog can show it too.
 *
 * The root component's copy is painted in the app shell, which the CDK renders
 * its overlays above; while a dialog is open that made the loader invisible and
 * an action that takes several seconds looked like it had done nothing. Rendered
 * from inside the dialog, it sits in the dialog's own stacking context and is
 * shown regardless.
 *
 * One card in two sizes, drawn from LoaderService.view:
 * - compact: what the call is doing ("Saving the course") over a shimmer bar;
 * - steps: a long operation (startProgress) -- done steps ticked, the running one
 *   turning, the rest waiting, with "Step X of Y" and a progress bar.
 * The overlay blocks clicks from the moment a call starts but is only drawn after a
 * short wait, so quick calls never flash; it stays up long enough not to flicker,
 * shows a tick when every step finished, and fades out.
 *
 * Encapsulation is None so the class names the styles hang off stay global, as
 * they were in the root component.
 */
@Component({
  standalone: false,
  selector: 'ws-auth-loader-card',
  templateUrl: './loader-card.component.html',
  styleUrls: ['./loader-card.component.scss'],
  // tslint:disable-next-line:use-component-view-encapsulation
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoaderCardComponent {
  private readonly loader = inject(LoaderService)

  readonly view = toSignal(this.loader.view, { initialValue: this.loader.view.value })

  readonly progress = computed(() => this.view()?.progress ?? null)

  /** Every step finished and the loader has closed: the card shows a tick. */
  readonly done = computed(() => this.view()?.phase === 'done')

  /** Steps finished (done or failed), for the bar and "Step X of Y". */
  readonly finished = computed(() => (this.progress()?.steps ?? []).filter(step => step.state === 'done' || step.state === 'failed').length)

  readonly total = computed(() => this.progress()?.steps.length ?? 0)

  /** The step being worked on, counted from 1; the last step once all are finished. */
  readonly current = computed(() => {
    const steps = this.progress()?.steps ?? []
    const active = steps.findIndex(step => step.state === 'active')
    if (active >= 0) {
      return active + 1
    }
    return Math.min(this.finished() + 1, steps.length)
  })

  readonly percent = computed(() => (this.total() === 0 ? 0 : Math.round((this.finished() / this.total()) * 100)))

  /** The running step's id, so the list can follow it. */
  readonly activeId = computed(() => this.progress()?.steps.find(step => step.state === 'active')?.id ?? null)

  private readonly stepList = viewChild<ElementRef<HTMLElement>>('stepList')

  constructor() {
    // A long list scrolls inside the card: keep the running step in sight as the job moves on.
    afterRenderEffect(() => {
      const id = this.activeId()
      const list = this.stepList()?.nativeElement
      if (!id || !list) {
        return
      }
      const row = list.querySelector<HTMLElement>('[aria-current="step"]')
      if (row && typeof row.scrollIntoView === 'function') {
        row.scrollIntoView({ block: 'nearest' })
      }
    })
  }

  /** What a screen reader hears: the running step, or that it finished. */
  readonly activeLabel = computed(() => {
    if (this.done()) {
      return 'Done'
    }
    return this.progress()?.steps.find(step => step.state === 'active')?.label ?? ''
  })
}
