import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core'
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser'

/** The uploadable resource formats the Course Builder previews. */
export type ResourceFileKind = 'pdf' | 'audio' | 'video' | 'html' | 'scorm'

const KIND_LABEL: Record<ResourceFileKind, string> = {
  pdf: 'PDF document',
  audio: 'Audio (MP3)',
  video: 'Video (MP4)',
  html: 'HTML package',
  scorm: 'SCORM package',
}

/** HTML packages are only framed from the portal's own content proxy, never from an arbitrary URL. */
const PACKAGE_PROXY_PREFIX = '/apis/proxies/v8/getContents/'

/**
 * The uploaded file of a resource, the same card for every format: what the file is, a preview
 * of it, and the action to remove it. Video projects its own player (the builder reads its
 * length and places in-video quizzes on it); every other format is previewed here.
 */
@Component({
  selector: 'ws-auth-resource-file-preview',
  templateUrl: './resource-file-preview.component.html',
  styleUrls: ['./resource-file-preview.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class ResourceFilePreviewComponent {
  private readonly sanitizer = inject(DomSanitizer)

  readonly kind = input.required<ResourceFileKind>()
  readonly fileName = input('')
  /** A playable URL for PDF and audio: the uploaded file, or the picked file while it uploads. */
  readonly src = input('')
  /** The HTML package's entry page, through the content proxy. */
  readonly packageUrl = input('')
  /** True when the resource is saved and can be opened in the course player. */
  readonly canOpenInPlayer = input(false)

  readonly remove = output<void>()
  readonly openInPlayer = output<void>()

  readonly label = computed(() => KIND_LABEL[this.kind()])

  /** The PDF that could not be shown; a new file clears it. */
  private readonly failedSrc = signal('')
  readonly pdfFailed = computed(() => !!this.src() && this.failedSrc() === this.src())

  onPdfFailed(): void {
    this.failedSrc.set(this.src())
  }

  /** The package page as a trusted frame URL, only when it comes from the content proxy. */
  readonly framedPackage = computed<SafeResourceUrl | null>(() => {
    const url = this.packageUrl()
    return url && url.startsWith(PACKAGE_PROXY_PREFIX) ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null
  })
}
