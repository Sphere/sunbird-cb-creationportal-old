import { hasChip, uniqueChips } from '@ws/author/src/lib/modules/shared/utils/chips'
import { COMMA, ENTER } from '@angular/cdk/keycodes'

import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core'

import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms'

import {
  MAX_INSTRUCTIONS_BYTES,
  maxByteLengthValidator,
  utf8ByteLength,
} from '@ws/author/src/lib/modules/shared/validators/byte-length.validator'

import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete'
import { MatChipInputEvent } from '@angular/material/chips'

import { MatDialog } from '@angular/material/dialog'

import { MatSnackBar } from '@angular/material/snack-bar'

import { VIEWER_ROUTE_FROM_MIME } from '@ws-widget/collection/src/public-api'

import { ConfigurationsService, isActivationKey, randomInt } from '@ws-widget/utils'

import { NewImageCropComponent } from '@ws-widget/utils/src/public-api'

import { AUTHORING_BASE, CONTENT_BASE_STATIC } from '@ws/author/src/lib/constants/apiEndpoints'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { IMAGE_MAX_SIZE, IMAGE_SUPPORT_TYPES } from '@ws/author/src/lib/constants/upload'

import { NSContent } from '@ws/author/src/lib/interface/content'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { EditorContentService } from '@ws/author/src/lib/routing/modules/editor/services/editor-content.service'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { lastValueFrom, Observable, of, Subscription } from 'rxjs'

// import { InterestService } from '../../../../../../../../../app/src/lib/routes/profile/routes/interest/services/interest.service'

import { UploadService } from '../../services/upload.service'

import { CatalogSelectComponent } from '../catalog-select/catalog-select.component'

import { IFormMeta } from './../../../../../../interface/form'

import { AccessControlService } from './../../../../../../modules/shared/services/access-control.service'

import { AuthInitService } from './../../../../../../services/init.service'

import { LoaderService } from './../../../../../../services/loader.service'

// import { CollectionStoreService } from './../../../routing/modules/collection/services/store.service'

import { CompetencyPopupComponent } from 'src/app/competency-popup/competency-popup.component'

import { ConfirmDialogComponent } from '@ws/author/src/lib/modules/shared/components/confirm-dialog/confirm-dialog.component'

import {
  debounceTime,
  distinctUntilChanged,
  filter,
  // startWith,
  switchMap,
  map,
} from 'rxjs/operators'

import { Router } from '@angular/router'

import { NSApiRequest } from '../../../../../../interface/apiRequest'

// import { ApiService } from '@ws/author/src/lib/modules/shared/services/api.service'

// import { NSApiResponse } from '../../../../../../interface/apiResponse'

//import { environment } from '../../../../../../../../../../../src/environments/environment'

import { HttpClient } from '@angular/common/http'

import { isNumber } from 'lodash'

import _ from 'lodash'

import { EditMetaBaseComponent } from './edit-meta-base.component'
import { NO_CONFIG_DEFAULT, configDefault, emptiedFieldValue, isBooleanConfigField } from '@ws/author/src/lib/utils/config-default'
import { defaultLanguage } from '@ws/author/src/lib/utils/default-language'
import {
  CompetencyInfo,
  competencyLanguage,
  courseCompetencyInfo,
  officialLevelName,
  parseCompetencyInfo,
  relabelCompetencies,
  sameCompetencyInfo,
} from '@ws/author/src/lib/utils/competency-info'

/** Fields shown as chips; a saved list with repeats loads once each. */
const CHIP_FIELDS = ['rolesMapped', 'creatorDetails', 'trackContacts', 'publisherDetails']

@Component({
  standalone: false,
  selector: 'ws-auth-edit-meta',
  templateUrl: './edit-meta.component.html',
  styleUrls: ['./edit-meta.component.scss'],
})
export class EditMetaComponent extends EditMetaBaseComponent implements OnInit, OnChanges, OnDestroy, AfterViewInit {
  /** Enter/Space keyboard equivalent for (click) handlers. */
  readonly isActivationKey = isActivationKey

  @Output() data = new EventEmitter<string>()
  @Output() courseEditFormSubmit = new EventEmitter<boolean>()
  // Emits the live validity of the course-details form so the parent stepper can
  // disable Next until every mandatory field (incl. Course Language) is filled.
  @Output() validityChange = new EventEmitter<boolean>()
  @Input() isSubmitPressed = false
  @Input() triggerNext = false
  @Input() nextAction = 'done'
  @Input() stage = 1
  @Input() type = ''
  clickedBtnNext: boolean = false
  saveTriggerSub?: Subscription
  editMeta = 'true'
  selfAssessmentSelected!: boolean
  @Input() parentContent: string | null = null
  gatingEnabled!: FormControl
  courseVisibility!: FormControl
  selfAssessment!: FormControl
  //issueCertification!: FormControl
  languageList: any[] = [
    {
      name: 'English',
      value: 'en',
    },
    {
      name: 'Hindi',
      value: 'hi',
    },
    {
      name: 'Kannada',
      value: 'kn',
    },
    {
      name: 'Assamese',
      value: 'as',
    },
    {
      name: 'Odia',
      value: 'or',
    },
  ]
  resourceDurat: any = []
  sumDuration: any
  proficiencyList: any
  addedCompetency: any
  selectedSelfCompetency: boolean = false
  @ViewChild('creatorContactsView', { static: false }) creatorContactsView!: ElementRef
  @ViewChild('trackContactsView', { static: false }) trackContactsView!: ElementRef
  @ViewChild('publisherDetailsView', { static: false }) publisherDetailsView!: ElementRef
  @ViewChild('editorsView', { static: false }) editorsView!: ElementRef
  @ViewChild('creatorDetailsView', { static: false }) creatorDetailsView!: ElementRef
  @ViewChild('audienceView', { static: false }) audienceView!: ElementRef
  @ViewChild('jobProfileView', { static: false }) jobProfileView!: ElementRef
  @ViewChild('regionView', { static: false }) regionView!: ElementRef
  @ViewChild('accessPathsView', { static: false }) accessPathsView!: ElementRef
  @ViewChild('keywordsSearch', { static: true }) keywordsSearch!: ElementRef<any>
  languageListSubscription!: Subscription

  languageList$!: Observable<any[]>
  //UI variables
  fieldActive!: boolean
  isFormValid!: boolean
  competencies: any
  // False until the fresh readcontentV3 response has populated the form. Gates the
  // Basic Information + Thumbnail fields in the template so the stale cached values
  // (seeded synchronously) never flash before the latest server data arrives.
  metaLoaded = false
  constructor(
    protected formBuilder: FormBuilder,
    protected uploadService: UploadService,
    protected snackBar: MatSnackBar,
    public dialog: MatDialog,
    protected editorService: EditorService,
    protected contentService: EditorContentService,
    protected configSvc: ConfigurationsService,
    protected ref: ChangeDetectorRef,
    protected loader: LoaderService,
    protected authInitService: AuthInitService,
    protected accessService: AccessControlService,
    protected http: HttpClient,
    protected router: Router,
  ) {
    super(
      formBuilder,
      uploadService,
      snackBar,
      dialog,
      editorService,
      contentService,
      configSvc,
      ref,
      loader,
      authInitService,
      accessService,
      http,
      router,
    )
    // this.authInitService.publishMessage.subscribe(
    //   (data: any) => {
    //     console.log("edit-meta", data)
    //   })
    // this.authInitService.isBackButtonFromAssessmentClickedMessage.subscribe(
    //   (data: any) => {
    //     if ((data === 'backFromAssessmentDetails')) {
    //       console.log("edit-meta", data)
    //       this.clickedBtnNext = false
    //     }
    //   })
  }

