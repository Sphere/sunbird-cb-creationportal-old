import { readFileSync } from 'fs'
import { join } from 'path'
import { CourseSettingsComponent } from './course-settings.component'

/** View only (a reviewer, a publisher, or the creator while it is in review): Settings changes nothing. */
describe('CourseSettingsComponent (view only)', () => {
  it('does not rename or add competency levels', async () => {
    const loader = { progress: { value: null }, changeLoad: { next: jest.fn() } }
    const editorService = { checkReadAPI: jest.fn(), updateNewContentV3: jest.fn() }
    const component: CourseSettingsComponent = Object.create(CourseSettingsComponent.prototype)
    Object.assign(component, { isEditEnabled: false, loader, editorService })
    await component.eventSelection({ name: 'Level' }, { levels: [{ level: '1', name: 'One' }] })
    expect(editorService.checkReadAPI).not.toHaveBeenCalled()
    expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
    expect(loader.changeLoad.next).not.toHaveBeenCalled()
  })

  describe('the template', () => {
    const html = readFileSync(join(__dirname, 'course-settings.component.html'), 'utf8').replace(/\s+/g, ' ')

    it('makes the whole page inert, for the keyboard as well as the mouse', () => {
      expect(html).toContain('<div class="cs-page" [class.cs-readonly]="!isEditEnabled" [attr.inert]="isEditEnabled ? null : \'\'">')
    })

    it('says why the settings cannot be changed', () => {
      expect(html).toContain('View only. Only the creator can change these settings while it is a draft.')
    })
  })
})
