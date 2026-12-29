import { lastValueFrom, of } from 'rxjs'
import { FormGroup, FormControl, Validators, FormBuilder } from '@angular/forms'

import { Component, OnInit, Input, ChangeDetectorRef, signal } from '@angular/core'

import { NavigationBehaviorOptions, Router } from '@angular/router'

import { ICreateEntity } from '@ws/author/src/lib/interface/create-entity'

import { MatSnackBar } from '@angular/material/snack-bar'
import { MatDialog } from '@angular/material/dialog'
import { LoaderService } from '@ws/author/src/lib/services/loader.service'

import { CreateService } from '../create/create.service'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { ErrorParserComponent } from '@ws/author/src/lib/modules/shared/components/error-parser/error-parser.component'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { AuthInitService } from '@ws/author/src/lib/services/init.service'

import { AccessControlService } from '@ws/author/src/lib/modules/shared/services/access-control.service'

import { IprDialogComponent } from '@ws/author/src/lib/modules/shared/components/ipr-dialog/ipr-dialog.component'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { catchError, mergeMap } from 'rxjs/operators'

import { IMAGE_MAX_SIZE, IMAGE_SUPPORT_TYPES } from '../../../../../constants/upload'

import { ConfigurationsService } from '../../../../../../../../../../library/ws-widget/utils/src/lib/services/configurations.service'

import { ImageCropComponent } from '../../../../../../../../../../library/ws-widget/utils/src/public-api'

import { NSApiRequest } from '../../../../../interface/apiRequest'

import { HttpClient } from '@angular/common/http'

import { AUTHORING_BASE, CONTENT_BASE_STATIC } from '../../../../../constants/apiEndpoints'

import { UploadService } from '../../../editor/shared/services/upload.service'

// import { environment } from '../../../../../../../../../../src/environments/environment'

import { ActivatedRoute } from '@angular/router'

import { CollectionStoreService } from '../../../../../../../../author/src/lib/routing/modules/editor/routing/modules/collection/services/store.service'

import { EditorContentService } from 'project/ws/author/src/lib/routing/modules/editor/services/editor-content.service'

import { CollectionResolverService } from 'project/ws/author/src/lib/routing/modules/editor/routing/modules/collection/services/resolver.service'

import { NSContent } from '@ws/author/src/lib/interface/content'

import moment from 'moment'

import { ContentProgressService } from '@ws-widget/collection'

import { randomInt } from '@ws-widget/utils'

import { CompetencyLevelLink, levelChildName, levelFromName, withLevelLink } from '@ws/author/src/lib/utils/competency-levels'

