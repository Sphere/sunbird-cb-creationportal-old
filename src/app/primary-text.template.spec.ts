import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * .ws-mat-primary-text lost its definition in the Angular migration, and a global
 * "color: white" in My Content took its place, hiding text on white backgrounds across the
 * app (filter chips, the Filters heading, quiz "Answer"/"COL-A" titles, upload instructions,
 * the IPR link). The class is primary blue again; white stays only with text-white.
 */
const root = join(__dirname, '../..')
const read = (relative: string): string => readFileSync(join(root, relative), 'utf8')

describe('ws-mat-primary-text', () => {
  const styles = read('src/styles/styles.scss')
  const myContent = read('project/ws/author/src/lib/routing/modules/my-content/components/my-content/my-content.component.scss')

  it('is defined once, globally, as the primary colour', () => {
    expect(styles).toMatch(/:where\(\.ws-mat-primary-text\) \{\s*color: #1c5d95;/)
  })

  it('stays white where the element also asks for text-white', () => {
    expect(styles).toMatch(/:where\(\.ws-mat-primary-text\.text-white\) \{\s*color: #ffffff;/)
  })

  it('is no longer forced to white from My Content', () => {
    expect(myContent).not.toMatch(/\.ws-mat-primary-text\s*\{\s*color:\s*white/)
  })
})

describe('shared classes defined once instead of leaked from a component', () => {
  const styles = read('src/styles/styles.scss')
  const quiz = 'project/ws/author/src/lib/routing/modules/editor/routing/modules/quiz/components/'

  it('defines ws-mat-primary-background globally, not from edit-meta', () => {
    expect(styles).toContain('.theme-igot.day-mode .ws-mat-primary-background {')
    const editMeta = read('project/ws/author/src/lib/routing/modules/editor/shared/components/edit-meta/edit-meta.component.scss')
    expect(editMeta).not.toContain('.ws-mat-primary-background')
  })

  it.each([
    'multiple-choice-question/multiple-choice-question',
    'match-the-following/match-the-following',
    'fill-ups-editor/fill-ups-editor',
  ])('defines .small-button globally, not from %s', file => {
    expect(styles).toContain('.small-button.mat-mdc-icon-button {')
    expect(read(`${quiz}${file}.component.scss`)).not.toMatch(/^::ng-deep \.small-button/m)
  })

  it('keeps the content card image rule on the card', () => {
    const card = read('project/ws/author/src/lib/routing/modules/my-content/components/content-card/content-card.component.scss')
    expect(card).toContain(':host ::ng-deep .mat-mdc-card-image')
  })
})
