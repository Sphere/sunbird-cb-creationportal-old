import { readFileSync } from 'fs'
import { join } from 'path'
import { of, throwError } from 'rxjs'
import { AssessmentDetailComponent, clearAssessmentDetailCache } from './assessment-detail.component'

/**
 * A quiz / assessment row in the contents list. It reads the row's question file and shows its
 * minutes, questions and pass mark, or why it cannot: no questions yet, or the file failed.
 * A level of a self assessment with no questions used to show blank circles and "0% Required".
 */
describe('AssessmentDetailComponent', () => {
  let http: { get: jest.Mock }

  const build = (content: unknown): AssessmentDetailComponent => {
    http = { get: jest.fn() }
    const component = new AssessmentDetailComponent(http as never)
    component.content = content
    return component
  }

  beforeEach(() => clearAssessmentDetailCache())

  it('starts out loading', () => {
    expect(build({ artifactUrl: 'https://cdn/a.json' }).state).toBe('loading')
  })

  it('shows the numbers from the question file', async () => {
    const c = build({ artifactUrl: 'https://cdn/quiz.json' })
    http.get.mockReturnValue(of({ timeLimit: 1800, passPercentage: 60, isAssessment: true, questions: [{}, {}] }))
    await c.load()
    expect(http.get).toHaveBeenCalledWith('https://cdn/quiz.json')
    expect(c.state).toBe('ready')
    expect(c.minutes).toBe(30)
    expect(c.questionCount).toBe(2)
    expect(c.passPercentage).toBe(60)
  })

  it('says there are no questions when the resource has no question file', async () => {
    const c = build({ name: 'Level 2' })
    await c.load()
    expect(http.get).not.toHaveBeenCalled()
    expect(c.state).toBe('empty')
  })

  it('says there are no questions when the file has none', async () => {
    const c = build({ artifactUrl: 'https://cdn/empty.json' })
    http.get.mockReturnValue(of({ timeLimit: 600, questions: [] }))
    await c.load()
    expect(c.state).toBe('empty')
  })

  it('reports a failed read, and Retry reads the file again', async () => {
    const c = build({ artifactUrl: 'https://cdn/broken.json' })
    http.get.mockReturnValueOnce(throwError(() => new Error('404')))
    await c.load()
    expect(c.state).toBe('error')

    http.get.mockReturnValueOnce(of({ timeLimit: 60, questions: [{}] }))
    const event = { preventDefault: jest.fn(), stopPropagation: jest.fn() } as unknown as Event
    c.retry(event)
    await Promise.resolve()
    await Promise.resolve()
    expect(event.preventDefault).toHaveBeenCalled()
    expect(http.get).toHaveBeenCalledTimes(2)
    expect(c.state).toBe('ready')
  })

  it('reads each question file once across rows and re-renders', async () => {
    const first = build({ artifactUrl: 'https://cdn/shared.json' })
    const get = jest.fn().mockReturnValue(of({ timeLimit: 60, questions: [{}] }))
    http.get = get
    await first.load()
    const second = new AssessmentDetailComponent({ get } as never)
    second.content = { artifactUrl: 'https://cdn/shared.json' }
    await second.load()
    expect(get).toHaveBeenCalledTimes(1)
    expect(second.state).toBe('ready')
  })

  it('never invents a pass mark or minutes', async () => {
    const c = build({ artifactUrl: 'https://cdn/no-pass.json' })
    http.get.mockReturnValue(of({ questions: [{}] }))
    await c.load()
    expect(c.passPercentage).toBeNull()
    expect(c.minutes).toBeNull()
  })

  it('falls back to the resource duration for minutes', async () => {
    const c = build({ artifactUrl: 'https://cdn/d.json', duration: 900 })
    http.get.mockReturnValue(of({ questions: [{}] }))
    await c.load()
    expect(c.minutes).toBe(15)
  })

  it('ngOnInit starts the read', () => {
    const c = build({ name: 'x' })
    const load = jest.spyOn(c, 'load').mockResolvedValue()
    c.ngOnInit()
    expect(load).toHaveBeenCalled()
  })

  describe('template', () => {
    const html = readFileSync(join(__dirname, 'assessment-detail.component.html'), 'utf8').replace(/\s+/g, ' ')

    it('has a view for every state', () => {
      expect(html).toContain("@case ('ready')")
      expect(html).toContain('No questions added yet')
      expect(html).toContain('Could not load the question details.')
      expect(html).toContain('(click)="retry($event)"')
      expect(html).toContain('aria-busy="true"')
    })

    it('shows the pass mark only when one is set, never a made-up 0%', () => {
      expect(html).toContain('@if (passPercentage !== null)')
      expect(html).not.toContain(": '0'")
    })
  })
})
