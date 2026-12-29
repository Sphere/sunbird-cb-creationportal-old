import { readFileSync } from 'fs'
import { join } from 'path'
import { ViewerTocComponent } from './components/viewer-toc/viewer-toc.component'

/**
 * The player screen (top bar, contents panel, PDF player, Previous / Next): what it must keep
 * doing after the redesign, read from the templates the way the other template guards are.
 */
const read = (path: string): string => readFileSync(join(__dirname, path), 'utf8')
const lib = (path: string): string => read(join('../../../../../library/ws-widget/collection/src/lib', path))
const noComments = (html: string): string => html.replace(/<!--[\s\S]*?-->/g, '')

describe('player screen', () => {
  describe('top bar', () => {
    const html = noComments(read('components/viewer-top-bar/viewer-top-bar.component.html'))
    const scss = read('components/viewer-top-bar/viewer-top-bar.component.scss')

    it('keeps every role action, each calling the same handler as before', () => {
      expect(html).toMatch(/@if \(isCreator\)[\s\S]*?\(click\)="sendForReview\('review'\)"[\s\S]*?Send for review/)
      expect(html).toMatch(/@if \(isReviewer\)[\s\S]*?\(click\)="sendForReview\('review'\)"[\s\S]*?Finish review/)
      expect(html).toMatch(/@if \(isPublisher\)[\s\S]*?\(click\)="sendForReview\('publish'\)"[\s\S]*?Finish publish/)
    })

    it('goes back to the dashboard from a real link, named even when its label is hidden', () => {
      expect(html).toMatch(/<a class="vt-btn vt-btn--ghost" routerLink="\/author\/home" aria-label="Back to Dashboard">/)
      expect(html).not.toMatch(/<span[^>]*routerLink/)
      expect(html).not.toMatch(/<mat-icon[^>]*routerLink/)
    })

    it('names the resource that is open', () => {
      expect(html).toContain('resourceName || screenContent?.name')
      expect(html).toContain('class="vt-name"')
    })

    // One logo style for every top bar, kept globally; the player used a drifted copy (48px,
    // squeezed to 74px wide by the global img max-width).
    it('uses the shared header logo', () => {
      expect(html).toContain('class="ws-header-logo"')
      expect(scss).not.toContain('.logo-style')
    })

    it('is exactly the height the viewer below allows for', () => {
      expect(scss).toMatch(/\.viewer-navbar \{[\s\S]*?height: 80px;/)
      expect(read('viewer.component.scss')).toContain('calc(100vh - 80px)')
      expect(read('viewer.component.scss')).toContain('calc(100vh - 128px)')
    })
  })

  describe('Previous / Next', () => {
    const html = lib('player-navigation-widget/player-navigation-widget.component.html')

    it('are native buttons, disabled when there is nowhere to go', () => {
      expect(html).toMatch(
        /<button type="button" class="nav-item nav-item--prev" \[disabled\]="!prevResourceUrl" \(click\)="navigateToPreResource\(\)">/,
      )
      expect(html).toMatch(
        /<button type="button" class="nav-item nav-item--next" \[disabled\]="!nextResourceUrl" \(click\)="navigateToNextResource\(\)">/,
      )
      expect(html).not.toContain('<a ')
    })

    it('draw their arrows instead of loading image files', () => {
      expect(html).not.toContain('<img')
      expect(html.match(/<svg/g)).toHaveLength(2)
    })
  })

  describe('PDF player', () => {
    const html = lib('player-pdf/player-pdf.component.html')
    const scss = lib('player-pdf/player-pdf.component.scss')

    it('fills the box under its page bar', () => {
      expect(html).toContain('<div class="pdf-viewer-wrap" *ngIf="widgetData?.pdfUrl">')
      expect(scss).toMatch(/:host \{\s*display: block;\s*height: 100%;/)
      expect(scss).toMatch(/\.pdf-viewer-wrap \{[\s\S]*?flex: 1 1 auto;[\s\S]*?min-height: 0;/)
    })
  })

  describe('contents panel', () => {
    const html = noComments(read('components/viewer-toc/viewer-toc.component.html'))

    it('calls a self assessment a self assessment, not a course', () => {
      expect(html).toContain("{{ isSelfAssessment ? 'Self assessment contents' : 'Course contents' }}")
      // A self assessment is made of levels, so the count says levels, not resources.
      expect(html).toContain("isSelfAssessment ? (queue.length === 1 ? 'level' : 'levels')")
    })

    it('heads the list with the course, its size and the open position', () => {
      expect(html).toContain('<header class="toc-head">')
      expect(html).toContain('{{ collection.title }}')
      expect(html).toContain('Viewing {{ currentPosition }} of {{ queue.length }}')
    })

    it('names the type of every resource next to its icon', () => {
      for (const name of ['PDF', 'Audio', 'Video', 'HTML', 'SCORM', 'Link']) {
        expect(html).toContain(`<span class="type-name">${name}</span>`)
      }
    })

    it('keeps the package debug button, the assessment details and the gating lock', () => {
      expect(html).toContain('(click)="showAlert(content)"')
      expect(html).toContain('<ws-app-assessment-detail [content]="content">')
      expect(html).toContain('*ngIf="isGetingEnabled"')
    })

    describe('currentPosition', () => {
      const toc = (resourceId: string | null, ids: string[]): ViewerTocComponent => {
        const c = Object.create(ViewerTocComponent.prototype) as ViewerTocComponent
        c.resourceId = resourceId
        c.queue = ids.map(identifier => ({ identifier }) as unknown as ViewerTocComponent['queue'][number])
        return c
      }

      it('is the 1-based place of the open resource', () => {
        expect(toc('b', ['a', 'b', 'c']).currentPosition).toBe(2)
      })

      it('is 0 when nothing is open or the resource is not in the course', () => {
        expect(toc(null, ['a']).currentPosition).toBe(0)
        expect(toc('z', ['a']).currentPosition).toBe(0)
      })
    })
  })
})
