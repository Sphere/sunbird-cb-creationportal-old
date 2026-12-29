import { Component, OnInit, Inject } from '@angular/core'

import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog'

import { FormControl } from '@angular/forms'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { Router } from '@angular/router'

import { MatSnackBar } from '@angular/material/snack-bar'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

import { LoaderService } from '@ws/author/src/lib/services/loader.service'

import { competencyLanguage, courseCompetencyInfo, officialLevelName, parseCompetencyInfo } from '@ws/author/src/lib/utils/competency-info'

@Component({
  standalone: false,
  selector: 'ws-competency-popup',
  templateUrl: './competency-popup.component.html',
  styleUrls: ['./competency-popup.component.scss'],
})
export class CompetencyPopupComponent implements OnInit {
  proficiency: any
  proficiencyList: any
  competencyCtrl = new FormControl('')
  parentData: any
  levelList: any[] = [
    { selected: false, alreadyAdded: false, value: '1', name: 'Level 1' },
    { selected: false, alreadyAdded: false, value: '2', name: 'Level 2' },
    { selected: false, alreadyAdded: false, value: '3', name: 'Level 3' },
    { selected: false, alreadyAdded: false, value: '4', name: 'Level 4' },
    { selected: false, alreadyAdded: false, value: '5', name: 'Level 5' },
  ]
  hasOneChecked = false
  selectedSelfAssessment: any
  disableLevel = false
  searchComp: any = ''
  /**
   * Language chosen in the course form. Used in preference to the saved copy,
   * because the author may have changed it without saving yet.
   */
  selectedLang = ''

  /**
   * A course carries a single competency, at one or more levels. These hold the
   * one already saved so the author can be warned before it is replaced.
   */
  existingCompetencyId = ''
  existingCompetencyName = ''

  constructor(
    private loader: LoaderService,
    private snackBar: MatSnackBar,
    public dialogRef: MatDialogRef<CompetencyPopupComponent>,
    private editorService: EditorService,
    private router: Router,
    @Inject(MAT_DIALOG_DATA) data: any,
  ) {
    // Callers may pass either the bare self-assessment flag (original contract)
    // or an object that also carries the currently selected language.
    if (data && typeof data === 'object') {
      this.selectedSelfAssessment = data.selfAssessment
      this.selectedLang = data.lang || ''
    } else {
      this.selectedSelfAssessment = data
    }
  }

  /**
   * The saved `lang` is not always an ISO code: content has been written with an
   * array (`['English']`) and with display names, so normalise before asking the
   * entity API, which matches on the code.
   */
  /** The language code for the competency service (older content stores full names such as "English"). */
  private normaliseLang(value: unknown): string {
    return competencyLanguage(value)
  }

  /**
   * competencies_v1 comes back from the API as a JSON string, but is already an
   * array once it has been written in memory. Tolerate both, and malformed data.
   */
  private parseCompetencies(raw: any): any[] {
    try {
      if (!raw) {
        return []
      }
      return typeof raw === 'string' ? JSON.parse(raw) : Array.isArray(raw) ? raw : []
    } catch {
      return []
    }
  }

  /** True once the author picks a competency other than the one already saved. */
  get willReplaceExisting(): boolean {
    return Boolean(
      this.existingCompetencyId && this.proficiency?.entityId && String(this.proficiency.entityId) !== this.existingCompetencyId,
    )
  }

  displayCompetency = (option: any): string => {
    if (!option) {
      return ''
    }
    if (typeof option === 'string') {
      return option
    }
    return option.code ? `${option.code} - ${option.name}` : option.name || ''
  }

  ngOnInit() {
    if (this.selectedSelfAssessment === true) {
      this.disableLevel = true
    }
    const id = this.router.url.split('/')[3]
    this.editorService.readcontentV3(id).subscribe((res: any) => {
      this.parentData = res
      const [saved] = this.parseCompetencies(res?.competencies_v1)
      this.existingCompetencyId = saved ? String(saved.competencyId) : ''
      this.existingCompetencyName = saved ? saved.competencyName || '' : ''
      // The form value wins: a newly picked language is not persisted until the
      // course is saved, so the server copy would still report the old one and
      // the competency list would come back in the wrong language.
      const lang = this.normaliseLang(this.selectedLang) || this.normaliseLang(res?.lang) || 'en'
      this.editorService.getAllEntities(lang).subscribe((entRes: any) => {
        this.proficiencyList = entRes.result.entity
        this.searchComp = this.proficiencyList
      })
    })

    this.competencyCtrl.valueChanges.subscribe((val: any) => {
      if (typeof val === 'string') {
        this.onKey(val)
      }
    })
  }

