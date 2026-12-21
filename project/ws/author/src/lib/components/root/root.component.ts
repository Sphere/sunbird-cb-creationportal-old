import { LoaderService } from '@ws/author/src/lib/services/loader.service'

import { ConfigurationsService, SafeContentService } from '@ws-widget/utils'

import { skip } from 'rxjs/operators'

import {
  Component,
  OnInit,
  ViewEncapsulation,
  ChangeDetectorRef,
  HostListener,
  OnDestroy,
  computed,
  DestroyRef,
  inject,
} from '@angular/core'
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop'

import { SafeUrl, DomSanitizer } from '@angular/platform-browser'

import { MatSnackBar } from '@angular/material/snack-bar'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

@Component({
  standalone: false,
  selector: 'ws-auth-root-root',
  templateUrl: './root.component.html',
  styleUrls: ['./root.component.scss'],
  // tslint:disable-next-line:use-component-view-encapsulation
  encapsulation: ViewEncapsulation.None,
})
export class AuthRootComponent implements OnInit, OnDestroy {
  appIcon: SafeUrl | null = null
  isWidthMessageShown = false
  constructor(
    private domSanitizer: DomSanitizer,
    private configSvc: ConfigurationsService,
    private loader: LoaderService,
    private changeDetector: ChangeDetectorRef,
    private snackBar: MatSnackBar,
  ) {}

  /** What the loading overlay draws (LoaderService.view): mounted while a call runs. */
  readonly loaderView = toSignal(this.loader.view, { initialValue: this.loader.view.value })

  /** The overlay is mounted: clicks are blocked, though the card may not be drawn yet. */
  readonly isLoading = computed(() => this.loaderView() !== null)

  /** The page dims only while the card is drawn, so a quick call does not flash the page. */
  readonly dimmed = computed(() => {
    const view = this.loaderView()
    return !!view && view.visible && view.phase !== 'leaving'
  })

  private readonly destroyRef = inject(DestroyRef)

  ngOnInit(): void {
    // Every authoring page relies on this: when a call turns the loader on or off, the whole
    // authoring view is drawn again at once. Some handlers run outside Angular's zone (dialog
    // closes, for one) and only show their result because of it; without it, e.g. "Add
    // Resource" in the course builder did nothing until the mouse moved. The first value is
    // skipped: it is the loader's starting state, and the view is being drawn anyway.
    this.loader.changeLoad.pipe(skip(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.changeDetector.detectChanges())
    // Angular does not await lifecycle hooks; run the async work
    // fire-and-forget, exactly as `async ngOnInit()` already did.
    void this.initialiseAsync()
  }

  private async initialiseAsync(): Promise<void> {
    if (window.innerWidth < 1163 && !this.isWidthMessageShown) {
      this.isWidthMessageShown = true
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.WINDOW_SIZE_ERROR,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    const instanceConfig = await this.configSvc.instanceConfig
    if (instanceConfig) {
      this.appIcon = SafeContentService.trustedResourceUrl(this.domSanitizer, instanceConfig.logos.app)
    }
  }

  ngOnDestroy() {
    this.changeDetector.detach()
  }

  @HostListener('window:resize', ['$event'])
  onResize(event: any) {
    if (event.target.innerWidth < 1163 && !this.isWidthMessageShown) {
      this.isWidthMessageShown = true
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.WINDOW_SIZE_ERROR,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
  }
}