  ngAfterViewInit() {
    this.ref.detach()
    this.timer = setInterval(() => {
      this.ref.detectChanges()
      // tslint:disable-next-line: align
    }, 100)
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['triggerNext']?.currentValue === true) {
      this.isSubmitPressed = true
      this.clickedNext()
    }
  }

  ngOnInit() {
    this.isSiemens = this.accessService.rootOrg.toLowerCase() === 'siemens'
    this.ordinals = this.authInitService.ordinals
    this.audienceList = this.ordinals.audience
    this.jobProfileList = this.ordinals.jobProfile
    this.complexityLevelList = this.ordinals.audience

    this.creatorContactsCtrl = new FormControl()
    this.trackContactsCtrl = new FormControl()
    this.publisherDetailsCtrl = new FormControl()
    this.editorsCtrl = new FormControl()
    this.creatorDetailsCtrl = new FormControl()
    this.keywordsCtrl = new FormControl('')

    this.audienceCtrl = new FormControl()
    this.jobProfileCtrl = new FormControl()
    this.regionCtrl = new FormControl()
    this.accessPathsCtrl = new FormControl()
    this.accessPathsCtrl.disable()
    this.languageList$ = this.editorService.languageList() // Assign the observable
    this.languageListSubscription = this.languageList$.subscribe(async (data: any) => {
      if (data.length > 0) {
        this.languageList = data
      }
    })
    // Same autocomplete on every contact picker; only the role differs.
    this.wireEmployeeLookup(this.creatorContactsCtrl)
    this.wireEmployeeLookup(this.trackContactsCtrl, 'CONTENT_REVIEWER')
    this.wireEmployeeLookup(this.publisherDetailsCtrl, 'CONTENT_PUBLISHER')
    this.wireEmployeeLookup(this.editorsCtrl)
    this.wireEmployeeLookup(this.creatorDetailsCtrl, 'ANY_ROLE')

    this.audienceCtrl.valueChanges.subscribe(() => this.fetchAudience())

    this.jobProfileCtrl.valueChanges.subscribe(() => this.fetchJobProfile())

    this.regionCtrl.valueChanges
      .pipe(
        debounceTime(400),
        filter(v => v),
      )
      .subscribe(() => this.fetchRegion())

    this.accessPathsCtrl.valueChanges
      .pipe(
        debounceTime(400),
        filter(v => v),
      )
      .subscribe(() => this.fetchAccessRestrictions())

    this.saveTriggerSub = this.contentService.changeActiveCont.subscribe(data => {
      // tslint:disable-next-line:no-console
      console.log('data', data)
      if (this.contentMeta && this.canUpdate) {
        this.storeData()
      }
      const url = this.router.url
      const id = url.split('/')
      this.editorService.readcontentV3(id[3]).subscribe((res: any) => {
        if (res.selfAssessment && res.selfAssessment.value) {
          this.selectedSelfCompetency = true
        }
        this.contentMeta = res
      })
      this.content = this.contentService.getUpdatedMeta(id[3])
    })

    // this.filteredOptions$ = this.keywordsCtrl.valueChanges.pipe(
    //   startWith(this.keywordsCtrl.value),
    //   debounceTime(500),
    //   distinctUntilChanged(),
    //   switchMap(value => this.interestSvc.fetchAutocompleteInterestsV2(value)),
    // )
  }
  addSelfCompetency(checked: boolean) {
    if (checked == true) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.SELF_ASSESSMENT_COMPETENCY,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      this.selectedSelfCompetency = true
    } else {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.REMOVE_SELF_ASSESSMENT_COMPETENCY,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      this.selectedSelfCompetency = false
    }
  }
  addCompetency() {
    const dialogRef = this.dialog.open(CompetencyPopupComponent, {
      width: '40%',
      maxHeight: '90vh',
      data: {
        selfAssessment: this.selectedSelfCompetency,
        // Pass the language currently selected in the form. Without this the
        // popup falls back to the saved content, which is stale whenever the
        // author picks a language and opens this dialog before saving.
        lang: this.contentForm?.controls?.lang?.value,
      },
    })
    dialogRef.afterClosed().subscribe((response: boolean) => {
      // Only refresh (and show the loader) when a competency was actually added.
      // On close/cancel (response === false) there's nothing to re-fetch, so the
      // "Please wait" loader was firing needlessly.
      if (response !== true) {
        return
      }
      this.loader.setLabel('Adding the competency')
      this.loader.changeLoad.next(true)
      let id = this.parentContent || ''
      this.editorService.readcontentV3(id).subscribe(async (data: any) => {
        if (data.competencies_v1) {
          this.getAllEntity()
          this.competencies = this.parseCompetencies(data.competencies_v1)
        }
        this.loader.changeLoad.next(false)
      })
    })
  }

  deleteCompetancy(competency: any) {
    if (!this.isEditEnabled) {
      return
    }
    let id = this.parentContent || ''
    let data: any

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      height: '200px',
      data: 'delete',
    })

    dialogRef.afterClosed().subscribe((confirm: any) => {
      if (confirm) {
        this.loader.setLabel('Removing the competency')
        this.loader.changeLoad.next(true)
        this.editorService.checkReadAPI(id).subscribe(async (res: any) => {
          data = await res.result.content
          let competencyID: string
          let arr1: string[] = []
          let arr2: { competencyName: any; competencyId: any; level: any }[] = []
          let requestBody: any
          let meta: Record<string, unknown>
          if (data.competencySearch === undefined) {
            meta = {
              versionKey: data.versionKey,
              competencySearch: [],
              competency: false,
              competencies_v1: [],
            }
          } else {
            arr2 = this.parseCompetencies(data.competencies_v1)
            if (data.competencySearch) {
              arr1 = data.competencySearch
            }
            if (competency.level) {
              competencyID = competency.competencyId + '-' + competency.level.toString()
            } else {
              competencyID = competency.competencyId
            }
            arr1 = arr1.filter(e => e !== competencyID)
            for (var n = 0; n < arr2.length; n++) {
              if (
                arr2[n].competencyName === competency.competencyName &&
                arr2[n].competencyId === competency.competencyId &&
                arr2[n].level === competency.level
              ) {
                arr2.splice(n, 1)
                break
              }
            }

            meta = {
              versionKey: data.versionKey,
              competencySearch: arr1,
              competency: false,
              competencies_v1: arr2,
            }
          }

          // competencyInfo follows the levels left in competencies_v1 (never on a self assessment
          // root, whose competencyInfo lists its level children).
          if (data.competency !== true) {
            meta.competencyInfo = this.courseCompetencyInfo(meta.competencies_v1, data.competencyInfo)
          }
          requestBody = {
            request: {
              content: meta,
            },
          }
          this.editorService.updateNewContentV3(requestBody, id).subscribe((response: any) => {
            if (response) {
              this.loadCompetancy()
            }
          })
        })
      }
    })
  }

  checkMandatoryFields() {
    //let totalDuration = 0, subTitles, sourceName, instructions, appIcon, lang
    let subTitles, instructions, appIcon, lang, competency, selfAssessment
    //totalDuration += this.seconds ? (this.seconds < 60 ? this.seconds : 59) : 0
    //totalDuration += this.minutes ? (this.minutes < 60 ? this.minutes : 59) * 60 : 0
    //totalDuration += this.hours ? this.hours * 60 * 60 : 0
    subTitles = this.contentForm.controls.subTitle.value
    // sourceName = this.contentForm.controls.sourceName.value
    instructions = this.contentForm.controls.instructions.value
    appIcon = this.contentForm.controls.appIcon.value
    lang = this.contentForm.controls.lang.value
    competency = this.competencies
    selfAssessment = this.selectedSelfCompetency

    // console.log("total: ", totalDuration, subTitles, sourceName, instructions, appIcon)
    //if (totalDuration && subTitles && sourceName && instructions && appIcon && lang) {
    if (subTitles && instructions && appIcon && lang) {
      if (selfAssessment) {
        if (competency && competency.length > 0) {
          return false
        } else {
          return true
        }
      } else {
        return false
      }
    } else {
      return true
    }
  }
  loadCompetancy() {
    let id = this.parentContent || ''
    this.editorService.readcontentV3(id).subscribe(async (data: any) => {
      if (data.competencies_v1 !== undefined) {
        this.getAllEntity()
        this.competencies = this.parseCompetencies(data.competencies_v1)
      } else {
        this.getAllEntity()
        this.competencies = []
      }
      this.loader.changeLoad.next(false)
    })
  }

  enableClick(): void {
    this.fieldActive = true
  }

  onFocusOutName() {
    this.fieldActive = false
  }
  // clickedNext() {
  //   if (this.contentForm.status == 'VALID') {
  //     this.isFormValid = true
  //     this.authInitService.saveData('saved')
  //     this.clickedBtnNext = true
  //   } else {
  //     this.isFormValid = false
  //   }
  // }
  clickedNext() {
    this.authInitService.currentPageAction('courseDetailsPage')
    let competency, selfAssessment
    competency = this.competencies
    if (this.contentForm.controls.subTitle.value) {
      this.contentForm.controls.subTitle.setValue(this.contentForm.controls.subTitle.value.trim())
    }

    if (this.contentForm.controls.instructions.value) {
      this.contentForm.controls.instructions.setValue(this.contentForm.controls.instructions.value.trim())
    }
    selfAssessment = this.selectedSelfCompetency
    if (this.contentForm.status == 'VALID') {
      if (selfAssessment) {
        if (competency && competency.length > 0) {
          this.isFormValid = true
          this.authInitService.saveData('saved')
          this.clickedBtnNext = true
        } else {
          this.isFormValid = false
        }
      } else {
        this.isFormValid = true
        this.authInitService.saveData('saved')
        this.clickedBtnNext = true
      }
    } else {
      this.isFormValid = false
      // Surface the inline validation errors (e.g. the "Language is required"
      // mat-error) instead of the Next click silently doing nothing.
      this.contentForm.markAllAsTouched()
    }
  }

  // trackBy for the form option/chip lists so *ngFor reuses rows instead of
  // re-rendering the whole list on each change.

  ngOnDestroy() {
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe()
    }
    if (this.saveTriggerSub) {
      this.saveTriggerSub.unsubscribe()
    }
    this.loader.changeLoad.next(false)
    this.ref.detach()
    clearInterval(this.timer)
  }

  /**
   * The author picked another course language. The course's competencies are named in the
   * language they were added in, so they are named again from the new language's competency list
   * (same ids and levels): competencies_v1 names and competencyInfo names. That is saved at once
   * with the new lang -- competencies are saved as they are added or removed, not with the page --
   * so names and language never disagree. A competency the new list lacks keeps its name, and
   * the author is told. A self assessment root is left alone: course settings handles its language.
   */
  async onCourseLanguageChange(lang: string): Promise<void> {
    if (!this.isEditEnabled) {
      return
    }
    const language = competencyLanguage(lang) || 'en'
    const id = this.parentContent || ''
    const languageName = this.languageList.find((item: any) => item.value === language)?.name || language
    const data = id
      ? ((await lastValueFrom(this.editorService.checkReadAPI(id)).catch((_error: unknown) => undefined)) as any)?.result?.content
      : undefined
    const current = this.parseCompetencies(data?.competencies_v1)
    if (!data || data.competency === true || current.length === 0) {
      // Nothing to rename: the list on screen follows the new language.
      this.getAllEntity()
      return
    }

    const response = (await lastValueFrom(this.editorService.getAllEntities(language)).catch((_error: unknown) => undefined)) as any
    const entities: any[] = Array.isArray(response?.result?.entity) ? response.result.entity : []
    if (entities.length === 0) {
      this.getAllEntity()
      this.snackBar.open(`There is no competency list in ${languageName}, so the competency names stay as they are.`, 'OK', {
        duration: NOTIFICATION_TIME * 6000,
      })
      return
    }

    const { competencies, missing, changed } = relabelCompetencies(current, entities)
    const previous = parseCompetencyInfo(data.competencyInfo)
    const competencyInfo = courseCompetencyInfo(
      competencies,
      (competencyId, level) => officialLevelName(entities.find(entity => String(entity?.entityId) === competencyId)?.levels, level),
      previous,
    )
    if (changed || !sameCompetencyInfo(competencyInfo, previous)) {
      const requestBody = {
        request: {
          content: { versionKey: data.versionKey, lang, competencies_v1: competencies, competencyInfo },
        },
      }
      const saved = await lastValueFrom(this.editorService.updateNewContentV3(requestBody, id))
        .then(() => true)
        .catch((_error: unknown) => false)
      if (!saved) {
        this.getAllEntity()
        this.snackBar.open('The competency names could not be changed to the new language. Choose the language again to retry.', 'OK', {
          duration: NOTIFICATION_TIME * 6000,
        })
        return
      }
      this.competencies = competencies
    }
    this.getAllEntity()
    if (missing.length > 0) {
      const names = missing.map(name => `"${name}"`).join(', ')
      this.snackBar.open(
        `${names} ${missing.length > 1 ? 'have' : 'has'} no ${languageName} version in the competency list, so ${
          missing.length > 1 ? 'their names stay' : 'its name stays'
        } as ${missing.length > 1 ? 'they are' : 'it is'}.`,
        'OK',
        { duration: NOTIFICATION_TIME * 6000 },
      )
    }
  }

  /**
   * A course's competencyInfo for these competencies_v1 entries: names as stored before (they
   * are in the course's language), else from the competency list already loaded for this page.
   */
  private courseCompetencyInfo(competencies_v1: unknown, stored: unknown): CompetencyInfo[] {
    const entities: any[] = Array.isArray(this.proficiencyList) ? this.proficiencyList : []
    const previous = parseCompetencyInfo(stored)
    const entity = (id: string) => entities.find(item => String(item?.entityId) === id)
    return courseCompetencyInfo(
      competencies_v1,
      (id, level) =>
        previous.find(info => info.id === id)?.levels.find(item => item.level === level)?.name ||
        officialLevelName(entity(id)?.levels, level),
      previous,
      id => previous.find(info => info.id === id)?.name || entity(id)?.name || '',
    )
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
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      return Array.isArray(parsed) ? parsed : [parsed]
    } catch {
      return []
    }
  }

  private set content(contentMeta: NSContent.IContentMeta) {
    const isCreator = this.configSvc.userProfile && this.configSvc.userProfile.userId === contentMeta.createdBy ? true : false

    this.contentMeta = contentMeta

    const isEditable = this.contentService.hasAccess(
      contentMeta,
      false,
      this.parentContent ? this.contentService.getUpdatedMeta(this.parentContent) : undefined,
    )

    this.isEditEnabled = isEditable

    this.contentMeta.name = contentMeta.name === 'Untitled Content' ? '' : contentMeta.name

    if (this.contentMeta.creatorContacts && typeof this.contentMeta.creatorContacts === 'string') {
      this.contentMeta.creatorContacts = JSON.parse(this.contentMeta.creatorContacts)
    }
    if (this.contentMeta.reviewer && typeof this.contentMeta.reviewer === 'string') {
      this.contentMeta.trackContacts = JSON.parse(this.contentMeta.reviewer)
    }
    if (this.contentMeta.creatorDetails && typeof this.contentMeta.creatorDetails === 'string') {
      this.contentMeta.creatorDetails = JSON.parse(this.contentMeta.creatorDetails)
    }
    if (this.contentMeta.publisherDetails && typeof this.contentMeta.publisherDetails === 'string') {
      this.contentMeta.publisherDetails = JSON.parse(this.contentMeta.publisherDetails)
    }

    this.canExpiry = this.contentMeta.expiryDate !== '99991231T235959+0000'
    if (this.canExpiry) {
      this.contentMeta.expiryDate =
        contentMeta.expiryDate && contentMeta.expiryDate.indexOf('+') === 15 ? <any>this.convertToISODate(contentMeta.expiryDate) : ''
    }
    this.contentService.currentContentData = this.contentMeta
    this.contentService.currentContentID = this.contentMeta.identifier

    this.assignFields()
    // tslint:disable-next-line:no-console
    console.log(contentMeta.duration)
    //this.setDuration(contentMeta.duration || '0')

    this.isEditEnabled = isCreator && isEditable

    this.filterOrdinals()
    this.changeResourceType()
  }

  assignFields() {
    if (!this.contentForm) {
      this.createForm()
    }
    this.canUpdate = false
    // Hide the Basic Info + Thumbnail fields until the fresh read returns, so the
    // synchronous stale seeding below isn't shown before the latest data lands.
    // Show the global "Please wait" loader for the duration of the fetch.
    this.metaLoaded = false
    this.loader.setLabel('Loading the course details')
    this.loader.changeLoad.next(true)
    const url = this.router.url
    const id = url.split('/')
    this.editorService.readcontentV3(id[3]).subscribe(
      (res: any) => {
        // tslint:disable-next-line:no-console
        console.log(res)
        this.contentMeta = res
        // Publishing does not keep the uploaded image in appIcon: the pipeline's
        // ThumbnailGenerator resizes it to 56px, points appIcon at that thumbnail
        // and preserves the original in posterImage. Reading appIcon back shows a
        // 56px image stretched to 760x400, and saving it leaves the next publish
        // regenerating a thumbnail from a thumbnail.
        //
        // This has to normalise contentMeta rather than only the form control:
        // further down, a generic loop copies every contentMeta field onto its
        // control, which would otherwise put the thumbnail straight back.
        if (res.posterImage) {
          this.contentMeta.appIcon = res.posterImage
        }
        const uploadedIcon = this.contentMeta.appIcon
        this.contentForm.controls.name.setValue(res.name)
        this.contentForm.controls.appIcon.setValue(uploadedIcon)
        this.contentForm.controls.thumbnail.setValue(uploadedIcon)
        this.contentForm.controls.posterImage.setValue(res.posterImage)
        this.contentForm.controls.instructions.setValue(res.instructions)
        this.contentForm.controls.lang.setValue(defaultLanguage(res.lang, this.parentLanguage(res)))
        this.contentForm.controls.subTitle.setValue(res.subTitle)
        this.contentForm.controls.sourceName.setValue(res.sourceName)
        this.contentForm.controls.gatingEnabled.setValue(res.gatingEnabled)
        this.contentForm.controls.courseVisibility.setValue(res.courseVisibility)
        this.contentForm.controls.selfAssessment.setValue(res.selfAssessment)
        if (this.contentForm.controls.selfAssessment.value) {
          this.selectedSelfCompetency = true
        }
        if (res.competencies_v1) {
          this.getAllEntity()
          this.competencies = this.parseCompetencies(res.competencies_v1)
          console.log('this.competencies', res)
        } else {
          this.competencies = []
        }
        // Latest server data is now in the form — safe to reveal the gated fields.
        this.metaLoaded = true
        if (res.children.length > 0) {
          this.loader.setLabel('Loading the course details')
          this.loader.changeLoad.next(true)
          res.children.forEach((element: any) => {
            if (element.duration) {
              this.resourceDurat.push(parseInt(element.duration))
            }
            if (element.children && element.children.length > 0) {
              element.children.forEach((ele: any) => {
                if (ele.duration) {
                  this.resourceDurat.push(parseInt(ele.duration))
                }
              })
            }
          })
          // tslint:disable-next-line:no-console
          console.log(this.resourceDurat)
          if (this.resourceDurat.length > 0) {
            this.sumDuration = this.resourceDurat.reduce((a: any, b: any) => a + b)
            // tslint:disable-next-line:no-console
            console.log(this.sumDuration.toString(), this.contentMeta.duration)
            // Only someone who can edit the course stores the corrected duration: opening it to
            // review or publish used to write to it.
            if (this.sumDuration.toString() !== this.contentMeta.duration && this.accessService.canEditCourse(this.contentMeta)) {
              let requestBody: any
              requestBody = {
                request: {
                  content: {
                    duration: isNumber(this.sumDuration) ? this.sumDuration.toString() : this.sumDuration,
                    versionKey: res.versionKey,
                  },
                },
              }
              this.editorService
                .updateNewContentV3(_.omit(requestBody, ['resourceType']), this.contentMeta.identifier)
                .subscribe((response: any) => {
                  // tslint:disable-next-line:no-console
                  console.log(response)
                })
            }
            this.loader.changeLoad.next(false)
            this.setDuration(this.sumDuration)
          }
          this.loader.changeLoad.next(false)
        } else {
          this.loader.changeLoad.next(false)
        }
      },
      () => {
        // On read failure, still reveal the fields and hide the loader so the form
        // isn't stuck behind the overlay.
        this.metaLoaded = true
        this.loader.changeLoad.next(false)
      },
    )
    Object.keys(this.contentForm.controls).forEach(v => {
      try {
        if (
          this.contentMeta[v as keyof NSContent.IContentMeta] ||
          (isBooleanConfigField(this.authInitService.authConfig, v) && this.contentMeta[v as keyof NSContent.IContentMeta] === false)
        ) {
          // A chip list saved with repeats (e.g. the same audience twice) loads once each.
          this.contentForm.controls[v].setValue(
            CHIP_FIELDS.includes(v)
              ? uniqueChips(this.contentMeta[v as keyof NSContent.IContentMeta])
              : this.contentMeta[v as keyof NSContent.IContentMeta],
          )
        } else {
          if (v === 'expiryDate') {
            this.contentForm.controls[v].setValue(new Date(new Date().setMonth(new Date().getMonth() + 60)))
          } else {
            const fallback = configDefault(this.authInitService.authConfig, v, this.contentMeta.contentType)
            if (fallback !== NO_CONFIG_DEFAULT) {
              this.contentForm.controls[v].setValue(fallback)
            }
          }
        }
        //this.contentForm.controls.isIframeSupported.setValue(this.contentMeta.isIframeSupported)
        this.contentForm.controls.sourceName.setValue(this.contentMeta.sourceName)
        this.contentForm.controls.lang.setValue(defaultLanguage(this.contentMeta.lang, this.parentLanguage(this.contentMeta)))
        this.contentForm.controls.gatingEnabled.setValue(this.contentMeta.gatingEnabled)
        this.contentForm.controls.issueCertification.setValue(
          this.contentMeta.issueCertification === undefined ? false : this.contentMeta.issueCertification,
        )

        if (this.contentMeta.competencies_v1) {
          // this.getAllEntity()
          this.competencies = this.parseCompetencies(this.contentMeta.competencies_v1)
        }
        if (this.isSubmitPressed) {
          this.contentForm.controls[v].markAsDirty()
          this.contentForm.controls[v].markAsTouched()
        } else {
          this.contentForm.controls[v].markAsPristine()
          this.contentForm.controls[v].markAsUntouched()
        }
      } catch (ex) {}
    })
    this.canUpdate = true
    this.storeData()
    if (this.isSubmitPressed) {
      this.contentForm.markAsDirty()
      this.contentForm.markAsTouched()
    } else {
      this.contentForm.markAsPristine()
      this.contentForm.markAsUntouched()
    }
  }
  getAllEntity() {
    // The language picked in the form wins over the stored one (it is saved later, with the page).
    const lang =
      competencyLanguage(this.contentForm?.controls?.lang?.value) ||
      competencyLanguage((this.contentMeta as any)?.lang) ||
      this.configSvc.activeLocale?.locals[0] ||
      'en'
    this.editorService.getAllEntities(lang).subscribe((res: any) => {
      this.proficiencyList = res.result.entity
      let combinedArray = ''
      if (this.competencies && this.competencies.length > 0) {
        combinedArray = this.competencies.map((element: any) => {
          const matchingValue = this.proficiencyList.find((value: any) => value.entityId == element.competencyId)
          const finalComp = {
            ...element,
            code: matchingValue?.code,
          }
          return finalComp
        })
      }

      this.addedCompetency = combinedArray
    })
  }

  /**
   * The course's language when this form is editing one of its lessons, so a lesson with no
   * language starts in its course's language; undefined for the course itself.
   */
  private parentLanguage(meta: { identifier?: string } | null | undefined): unknown {
    if (!this.parentContent || !meta || meta.identifier === this.parentContent) {
      return undefined
    }
    try {
      return this.contentService.getUpdatedMeta(this.parentContent)?.lang
    } catch {
      return undefined
    }
  }

  storeData() {
    try {
      const originalMeta = this.contentService.getOriginalMeta(this.contentMeta.identifier)
      if (originalMeta && this.isEditEnabled) {
        const expiryDate = this.contentForm.value.expiryDate
        const currentMeta: NSContent.IContentMeta = JSON.parse(JSON.stringify(this.contentForm.value))
        const exemptArray = [
          'application/quiz',
          'application/x-mpegURL',
          'audio/mpeg',
          'video/mp4',
          'application/vnd.ekstep.html-archive',
          'application/json',
        ]
        if (exemptArray.includes(originalMeta.mimeType)) {
          currentMeta.artifactUrl = originalMeta.artifactUrl
          currentMeta.mimeType = originalMeta.mimeType
        }
        if (!currentMeta.duration && originalMeta.duration) {
          currentMeta.duration = originalMeta.duration
        }
        if (!currentMeta.appIcon && originalMeta.appIcon) {
          currentMeta.appIcon = originalMeta.appIcon
          currentMeta.thumbnail = originalMeta.thumbnail
        }
        // currentMeta.resourceType=currentMeta.categoryType;

        if (currentMeta.status === 'Draft') {
          const parentData = this.contentService.parentUpdatedMeta()

          if (parentData && currentMeta.identifier !== parentData.identifier) {
            //   currentMeta.thumbnail = parentData.thumbnail !== '' ? parentData.thumbnail : currentMeta.thumbnail
            // currentMeta.appIcon = parentData.appIcon !== '' ? parentData.appIcon : currentMeta.appIcon
            //  if (!currentMeta.posterImage) {
            //   currentMeta.posterImage = parentData.posterImage !== '' ? parentData.posterImage : currentMeta.posterImage
            //  }
            currentMeta.cneName = ''
            if (!currentMeta.subTitle) {
              currentMeta.subTitle = parentData.subTitle !== '' ? parentData.subTitle.trim() : currentMeta.subTitle.trim()
              currentMeta.purpose = parentData.subTitle !== '' ? parentData.subTitle.trim() : currentMeta.subTitle.trim()
            }
            if (!currentMeta.body) {
              currentMeta.body = parentData.body !== '' ? parentData.body : currentMeta.body
            }

            if (!currentMeta.instructions) {
              currentMeta.instructions = parentData.instructions !== '' ? parentData.instructions.trim() : currentMeta.instructions.trim()
            }

            if (!currentMeta.categoryType) {
              currentMeta.categoryType = parentData.categoryType !== '' ? parentData.categoryType : currentMeta.categoryType
            }
            if (!currentMeta.resourceType) {
              currentMeta.resourceType = parentData.resourceType !== '' ? parentData.resourceType : currentMeta.resourceType
            }

            if (!currentMeta.sourceName) {
              currentMeta.sourceName = parentData.sourceName !== '' ? parentData.sourceName : currentMeta.sourceName
            }
            if (!currentMeta.lang) {
              currentMeta.lang = parentData.lang !== '' ? parentData.lang : currentMeta.lang
            }
          }
        }
        // if(currentMeta.categoryType && !currentMeta.resourceType){
        //   currentMeta.resourceType = currentMeta.categoryType
        // }

        // if(currentMeta.resourceType && !currentMeta.categoryType){
        //   currentMeta.categoryType = currentMeta.resourceType
        // }

        const meta = <any>{}
        if (this.canExpiry) {
          currentMeta.expiryDate = `${expiryDate.toISOString().replaceAll(/-/g, '').replaceAll(/:/g, '').split('.')[0]}+0000`
        }
        Object.keys(currentMeta).forEach(v => {
          if (
            v !== 'versionKey' &&
            v !== 'visibility' &&
            JSON.stringify(currentMeta[v as keyof NSContent.IContentMeta]) !==
              JSON.stringify(originalMeta[v as keyof NSContent.IContentMeta]) &&
            v !== 'jobProfile'
          ) {
            if (
              currentMeta[v as keyof NSContent.IContentMeta] ||
              // (this.authInitService.authConfig[v as keyof IFormMeta].type === 'boolean' &&
              currentMeta[v as keyof NSContent.IContentMeta] === false
            ) {
              meta[v as keyof NSContent.IContentMeta] = currentMeta[v as keyof NSContent.IContentMeta]
            } else {
              const fallback = configDefault(this.authInitService.authConfig, v, originalMeta.contentType)
              if (fallback !== NO_CONFIG_DEFAULT && v !== 'isIframeSupported') {
                meta[v as keyof NSContent.IContentMeta] = fallback
              }
            }
          } else if (v === 'versionKey') {
            meta[v as keyof NSContent.IContentMeta] = originalMeta[v as keyof NSContent.IContentMeta]
          } else if (v === 'visibility') {
            // if (currentMeta['contentType'] === 'CourseUnit' && currentMeta[v] !== 'Parent') {
            //   // console.log('%c COURSE UNIT ', 'color: #f5ec3d', meta[v],  currentMeta[v])
            //   meta[v as keyof NSContent.IContentMeta] = 'Default'
            // }
          }

          // else if(v === 'visibility') {
          //   console.log('VISIBILITY ', currentMeta['contentType'])
          //   if(currentMeta['contentType'] === 'Resource' && originalMeta['depth'] === 2 && currentMeta[v] !== 'Parent') {
          //     console.log('%c RESOURCE DEPTH 2 ', 'color: #d9388b', meta[v], currentMeta[v])
          //       meta[v as keyof NSContent.IContentMeta] = 'Parent'
          //   } else if(currentMeta['contentType'] === 'Resource' && originalMeta['depth'] === 1) {
          //     console.log('%c RESOURCE DEPTH 1 ', 'color: #38d9c9')
          //   } else if(currentMeta['contentType'] === 'CourseUnit' && currentMeta[v] !== 'Parent') {
          //     console.log('%c COURSE UNIT ', 'color: #f5ec3d', meta[v],  currentMeta[v])
          //       meta[v as keyof NSContent.IContentMeta] = 'Parent'
          //   }
          // }
        })

        if (this.stage >= 1 && !this.type) {
          delete meta.artifactUrl
        }
        this.contentService.setUpdatedMeta(meta, this.contentMeta.identifier)
      }
    } catch (ex) {
      // tslint:disable-next-line:no-console
      console.log(ex)
      this.snackBar.open('Please Save Parent first and refresh page.')
      if (ex) {
        // this.saveParent = true
        // this.emitSaveData(true)
      }
      // this.contentService.parentContent
    }
  }
  // emitSaveData(flag: boolean) {
  //   if (flag) {
  //     //this.saveParent = 1
  //     //if (this.saveParent === 1) {
  //       this.data.emit('save')
  //     //}
  //     //this.saveParent = 2
  //   }
  // }

  updateContentService(meta: string, value: any, event = false) {
    this.contentForm.controls[meta].setValue(value, { events: event })
    this.contentService.setUpdatedMeta({ [meta]: value } as any, this.contentMeta.identifier)
  }

  addCreatorDetails(event: MatChipInputEvent): void {
    const input = event.input
    const value = (event.value || '').trim()
    if (value && !hasChip(this.contentForm.controls.creatorDetails.value, value)) {
      this.contentForm.controls.creatorDetails.value.push({ id: '', name: value })
      this.contentForm.controls.creatorDetails.setValue(this.contentForm.controls.creatorDetails.value)
    }
    // Reset the input value
    if (input) {
      input.value = ''
    }
  }

  addToFormControl(event: MatAutocompleteSelectedEvent, fieldName: string): void {
    const value = (event.option.value || '').trim()
    if (value && !hasChip(this.contentForm.controls[fieldName].value, value)) {
      this.contentForm.controls[fieldName].value.push(value)
      this.contentForm.controls[fieldName].setValue(this.contentForm.controls[fieldName].value)
    }

    this[`${fieldName}View` as keyof EditMetaComponent].nativeElement.value = ''
    this[`${fieldName}Ctrl` as keyof EditMetaComponent].setValue(null)
  }

  // uploadAppIcon(file: File) {
  //   const formdata = new FormData()
  //   const fileName = file.name.replace(/[^A-Za-z0-9.]/g, '')
  //   if (
  //     !(
  //       IMAGE_SUPPORT_TYPES.indexOf(
  //         `.${fileName
  //           .toLowerCase()
  //           .split('.')
  //           .pop()}`,
  //       ) > -1
  //     )
  //   ) {
  //     this.snackBar.openFromComponent(NotificationComponent, {
  //       data: {
  //         type: Notify.INVALID_FORMAT,
  //       },
  //       duration: NOTIFICATION_TIME * 1000,
  //     })
  //     return
  //   }

  //   if (file.size > IMAGE_MAX_SIZE) {
  //     this.snackBar.openFromComponent(NotificationComponent, {
  //       data: {
  //         type: Notify.SIZE_ERROR,
  //       },
  //       duration: NOTIFICATION_TIME * 1000,
  //     })
  //     return
  //   }

  //   const dialogRef = this.dialog.open(NewImageCropComponent, {
  //     width: '70%',
  //     data: {
  //       isRoundCrop: false,
  //       imageFile: file,
  //       width: 265,
  //       height: 150,
  //       isThumbnail: true,
  //       imageFileName: fileName,
  //     },
  //   })

  //   dialogRef.afterClosed().subscribe({
  //     next: (result: File) => {
  //       if (result) {
  //         formdata.append('content', result, fileName)
  //         this.loader.changeLoad.next(true)
  //         this.uploadService
  //           .upload(formdata, {
  //             contentId: this.contentMeta.identifier,
  //             contentType: CONTENT_BASE_STATIC,
  //           })
  //           .subscribe(
  //             data => {
  //               if (data.code) {
  //                 this.loader.changeLoad.next(false)
  //                 this.canUpdate = false
  //                 this.contentForm.controls.appIcon.setValue(data.artifactURL)
  //                 this.contentForm.controls.thumbnail.setValue(data.artifactURL)
  //                 this.contentForm.controls.posterImage.setValue(data.artifactURL)
  //                 this.canUpdate = true
  //                 this.storeData()
  //                 this.snackBar.openFromComponent(NotificationComponent, {
  //                   data: {
  //                     type: Notify.UPLOAD_SUCCESS,
  //                   },
  //                   duration: NOTIFICATION_TIME * 1000,
  //                 })
  //               }
  //             },
  //             () => {
  //               this.loader.changeLoad.next(false)
  //               this.snackBar.openFromComponent(NotificationComponent, {
  //                 data: {
  //                   type: Notify.UPLOAD_FAIL,
  //                 },
  //                 duration: NOTIFICATION_TIME * 1000,
  //               })
  //             },
  //           )
  //       }
  //     },
  //   })
  // }
  // uploadSourceIcon(file: File) {
  //   const formdata = new FormData()
  //   const fileName = file.name.replace(/[^A-Za-z0-9.]/g, '')
  //   if (
  //     !(
  //       IMAGE_SUPPORT_TYPES.indexOf(
  //         `.${fileName
  //           .toLowerCase()
  //           .split('.')
  //           .pop()}`,
  //       ) > -1
  //     )
  //   ) {
  //     this.snackBar.openFromComponent(NotificationComponent, {
  //       data: {
  //         type: Notify.INVALID_FORMAT,
  //       },
  //       duration: NOTIFICATION_TIME * 1000,
  //     })
  //     return
  //   }

  //   if (file.size > IMAGE_MAX_SIZE) {
  //     this.snackBar.openFromComponent(NotificationComponent, {
  //       data: {
  //         type: Notify.SIZE_ERROR,
  //       },
  //       duration: NOTIFICATION_TIME * 1000,
  //     })
  //     return
  //   }

  //   const dialogRef = this.dialog.open(NewImageCropComponent, {
  //     width: '70%',
  //     data: {
  //       isRoundCrop: false,
  //       imageFile: file,
  //       width: 72,
  //       height: 72,
  //       isThumbnail: true,
  //       imageFileName: fileName,
  //     },
  //   })

  //   dialogRef.afterClosed().subscribe({
  //     next: (result: File) => {
  //       if (result) {
  //         formdata.append('content', result, fileName)
  //         this.loader.changeLoad.next(true)
  //         this.uploadService
  //           .upload(formdata, {
  //             contentId: this.contentMeta.identifier,
  //             contentType: CONTENT_BASE_STATIC,
  //           })
  //           .subscribe(
  //             data => {
  //               if (data.code) {
  //                 this.loader.changeLoad.next(false)
  //                 this.canUpdate = false
  //                 this.contentForm.controls.creatorLogo.setValue(data.artifactURL)
  //                 this.contentForm.controls.creatorThumbnail.setValue(data.artifactURL)
  //                 this.contentForm.controls.creatorPosterImage.setValue(data.artifactURL)
  //                 this.canUpdate = true
  //                 this.storeData()
  //                 this.snackBar.openFromComponent(NotificationComponent, {
  //                   data: {
  //                     type: Notify.UPLOAD_SUCCESS,
  //                   },
  //                   duration: NOTIFICATION_TIME * 1000,
  //                 })
  //               }
  //             },
  //             () => {
  //               this.loader.changeLoad.next(false)
  //               this.snackBar.openFromComponent(NotificationComponent, {
  //                 data: {
  //                   type: Notify.UPLOAD_FAIL,
  //                 },
  //                 duration: NOTIFICATION_TIME * 1000,
  //               })
  //             },
  //           )
  //       }
  //     },
  //   })
  // }

  uploadAppIcon(file: File) {
    const formdata = new FormData()
    const fileName = file.name.replaceAll(/[^A-Za-z0-9.]/g, '')
    if (!(IMAGE_SUPPORT_TYPES.indexOf(`.${fileName.toLowerCase().split('.').pop()}`) > -1)) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_FORMAT,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      return
    }

    if (file.size > IMAGE_MAX_SIZE) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.SIZE_ERROR,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      return
    }

    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = () => {
      const img = new Image()
      img.src = reader.result as string
      img.onload = () => {
        if (img.width < 760 || img.height < 400) {
          this.snackBar.open(`Image resolution must be at least 760 x 400 px. Current: ${img.width} x ${img.height} px`, undefined, {
            duration: 4000,
          })
          return
        }
        this.openThumbnailCropDialog(file, fileName, formdata)
      }
    }
  }

  private openThumbnailCropDialog(file: File, fileName: string, formdata: FormData) {
    const dialogRef = this.dialog.open(NewImageCropComponent, {
      width: '70%',
      data: {
        isRoundCrop: false,
        imageFile: file,
        width: 256,
        height: 150,
        isThumbnail: true,
        imageFileName: fileName,
      },
    })
    this.uploadCroppedAsset(dialogRef, fileName, formdata)
  }
  uploadSourceIcon(file: File) {
    const formdata = new FormData()
    const fileName = file.name.replaceAll(/[^A-Za-z0-9.]/g, '')
    if (!(IMAGE_SUPPORT_TYPES.indexOf(`.${fileName.toLowerCase().split('.').pop()}`) > -1)) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_FORMAT,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      return
    }

    if (file.size > IMAGE_MAX_SIZE) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.SIZE_ERROR,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      return
    }

    const dialogRef = this.dialog.open(NewImageCropComponent, {
      width: '70%',
      data: {
        isRoundCrop: false,
        imageFile: file,
        width: 72,
        height: 72,
        isThumbnail: true,
        imageFileName: fileName,
      },
    })

    dialogRef.afterClosed().subscribe({
      next: (result: File) => {
        if (result) {
          formdata.append('content', result, fileName)
          this.loader.setLabel('Uploading the image')
          this.loader.changeLoad.next(true)
          this.uploadService
            .upload(
              formdata,
              {
                contentId: this.contentMeta.identifier,
                contentType: CONTENT_BASE_STATIC,
              },
              undefined,
              false,
              (percent, sent) => this.loader.uploadProgress(percent, sent),
            )
            .subscribe(
              data => {
                if (data.result) {
                  this.loader.changeLoad.next(false)
                  this.canUpdate = false
                  this.contentForm.controls.creatorLogo.setValue(data.result.artifactUrl)
                  this.contentForm.controls.creatorThumbnail.setValue(data.result.artifactUrl)
                  this.contentForm.controls.creatorPosterImage.setValue(data.result.artifactUrl)
                  this.canUpdate = true
                  this.storeData()
                  this.snackBar.openFromComponent(NotificationComponent, {
                    data: {
                      type: Notify.UPLOAD_SUCCESS,
                    },
                    duration: NOTIFICATION_TIME * 1000,
                  })
                } else {
                  this.loader.changeLoad.next(false)
                  this.snackBar.openFromComponent(NotificationComponent, {
                    data: { type: Notify.UPLOAD_FAIL },
                    duration: NOTIFICATION_TIME * 1000,
                  })
                }
              },
              () => {
                this.loader.changeLoad.next(false)
                this.snackBar.openFromComponent(NotificationComponent, {
                  data: {
                    type: Notify.UPLOAD_FAIL,
                  },
                  duration: NOTIFICATION_TIME * 1000,
                })
              },
            )
        }
      },
    })
  }

  generateUrl(oldUrl: any) {
    //const chunk = oldUrl.split('/')
    //const newChunk = environment.azureHost.split('/')
    // @ts-ignore: Unreachable code error
    this.bucket = window['env']['azureBucket']
    if (oldUrl.includes(this.bucket)) {
      return oldUrl
    }
    // const newChunk = this.bucket
    // const newLink = []
    // for (let i = 0; i < chunk.length; i += 1) {
    //   console.log(i)
    //   if (i === 2) {
    //     newLink.push(newChunk[i])
    //   } else if (i === 3) {
    //     newLink.push(environment.azureBucket)
    //   } else {
    //     newLink.push(chunk[i])
    //   }
    // }
    // const newUrl = newLink.join('/')
    // console.log(newUrl)
    // return newUrl
    return oldUrl
  }

  addEmployee(event: MatAutocompleteSelectedEvent, field: string) {
    if (event.option.value && event.option.value.id) {
      if (hasChip(this.contentForm.controls[field].value, { id: event.option.value.id, name: event.option.value.displayName })) {
        // Already on the list: say so instead of adding the same person twice.
        this[`${field}View` as keyof EditMetaComponent].nativeElement.value = ''
        this[`${field}Ctrl` as keyof EditMetaComponent].setValue(null)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: { type: Notify.DATA_PRESENT },
          duration: NOTIFICATION_TIME * 1000,
        })
        return
      }
      this.loader.setLabel('Adding the person')
      this.loader.changeLoad.next(true)
      const observable =
        ['trackContacts', 'publisherDetails'].includes(field) && this.accessService.authoringConfig.doUniqueCheck
          ? this.editorService
              .checkRole(event.option.value.id)
              .pipe(
                map(
                  (v: string[]) =>
                    v.includes('admin') ||
                    v.includes('editor') ||
                    (field === 'trackContacts' && v.includes('reviewer')) ||
                    (field === 'publisherDetails' && v.includes('publisher')) ||
                    (field === 'publisherDetails' && event.option.value.id === this.accessService.userId),
                ),
              )
          : of(true)
      observable.subscribe(
        (data: boolean) => {
          if (data) {
            this.contentForm.controls[field].value.push({
              id: event.option.value.id,
              name: event.option.value.displayName,
            })
            this.contentForm.controls[field].setValue(this.contentForm.controls[field].value)
          } else {
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.NO_ROLE,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          }
          this[`${field}View` as keyof EditMetaComponent].nativeElement.value = ''
          this[`${field}Ctrl` as keyof EditMetaComponent].setValue(null)
        },
        () => {
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
        () => {
          this.loader.changeLoad.next(false)
          this[`${field}View` as keyof EditMetaComponent].nativeElement.value = ''
          this[`${field}Ctrl` as keyof EditMetaComponent].setValue(null)
        },
      )
    }
  }

  private fetchAudience() {
    if ((this.audienceCtrl.value || '').trim()) {
      this.audienceList = this.ordinals.audience.filter((v: any) => v.toLowerCase().indexOf(this.audienceCtrl.value.toLowerCase()) > -1)
    } else {
      this.audienceList = this.ordinals.audience.slice()
    }
  }

  // Byte budget for the course Description (`instructions`) — drives the counter and
  // the over-limit message. Capped in UTF-8 bytes (not chars) because the search
  // indexer's Elasticsearch keyword limit is byte-based; see byte-length.validator.ts.
  get maxInstructionsBytes(): number {
    return MAX_INSTRUCTIONS_BYTES
  }

  get instructionsByteLength(): number {
    return utf8ByteLength(this.contentForm && this.contentForm.controls.instructions ? this.contentForm.controls.instructions.value : '')
  }

  createForm() {
    this.contentForm = this.formBuilder.group({
      accessPaths: [],
      accessibility: [],
      appIcon: new FormControl('', [Validators.required]),
      artifactUrl: [],
      audience: [],
      body: [],
      catalogPaths: [],
      category: [],
      categoryType: [],
      certificationList: [],
      certificationUrl: [],
      clients: [],
      complexityLevel: [],
      concepts: [],
      contentIdAtSource: [],
      contentType: [],
      creatorContacts: [],
      customClassifiers: [],
      description: [],
      dimension: [],
      duration: new FormControl('', [Validators.required]),
      editors: [],
      equivalentCertifications: [],
      expiryDate: [],
      exclusiveContent: [],
      idealScreenSize: [],
      identifier: [],
      introductoryVideo: [],
      introductoryVideoIcon: [],
      isExternal: [],
      // isIframeSupported: [],
      // isRejected: [],
      fileType: [],
      jobProfile: [],
      kArtifacts: [],
      keywords: [],
      learningMode: [],
      learningObjective: [],
      learningTrack: [],
      locale: [],
      mimeType: [],
      name: [],
      nodeType: [],
      org: [],
      gatingEnabled: new FormControl(''),
      courseVisibility: new FormControl(''),
      selfAssessment: new FormControl(''),
      issueCertification: false,
      creatorDetails: [],
      // passPercentage: [],
      plagScan: [],
      playgroundInstructions: [],
      playgroundResources: [],
      postContents: [],
      posterImage: [],
      preContents: [],
      preRequisites: [],
      projectCode: [],
      publicationId: [],
      publisherDetails: [],
      references: [],
      region: [],
      registrationInstructions: [],
      resourceCategory: [],
      resourceType: [],
      sampleCertificates: [],
      skills: [],
      softwareRequirements: [],
      sourceName: new FormControl(''),
      creatorLogo: [],
      creatorPosterImage: [],
      creatorThumbnail: [],
      status: [],
      // studyDuration: [],
      studyMaterials: [],
      subTitle: new FormControl('', [Validators.required]),
      subTitles: [],
      systemRequirements: [],
      thumbnail: new FormControl('', [Validators.required]),
      trackContacts: [],
      transcoding: [],
      unit: [],
      verifiers: [],
      visibility: [],
      instructions: new FormControl('', [Validators.required, maxByteLengthValidator(MAX_INSTRUCTIONS_BYTES)]),
      versionKey: '', // (new Date()).getTime()
      purpose: '',
      lang: new FormControl('', [Validators.required]),
      cneName: new FormControl(''),
    })
    // tslint:disable-next-line:no-console
    console.log('form validation', this.contentForm)

    // Tell the parent stepper whether the course-details form is currently valid,
    // both now (initial state) and on every subsequent status change, so it can
    // keep the Next button disabled until all mandatory fields are filled.
    this.validityChange.emit(this.contentForm.valid)
    this.contentForm.statusChanges.pipe(distinctUntilChanged()).subscribe(() => this.validityChange.emit(this.contentForm.valid))

    this.contentForm.valueChanges.pipe(debounceTime(500)).subscribe(() => {
      if (this.canUpdate) {
        this.storeData()
        // this.contentForm.controls.publisherDetails.setValue(
        //   this.contentForm.controls.publisherDetails.value
        // )

        // this.contentForm.controls.trackContacts.setValue(
        //   this.contentForm.controls.trackContacts.value
        // )
      }
    })

    this.contentForm.controls.contentType.valueChanges.subscribe(() => {
      this.changeResourceType()
      this.filterOrdinals()
      this.changeMimeType()
      this.contentForm.controls.category.setValue(this.contentForm.controls.contentType.value)
    })

    if (this.stage === 1) {
      this.contentForm.controls.creatorContacts.valueChanges.subscribe(() => {
        this.contentForm.controls.publisherDetails.setValue(this.contentForm.controls.creatorContacts.value || [])
      })
    }

    //     this.contentForm.controls.publisherDetails.valueChanges.subscribe(() => {
    //   this.contentForm.controls.publisherDetails.setValue(
    //     this.contentForm.controls.publisherDetails.value || [],
    //   )
    // })

    // resourceType
    this.contentForm.controls.resourceType.valueChanges.subscribe(() => {
      this.contentForm.controls.categoryType.setValue(this.contentForm.controls.resourceType.value)
      // this.contentForm.controls.resourceType.setValue(this.contentForm.controls.resourceType.value)
    })

    this.contentForm.controls.resourceCategory.valueChanges.subscribe(() => {
      this.contentForm.controls.customClassifiers.setValue(this.contentForm.controls.resourceCategory.value)
    })
  }

  setPurposeValue(sub: any) {
    this.contentForm.controls.purpose.setValue(sub.trim())
  }

  // removeCatalog(index: number) {
  //   const catalogs = this.contentForm.controls.catalogPaths.value
  //   catalogs.splice(index, 1)
  //   this.contentForm.controls.catalogPaths.setValue(catalogs)
  // }

  // removeCommonFromCatalog(catalogs: string[]): string[] {
  //   const newCatalog: any[] = []
  //   catalogs.forEach(catalog => {
  //     let start = 0
  //     let end = 0
  //     start = catalog.indexOf('>')
  //     end = catalog.length
  //     newCatalog.push(catalog.slice(start + 1, end))
  //   })
  //   return newCatalog
  // }

  onSubmit() {
    this.courseEditFormSubmit.emit(true)
  }

  /**
   * Wires the employee autocomplete for one contact picker.
   *
   * The five pickers on this form each had their own copy of this pipeline, byte
   * identical apart from the role passed to fetchEmployeeList. Debounce, ignore
   * non-string values, look the employee up, and clear the fetching flag on either
   * outcome -- including the error path, which must not leave the spinner running.
   */
  private wireEmployeeLookup(control: FormControl, role?: string): void {
    control.valueChanges
      .pipe(
        debounceTime(500),
        distinctUntilChanged(),
        filter(val => typeof val === 'string'),
        switchMap((value: string) => {
          if (typeof value === 'string' && value) {
            this.employeeList = <any[]>[]
            this.fetchTagsStatus = 'fetching'
            return role ? this.editorService.fetchEmployeeList(value, role) : this.editorService.fetchEmployeeList(value)
          }
          return of([])
        }),
      )
      .subscribe(
        users => {
          this.employeeList = users || <string[]>[]
          this.fetchTagsStatus = 'done'
        },
        () => {
          this.fetchTagsStatus = 'done'
        },
      )
  }
}
