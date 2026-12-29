import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/**
 * The one small "busy" ring of the app, used wherever a wait happens in place:
 * inside a button that is saving, beside a list that is loading more, in a dialog
 * fetching its options. The full-screen "Please wait" card and the step card turn
 * the same ring, so every wait looks like one system.
 *
 * Which indicator to use:
 * - content of a page or section is loading      -> `<ws-skeleton>` shimmer;
 * - a blocking action (save, create, delete)     -> LoaderService card;
 * - a long multi-step job                        -> LoaderService.startProgress;
 * - a small wait inside a control or list        -> `<ws-spinner>`.
 *
 * ```html
 * <button [disabled]="saving">
 *   @if (saving) { <ws-spinner size="18" /> }
 *   Save
 * </button>
 * <ws-spinner size="40" label="Loading results" />
 * ```
 *
 * It takes the text colour (currentColor), so it is white on a filled button and
 * the theme blue elsewhere. With a label it announces itself (role="status");
 * without one it is decoration and hidden from screen readers.
 */
@Component({
  standalone: false,
  selector: 'ws-spinner',
  template: `
    <svg class="ws-spinner__svg" viewBox="0 0 24 24" [attr.width]="px()" [attr.height]="px()" aria-hidden="true" focusable="false">
      <circle class="ws-spinner__track" cx="12" cy="12" r="9.5" fill="none" [attr.stroke-width]="stroke()" />
      <circle class="ws-spinner__arc" cx="12" cy="12" r="9.5" fill="none" [attr.stroke-width]="stroke()" stroke-linecap="round" />
    </svg>
    @if (label()) {
      <span class="ws-spinner__sr">{{ label() }}</span>
    }
  `,
  styleUrls: ['./spinner.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ws-spinner',
    '[attr.role]': "label() ? 'status' : null",
    '[attr.aria-hidden]': "label() ? null : 'true'",
    '[style.width.px]': 'px()',
    '[style.height.px]': 'px()',
  },
})
export class SpinnerComponent {
  /** Diameter in px (a number or numeric string). Defaults to 20. */
  readonly size = input<number | string>(20)
  /** What is loading, for screen readers. Leave empty when the text beside it says it. */
  readonly label = input<string>('')

  readonly px = computed(() => {
    const value = Number(this.size())
    return Number.isFinite(value) && value > 0 ? value : 20
  })

  /** Thicker line on a small ring so it stays visible; thinner on a large one. */
  readonly stroke = computed(() => {
    const px = this.px()
    if (px <= 20) {
      return 3
    }
    return px >= 40 ? 2 : 2.5
  })
}
