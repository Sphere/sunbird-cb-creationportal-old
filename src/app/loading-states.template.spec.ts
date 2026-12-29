/**
 * Guards the one loading system of the app, so a page cannot drift back to its own loader.
 *
 * - content of a page or section loading -> <ws-skeleton> shimmer
 * - a blocking action                    -> the LoaderService "Please wait" card
 * - a long multi-step job                -> the LoaderService step card
 * - a small wait in a control or list    -> <ws-spinner>
 * - a page change                        -> the thin bar at the top (root component)
 *
 * It reads the templates as text (comments stripped), like the other template-contract specs.
 */
import { BOOT_LABEL_KEY } from '@ws/author/src/lib/services/loader.service'

import * as fs from 'fs'
import * as path from 'path'

const ROOT = path.join(__dirname, '..', '..')
const SCAN = ['src', 'project', 'library']

function templates(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
      continue
    }
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      templates(full, out)
    } else if (entry.name.endsWith('.html')) {
      out.push(full)
    }
  }
  return out
}

const live = (file: string): string => fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
const rel = (file: string): string => path.relative(ROOT, file)
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8')

describe('loading states', () => {
  const files = SCAN.flatMap(dir => templates(path.join(ROOT, dir)))

  it('finds the templates it guards', () => {
    expect(files.length).toBeGreaterThan(100)
  })

  it('uses <ws-spinner> instead of the Material spinner', () => {
    const offenders = files.filter(f => /<mat-spinner\b/.test(live(f))).map(rel)
    expect(offenders).toEqual([])
  })

  it('keeps <mat-progress-spinner> only where it shows a real percentage (determinate)', () => {
    const offenders = files
      .filter(f => {
        const tags = live(f).match(/<mat-progress-spinner\b[^>]*>/g) ?? []
        return tags.some(tag => !/mode="determinate"/.test(tag))
      })
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('has no page-level ripple loader left', () => {
    const offenders = files.filter(f => /loader-ripple/.test(live(f))).map(rel)
    expect(offenders).toEqual([])
  })

  describe('page change (app root)', () => {
    const html = read('src/app/component/root/root.component.html').replace(/<!--[\s\S]*?-->/g, '')
    const scss = read('src/app/component/root/root.component.scss')

    it('shows a thin bar over a click shield, not a second card', () => {
      expect(html).toContain('@if (routeChangeInProgress)')
      expect(html).toContain('class="route-progress"')
      expect(html).toContain('class="route-progress__bar"')
      expect(html).not.toContain('route-loader-card')
      expect(html).not.toContain('Please wait')
    })

    it('waits 300ms before drawing the bar, so a quick change shows nothing', () => {
      expect(scss).toMatch(/route-progress-in 0\.2s ease 0\.3s backwards/)
    })

    it('hides the bar while the author "Please wait" card is drawn', () => {
      const card = read('project/ws/author/src/lib/modules/shared/components/loader-card/loader-card.component.scss')
      expect(card).toContain('body:has(.loader-overlay:not(.overlay--waiting)) .route-progress__bar')
    })
  })

  describe('the "Please wait" card', () => {
    const html = read('project/ws/author/src/lib/modules/shared/components/loader-card/loader-card.component.html')

    const scss = read('project/ws/author/src/lib/modules/shared/components/loader-card/loader-card.component.scss')

    it('turns the shared ring as its one moving element: no sliding bar or shimmer beside it', () => {
      expect(html).toContain('<ws-spinner size="24" />')
      expect(html).not.toContain('loader-card__runner')
      expect(html).not.toContain('loader-card__shimmer')
      expect(scss).not.toContain('loader-run')
    })

    it('shows a file upload as a still icon and a bar filling to the share sent', () => {
      expect(html).toContain('[class.loader-card--upload]="state.percent !== undefined"')
      expect(html).toContain('[attr.aria-valuenow]="state.percent"')
      expect(html).toContain('loader-card__file')
    })

    it('dims the page with a see-through slate scrim, never a near-opaque white one', () => {
      const backgrounds = scss.match(/^\s*background: rgba\([^)]*\)/gm) || []
      expect(backgrounds.length).toBeGreaterThan(0)
      for (const background of backgrounds) {
        expect(background).toContain('rgba(15, 23, 42,')
      }
    })

    it('uses the same ring on the running step of the step card', () => {
      expect(html).toContain('<ws-spinner class="progress-step__spinner" size="20" />')
    })
  })

  it('starts the app with the same theme ring, not the black ripple', () => {
    const index = read('src/index.html')
    expect(index).toContain('class="boot-loader"')
    expect(index).toContain('boot-loader__ring')
    expect(index).not.toContain('loader-ripple')
    // One moving element, like the in-app card: no sliding bar beside the ring.
    expect(index).not.toContain('boot-loader__track')
  })

  describe('the startup card carries on a reload started by the in-app card (LoaderService.reloadTo)', () => {
    const index = (): string => read('src/index.html')
    const bootMarkup = (): string => index().match(/<div class="boot-loader"[\s\S]*?<\/div>/)![0]
    const handoffScript = (): string => {
      const html = index()
      const start = html.indexOf('<script>', html.indexOf('class="boot-loader"'))
      return html.slice(start + '<script>'.length, html.indexOf('</script>', start))
    }
    const boot = (): string => {
      document.body.innerHTML = bootMarkup()
      // eslint-disable-next-line no-new-func
      new Function(handoffScript())()
      return document.getElementById('boot-loader-text')!.textContent!
    }
    afterEach(() => {
      sessionStorage.clear()
      document.body.innerHTML = ''
    })

    it('reads the same key LoaderService writes', () => {
      expect(handoffScript()).toContain(`'${BOOT_LABEL_KEY}'`)
    })

    it('says "Loading" on an ordinary start', () => {
      expect(boot()).toBe('Loading')
    })

    it('shows the words the in-app card left, once', () => {
      sessionStorage.setItem(BOOT_LABEL_KEY, JSON.stringify({ label: 'Opening the updated self assessment', at: Date.now() }))
      expect(boot()).toBe('Opening the updated self assessment')
      expect(sessionStorage.getItem(BOOT_LABEL_KEY)).toBeNull()
      expect(boot()).toBe('Loading')
    })

    it('ignores words left more than a minute ago, and anything malformed', () => {
      sessionStorage.setItem(BOOT_LABEL_KEY, JSON.stringify({ label: 'Old', at: Date.now() - 61000 }))
      expect(boot()).toBe('Loading')
      sessionStorage.setItem(BOOT_LABEL_KEY, '{not json')
      expect(boot()).toBe('Loading')
      sessionStorage.setItem(BOOT_LABEL_KEY, JSON.stringify({ label: 42, at: Date.now() }))
      expect(boot()).toBe('Loading')
    })

    it('sets the words as text, never as markup', () => {
      sessionStorage.setItem(BOOT_LABEL_KEY, JSON.stringify({ label: '<img src=x onerror=alert(1)>', at: Date.now() }))
      expect(boot()).toBe('<img src=x onerror=alert(1)>')
      expect(document.querySelector('.boot-loader img')).toBeNull()
    })
  })
})
