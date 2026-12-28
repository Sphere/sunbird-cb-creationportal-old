import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * Every top bar draws the app logo with the one global class, .ws-header-logo, so the header
 * looks the same on the dashboard, the course editor, the player and the public pages. Each bar
 * used to carry its own copy (48px or 52px tall, washed out by brightness(3), squeezed in the
 * player), and they drifted apart.
 */
const root = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(root, path), 'utf8')

const bars: Array<[string, string]> = [
  ['src/app/component/app-nav-bar/app-nav-bar.component.html', 'src/app/component/app-nav-bar/app-nav-bar.component.scss'],
  [
    'src/app/component/app-public-nav-bar/app-public-nav-bar.component.html',
    'src/app/component/app-public-nav-bar/app-public-nav-bar.component.scss',
  ],
  [
    'project/ws/author/src/lib/routing/modules/editor/routing/modules/collection/components/course-header/course-header.component.html',
    'project/ws/author/src/lib/routing/modules/editor/routing/modules/collection/components/course-header/course-header.component.scss',
  ],
  [
    'project/ws/viewer/src/lib/components/viewer-top-bar/viewer-top-bar.component.html',
    'project/ws/viewer/src/lib/components/viewer-top-bar/viewer-top-bar.component.scss',
  ],
]

describe('header logo', () => {
  it.each(bars)('%s uses the shared logo class and no local copy of it', (html, scss) => {
    expect(read(html)).toContain('class="ws-header-logo"')
    expect(read(scss)).not.toMatch(/^\.(app-logo|logo-style) \{/m)
  })

  it('is defined once, 52px tall, white and at its own proportions', () => {
    const css = read('src/styles/_ws-header.scss')
    expect(css).toMatch(
      /\.ws-header-logo \{[\s\S]*?height: 52px;[\s\S]*?max-width: none;[\s\S]*?object-fit: contain;[\s\S]*?filter: brightness\(0\) invert\(1\);/,
    )
    expect(read('src/styles/styles.scss')).toContain("@import 'ws-header';")
  })

  it('sits in bars of the same height', () => {
    expect(read(bars[0][1])).toMatch(/\.custom \{\s*height: 80px;/)
    expect(read(bars[2][1])).toMatch(/\.custom \{\s*height: 80px;/)
    expect(read(bars[3][1])).toMatch(/\.viewer-navbar \{[\s\S]*?height: 80px;/)
  })
})
