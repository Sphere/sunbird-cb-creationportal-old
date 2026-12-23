import { readFileSync } from 'fs'
import { join } from 'path'

// Guards for the TOC overview layout pass: every control stays, the layout
// uses CSS dividers instead of spacer divs, and landmarks are labelled.
const read = (relative: string): string => readFileSync(join(__dirname, relative), 'utf8')

describe('TOC banner template', () => {
  const html = read('app-toc-banner.component.html')
  const scss = read('app-toc-banner.component.scss')

  it('uses CSS dividers, not vertical-line spacer divs', () => {
    expect(html).not.toContain('vertical-line')
    expect(scss).not.toContain('.vertical-line')
    expect(scss).toContain('&:not(:empty) ~ .separate:not(:empty)')
  })

  it('shows activity and comment counts inline on their buttons', () => {
    expect(html).toContain('class="action-count"')
    expect(html).toContain('{{ historyList.length }}')
    expect(html).toContain('{{ commentsList.length }}')
    expect(html).not.toContain('action-badge')
  })

  it('keeps the top action bar and shows the lower status lines only where it is hidden', () => {
    expect(html).toContain('*ngIf="!allowExternalContentReviewer" class="toc-action-bar"')
    expect(html).toContain('@if (allowExternalContentReviewer)')
  })

  it('labels the back buttons', () => {
    expect(html).toContain("'Back to the self assessment editor' : 'Back to the course editor'")
    expect(html).toContain('aria-label="Back to My Content"')
  })

  it('drops trailing colons from metadata labels', () => {
    expect(html).not.toMatch(/>\s*(Duration|Reviewer|Publisher|Author|Source|Keywords|Audience):\s*</)
  })

  it('moves the hero background out of an inline style', () => {
    expect(html).toContain('class="toc-hero"')
    expect(scss).toContain('.toc-hero')
  })
})

describe('TOC home template', () => {
  const html = read('../app-toc-home/app-toc-home.component.html')

  it('uses one labelled main landmark', () => {
    expect(html).toContain('<main class="toc-body"')
    expect(html).not.toContain('role="main"')
  })

  it('labels both banner landmarks', () => {
    expect(html).toContain('aria-label="Content summary"')
    expect(html).toContain('aria-label="Learner preview summary"')
  })

  it('keeps tabs at their natural width', () => {
    expect(html.replace(/\s+/g, ' ')).toContain('mat-tab-nav-bar mat-stretch-tabs="false"')
    expect(html).toContain('aria-label="Content sections"')
  })

  it('tells Material which tab is active and links the tabs to their panel', () => {
    expect(html).toContain('[active]="overviewLink.isActive"')
    expect(html).toContain('[active]="certificationLink.isActive"')
    expect(html).toContain('[active]="chaptersLink.isActive"')
    expect(html).toContain('[tabPanel]="tocPanel"')
    expect(html).toContain('<mat-tab-nav-panel #tocPanel')
  })

  it('titles the activity log and comments panels without a colon', () => {
    expect(html).toContain('<h2 class="section-heading">Activity log</h2>')
    expect(html).toContain('<h2 class="section-heading">Comments</h2>')
    expect(html).not.toContain('Activity Log :')
    expect(html).not.toContain('Comments: <span')
  })

  it('shows the activity log as an ordered timeline with an expandable comment', () => {
    expect(html).toContain('<ol class="activity-timeline"')
    expect(html).toContain('[attr.aria-expanded]="!!comment.readComments"')
  })

  it('uses initials instead of a placeholder avatar image', () => {
    expect(html).not.toContain('Ellipse130.svg')
    expect(html).toContain('class="comment-avatar"')
  })

  it('keeps every tab', () => {
    expect(html).toContain("'./overview'")
    expect(html).toContain("'./certification'")
    expect(html).toContain("'./contents'")
  })
})

describe('License card', () => {
  const license = read('../license/license.component.html')
  const overview = read('../app-toc-overview/app-toc-overview.component.html')

  it('is one block shared by the License route and the Overview tab', () => {
    expect(overview).toContain('<ws-app-license />')
    expect(overview).not.toContain('license-section')
  })

  it('keeps the license text and link, and says the link opens a new tab', () => {
    expect(license).toContain('CC BY 4.0')
    expect(license).toContain('href="https://creativecommons.org/licenses/by/4.0/"')
    expect(license).toContain('rel="noopener noreferrer"')
    expect(license).toContain('(opens in a new tab)')
  })
})

describe('Learner preview banner', () => {
  const html = read('../app-learner-banner/app-learner-banner.component.html')

  it('hides the "By" line when there is no source', () => {
    expect(html).toContain('*ngIf="content?.creator && content?.sourceName"')
    expect(html).not.toMatch(/<span i18n>By<\/span>:/)
  })

  it('replaces the made-up rating with "Not rated yet"', () => {
    expect(html).toContain('Not rated yet')
    expect(html).not.toContain('( 5 )')
    expect(html).not.toContain('>N/A<')
  })

  it('uses forward-slash asset paths', () => {
    expect(html).not.toContain('.\\cbp-assets')
  })

  it('keeps every action', () => {
    expect(html).toContain('openDetails(content, tocConfig)')
    expect(html).toContain('openCompetency(content)')
    expect(html).toContain('ws-widget-btn-content-share')
    expect(html).toContain('Certificate')
  })
})
