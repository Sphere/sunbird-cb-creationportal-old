import { readFileSync } from 'fs'
import { join } from 'path'
import { OverviewComponent } from './overview.component'

/**
 * The start card of a quiz or assessment. Difficulty cannot be set anywhere in the builder, so it
 * shows only for content that has one; the pass mark shows when the question file sets one; a
 * level with no questions says so instead of offering Start.
 */
describe('OverviewComponent (quiz start card)', () => {
  const make = (values: Partial<OverviewComponent> = {}): OverviewComponent => Object.assign(new OverviewComponent(), values)

  it('names the button after what it starts', () => {
    expect(make({ isAssessment: true }).startLabel).toBe('Start Assessment')
    expect(make({ isAssessment: false }).startLabel).toBe('Start Quiz')
  })

  it('shows a pass mark only when one is set', () => {
    expect(make({ passPercentage: 60 }).passMark).toBe(60)
    expect(make({ passPercentage: 0 }).passMark).toBeNull()
    expect(make({ passPercentage: undefined }).passMark).toBeNull()
    expect(make({ passPercentage: null }).passMark).toBeNull()
  })

  it('emits start', () => {
    const c = make()
    const emit = jest.spyOn(c.userSelection, 'emit')
    c.overviewed('start')
    expect(emit).toHaveBeenCalledWith('start')
  })

  describe('template', () => {
    const html = readFileSync(join(__dirname, 'overview.component.html'), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+/g, ' ')
    const scss = readFileSync(join(__dirname, 'overview.component.scss'), 'utf8')

    it('shows Difficulty only when the content has one, never as a dash', () => {
      expect(html).toContain('@if (complexityLevel)')
      expect(html).not.toContain("complexityLevel || '—'")
    })

    it('shows Duration only when there is one', () => {
      expect(html).toContain('@if (duration || timeLimit)')
    })

    it('shows the pass mark when it is set', () => {
      expect(html).toContain('@if (passMark !== null)')
      expect(html).toContain('{{ passMark }}%')
    })

    it('offers Start only when there are questions', () => {
      expect(html).toContain('@if (noOfQuestions)')
      // The stats row is skipped too, so the card does not say "Questions 0" above the message.
      expect(html).toMatch(/@if \(noOfQuestions\) \{ <div class="quiz-stats-row">/)
      expect(html).toContain('No questions have been added yet.')
      expect(html).toContain('type="button" class="quiz-start-btn"')
    })

    it('centres the card in the player box', () => {
      expect(scss).toMatch(/:host \{[^}]*flex: 1 1 auto;/)
      expect(scss).toMatch(/\.quiz-overview \{[^}]*align-items: center;[^}]*justify-content: center;/)
    })

    // The pass chip used to render outside the card: its icon name is not in the icon font
    // shipped here, so it drew as text, and the wrapping flex row let the chip overflow.
    it('keeps every chip inside the card', () => {
      expect(html).not.toContain('task_alt')
      expect(scss).toMatch(/\.quiz-stats-row \{[^}]*display: grid;[^}]*grid-template-columns: repeat\(auto-fit, minmax\(140px, 1fr\)\);/)
      expect(scss).toMatch(/\.quiz-stat-chip \{[^}]*min-width: 0;/)
      expect(scss).toMatch(/\.quiz-stat-icon \{[^}]*overflow: hidden;/)
    })
  })
})