import {
  CompetencyInfo,
  CompetencyRef,
  levelChildCompetencyInfo,
  selfAssessmentCompetencyInfo,
} from '@ws/author/src/lib/utils/competency-info'
@Component({
  standalone: false,
  // tslint:disable-next-line:component-selector
  selector: 'ws-author-create-course',
  templateUrl: './create-course.component.html',
  styleUrls: ['./create-course.component.scss'],
  providers: [CollectionStoreService, CollectionResolverService],
})
export class CreateCourseComponent implements OnInit {
  @Input() content: any
  lang: string = 'en' // Default to English
  currentContent!: string
  currentCourseId!: string
  language = ''
  entity: ICreateEntity[] = []
  resourceEntity!: ICreateEntity
  courseData: any
  iprAccepted = false
  identifier: any
  infoType: string = ''
  canUpdate = true
  contentForm!: FormGroup
  bucket: string = ''
  imageTypes = IMAGE_SUPPORT_TYPES
  isSelfAssessment = false
  languageList: any[] = [
    {
      name: 'English',
      value: 'en',
    },
    {
      name: 'Hindi',
      value: 'hi',
    },
  ]
  addResourceModule: any = {}
  resourseSelected: string = ''
  searchComp: any = ''
  proficiencyList: any
  /** Self assessment creation: whether the competency list for the chosen language has arrived. */
  readonly competencyListState = signal<'loading' | 'ready' | 'error'>('loading')
  /** Only the latest list request may fill the list: a slow earlier language must not overwrite it. */
  private competencyRequest = 0
  /** Self assessment creation: the competency, as competencies_v1 names it. */
  private competency: CompetencyRef | null = null
  /** Self assessment creation: each created child's level, built up as each level is added. */
  private levelLinks: CompetencyLevelLink[] = []
  constructor(
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private svc: CreateService,
    private router: Router,
    private loaderService: LoaderService,
    private dialog: MatDialog,
    private authInitService: AuthInitService,
    private accessControlSvc: AccessControlService,
    private editorService: EditorService,
    private formBuilder: FormBuilder,
    private configSvc: ConfigurationsService,
    private loader: LoaderService,
    private http: HttpClient,
    private route: ActivatedRoute,
    private uploadService: UploadService,
    private storeService: CollectionStoreService,
    private editorStore: EditorContentService,
    private resolverService: CollectionResolverService,
    private progressSvc: ContentProgressService,
    private cdr: ChangeDetectorRef,
  ) {}
  createCourseForm!: FormGroup
  createSelfAssessmentForm!: FormGroup
  proficiency: any
  getAllEntities: any
  ngOnInit() {
    // The list and the saved language must agree: start on the portal language when the form
    // offers it, else English, and record it on the form so creation saves the same language.
    const locale = this.configSvc.activeLocale?.locals[0] || 'en'
    const startLang = this.languageList.some(option => option.value === locale) ? locale : 'en'
    this.lang = startLang

    this.route.queryParams.subscribe(params => {
      // Access individual query parameters
      const value = params['status']
      if (value == 'selfAssessment') {
        this.isSelfAssessment = true
      }
    })
    this.createCourseForm = this.fb.group({
      courseName: new FormControl('', [Validators.required]),
      // courseSummary: new FormControl(''),
      courseDescription: new FormControl('', [Validators.required]),
      appIcon: new FormControl([]),
    })
    this.createSelfAssessmentForm = this.fb.group({
      lang: new FormControl(startLang),
      proficiency: new FormControl('', [Validators.required]),
    })
    // Filter as the user types; skip when value is an object (option was just selected)
    this.createSelfAssessmentForm.controls['proficiency'].valueChanges.subscribe((val: any) => {
      if (typeof val === 'string') {
        this.onKey(val)
      }
    })
    this.loadCompetencies(startLang)
    this.authInitService.creationEntity.forEach(v => {
      // console.log('vvvvvvvv   ', v)
      if (!v.parent && v.available) {
        if (v.id === 'resource') {
          this.resourceEntity = v
        } else {
          // console.log('========  ')
          this.entity.push(v)
          if (this.entity[1]) {
            // this.content = this.entity[1]          // Here type is Learning Path
            this.content = this.entity[0] // Here type is course
          }
          v.enabled = true
          // this.entity.push(v)
        }
      }
    })

    this.loaderService.changeLoadState(false)
    // this.allLanguages = this.authInitService.ordinals.subTitles || []
    this.language = this.accessControlSvc.locale

    // const navigation = this.router.getCurrentNavigation()
    // if (navigation && navigation.extras && navigation.extras.state) {
    //   this.content = navigation.extras.state
    // }
  }

  // displayWith function for mat-autocomplete — shows "CODE - Name" in the input after selection
  displayCompetency = (option: any): string => {
    if (!option) return ''
    if (typeof option === 'string') return option
    return option.code ? `${option.code} - ${option.name}` : option.name || ''
  }

  onKey(value: string) {
    this.proficiencyList = this.search(value)
  }
  eventSelection(event: any) {
    this.proficiency = event
    this.createSelfAssessmentForm.controls['proficiency'].setValue(event, { emitEvent: false })
    this.createSelfAssessment(this.createSelfAssessmentForm)
  }
  search(value: string) {
    const filter = (value || '').toLowerCase()
    // Typing before the list arrives must not throw: searchComp starts as ''.
    const all = Array.isArray(this.searchComp) ? this.searchComp : []
    if (!filter) {
      return all
    }
    return all.filter((option: any) => {
      const nameMatches = option.name?.toLowerCase().includes(filter)
      const codeMatches = option.code?.toLowerCase().includes(filter)
      return nameMatches || codeMatches
    })
  }