  // When user picks a competency from the dropdown: pre-populate levels that are already saved
  eventSelection(event: any) {
    this.proficiency = event
    // Reset all levels
    this.levelList.forEach(l => {
      l.selected = false
      l.alreadyAdded = false
    })
    this.hasOneChecked = false

    if (!this.disableLevel && this.parentData?.competencies_v1 && event?.id) {
      const existing = this.parseCompetencies(this.parentData.competencies_v1)

      existing.forEach((comp: any) => {
        if (String(comp.competencyId) === String(event.entityId) && comp.level !== undefined) {
          const found = this.levelList.find(l => String(l.value) === String(comp.level))
          if (found) {
            found.selected = true
            found.alreadyAdded = true
            this.hasOneChecked = true
          }
        }
      })
    }
  }

  listSelection(levelList: any[], i: number, $event: any) {
    levelList[i].selected = $event.checked
    this.hasOneChecked = levelList.some(l => l.selected)
  }

  addCompetency(proficiency: any, _selectLevel: any, onclose: boolean) {
    if (!onclose) {
      this.dialogRef.close(false)
      return
    }

    // Gather currently selected levels from levelList directly (avoids null selectLevel bug)
    const selectedLevels = this.disableLevel ? [] : this.levelList.filter(l => l.selected)

    // A course carries a single competency at one or more levels, so what is
    // selected here is the whole set: it replaces anything already saved rather
    // than being merged with it. Starting empty also drops the duplicate entries
    // the old per-competency filter existed to avoid.
    const arr1: string[] = []
    const arr2: any[] = []
    const compIdStr = String(proficiency.entityId)

    if (this.disableLevel) {
      arr2.push({
        competencyName: proficiency.name,
        competencyId: compIdStr,
      })
    } else {
      selectedLevels.forEach((item: any) => {
        arr1.push(compIdStr + '-' + item.value)
        arr2.push({
          competencyName: proficiency.name,
          competencyId: compIdStr,
          level: item.value,
        })
      })
    }

    const meta: any = {
      versionKey: this.parentData.versionKey,
      selfAssessment: this.disableLevel,
      competencySearch: arr1,
      competency: this.disableLevel,
      competencies_v1: arr2,
    }
    // competencyInfo sits next to competencies_v1 (left exactly as above): the competency with the
    // levels this course covers and their official names. A self assessment's root keeps its own
    // (with each level's child), which this level-less path must never overwrite.
    if (!this.disableLevel && this.parentData?.competency !== true) {
      meta.competencyInfo = courseCompetencyInfo(
        arr2,
        (_id, level) => officialLevelName(proficiency.levels, level),
        parseCompetencyInfo(this.parentData?.competencyInfo),
      )
    }

    this.loader.setLabel('Adding the competency')
    this.loader.changeLoad.next(true)
    this.editorService.updateNewContentV3({ request: { content: meta } }, this.parentData.identifier).subscribe(
      (response: any) => {
        if (response?.params?.status === 'successful') {
          this.dialogRef.close(true)
        } else {
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: { type: Notify.FAIL },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      },
      () => {
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: { type: Notify.FAIL },
          duration: NOTIFICATION_TIME * 1000,
        })
      },
    )
  }

  onKey(value: string) {
    this.proficiencyList = this.search(value)
  }

  search(value: string) {
    const filter = value.toLowerCase()
    if (!filter) {
      return this.searchComp
    }
    return this.searchComp.filter((option: any) => {
      const nameMatches = option.name.toLowerCase().includes(filter)
      const codeMatches = option.code ? option.code.toLowerCase().includes(filter) : false
      return nameMatches || codeMatches
    })
  }
}
