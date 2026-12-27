import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core'
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser'
import { pdfDefaultOptions } from 'ngx-extended-pdf-viewer'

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

/** The PDF engine's files: angular.json copies them to /bleeding-edge/, and the course player points here too. */
export const PDF_ASSETS_FOLDER = 'bleeding-edge'

const ZOOM_STEP = 25
const ZOOM_MIN = 25
const ZOOM_MAX = 300
/** Zooming from "Fit page" starts here: a page fitted into the short preview is shown at about a quarter size. */
const FITTED_ZOOM = 25
/** Short enough that the fields below stay in view; the author zooms or opens the player to read. */
export const PDF_PREVIEW_HEIGHT = '240px'

/**
 * The name to show for a stored file. Uploads are stored as `<content id>_<time>_<name><time>.<ext>`
 * ("do_2147…_1797912806383_notes1797912805061.pdf"); that becomes "notes.pdf". Any other name
 * is shown as it is.
 */
export function displayFileName(fileName: string | null | undefined): string {
  const name = (fileName || '').trim()
  const stored = /^do_\d+_\d{10,}_(.+)$/.exec(name)
  if (!stored) {
    return name
  }
  return stored[1].replace(/\d{13}(?=\.[A-Za-z0-9]{1,5}$)/, '') || name
}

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

  constructor() {
    // Without this the viewer looks for its engine under /assets: the bar drew, the pages never did.
    pdfDefaultOptions.assetsFolder = PDF_ASSETS_FOLDER
    // A new file starts at its first page, the whole page in view, and loading.
    effect(() => {
      this.src()
      untracked(() => {
        this.pdfPage.set(1)
        this.pdfPages.set(0)
        this.pdfZoom.set('page-fit')
      })
    })
  }

  readonly kind = input.required<ResourceFileKind>()
  readonly fileName = input('')
  /** A playable URL for PDF and audio: the uploaded file, or the picked file while it uploads. */
  readonly src = input('')
  /** The HTML package's entry page, through the content proxy. */
  readonly packageUrl = input('')
  /** True when the resource is saved and can be opened in the course player. */
  readonly canOpenInPlayer = input(false)
  /** View only (a reviewer or publisher): the file can be previewed but not removed. */
  readonly readOnly = input(false)

  readonly remove = output<void>()
  readonly openInPlayer = output<void>()

  readonly label = computed(() => KIND_LABEL[this.kind()])
  readonly shownName = computed(() => displayFileName(this.fileName()))

  /** The PDF page bar: page n of N, and the zoom (the whole page in view, or a percentage). */
  readonly pdfPage = signal(1)
  readonly pdfPages = signal(0)
  readonly pdfHeight = PDF_PREVIEW_HEIGHT
  readonly pdfZoom = signal<'page-fit' | number>('page-fit')
  readonly zoomLabel = computed(() => {
    const zoom = this.pdfZoom()
    return zoom === 'page-fit' ? 'Fit page' : `${zoom}%`
  })

  onPagesLoaded(event: { pagesCount: number }): void {
    this.pdfPages.set(event && event.pagesCount > 0 ? event.pagesCount : 0)
  }

  goToPage(page: number): void {
    const last = this.pdfPages()
    if (last > 0 && page >= 1 && page <= last) {
      this.pdfPage.set(page)
    }
  }

  zoomBy(step: 1 | -1): void {
    const current = this.pdfZoom()
    const base = current === 'page-fit' ? FITTED_ZOOM : current
    this.pdfZoom.set(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, base + step * ZOOM_STEP)))
  }

  fitPage(): void {
    this.pdfZoom.set('page-fit')
  }

  /** The PDF that could not be shown; a new file clears it. */
  private readonly failedSrc = signal('')
  readonly pdfFailed = computed(() => !!this.src() && this.failedSrc() === this.src())

  onPdfFailed(): void {
    this.failedSrc.set(this.src())
  }

  /**
   * The package page as a trusted frame URL, only when it comes from the content proxy: an
   * iframe needs a trusted URL, and this one is limited to our own origin's package folder
   * (no "..", so it cannot climb out of it).
   */
  readonly framedPackage = computed<SafeResourceUrl | null>(() => {
    const url = this.packageUrl()
    if (!url || !url.startsWith(PACKAGE_PROXY_PREFIX) || url.split(/[/?#]/).includes('..')) {
      return null
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(url) // NOSONAR: same-origin package proxy path only, checked above
  })
}
