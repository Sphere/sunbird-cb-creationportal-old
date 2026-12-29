import { readFileSync } from 'fs'
import { join } from 'path'
import { EditMetaComponent } from './edit-meta.component'

/** View only (a reviewer, a publisher, or the creator while it is in review): Course Details changes nothing. */
describe('EditMetaComponent (view only)', () => {
  let component: EditMetaComponent
  let dialog: { open: jest.Mock }
  let editorService: { checkReadAPI: jest.Mock; updateNewContentV3: jest.Mock }

  beforeEach(() => {
    dialog = { open: jest.fn() }
    editorService = { checkReadAPI: jest.fn(), updateNewContentV3: jest.fn() }
    component = Object.create(EditMetaComponent.prototype)
    Object.assign(component, { dialog, editorService, isEditEnabled: false, parentContent: 'do_course' })
  })

  it('does not offer to remove a competency', () => {
    component.deleteCompetancy({ id: 'c1' })
    expect(dialog.open).not.toHaveBeenCalled()
  })

  it('does not act on a language change', async () => {
    await component.onCourseLanguageChange('hi')
    expect(editorService.checkReadAPI).not.toHaveBeenCalled()
    expect(editorService.updateNewContentV3).not.toHaveBeenCalled()
  })

  describe('the template', () => {
    const html = readFileSync(join(__dirname, 'edit-meta.component.html'), 'utf8').replace(/\s+/g, ' ')

    it('makes the whole form inert, for the keyboard as well as the mouse', () => {
      expect(html).toContain('<div id="edit-meta" [class.em-readonly]="!isEditEnabled" [attr.inert]="isEditEnabled ? null : \'\'">')
    })

    it('says why the form cannot be changed', () => {
      expect(html).toContain('@if (contentMeta && !isEditEnabled) {')
      expect(html).toContain('View only. Only the creator can change these details while the course is a draft.')
    })
  })
})
