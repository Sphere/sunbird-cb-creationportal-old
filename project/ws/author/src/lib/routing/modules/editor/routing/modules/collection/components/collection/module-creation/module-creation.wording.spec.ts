import { readFileSync } from 'fs'
import { join } from 'path'
import { ModuleCreationComponent } from './module-creation.component'

/**
 * A self assessment is built in the same builder as a course. Every label and message it shows
 * must call it a self assessment, not a course.
 */
describe('ModuleCreationComponent wording for a self assessment', () => {
  const make = (isSelfAssessment: boolean, extra: Record<string, unknown> = {}): ModuleCreationComponent =>
    Object.assign(Object.create(ModuleCreationComponent.prototype), { isSelfAssessment, ...extra })

  it('calls the content a self assessment or a course', () => {
    expect(make(true).itemNoun).toBe('self assessment')
    expect(make(false).itemNoun).toBe('course')
  })

  describe('the 2-resource rule before the settings step', () => {
    const run = (isSelfAssessment: boolean): jest.Mock => {
      const snackBar = { open: jest.fn() }
      const component = make(isSelfAssessment, { isSettingsPage: false, snackBar })
      jest.spyOn(component, 'getTotalResourceCount').mockReturnValue(1)
      const setSettingsPage = jest.spyOn(component, 'setSettingsPage').mockImplementation(() => undefined)
      component.ngOnChanges({ triggerNext: { currentValue: true } } as never)
      expect(setSettingsPage).not.toHaveBeenCalled()
      return snackBar.open
    }

    it('names Self Assessment Settings for a self assessment', () => {
      expect(run(true).mock.calls[0][0]).toBe('Please add at least 2 resources before proceeding to Self Assessment Settings.')
    })

    it('still names Course Settings for a course', () => {
      expect(run(false).mock.calls[0][0]).toBe('Please add at least 2 resources before proceeding to Course Settings.')
    })
  })

  describe('messages in the code', () => {
    const ts = readFileSync(join(__dirname, 'module-creation.component.ts'), 'utf8')
    // Plain-string messages that say "the course" or "This course" would show on a self assessment.
    const fixedCourseMessage =
      /(setLabel|snackBar\.open)\('[^']*\b(the|This) course\b|(courseStep|title|detail|label): '[^']*\b(the|The|This) course\b/

    it('has no fixed "the course" progress or result message left', () => {
      expect(ts).not.toMatch(fixedCourseMessage)
    })

    it('words review, publish and send-back messages from itemNoun', () => {
      for (const message of [
        'Sending the ${this.itemNoun} for review',
        'Publishing the ${this.itemNoun}',
        'Moving the ${this.itemNoun} back to draft',
        'Marking the ${this.itemNoun} as reviewed',
        'The ${this.itemNoun} is back in Draft',
        'This ${this.itemNoun} has no resources to publish.',
        'Showing it in the ${this.itemNoun}',
      ]) {
        expect(ts).toContain(message)
      }
    })
  })

  describe('template', () => {
    const flat = readFileSync(join(__dirname, 'module-creation.component.html'), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+/g, ' ')

    it('titles the root panel for a self assessment', () => {
      expect(flat).toContain(`isSelfAssessment ? 'Create Self Assessment' : 'Create Course'`)
      expect(flat).toContain(`isSelfAssessment ? 'Self Assessment Details' : 'Course Details'`)
      expect(flat).not.toMatch(/>\s*Create Course\s*</)
      expect(flat).not.toMatch(/>\s*Course Details\s*</)
    })

    it('names the root name box for a self assessment', () => {
      expect(flat).toContain(`[placeholder]="isSelfAssessment ? 'Name of the Self Assessment' : 'Name of the Course'"`)
      expect(flat).toContain(`Name of the {{ isSelfAssessment ? 'self assessment' : 'course' }}`)
      expect(flat).not.toContain('placeholder="Name of the Course"')
    })
  })
})

describe('Builder screens around a self assessment', () => {
  const read = (path: string): string =>
    readFileSync(join(__dirname, path), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+/g, ' ')

  it('Course Settings words the roles hint for a self assessment', () => {
    const html = read('../../../../../../shared/components/course-settings/course-settings.component.html')
    expect(html).toContain(`Who this {{ isSelfAssessment ? 'self assessment' : 'course' }} is for`)
    expect(html).not.toContain('Who this course is for')
  })

  it('the builder header words its back label for a self assessment', () => {
    const html = read('../../course-header/course-header.component.html')
    expect(html).toContain(`Back to {{ isSelfAssessment ? 'Self Assessment' : 'Course' }} Details`)
    expect(html).not.toContain('Back to Course Details')
  })
})
