import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms'
import { MAT_SELECT_CONFIG, MatSelectModule } from '@angular/material/select'
import { readFileSync } from 'fs'
import { resolve } from 'path'

/**
 * Fields across the app moved off mat-form-field to the shared form system
 * (src/styles/_ws-forms.scss); dropdowns are a bare mat-select (.ws-dropdown) opening in the
 * shared panel. These pin what each move had to keep: the field, its binding and its
 * handlers. The first block proves the behaviour the dropdown swap relies on.
 */
const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')
const live = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '')
const tagOf = (html: string, id: string) => {
  const start = html.indexOf(`id="${id}"`)
  expect(start).toBeGreaterThan(-1)
  return html.slice(html.lastIndexOf('<', start), html.indexOf('>', start))
}

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, MatSelectModule],
  template: `
    <form [formGroup]="form">
      <mat-select
        id="reactive"
        class="ws-input ws-dropdown"
        formControlName="choice"
        placeholder="Pick"
        (selectionChange)="seenReactive = form.controls.choice.value"
      >
        <mat-option value="Yes">Yes</mat-option>
        <mat-option value="No">No</mat-option>
      </mat-select>
    </form>
    <mat-select
      id="model"
      class="ws-input ws-dropdown"
      aria-label="Size"
      [ngModel]="size"
      (ngModelChange)="size = $event; seenModel = $event"
    >
      @for (option of sizes; track option) {
        <mat-option [value]="option">{{ option }}</mat-option>
      }
    </mat-select>
  `,
})
class DropdownHostComponent {
  form = new FormGroup({ choice: new FormControl('') })
  seenReactive: string | null = null
  sizes = [12, 14, 16]
  size = 14
  seenModel: number | null = null
}

describe('dropdowns (bare mat-select with the app panel)', () => {
  const render = async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MAT_SELECT_CONFIG, useValue: { overlayPanelClass: 'ws-select-panel' } }],
    })
    const fixture = TestBed.createComponent(DropdownHostComponent)
    fixture.detectChanges()
    await fixture.whenStable()
    return fixture
  }
  const open = async (fixture: ComponentFixture<DropdownHostComponent>, id: string) => {
    ;(fixture.nativeElement.querySelector(`#${id} .mat-mdc-select-trigger`) as HTMLElement).click()
    fixture.detectChanges()
    await fixture.whenStable()
  }
  const options = () => Array.from(document.querySelectorAll<HTMLElement>('.cdk-overlay-container mat-option'))

  afterEach(() => {
    document.querySelector('.cdk-overlay-container')?.remove()
  })

  it('updates a reactive control before its (selectionChange) handler runs', async () => {
    const fixture = await render()
    await open(fixture, 'reactive')
    options()
      .find(o => o.textContent?.trim() === 'No')!
      .click()
    fixture.detectChanges()
    // url-upload's isIframeSupportedClicked() reads the control in its change handler.
    expect(fixture.componentInstance.seenReactive).toBe('No')
    expect(fixture.componentInstance.form.value.choice).toBe('No')
  })

  it('shows the placeholder for an empty value, and the chosen text afterwards', async () => {
    const fixture = await render()
    const host = fixture.nativeElement.querySelector('#reactive') as HTMLElement
    expect(host.querySelector('.mat-mdc-select-placeholder')!.textContent).toBe('Pick')
    fixture.componentInstance.form.controls.choice.setValue('Yes')
    fixture.detectChanges()
    expect(host.querySelector('.mat-mdc-select-value-text')!.textContent!.trim()).toBe('Yes')
  })

  it('hands ngModelChange the typed value, not a string', async () => {
    const fixture = await render()
    await open(fixture, 'model')
    options()
      .find(o => o.textContent?.trim() === '16')!
      .click()
    fixture.detectChanges()
    expect(fixture.componentInstance.seenModel).toBe(16)
  })

  it('opens in the shared white panel (.ws-select-panel)', async () => {
    const fixture = await render()
    await open(fixture, 'model')
    expect(document.querySelector('.cdk-overlay-pane.ws-select-panel .mat-mdc-select-panel')).toBeTruthy()
  })

  it('is a keyboard-reachable combobox with an accessible name', async () => {
    const fixture = await render()
    const host = fixture.nativeElement.querySelector('#model') as HTMLElement
    expect(host.getAttribute('role')).toBe('combobox')
    expect(host.getAttribute('tabindex')).toBe('0')
    expect(host.getAttribute('aria-label')).toBe('Size')
  })
})