  createSelfAssessmentCourse() {
    this.loaderService.setLabel('Creating your self assessment')
    this.loaderService.changeLoad.next(true)
    // proficiency is the entity object set by eventSelection — use it directly
    const competency = this.courseData.proficiency
    const lang = this.courseData.lang
    if (lang === 'hi') {
      this.courseData.courseName = competency['lang-hi-name'] || competency.name
      this.courseData.courseDescription = competency['lang-hi-description'] || competency.description
    } else {
      this.courseData.courseName = competency.name
      this.courseData.courseDescription = competency.description
    }
    console.log('complete', competency, this.courseData)

    if (!this.content || !competency || !this.courseData.proficiency.name) {
      // Nothing to create: take the loader down instead of leaving it up for good.
      this.loaderService.changeLoad.next(false)
      return
    }
    this.startCreationProgress(competency)
    this.svc
      .createV2({
        name: this.courseData,
        contentType: this.content.contentType,
        mimeType: this.content.mimeType,
        locale: this.language,
        primaryCategory: this.content.primaryCategory,
        ...(this.content.additionalMeta || {}),
      })
      .pipe(
        mergeMap((id: string) => {
          this.identifier = id
          const request = {
            category: {
              context: [
                {
                  type: 'course',
                  identifier: this.identifier.identifier,
                },
              ],
            },
          }
          // The forum is ancillary to the course. Chained bare, a failure here errored the
          // whole observable, so `next` never ran and the author was stranded on this page
          // with the content already created -- no metadata step, no navigation. The call
          // fails on production (only 4 of 648 live courses have a forum, Dec 2026); the
          // Kong route and services exist, so the likely cause is the NodeBB create-forum
          // plugin. Swallow it and carry on, as the content update below already does.
          return this.svc.createForum(request).pipe(catchError(() => of(null)))
        }),
      )
      .subscribe({
        next: () => {
          this.loaderService.setStep('create', 'done')
          this.loaderService.setStep('details', 'active')
          void (async () => {
            const competencies_obj = [
              {
                competencyName: this.courseData.courseName,
                competencyId: this.courseData.proficiency.entityId.toString(),
              },
            ]
            const link =
              'https://sunbirdcontent.s3-ap-south-1.amazonaws.com/content/do_1139718921061744641126/artifact/do_1139718921061744641126_1705553236239_justwhiteplainwhitewhitewallpaperpreview1705553235473.jpg'

            // competencyInfo mirrors competencies_v1; each level is added to it as its child is created.
            this.competency = { id: competencies_obj[0].competencyId, name: competencies_obj[0].competencyName }
            this.levelLinks = []
            const updateContentReq: any = {
              request: {
                content: {
                  competency: true,
                  competencies_v1: competencies_obj,
                  competencyInfo: selfAssessmentCompetencyInfo(this.competency, []),
                  lang: this.courseData.lang || 'en',
                  versionKey: this.identifier.versionKey,
                  appIcon: link,
                  thumbnail: link,
                },
              },
            }
            const updateResult = await lastValueFrom(
              this.editorService.updateNewContentV3(updateContentReq, this.identifier.identifier),
            ).catch((_error: any) => undefined)

            if (updateResult === undefined) {
              // The self assessment exists but its competency could not be saved: say so and
              // stop, rather than leaving the loader up for good (it used to hang here).
              this.loaderService.setStep('details', 'failed')
              this.creationFailed()
              return
            }
            this.loaderService.setStep('details', 'done')
            // No "creation in progress" toast here: the step card already shows each step,
            // and a second progress message under it only competed with it.

            // Map new API levels (levelNumber/levelName) to shape setContentType expects
            const levels: any[] = (competency.levels || []).map((l: any) => ({
              level: l.levelNumber,
              name: l.levelName,
              description: l.description || '',
            }))

            this.editorStore.parentContent = this.identifier.identifier
            this.editorService.readcontentV3(this.editorStore.parentContent).subscribe({
              next: (parentData: any) => {
                void (async () => {
                  this.courseData = parentData
                  this.getChildrenCount()

                  const contentDataMap = new Map<string, NSContent.IContentMeta>()
                  this.storeService.parentNode.push(parentData.identifier)
                  this.resolverService.buildTreeAndMap(
                    parentData,
                    contentDataMap,
                    this.storeService.flatNodeMap,
                    this.storeService.uniqueIdMap,
                    this.storeService.lexIdMap,
                  )
                  this.currentContent = this.identifier.identifier
                  this.currentCourseId = this.identifier.identifier
                  for (const content of contentDataMap.values()) {
                    this.editorStore.setOriginalMeta(content)
                  }
                  const currentNode = (this.storeService.lexIdMap.get(this.currentContent) as number[])[0]
                  this.storeService.currentParentNode = currentNode
                  this.storeService.currentSelectedNode = currentNode

                  if (levels.length > 0) {
                    this.loaderService.changeLoad.next(true)
                    this.levelLinks = []
                    const failedLevels: number[] = []
                    for (const [index, level] of levels.entries()) {
                      this.loaderService.setStep(`level-${index}`, 'active')
                      this.courseData = await this.editorService.readcontentV3(this.editorStore.parentContent).toPromise()
                      this.editorStore.setOriginalMeta(parentData)
                      const created = await this.setContentType('assessment', level, '')
                      this.loaderService.setStep(`level-${index}`, created === false ? 'failed' : 'done')
                      if (created === false) {
                        failedLevels.push(level.level)
                      }
                    }
                    this.notifyFailedLevels(failedLevels)
                  }
                  // One card to the end: "Opening the editor" turns until the builder has opened,
                  // then it is ticked and the card fades (handOff). Clearing the steps here used to
                  // swap the card for a bare "Please wait..." until the builder turned the loader off.
                  void this.openEditor(`/author/editor/${this.editorStore.parentContent}/collection`, { state: this.courseData })
                })()
              },
              // A failed read of the new self assessment used to leave the loader up for good.
              error: () => this.creationFailed(),
            })
          })()
        },
        error: (error: any) => {
          if (error.status === 409) {
            this.dialog.open(ErrorParserComponent, {
              width: '80vw',
              height: '90vh',
              data: { errorFromBackendData: error.error },
            })
          }
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: { type: Notify.CONTENT_FAIL },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      })
  }
  /**
   * The creation shown step by step on the loading overlay: the self assessment, its
   * competency and language, each level (by its real name), then the editor.
   */
  private startCreationProgress(competency: any): void {
    const levels: any[] = Array.isArray(competency?.levels) ? competency.levels : []
    const name = typeof this.courseData?.courseName === 'string' ? this.courseData.courseName : ''
    const levelCount = levels.length === 1 ? '1 level' : `${levels.length} levels`
    this.loaderService.startProgress(
      'Creating your self assessment',
      [
        { id: 'create', label: 'Creating the self assessment' },
        { id: 'details', label: 'Saving its competency and language' },
        ...levels.map((level: any, index: number) => ({
          id: `level-${index}`,
          label: levelChildName({ level: level?.levelNumber, name: level?.levelName || 'Resource' }),
        })),
        { id: 'open', label: 'Opening the editor' },
      ],
      levels.length > 0 ? `${name} · ${levelCount}` : name,
    )
    this.loaderService.setStep('create', 'active')
  }

  /** Creation stopped part-way: take the loader down and tell the author. */
  /**
   * The last step of creating: open the editor with the card still up (handOff), mark the step
   * failed if it did not open, and end the loader either way. Never rejects.
   */
  async openEditor(url: string, extras?: NavigationBehaviorOptions): Promise<void> {
    this.loaderService.handOff('open')
    try {
      const opened = extras ? await this.router.navigateByUrl(url, extras) : await this.router.navigateByUrl(url)
      if (opened === false) {
        this.loaderService.setStep('open', 'failed')
      }
    } catch {
      this.loaderService.setStep('open', 'failed')
    } finally {
      this.loaderService.changeLoad.next(false)
    }
  }

  private creationFailed(): void {
    this.loaderService.changeLoad.next(false)
    this.snackBar.openFromComponent(NotificationComponent, {
      data: { type: Notify.CONTENT_FAIL },
      duration: NOTIFICATION_TIME * 1000,
    })
  }

  contentClicked() {
    this.loaderService.setLabel('Creating the course')
    this.loaderService.changeLoad.next(true)
    // const _name = this.createCourseForm.get('name')
    if (!this.content || !this.courseData.courseName) {
      // Nothing to create: take the loader down instead of leaving it up for good.
      this.loaderService.changeLoad.next(false)
      return
    }
    this.loaderService.startProgress(
      'Creating your course',
      [
        { id: 'create', label: 'Creating the course' },
        { id: 'details', label: 'Saving its details' },
        { id: 'history', label: 'Recording it in the course history' },
        { id: 'open', label: 'Opening the editor' },
      ],
      typeof this.courseData.courseName === 'string' ? this.courseData.courseName : undefined,
    )
    this.loaderService.setStep('create', 'active')
    this.svc
      .createV2({
        name: this.courseData,
        contentType: this.content.contentType,
        mimeType: this.content.mimeType,
        locale: this.language,
        primaryCategory: this.content.primaryCategory,
        ...(this.content.additionalMeta || {}),
      })
      .pipe(
        mergeMap((id: string) => {
          this.identifier = id
          const request = {
            category: {
              context: [
                {
                  type: 'course',
                  identifier: this.identifier.identifier,
                },
              ],
            },
          }
          // The forum is ancillary to the course. Chained bare, a failure here errored the
          // whole observable, so `next` never ran and the author was stranded on this page
          // with the content already created -- no metadata step, no navigation. The call
          // fails on production (only 4 of 648 live courses have a forum, Dec 2026); the
          // Kong route and services exist, so the likely cause is the NodeBB create-forum
          // plugin. Swallow it and carry on, as the content update below already does.
          return this.svc.createForum(request).pipe(catchError(() => of(null)))
        }),
      )
      .subscribe(
        async (data: any) => {
          this.loaderService.setStep('create', 'done')
          this.loaderService.setStep('details', 'active')
          const updateContentReq: any = {
            request: {
              content: {
                competency: false,
                versionKey: this.identifier.versionKey,
              },
            },
          }
          // tslint:disable-next-line:max-line-length
          const result = await this.editorService
            .updateNewContentV3(updateContentReq, this.identifier.identifier)
            .toPromise()
            .catch((_error: any) => {})
          // A failed update is not fatal (the course exists and opens), as before; it is shown as such.
          this.loaderService.setStep('details', result === undefined ? 'failed' : 'done')
          this.loaderService.setStep('history', 'active')
          console.log('this.configSvc!.userProfile!.userId', this.configSvc!.userProfile!.userName)
          let val = {
            userId: this.configSvc!.userProfile!.userId,
            username: this.configSvc!.userProfile!.userName,
            courseId: this.identifier.identifier,
            role: 'creator',
            comments: 'Course Created',
            currentStatus: 'course-created',
            nextStatus: 'Draft',
            readComments: false,
            createdDate: moment(new Date()).toISOString(),
            updatedDate: moment(new Date()).toISOString(),
          }
          const recorded = await this.progressSvc
            .addComment(val)
            .toPromise()
            .then(() => true)
            .catch((_error: any) => false)
          this.loaderService.setStep('history', recorded ? 'done' : 'failed')

          // Same ending as the self assessment: the card stays until the editor has opened,
          // then its last step is ticked and it fades.
          await this.openEditor(`/author/editor/${this.identifier.identifier}`)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.CONTENT_CREATE_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
        error => {
          if (error.status === 409) {
            this.dialog.open(ErrorParserComponent, {
              width: '80vw',
              height: '90vh',
              data: {
                errorFromBackendData: error.error,
              },
            })
          }
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.CONTENT_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      )
  }
  langSelected(selectedLang: string) {
    this.lang = selectedLang
    this.proficiency = null
    // Reset clears the autocomplete input display as well as the form value
    this.createSelfAssessmentForm.controls['proficiency'].reset('', { emitEvent: false })
    this.proficiencyList = []
    this.searchComp = []
    this.loadCompetencies(selectedLang)
  }

  /** Loads the competency list in one language; the page shows loading, error and empty states from it. */
  loadCompetencies(lang: string): void {
    const request = ++this.competencyRequest
    this.competencyListState.set('loading')
    this.getAllEntities = this.editorService.getAllEntities(lang).subscribe({
      next: (res: any) => {
        if (request !== this.competencyRequest) {
          return
        }
        const list = Array.isArray(res?.result?.entity) ? res.result.entity : []
        this.searchComp = list
        // Keep what the author already typed while the list was loading.
        const typed = this.createSelfAssessmentForm?.controls['proficiency'].value
        this.proficiencyList = typeof typed === 'string' && typed ? this.search(typed) : list
        this.competencyListState.set('ready')
      },
      error: () => {
        if (request !== this.competencyRequest) {
          return
        }
        this.proficiencyList = []
        this.searchComp = []
        this.competencyListState.set('error')
      },
    })
  }

  /** Retry after the competency list failed to load. */
  retryCompetencies(): void {
    this.loadCompetencies(this.createSelfAssessmentForm.controls['lang'].value || this.lang || 'en')
  }

  /** The language's display name, for the list's loading and empty messages. */
  get selectedLanguageName(): string {
    const value = this.createSelfAssessmentForm?.controls['lang'].value || this.lang
    return this.languageList.find(option => option.value === value)?.name || 'English'
  }
  createForm() {
    this.createCourseForm = this.formBuilder.group({
      name: new FormControl('', []),
    })
  }

  changeToDefaultImg($event: any) {
    $event.target.src = this.configSvc.instanceConfig ? this.configSvc.instanceConfig.logos.defaultContent : ''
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
    // The bucket-rewrite branch below is disabled, so without this the method
    // falls off the end and returns undefined for any URL that is not on
    // env.azureBucket -- the content is then fetched from `undefined`, which
    // fails silently. Environments whose content bucket differs from that
    // setting hit this for every artifact.
    return oldUrl
  }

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

    const dialogRef = this.dialog.open(ImageCropComponent, {
      width: '70%',
      data: {
        isRoundCrop: false,
        imageFile: file,
        width: 265,
        height: 150,
        isThumbnail: true,
        imageFileName: fileName,
      },
    })
    dialogRef.afterClosed().subscribe({
      next: (result: File) => {
        // Cancelling or closing the cropper returns nothing: upload only a real crop.
        if (result) {
          formdata.append('content', result, fileName)
          this.loader.setLabel('Uploading the image')
          this.loader.changeLoad.next(true)

          let randomNumber = ''
          // tslint:disable-next-line: no-increment-decrement
          for (let i = 0; i < 16; i++) {
            randomNumber += randomInt(10)
          }
          const requestBody: NSApiRequest.ICreateImageMetaRequestV2 = {
            request: {
              content: {
                code: randomNumber,
                contentType: 'Asset',
                createdBy: this.accessControlSvc.userId,
                creator: this.accessControlSvc.userName,
                mimeType: 'image/jpeg',
                mediaType: 'image',
                name: fileName,
                lang: ['English'],
                license: 'CC BY 4.0',
                primaryCategory: 'Asset',
              },
            },
          }

          this.http.post<NSApiRequest.ICreateMetaRequest>(`${AUTHORING_BASE}content/v3/create`, requestBody).subscribe(
            (meta: any) => {
              // return data.result.identifier
              this.uploadService
                .upload(
                  formdata,
                  {
                    contentId: meta.result.identifier,
                    contentType: CONTENT_BASE_STATIC,
                  },
                  undefined,
                  false,
                  (percent, sent) => this.loader.uploadProgress(percent, sent),
                )

                .subscribe(
                  data => {
                    if (data && data.name !== 'Error') {
                      // const generateURL = this.generateUrl(data.artifactUrl)
                      // const updateArtf: NSApiRequest.IUpdateImageMetaRequestV2 = {
                      //   request: {
                      //     content: {
                      //       // content_url: data.result.artifactUrl,
                      //       // identifier: data.result.identifier,
                      //       // node_id: data.result.node_id,
                      //       thumbnail: generateURL,
                      //       appIcon: generateURL,
                      //       artifactUrl: generateURL,
                      //       // versionKey: (new Date()).getTime().toString(),
                      //       versionKey: meta.result.versionKey,
                      //     },
                      //   },
                      // }

                      // this.apiService
                      //   .patch<NSApiRequest.ICreateMetaRequest>(
                      //     `${AUTHORING_BASE}content/v3/update/${data.identifier}`,
                      //     updateArtf,
                      //   )
                      // this.editorService.checkReadAPI(data.identifier)
                      // .subscribe(
                      //   (res: any) => {
                      //     console.log(res)
                      //     if (res) {
                      //     }
                      this.loader.changeLoad.next(false)
                      this.canUpdate = false
                      this.createCourseForm.controls.appIcon.setValue(this.generateUrl(data.artifactUrl))
                      this.contentForm.controls.thumbnail.setValue(this.generateUrl(data.artifactUrl))
                      this.canUpdate = true
                      // this.data.emit('save')
                      // this.storeData()
                      this.authInitService.uploadData('thumbnail')
                      // this.contentForm.controls.posterImage.setValue(data.artifactURL)
                      this.snackBar.openFromComponent(NotificationComponent, {
                        data: {
                          type: Notify.UPLOAD_SUCCESS,
                        },
                        duration: NOTIFICATION_TIME * 2000,
                      })
                      // })
                    } else {
                      this.loader.changeLoad.next(false)
                      this.snackBar.open(data?.message || 'The file could not be uploaded. Try again.', undefined, { duration: 4000 })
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

              // .subscribe(
              //   data => {
              //     if (data.result) {
              //       this.loader.changeLoad.next(false)
              //       this.canUpdate = false
              //       this.contentForm.controls.appIcon.setValue(data.result.artifactUrl)
              //       this.contentForm.controls.thumbnail.setValue(data.result.artifactUrl)
              //       // this.contentForm.controls.posterImage.setValue(data.artifactURL)
              //       this.canUpdate = true
              //       this.storeData()
              //       this.snackBar.openFromComponent(NotificationComponent, {
              //         data: {
              //           type: Notify.UPLOAD_SUCCESS,
              //         },
              //         duration: NOTIFICATION_TIME * 1000,
              //       })
              //     }
              //   },
              //   () => {
              //     this.loader.changeLoad.next(false)
              //     this.snackBar.openFromComponent(NotificationComponent, {
              //       data: {
              //         type: Notify.UPLOAD_FAIL,
              //       },
              //       duration: NOTIFICATION_TIME * 1000,
              //     })
              //   },
              // )
            },
            () => {
              this.loader.changeLoad.next(false)
              this.snackBar.openFromComponent(NotificationComponent, {
                data: { type: Notify.UPLOAD_FAIL },
                duration: NOTIFICATION_TIME * 1000,
              })
            },
          )
        }
      },
    })
  }

  showIpr() {
    const dialogRef = this.dialog.open(IprDialogComponent, {
      width: '560px',
      maxWidth: '90vw',
      data: { iprAccept: this.iprAccepted },
    })
    dialogRef.afterClosed().subscribe(result => {
      this.iprAccepted = result
      this.cdr.detectChanges()
    })
  }

  iprChecked() {
    this.iprAccepted = !this.iprAccepted
  }

  showInfo(type: string) {
    this.infoType = this.infoType === type ? '' : type
  }

  onSubmit(form: any) {
    this.courseData = form.value
    this.contentClicked()
  }

  /**
   * Invoked by the parent stepper's "Next" button (via @ViewChild).
   * Validates the course form + IPR acceptance before submitting.
   * Self-assessment is submitted from its competency dropdown, so it is a no-op here.
   */
  triggerNext() {
    if (this.isSelfAssessment) {
      return
    }
    if (this.createCourseForm.invalid || !this.iprAccepted) {
      this.createCourseForm.markAllAsTouched()
      this.snackBar.open('Please enter the course name and description, and accept the IPR Declaration to continue.', 'OK', {
        duration: NOTIFICATION_TIME * 1000,
      })
      return
    }
    this.onSubmit(this.createCourseForm)
  }
  createSelfAssessment(form: any) {
    this.courseData = form.value
    this.createSelfAssessmentCourse()
  }

  /**
   * A level that fails to create used to be skipped silently, leaving the author with an
   * incomplete self assessment and no idea why. Say which levels are missing.
   */
  private notifyFailedLevels(failedLevels: number[]): void {
    if (failedLevels.length === 0) {
      return
    }
    const which = failedLevels.map(level => `Level ${level}`).join(', ')
    this.snackBar.open(
      `${which} could not be created, so this self assessment is incomplete. Create the self assessment again to include every level.`,
      'OK',
      { duration: NOTIFICATION_TIME * 3000 },
    )
  }

  /**
   * Adds one level child to the new self assessment. Resolves true once the child is in the
   * course hierarchy and false when it could not be created or linked.
   */
  async setContentType(type: any, level: any, filetype?: string): Promise<boolean> {
    let linked = false
    try {
      this.resourseSelected = type

      if (filetype) {
        this.storeService.uploadFileType.next(filetype)
      }

      let couseCreated = type
      const asSibling = false

      const node = {
        id: this.storeService.currentParentNode,
        identifier: this.storeService.parentNode[0],
        editable: true,
        category: 'Course',
        childLoaded: true,
        expandable: true,
        level: 1,
      }
      console.log('level', level)
      const newData = {
        topicDescription: level.description ? level.description : '',
        topicName: levelChildName({ level: level.level, name: level.name ? level.name : 'Resource' }),
        isAssessment: true,
        // The child records its own competency and level from creation.
        ...this.levelChildInfo(levelChildName({ level: level.level, name: level.name ? level.name : 'Resource' })),
      }
      console.log('level name', newData)
      if (type.type === 'collection') {
        this.storeService.parentData = this.courseData
      }

      const parentNode = node
      const isDone = await this.storeService.createChildOrSibling(
        couseCreated,
        parentNode,
        asSibling ? node.id : undefined,
        'below',
        newData,
        couseCreated === 'web' ? 'link' : '',
      )

      if (isDone) {
        this.addResourceModule['module'] = false
        this.addResourceModule['courseID'] = this.courseData.identifier

        const data = await this.editorService.readcontentV3(this.editorStore.parentContent).toPromise()
        const newCreatedLexid = this.editorService.newCreatedLexid
        this.courseData = data

        const hierarchyData = this.storeService.getNewTreeHierarchys(this.courseData)

        Object.keys(hierarchyData).forEach((ele: any) => {
          if (ele === this.addResourceModule['courseID']) {
            hierarchyData[this.editorService.resourseID] = {
              root: false,
              name: this.resourseSelected !== 'assessment' ? 'Resource 1' : 'Assessment',
              children: [],
            }
            hierarchyData[ele].children.push(this.editorService.resourseID)
          }
        })

        // Record which level this child is on the root, in the same hierarchy save that links
        // the child -- so competencyInfo always lists exactly the levels that exist, even when a
        // later level fails.
        const levelLinks = this.withNewLevelLink(newData.topicName, this.editorService.resourseID)
        const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
          request: {
            data: {
              nodesModified: this.withCompetencyInfoOnRoot(this.editorStore.getNodeModifyData(), levelLinks),
              hierarchy: hierarchyData,
            },
          },
        }
        // A failed save used to leave this promise pending forever: the loader spun and the
        // author never reached the editor.
        const saved = await new Promise<{ ok: true; data: unknown } | { ok: false }>(resolve => {
          this.editorService.updateContentV4(requestBodyV2).subscribe({
            next: (data: unknown) => resolve({ ok: true, data }),
            error: (error: unknown) => {
              console.error('Error linking the self assessment level:', error)
              resolve({ ok: false })
            },
          })
        })
        if (!saved.ok) {
          return false
        }
        linked = true
        this.levelLinks = levelLinks

        this.courseData = saved.data
        this.getChildrenCount()
        if (newCreatedLexid) {
          const newCreatedNode = (this.storeService.lexIdMap.get(newCreatedLexid) as number[])[0]
          this.storeService.currentSelectedNode = newCreatedNode
          this.storeService.selectedNodeChange.next(newCreatedNode)
        }

        this.currentContent = this.editorService.newCreatedLexid
        this.editorStore.currentContent = newCreatedLexid
        // this.snackBar.openFromComponent(NotificationComponent, {
        //   data: {
        //     type: Notify.CONTENT_CREATE_SUCCESS,
        //   },
        //   duration: NOTIFICATION_TIME * 1000,
        // })
      }
      return linked
    } catch (error) {
      console.error('Error in setContentType:', error)
      // The level exists once its hierarchy save succeeded, even if refreshing the tree after it threw.
      return linked
    } finally {
      // this.loaderService.changeLoad.next(false)
    }
  }

  /** The links so far, plus the child just created -- unchanged when the child has no id or level name. */
  private withNewLevelLink(childName: string, childId: unknown): CompetencyLevelLink[] {
    const parsed = levelFromName(childName)
    if (!parsed || typeof childId !== 'string' || childId === '') {
      return this.levelLinks
    }
    return withLevelLink(this.levelLinks, { ...parsed, identifier: childId })
  }

  /** { competencyInfo } for a new level child with this name, or {} when there is no competency or level. */
  private levelChildInfo(childName: string): { competencyInfo?: CompetencyInfo[] } {
    const parsed = levelFromName(childName)
    return this.competency && parsed ? { competencyInfo: levelChildCompetencyInfo(this.competency, parsed) } : {}
  }

  /**
   * Puts the root's competencyInfo on the root entry of a hierarchy save, which merges it into
   * the root's metadata (knowlg putAll), adding the root entry when the save has none.
   */
  private withCompetencyInfoOnRoot(nodesModified: any, levelLinks: CompetencyLevelLink[]): any {
    const rootId = this.editorStore.parentContent
    if (!this.competency || !rootId) {
      return nodesModified
    }
    const root = nodesModified?.[rootId] || { isNew: false, root: true }
    const competencyInfo = selfAssessmentCompetencyInfo(this.competency, levelLinks)
    return { ...(nodesModified || {}), [rootId]: { ...root, metadata: { ...(root.metadata || {}), competencyInfo } } }
  }

  getChildrenCount(): any {
    let count = 0

    if (this.courseData.children && Array.isArray(this.courseData.children)) {
      for (const element of this.courseData.children) {
        // console.log('element', element)
        if (element.contentType !== 'CourseUnit' && (element.mimeType === 'application/quiz' || element.mimeType === 'application/json')) {
          count += 1
        }
        if (element.children) {
          for (const elem of element.children) {
            if (elem.contentType !== 'CourseUnit' && (elem.mimeType === 'application/quiz' || elem.mimeType === 'application/json')) {
              count += 1
            }
          }
        }
      }
    }

    return count
  }
}