describe('converted templates keep their bindings', () => {
  it.each([
    ['project/ws/author/src/lib/routing/modules/editor/routing/modules/curate/components/url-upload/url-upload.component.html'],
    [
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/quiz/shared/components/question-editor-sidenav/question-editor-sidenav.component.html',
    ],
    ['project/ws/author/src/lib/routing/modules/editor/routing/modules/web-page/components/upload-audio/upload-audio.component.html'],
    [
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/web-page/components/web-module-editor/web-module-editor.component.html',
    ],
    ['project/ws/author/src/lib/routing/modules/editor/shared/components/auth-picker/auth-picker.component.html'],
    ['project/ws/author/src/lib/modules/viewer/viewer.component.html'],
    ['project/ws/author/src/lib/routing/components/viewer/viewer.component.html'],
    ['project/ws/app/src/lib/routes/search/components/search-input-home/search-input-home.component.html'],
    ['project/ws/app/src/lib/routes/search/components/search-input/search-input.component.html'],
    ['project/ws/app/src/lib/routes/search/routes/home/home.component.html'],
    ['project/ws/viewer/src/lib/plugins/web-module/web-module.component.html'],
    ['project/ws/viewer/src/lib/plugins/resource-collection/resource-collection.component.html'],
    ['src/app/competency-popup/competency-popup.component.html'],
    ['src/app/routes/features/features.component.html'],
    ['src/app/routes/signup/signup.component.html'],
    ['library/ws-widget/collection/src/lib/_common/user-autocomplete/user-autocomplete.component.html'],
    ['library/ws-widget/collection/src/lib/picker-content/picker-content.component.html'],
  ])('%s has no live mat-form-field or native select', path => {
    const html = live(read(path))
    expect(html).not.toContain('<mat-form-field')
    expect(html).not.toMatch(/<select\b/)
  })

  it('url-upload keeps the link field, its error, and saving the new-tab choice', () => {
    const html = read(
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/curate/components/url-upload/url-upload.component.html',
    )
    expect(tagOf(html, 'url-upload-artifact-url')).toContain('formControlName="artifactUrl"')
    expect(html).toContain('showError(urlUploadForm.controls.artifactUrl)')
    expect(html).toContain('URL is mandatory')
    const select = tagOf(html, 'url-upload-new-tab')
    expect(select).toContain('formControlName="isIframeSupported"')
    expect(select).toContain('(selectionChange)="isIframeSupportedClicked()"')
    expect(select).toContain('placeholder="e.g. Yes"')
    expect(html).toContain('<mat-option value="Yes" i18n>Yes</mat-option>')
    expect(html).toContain('<mat-option value="No" i18n>No</mat-option>')
    // The component's own input rule must not squash the new field's line height.
    expect(
      read('project/ws/author/src/lib/routing/modules/editor/routing/modules/curate/components/url-upload/url-upload.component.scss'),
    ).toContain('input:not(.ws-input)')
  })

  it('question type keeps its three types bound to questionType', () => {
    const html = read(
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/quiz/shared/components/question-editor-sidenav/question-editor-sidenav.component.html',
    )
    expect(html).toContain('[(ngModel)]="questionType"')
    expect(html).toContain('placeholder="Type"')
    expect(html).toContain('ws-dropdown ws-dropdown--compact')
    for (const value of ['mcq-sca', 'fitb', 'mtf']) {
      expect(html).toContain(`<mat-option value="${value}"`)
    }
  })

  it('audio language stays required and bound to srclang', () => {
    const html = read(
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/web-page/components/upload-audio/upload-audio.component.html',
    )
    const select = tagOf(html, 'upload-audio-language')
    expect(select).toContain('[(ngModel)]="uploadedAudio.srclang"')
    expect(select).toContain('required')
    expect(select).toContain('placeholder="Select language"')
    expect(html).toContain('<mat-option [value]="lang.srclang">')
  })

  it('page title keeps its model, change handler and counter', () => {
    const html = read(
      'project/ws/author/src/lib/routing/modules/editor/routing/modules/web-page/components/web-module-editor/web-module-editor.component.html',
    )
    const input = tagOf(html, 'web-module-page-title')
    expect(input).toContain('[ngModel]="userData[currentId].pageJson[selectedPage].title"')
    expect(input).toContain('(ngModelChange)="forTitle($event)"')
    expect(input).toContain('maxlength="500"')
    expect(html).toContain('{{ title.value.length }} / 500')
  })

  it.each([
    ['project/ws/author/src/lib/routing/modules/editor/shared/components/auth-picker/auth-picker.component.html', 'auth-picker-search'],
  ])('%s keeps the debounced search', (path, id) => {
    const input = tagOf(read(path), id)
    expect(input).toContain('[(ngModel)]="query"')
    expect(input).toContain('(ngModelChange)="debounceSubject.next(true)"')
  })

  it('picker widget keeps the debounced, required search', () => {
    const html = read('library/ws-widget/collection/src/lib/picker-content/picker-content.component.html')
    expect(html).toContain('[(ngModel)]="query"')
    expect(html).toContain('(ngModelChange)="debounceSubject.next(true)"')
    expect(html).toContain('name="content-search-input"')
    expect(html).toMatch(/name="content-search-input"[\s\S]*required/)
  })

  it.each([
    'project/ws/author/src/lib/modules/viewer/viewer.component.html',
    'project/ws/author/src/lib/routing/components/viewer/viewer.component.html',
  ])('%s keeps the device picker setting selected', path => {
    const html = read(path)
    expect(html).toContain('[value]="selected"')
    expect(html).toContain('(selectionChange)="selected = $event.value"')
    expect(html).toContain('<mat-option [value]="device">')
    expect(html).toContain('{{ device.viewValue }}')
  })

  it.each([
    ['project/ws/app/src/lib/routes/search/components/search-input-home/search-input-home.component.html', 'queryControl', 'updateQuery'],
    ['project/ws/app/src/lib/routes/search/components/search-input/search-input.component.html', 'queryControl', 'updateQuery'],
    ['project/ws/app/src/lib/routes/search/routes/home/home.component.html', 'query', 'search'],
  ])('%s keeps the query control, autocomplete and submit', (path, control, submit) => {
    const html = read(path)
    expect(html).toContain(`[formControl]="${control}"`)
    expect(html).toContain('[matAutocomplete]="auto"')
    expect(html).toContain(`(optionSelected)="${submit}($event.option.value)"`)
    expect(html).toContain(`(submit)="${submit}(`)
    const origin = /#(\w+)="matAutocompleteOrigin"/.exec(html)![1]
    expect(html).toContain(`[matAutocompleteConnectedTo]="${origin}"`)
  })

  it('profile settings has no mat-form-field (its other pickers are standalone and unchanged)', () => {
    expect(live(read('project/ws/app/src/lib/routes/profile/routes/settings/settings.component.html'))).not.toContain('<mat-form-field')
  })

  it('profile settings keeps every language, its availability rules and the change handler', () => {
    const page = read('project/ws/app/src/lib/routes/profile/routes/settings/settings.component.html')
    const html = page.slice(
      page.indexOf('id="settings-app-language"'),
      page.indexOf('</mat-select>', page.indexOf('id="settings-app-language"')),
    )
    const tag = tagOf(page, 'settings-app-language')
    expect(tag).toContain('[value]="appLanguage"')
    expect(tag).toContain('(selectionChange)="langChanged($event)"')
    for (const code of ['en', 'de', 'ar', 'zh-CN', 'fr', 'fr-ca', 'nl', 'ja', 'es']) {
      expect(html).toContain(`<mat-option value="${code}"`)
    }
    expect(html.match(/@if \(isLocaleAvailable\(/g)).toHaveLength(9)
    expect(html.match(/\[disabled\]="!isLocaleEnabled\(/g)).toHaveLength(9)
  })

  it('web module keeps both font size pickers applying the size', () => {
    const html = read('project/ws/viewer/src/lib/plugins/web-module/web-module.component.html')
    expect(html.match(/\(ngModelChange\)="defaultFontSize = \$event; modifyIframeStyle\('fontSize', \$event \+ 'px'\)"/g)).toHaveLength(2)
    expect(html).toContain('*ngIf="!screenSizeIsXSmall"')
    expect(html).toContain('*ngIf="screenSizeIsXSmall"')
  })

  it('resource collection keeps the answer box, its minimum and error', () => {
    const html = read('project/ws/viewer/src/lib/plugins/resource-collection/resource-collection.component.html')
    const area = tagOf(html, 'resource-collection-answer-text')
    expect(area).toContain('[formControl]="answerControl"')
    expect(area).toContain('minlength="10"')
    expect(html).toContain('Min length should be 10 characters')
  })

  it('competency popup keeps the search autocomplete and its count', () => {
    const html = read('src/app/competency-popup/competency-popup.component.html')
    const input = tagOf(html, 'competency-popup-search')
    expect(input).toContain('[formControl]="competencyCtrl"')
    expect(input).toContain('[matAutocomplete]="compAuto"')
    expect(html).toContain('[displayWith]="displayCompetency"')
    expect(html).toContain('(optionSelected)="eventSelection($event.option.value)"')
    expect(html).toContain('{{ proficiencyList?.length || 0 }} competencies')
  })

  it('features search keeps the query and the clear button', () => {
    const html = read('src/app/routes/features/features.component.html')
    expect(tagOf(html, 'features-search-query')).toContain('[formControl]="queryControl"')
    expect(html).toContain('(click)="clear()"')
  })

  it('signup keeps all four fields', () => {
    const html = live(read('src/app/routes/signup/signup.component.html'))
    for (const [id, control] of [
      ['signup-first-name', 'fname'],
      ['signup-last-name', 'lname'],
      ['signup-email', 'email'],
      ['signup-unique-code', 'code'],
    ]) {
      expect(tagOf(html, id)).toContain(`formControlName="${control}"`)
      expect(html).toContain(`for="${id}"`)
    }
  })

  it('user autocomplete keeps chips, search and selection', () => {
    const html = read('library/ws-widget/collection/src/lib/_common/user-autocomplete/user-autocomplete.component.html')
    expect(html).toContain('(removed)="removeUser(selectedUser)"')
    expect(html).toContain('[formControl]="userFormControl"')
    expect(html).toContain('[matChipInputFor]="chipList"')
    expect(html).toContain('(optionSelected)="selectUser($event, duplicate.value, selfShareError.value)"')
    expect(html).toContain('[matAutocompleteConnectedTo]="usersOrigin"')
  })
})
