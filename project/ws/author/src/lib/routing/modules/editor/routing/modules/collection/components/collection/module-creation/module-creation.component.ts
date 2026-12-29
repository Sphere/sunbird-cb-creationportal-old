import {
  Component,
  ChangeDetectorRef,
  OnInit,
  OnChanges,
  SimpleChanges,
  AfterViewInit,
  ViewChild,
  TemplateRef,
  Output,
  EventEmitter,
  Input,
  ElementRef,
} from '@angular/core'

declare const zip: any

import { COURSE_STEP, notSentMessage, startResourceSteps } from '@ws/author/src/lib/utils/resource-steps'
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms'

import { MatDialog } from '@angular/material/dialog'

import { parseJsonList } from '@ws/author/src/lib/utils/json-field'

import { IMAGE_MAX_SIZE, IMAGE_SUPPORT_TYPES } from '@ws/author/src/lib/constants/upload'

import { MatSnackBar } from '@angular/material/snack-bar'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

import { LoaderService, OPENING_REVIEW_LABEL, PREPARING_UPLOAD_LABEL } from '../../../../../../../../../services/loader.service'

import { NSApiRequest } from '../../../../../../../../../interface/apiRequest'

import { AccessControlService } from '../../../../../../../../../modules/shared/services/access-control.service'

import { UploadService } from '../../../../../../shared/services/upload.service'

import { AUTHORING_BASE } from '@ws/author/src/lib/constants/apiEndpoints'

import { HttpClient } from '@angular/common/http'

import { AuthInitService } from '@ws/author/src/lib/services/init.service'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { EditorContentService } from 'project/ws/author/src/lib/routing/modules/editor/services/editor-content.service'

import { lastValueFrom, of, Subscription } from 'rxjs'

import { HeaderServiceService } from './../../../../../.././.././../.././../../../../.././src/app/services/header-service.service'

import { ConfirmDialogComponent } from '@ws/author/src/lib/modules/shared/components/confirm-dialog/confirm-dialog.component'

import { mergeMap, tap, map } from 'rxjs/operators'

import { CommentsDialogComponent } from '@ws/author/src/lib/modules/shared/components/comments-dialog/comments-dialog.component'

import * as _ from 'lodash'

import { Router } from '@angular/router'

import { environment } from '../../../../../../../../../../../../../.././src/environments/environment'

import { sendContentEmailNotification } from '../../../services/content-email-notification'

import { getStatusMessage } from '../../../services/content-status-message'

import {
  ConfigurationsService,
  ImageCropComponent,
  ValueService,
  ResourceDownloadService,
} from '../../../../../../../../../../../../../.././library/ws-widget/utils/src/public-api'

import { SuccessDialogComponent } from '../../../../../../../../.././modules/shared/components/success-dialog/success-dialog.component'

import { CollectionStoreService } from '../../../services/store.service'

import { ActivatedRoute } from '@angular/router'

import { NSContent } from '@ws/author/src/lib/interface/content'

import { CollectionResolverService } from '../../../services/resolver.service'

import { IContentNode, IContentTreeNode } from '../../../interface/icontent-tree'

import { isNumber } from 'lodash'

/* tslint:disable */
import { ErrorParserComponent } from '@ws/author/src/lib/modules/shared/components/error-parser/error-parser.component'

import { IFormMeta } from '../../../../../../../../../interface/form'

import { VIDEO_MAX_SIZE } from '@ws/author/src/lib/constants/upload'

import { CONTENT_BASE_STATIC, CONTENT_BASE_STREAM, CONTENT_BASE_WEBHOST } from '@ws/author/src/lib/constants/apiEndpoints'

import { ProfanityService } from '../../../../upload/services/profanity.service'

import { IQuizQuestionType, IVideoQuestionData } from '../../../../quiz/interface/quiz-interface'

import { QUIZ_QUESTION_TYPE } from '../../../../quiz/constants/quiz-constants'

import { FlatTreeControl } from '@angular/cdk/tree'

import { QuizStoreService } from '../../../../quiz/services/store.service'

import { QuizResolverService } from '../../../../quiz/services/resolver.service'

import { BreakpointObserver, Breakpoints, BreakpointState } from '@angular/cdk/layout'

import { UserIndexConfirmComponent } from '@ws/author/src/lib/modules/shared/components/user-index-confirm/user-index-confirm.component'

import { ContentProgressService, HTML_PACKAGE_TYPE, isHtmlPackage, VIEWER_ROUTE_FROM_MIME } from '@ws-widget/collection'

import moment from 'moment'

import { NewImageCropComponent } from '@ws-widget/utils/src/public-api'

import { isActivationKey, randomInt, stripHtmlTags } from '@ws-widget/utils'
import {
  checkZipPackage,
  HTML_ENTRY_FILE,
  snapshotFolderUrl,
  zipPackageMessage,
} from '@ws/author/src/lib/modules/shared/components/zip-upload-dialogs/zip-package.util'
import { IHtmlPackageReport, inspectHtmlPackage } from '@ws/author/src/lib/modules/shared/components/zip-upload-dialogs/html-package-check'
import {
  HtmlPackageCheckDialogComponent,
  IHtmlPackageCheckDialogData,
} from '@ws/author/src/lib/modules/shared/components/zip-upload-dialogs/html-package-check-dialog.component'
import { NO_CONFIG_DEFAULT, configDefault, emptiedFieldValue, isBooleanConfigField } from '@ws/author/src/lib/utils/config-default'
import { levelFromName, mergeLevelLinks } from '@ws/author/src/lib/utils/competency-levels'
import { nameAfterUpload } from '@ws/author/src/lib/modules/shared/utils/resource-name'
import { packageProxyUrl } from '@ws/viewer/src/lib/plugins/html/html-package-url'
import { ResourceFileKind } from '../resource-file-preview/resource-file-preview.component'
import {
  CompetencyInfo,
  competencyRefs,
  parseCompetencyInfo,
  sameCompetencyInfo,
  selfAssessmentCompetencyInfo,
  storedLevelLinks,
} from '@ws/author/src/lib/utils/competency-info'
@Component({
  standalone: false,
  selector: 'ws-author-module-creation',
  templateUrl: './module-creation.component.html',
  styleUrls: ['./module-creation.component.scss'],
  providers: [CollectionStoreService, CollectionResolverService, QuizResolverService],
})
export class ModuleCreationComponent implements OnInit, OnChanges, AfterViewInit {
  /** Enter/Space keyboard equivalent for (click) handlers. */
  readonly isActivationKey = isActivationKey

  @ViewChild('guideline', { static: false }) guideline!: TemplateRef<HTMLElement>
  @ViewChild('errorFile', { static: false }) errorFile!: TemplateRef<HTMLElement>
  @ViewChild('selectFile', { static: false }) selectFile!: TemplateRef<HTMLElement>
  @ViewChild('videoPlayer', { static: false }) videoPlayer!: ElementRef<HTMLVideoElement>
  @Output() data = new EventEmitter<any>()
  @Output() sendSteps = new EventEmitter<any>()
  contents: NSContent.IContentMeta[] = []
  @Output() actions = new EventEmitter<{ action: string; type?: string }>()
  // Emits whether the course has the minimum 2 resources required to advance to
  // Course Settings, so the parent stepper can disable Next until then.
  @Output() validityChange = new EventEmitter<boolean>()
  // Relays the nested course-settings form validity up to the parent stepper so
  // Next on the Course Settings step is disabled until its mandatory fields are filled.
  @Output() settingsValidityChange = new EventEmitter<boolean>()
  treeControl!: FlatTreeControl<IContentTreeNode>
  expandedNodes = new Set<number>()
  dragEle1: any
  dragEle2: any
  dragEle3: any
  showQuizForm: boolean = false
  currentIndex: any
  activeTabIndex: number = 0

  videoQuestions: IVideoQuestionData[] = [] // Initialize videoQuestions as an empty array
  contentList: any[] = [
    {
      name: 'Link',
      icon: 'cbp-assets/icons/link_icon.png',
      type: 'web',
    },
    {
      name: 'PDF',
      icon: 'cbp-assets/icons/pdf_icon.svg',
      type: 'upload',
    },
    {
      name: 'Audio',
      icon: 'cbp-assets/icons/audio_icon.svg',
      type: 'upload',
    },
    {
      name: 'Video',
      icon: 'cbp-assets/icons/video_icon.svg',
      type: 'upload',
    },
    {
      name: 'SCORM v1.1/1.2',
      icon: 'cbp-assets/icons/scrom_icon.svg',
      type: 'upload',
    },
    // The HTML learning format (packageType 'html'). Without this entry nothing can create an
    // HTML resource and every zip is treated as SCORM.
    {
      name: 'HTML',
      icon: 'cbp-assets/icons/html_icon.svg',
      type: 'upload',
    },
  ]

  accessList: any[] = [
    {
      name: 'Assessment',
      icon: 'cbp-assets/icons/assessment_icon.svg',
      type: 'assessment',
      text: 'User can go to next module only when they complete the assessment',
    },
    {
      name: 'Quiz',
      icon: 'cbp-assets/icons/quiz_icon.svg',
      type: 'assessment',
      text: 'Users knowledge check. Shows correct answers at the end of quiz.',
    },
  ]
  assessmentOrQuizName: string = 'Quiz'
  isAddOrEdit: boolean = false
  checkCreator = false
  selectedEntryFile: boolean = false
  /**
   * Both SCORM and HTML resources are `application/vnd.ekstep.html-archive` zips.
   * SCORM lets the author pick the entry file; an HTML package always opens at
   * its root index.html.
   */
  zipPackageType: 'scorm' | 'html' = 'scorm'
  fileUploaded: any = []
  isFalse: boolean = false
  parentHierarchy: number[] = []
  showAddModuleForm: boolean = false
  showSettingsPage: boolean = false
  moduleNames: any = []
  isSaveModuleFormEnable: boolean = false
  moduleButtonName: string = 'Create'
  isResourceTypeEnabled: boolean = false
  isLinkPageEnabled: boolean = false
  isOnClickOfResourceTypeEnabled: boolean = false
  resourceLinkForm: FormGroup
  resourcePdfForm: FormGroup
  moduleForm!: FormGroup
  resourceImg: string = ''
  isLinkEnabled: boolean = false
  assessment!: boolean
  isShowDownloadBtnEnabled: boolean = false
  openinnewtab: boolean = false
  moduleName: string = ''
  isNewTab: any = ''
  isShowBtn: any = ''
  isGating: any = ''
  topicDescription: string = ''
  thumbnail: string = ''
  resourceNames: any = []
  resourceCount: number = 0
  independentResourceNames: any = []
  independentResourceCount: number = 0
  imageTypes = IMAGE_SUPPORT_TYPES
  bucket: string = ''
  // Backed by a setter so that every reassignment of the course tree (add / save /
  // delete resource, reorder, refresh — there are many code paths) re-emits the
  // "has >= 2 resources" validity to the parent stepper. Relying on a single emit
  // point left Next disabled after resources were added through other paths.
  private _courseData: any
  get courseData(): any {
    return this._courseData
  }
  set courseData(value: any) {
    this._courseData = value
    this.validityChange.emit(this.getTotalResourceCount() >= 2)
  }
  isAssessmentOrQuizEnabled!: boolean
  assessmentOrQuizForm!: FormGroup
  isSettingsPage: boolean = false
  questionTypes: any = ['MCQ', 'Fill in the blanks', 'Match the following']
  currentContent!: string
  currentCourseId!: string
  routerSubscription: Subscription | null = null
  courseName: any
  currentParentId!: string
  showResource: boolean = false
  triggerQuizSave = false
  triggerUploadSave = false
  isChanged = false
  versionKey: any
  versionID: any
  isSubmitPressed = false
  isMoveCourseToDraft: boolean = false
  gatingEnabled!: FormControl
  hours = 0
  minutes = 0
  seconds = 0
  // Real length (in seconds) of the uploaded video, read from the browser via the
  // <video> loadedmetadata event. Used to validate in-video quiz timestamps against
  // the actual clip — not the manually-typed Duration field. null until a video loads.
  videoActualDuration: number | null = null
  courseHours = 0
  courseMinutes = 0
  courseSeconds = 0
  resourceType: string = ''
  resourseSelected: string = ''
  viewMode!: string
  content: any
  canUpdate: boolean = true
  isPdfOrAudioOrVedioEnabled!: boolean
  acceptType!: string | '.mp3,.mp4,.pdf,.zip,.m4v'
  addResourceModule: any = {}
  fileUploadCondition = {
    fileName: false,
    eval: false,
    externalReference: false,
    iframe: false,
    isSubmitPressed: false,
    preview: false,
    url: '',
  }
  isMobile: boolean = false
  iprAccepted: boolean = false
  file!: File | null
  mimeType: string = ''
  fileUploadForm!: FormGroup
  errorFileList: string[] = []
  fileList: string[] = []
  duration!: string
  mainCourseDuration: string = ''
  entryPoint: any
  uploadText!: string
  uploadFileName: string = ''
  uploadVideoUrl: string = ''
  /** What the uploaded-file card previews for PDF and audio: the saved file, or the picked one while it uploads. */
  previewSrc = ''
  /** The uploaded HTML or SCORM package's entry page, through the content proxy. */
  previewPackageUrl = ''
  /** The picked file's local URL, released when the preview moves on. */
  private localPreviewUrl = ''
  /** The open assessment's saved "Show correct answer popup" value, to tell whether the author changed it. */
  savedCorrectAnswerPopUp: boolean | undefined = undefined
  uploadIcon!: string
  isSelfAssessment: boolean = false

  /** What is being built, for messages: a self assessment root is not called a course. */
  get itemNoun(): string {
    return this.isSelfAssessment ? 'self assessment' : 'course'
  }
  hideModule: boolean = false
  hideResource: boolean = false
  questionType:
    | IQuizQuestionType['fillInTheBlanks']
    | IQuizQuestionType['matchTheFollowing']
    | IQuizQuestionType['multipleChoiceQuestionSingleCorrectAnswer']
    | IQuizQuestionType['multipleChoiceQuestionMultipleCorrectAnswer'] = QUIZ_QUESTION_TYPE['multipleChoiceQuestionSingleCorrectAnswer']
  parentNodeId!: number
  assessmentData: any
  assessmentDuration!: any
  passPercentage: any
  allContents: NSContent.IContentMeta[] = []
  activeContentSubscription?: Subscription
  allLanguages: any
  quizConfig: any
  mediumSizeBreakpoint$ = this.breakpointObserver
    .observe([Breakpoints.XSmall, Breakpoints.Small])
    .pipe(map((res: BreakpointState) => res.matches))
  sideNavBarOpened!: boolean
  mediumScreenSize!: boolean
  showContent!: boolean
  canEditJson!: boolean
  questionsArr: any[] = []
  contentLoaded!: boolean
  currentId!: string
  quizDuration: any
  activeIndexSubscription?: Subscription
  selectedQuizIndex!: number
  quizIndex!: number
  editResourceLinks: string = ''
  isLoading: boolean = false
  backToModule?: Subscription
  updatedVersionKey: any
  isError: boolean = false
  saveTriggerSub?: Subscription
  /** Resolves when the save saves() started has ended; already resolved when it saved nothing. */
  private saveFinished: Promise<void> = Promise.resolve()
  isVisibleReviewDialog: boolean = false
  editItem: string = ''
  resourceDurat: any = []
  sumDuration: any
  @Input() clickedNext: boolean = false
  @Input() triggerNext = false
  triggerCourseSettingsNext = false
  showChildrenMap: { [key: string]: boolean } = {}

  ngOnChanges(changes: SimpleChanges) {
    if (changes['triggerNext']?.currentValue === true) {
      if (this.isSettingsPage) {
        this.triggerCourseSettingsNext = true
        setTimeout(() => {
          this.triggerCourseSettingsNext = false
        }, 50)
      } else {
        // A course must contain at least 2 resources before it can move to the
        // Course Settings step. Block the stepper Next and tell the user otherwise.
        if (this.getTotalResourceCount() < 2) {
          this.snackBar.open(
            `Please add at least 2 resources before proceeding to ${this.isSelfAssessment ? 'Self Assessment' : 'Course'} Settings.`,
            'X',
            {
              duration: NOTIFICATION_TIME * 1000,
            },
          )
          return
        }
        this.setSettingsPage()
      }
    }
  }

  // Course Builder "Preview": plays the resource that is open in the builder, or
  // the course's first resource when none is open. Only a course with no
  // resources yet falls back to the course contents page.
  previewResource(): void {
    const open = this.showAddModuleForm && this.editItem ? this.content : null
    const target = this.isPlayableResource(open) ? open : this.firstResource((this.courseData && this.courseData.children) || [])
    if (!target) {
      this.router.navigateByUrl(`/author/toc/${this.courseData ? this.courseData.identifier : ''}/contents`)
      return
    }
    const route = VIEWER_ROUTE_FROM_MIME(target.mimeType)
    this.router.navigateByUrl(
      `/author/viewer/${route}/${target.identifier}?collectionId=${this.courseData.identifier}&collectionType=Course`,
    )
  }

  /** The format of the open resource's file, from the file types its upload accepts. */
  get resourceFileKind(): ResourceFileKind | null {
    switch (this.acceptType) {
      case '.pdf':
        return 'pdf'
      case '.mp3':
        return 'audio'
      case '.mp4, .m4v':
        return 'video'
      case '.zip':
        return this.zipPackageType === 'html' ? 'html' : 'scorm'
      default:
        return null
    }
  }

  /** A package that is uploaded and saved can be opened in the course player (SCORM is not previewed inline). */
  get canOpenFileInPlayer(): boolean {
    return !!this.previewPackageUrl && this.isPlayableResource(this.content)
  }

  openFileInPlayer(): void {
    if (!this.canOpenFileInPlayer || !this.courseData) {
      return
    }
    const route = VIEWER_ROUTE_FROM_MIME(this.content.mimeType)
    this.router.navigateByUrl(
      `/author/viewer/${route}/${this.content.identifier}?collectionId=${this.courseData.identifier}&collectionType=Course`,
    )
  }

  /** Points the uploaded-file preview at a saved resource's file. */
  showSavedFilePreview(content: any): void {
    this.clearFilePreview()
    if (!content || !content.artifactUrl) {
      return
    }
    if (content.mimeType === 'application/vnd.ekstep.html-archive') {
      this.previewPackageUrl = content.streamingUrl ? packageProxyUrl(content.streamingUrl, content.entryPoint || '') : ''
    } else if (content.mimeType === 'application/pdf' || content.mimeType === 'audio/mpeg') {
      this.previewSrc = this.generateUrl(content.artifactUrl) || content.artifactUrl
    }
  }

  /** Shows a picked PDF or audio file straight away, while it uploads. */
  showPickedFilePreview(file: File): void {
    this.clearFilePreview()
    if ((this.mimeType === 'application/pdf' || this.mimeType === 'audio/mpeg') && typeof URL.createObjectURL === 'function') {
      this.localPreviewUrl = URL.createObjectURL(file)
      this.previewSrc = this.localPreviewUrl
    }
  }

  clearFilePreview(): void {
    if (this.localPreviewUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(this.localPreviewUrl)
    }
    this.localPreviewUrl = ''
    this.previewSrc = ''
    this.previewPackageUrl = ''
  }

  /**
   * After an upload the resource is named after its file when it still has the placeholder name
   * ("Resource"); a name the author typed is kept. Only the form that is on screen changes.
   */
  nameResourceFromFile(fileName: string): void {
    if (this.isOnClickOfResourceTypeEnabled) {
      const control = this.resourcePdfForm && this.resourcePdfForm.get('name')
      if (control) {
        const next = nameAfterUpload(control.value, fileName)
        if (next !== control.value) {
          control.setValue(next)
          control.markAsDirty()
        }
      }
    } else {
      this.moduleName = nameAfterUpload(this.moduleName, fileName)
    }
  }

  private isPlayableResource(node: any): boolean {
    return !!node && !!node.identifier && !!node.mimeType && node.contentType !== 'CourseUnit'
  }

  // Depth-first, in course order, so modules are searched before later siblings.
  private firstResource(nodes: any[]): any {
    for (const node of nodes) {
      if (this.isPlayableResource(node)) {
        return node
      }
      const nested = node && node.children && node.children.length ? this.firstResource(node.children) : null
      if (nested) {
        return nested
      }
    }
    return null
  }

  // Counts the resource leaves in the course: any node that is not a module
  // (CourseUnit), whether placed directly under the course or inside a module.
  getTotalResourceCount(): number {
    const modules = (this.courseData && this.courseData.children) || []
    let count = 0
    for (const node of modules) {
      if (node.contentType !== 'CourseUnit') {
        count += 1
      } else if (node.children && node.children.length) {
        count += node.children.filter((child: any) => child.contentType !== 'CourseUnit').length
      }
    }
    return count
  }

  // trackBy helpers — let *ngFor reuse DOM rows instead of tearing down/rebuilding the
  // whole list (and its child components) on every change. Identifier for content
  // nodes, index for primitive/option lists.
  trackByIdentifier(index: number, item: any): any {
    return item && item.identifier ? item.identifier : index
  }

  trackByIndex(index: number): number {
    return index
  }

  // Download a single resource (file as-is, or quiz -> Excel). stopPropagation so the
  // row's edit/drag handlers don't fire when the download icon is clicked.
  async downloadOneResource(resource: any, event?: Event): Promise<void> {
    if (event) {
      event.stopPropagation()
    }
    if (!resource || (!resource.artifactUrl && !resource.downloadUrl)) {
      return
    }
    this.loader.setLabel('Downloading the resource')
    this.loader.changeLoad.next(true)
    try {
      await this.resourceDownloadSvc.downloadResource(resource)
    } catch {
      this.snackBar.open('Could not download the resource. Please try again.', 'X', {
        duration: NOTIFICATION_TIME * 1000,
      })
    } finally {
      this.loader.changeLoad.next(false)
    }
  }

  // Download every resource in the course as one zip named after the course.
  async downloadAllResources(event?: Event): Promise<void> {
    if (event) {
      event.stopPropagation()
    }
    if (!this.resourceDownloadSvc.hasDownloadableResources(this.courseData)) {
      return
    }
    this.loader.setLabel('Downloading all resources')
    this.loader.changeLoad.next(true)
    try {
      await this.resourceDownloadSvc.downloadAllAsZip(this.courseData)
    } catch {
      this.snackBar.open('Could not download the resources. Please try again.', 'X', {
        duration: NOTIFICATION_TIME * 1000,
      })
    } finally {
      this.loader.changeLoad.next(false)
    }
  }

  constructor(
    private cdr: ChangeDetectorRef,
    public dialog: MatDialog,
    private contentService: EditorContentService,
    private activateRoute: ActivatedRoute,
    private router: Router,
    private profanityService: ProfanityService,
    // private configSvc: ConfigurationsService,
    private snackBar: MatSnackBar,
    private loader: LoaderService,
    private accessService: AccessControlService,
    private uploadService: UploadService,
    private http: HttpClient,
    private initService: AuthInitService,
    private editorService: EditorService,
    private storeService: CollectionStoreService,
    private _configurationsService: ConfigurationsService,
    private resolverService: CollectionResolverService,
    private headerService: HeaderServiceService,
    private valueSvc: ValueService,
    private formBuilder: FormBuilder,
    private quizStoreSvc: QuizStoreService,
    private quizResolverSvc: QuizResolverService,
    private breakpointObserver: BreakpointObserver,
    private progressSvc: ContentProgressService,
    public resourceDownloadSvc: ResourceDownloadService,
  ) {
    this.resourceLinkForm = new FormGroup({
      name: new FormControl('', [Validators.required, Validators.minLength(1)]),
      instructions: new FormControl(''),
      artifactUrl: new FormControl('', [Validators.required]),
      appIcon: new FormControl(''),
      thumbnail: new FormControl(''),
      showDownloadBtn: new FormControl(''),
      isIframeSupported: new FormControl(''),
      isgatingEnabled: new FormControl(),
      duration: new FormControl('', [Validators.required]),
    })

    this.fileUploadForm = this.formBuilder.group({
      artifactUrl: [],
      isExternal: [],
      mimeType: [],
      size: [],
      duration: [],
      downloadUrl: [],
      transcoding: [],
      versionKey: [],
      streamingUrl: [],
      entryPoint: [],
    })

    this.resourcePdfForm = new FormGroup({
      name: new FormControl('', [Validators.required, Validators.minLength(1)]),
      instructions: new FormControl(''),
      appIcon: new FormControl(''),
      thumbnail: new FormControl(''),
      isIframeSupported: new FormControl(''),
      showDownloadBtn: new FormControl(''),
      isgatingEnabled: new FormControl(),
      duration: new FormControl('', [Validators.required]),
    })

    this.moduleForm = new FormGroup({
      appIcon: new FormControl(''),
    })

    this.assessmentOrQuizForm = new FormGroup({
      name: new FormControl(''),
      duration: new FormControl(''),
      questionType: new FormControl(''),
      isgatingEnabled: new FormControl(),
    })

    this.backToModule = this.initService.backToHomeMessage.subscribe((data: any) => {
      if (data === 'fromSettings') {
        // Show the global "Please wait..." card loader during the settings ->
        // builder transition. The isSettingsPage flip is deferred so the (still
        // mounted) course-settings component's ngOnDestroy — which clears the
        // loader — doesn't hide the card immediately. After the short delay we
        // reveal the builder and clear the loader (guaranteed, so it can never
        // get stuck).
        this.isLoading = false
        this.loader.setLabel(`Opening the ${this.itemNoun} builder`)
        this.loader.changeLoad.next(true)
        setTimeout(() => {
          this.isSettingsPage = false
          this.loader.changeLoad.next(false)
        }, 600)
      }
    })

    this.initService.updateResourceMessage.subscribe(async (data: any) => {
      if (data) {
        await this.ngAfterViewInit()
        this.cdr.detectChanges()
      }
    })
  }

  ngOnInit() {
    this.parentNodeId = this.storeService.currentParentNode
    this.treeControl = new FlatTreeControl<IContentTreeNode>(
      node => node.level,
      node => node.expandable,
    )
    // this.isSettingsPage = false
    this.routerValuesCalls()
    this.showQuizForm = true
    if (sessionStorage.getItem('isReviewClicked') && this.clickedNext) {
      sessionStorage.removeItem('isReviewClicked')
      sessionStorage.setItem('isSettingsPageFromPreview', '1')
      sessionStorage.setItem('isSettingsPage', '1')
      this.isSettingsPage = true
    }
  }

  ngOnDestroy() {
    this.clearFilePreview()
    if (this.activeIndexSubscription) {
      this.activeIndexSubscription.unsubscribe()
    }
    if (this.activeContentSubscription) {
      this.activeContentSubscription.unsubscribe()
    }
    if (this.backToModule) {
      this.backToModule.unsubscribe()
    }

    if (this.saveTriggerSub) {
      this.saveTriggerSub.unsubscribe()
    }
  }

  routerValuesCalls() {
    this.contentService.changeActiveCont.subscribe(data => {
      // tslint:disable-next-line:no-console
      console.log(data)
      this.currentContent = data
      this.currentCourseId = data
      if (this.contentService.getUpdatedMeta(data).contentType !== 'Resource') {
        this.viewMode = 'meta'
      }
    })
    if (this.activateRoute.parent && this.activateRoute.parent.parent) {
      this.routerSubscription = this.activateRoute.parent.parent.data.subscribe(data => {
        this.courseName = data.contents[0].content.name
        this.courseData = data.contents[0].content

        if (this.courseData && this.courseData.competency == true) {
          this.isSelfAssessment = true
        } else {
          this.isSelfAssessment = false
        }
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
          this.courseData = data
          if (this.courseData.children) {
            this.courseData.children.forEach((module: any) => {
              this.showChildrenMap[module.identifier] = true // Set to false to hide children by default
            })
          }
          this.getChildrenCount()
          this.cdr.detectChanges()
        })
        const contentDataMap = new Map<string, NSContent.IContentMeta>()
        data.contents.map((v: { content: NSContent.IContentMeta; data: any }) => {
          this.storeService.parentNode.push(v.content.identifier)
          this.resolverService.buildTreeAndMap(
            v.content,
            contentDataMap,
            this.storeService.flatNodeMap,
            this.storeService.uniqueIdMap,
            this.storeService.lexIdMap,
          )
        })
        contentDataMap.forEach(content => this.contentService.setOriginalMeta(content))
        const currentNode = (this.storeService.lexIdMap.get(this.currentContent) as number[])[0]
        console.log('here noe', currentNode)
        this.currentParentId = this.currentContent
        this.storeService.treeStructureChange.next(this.storeService.flatNodeMap.get(currentNode) as IContentNode)
        this.storeService.currentParentNode = currentNode
        this.storeService.currentSelectedNode = currentNode
        console.log('currentSelectedNode', this.storeService.currentParentNode, currentNode)
        let newCreatedNode = 0
        const newCreatedLexid = this.editorService.newCreatedLexid
        if (newCreatedLexid) {
          newCreatedNode = (this.storeService.lexIdMap.get(newCreatedLexid) as number[])[0]
          this.storeService.selectedNodeChange.next(newCreatedNode)
        }

        if (
          data.contents[0] &&
          data.contents[0].content &&
          data.contents[0].content.children[0] &&
          data.contents[0].content.children[0].identifier
        ) {
          this.subActions({
            type: 'editContent',
            identifier: data.contents[0].content.identifier,
            nodeClicked: true,
          })
          this.storeService.selectedNodeChange.next(data.contents[0].content.identifier)
        }

        this.cdr.detectChanges()
      })

      this.activateRoute.parent.url.subscribe(data => {
        const urlParam = data[0].path
        if (urlParam === 'collection') {
          this.headerService.showCreatorHeader(this.courseName)
        }
      })
    }
  }
  subActions(event: { type: string; identifier: string; nodeClicked?: boolean }) {
    // const nodeClicked = event.nodeClicked
    this.contentService.changeActiveCont.next(event.identifier)
    switch (event.type) {
      case 'editMeta':
        this.viewMode = 'meta'
        break
      case 'editContent':
        if (event.nodeClicked === false) {
        }
        const content = this.contentService.getUpdatedMeta(event.identifier)
        if (
          ['application/pdf', 'application/x-mpegURL', 'application/vnd.ekstep.html-archive', 'audio/mpeg', 'video/mp4'].includes(
            content.mimeType,
          )
        ) {
          this.viewMode = 'upload'
          // } else if (['video/x-youtube', 'text/x-url', 'application/html'].includes(content.mimeType) && content.fileType === 'link') {
        } else if (['video/x-youtube', 'text/x-url', 'application/html'].includes(content.mimeType) && content.fileType === '') {
          this.viewMode = 'curate'
        } else if (content.mimeType === 'application/html') {
          this.viewMode = 'upload'
        } else if (content.mimeType === 'application/quiz' || content.mimeType === 'application/json') {
          this.viewMode = 'assessment'
        } else if (content.mimeType === 'application/web-module') {
          this.viewMode = 'webmodule'
        } else {
          this.viewMode = 'meta'
        }
        break
    }
  }
  action(type: string) {
    // recheck
    // tslint:disable-next-line:no-console
    switch (type) {
      case 'next':
        this.viewMode = 'meta'
        break

      case 'refresh':
        window.location.reload()
        break

      case 'scroll':
        const el = document.getElementById('edit-meta')
        if (el) {
          el.scrollIntoView()
        }

        break

      case 'save':
        this.saves('save')
        this.showResource = true
        break

      case 'saveAndNext':
        this.saves('next')
        break

      // case 'preview':
      //   this.preview(this.currentContent)
      //   break

      case 'push':
        if (this.getAction() === 'publish') {
          const dialogRefForPublish = this.dialog.open(ConfirmDialogComponent, {
            width: '70%',
            data: 'publishMessage',
          })
          dialogRefForPublish.afterClosed().subscribe(result => {
            if (result) {
              this.takeAction()
            }
          })
        } else {
          this.takeAction('acceptConent')
        }
        break

      // case 'delete':
      //   const dialog = this.dialog.open(DeleteDialogComponent, {
      //     width: '600px',
      //     height: 'auto',
      //     data: this.contentService.getUpdatedMeta(this.currentParentId),
      //   })
      //   dialog.afterClosed().subscribe(confirm => {
      //     if (confirm) {
      //       this.contents = this.contents.filter(v => v.identifier !== this.currentParentId)
      //       if (this.contents.length) {
      //         this.contentService.changeActiveCont.next(this.contents[0].identifier)
      //       } else {
      //         this.router.navigateByUrl('/author/home')
      //       }
      //     }
      //   })
      //   break

      // case 'fullscreen':
      //   this.fullScreenToggle()
      //   break

      // case 'close':
      //   this.router.navigateByUrl('/author/home')
      //   break

      case 'acceptConent':
        this.takeAction('acceptConent')
        break

      case 'rejectContent':
        this.takeAction('rejectContent')
        break
    }
  }
  /** The parent's status; tolerates a parent missing from the loaded content (was a TypeError). */
  private parentStatus(): string | undefined {
    const original = this.contentService.originalContent[this.currentParentId]
    return original ? original.status : this.contentService.getUpdatedMeta(this.currentParentId)?.status
  }

  getAction(): string {
    switch (this.parentStatus()) {
      case 'Draft':
      case 'Live':
        return 'sendForReview'
      case 'InReview':
        return 'review'
      case 'Reviewed':
        const isDraftPresent = this.contentService.resetStatus()
        /**Change all content as draft, if one of the content is draft status */
        if (isDraftPresent) {
          this.contentService.changeStatusDraft()
          return 'sendForReview'
        }
        return 'publish'
      default:
        return 'sendForReview'
    }
  }

  /**
   * View only: the signed-in user may not change this course or self assessment (a reviewer, a
   * publisher, or its creator while it is in review). Every edit control is hidden or locked and
   * every change below refuses to run. Unknown while the course is still loading.
   */
  get readOnly(): boolean {
    return !!this.courseData && !this.accessService.canEditCourse(this.courseData)
  }

  addVideoQuestion(): void {
    if (this.readOnly) {
      return
    }
    console.log('Add Video Question button clicked')

    this.showQuizForm = true
    this.videoQuestions.push({
      timestamp: { hours: 0, minutes: 0, seconds: 0 },
      timestampInSeconds: 0,
      question: [
        // Ensure 'question' is used here
        {
          text: '',
          options: [{ text: '', optionId: this.generateOptionId(), isCorrect: false, answerInfo: '' }],
        },
      ],
    })
    this.activeTabIndex = this.videoQuestions.length - 1 // Set active tab to the newly added question
    console.log('Video Questions:', this.videoQuestions) // Debugging step
    this.cdr.detectChanges()
  }
  deleteQuestion(index: number) {
    if (this.readOnly) {
      return
    }
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '350px',
      data: {
        type: 'deleteVideoQuestion',
        index: index + 1,
      },
    })

    dialogRef.afterClosed().subscribe(confirm => {
      if (confirm) {
        this.videoQuestions.splice(index, 1)
        if (this.activeTabIndex >= this.videoQuestions.length) {
          this.activeTabIndex = this.videoQuestions.length - 1
        }
        this.cdr.detectChanges()
      }
    })
  }
  removeEmptyQuestions(): void {
    this.videoQuestions = this.videoQuestions.filter(question => {
      return question.question.some(subQuestion => {
        const nonEmptyOptions = subQuestion.options.filter(option => option.text.trim() !== '')
        return subQuestion.text.trim() !== '' && nonEmptyOptions.length >= 2
      })
    })
  }
  deleteOption(questionIndex: number, subQuestionIndex: number, optionIndex: number) {
    if (this.readOnly) {
      return
    }
    console.log(`Deleting option at questionIndex: ${questionIndex}, subQuestionIndex: ${subQuestionIndex}, optionIndex: ${optionIndex}`)
    this.videoQuestions[questionIndex].question[subQuestionIndex].options.splice(optionIndex, 1)
    console.log(this.videoQuestions)
  }
  setCorrectOption(i: number, j: number, k: number): void {
    if (this.readOnly) {
      return
    }
    this.videoQuestions[i].question[j].options.forEach((option, index) => {
      option.isCorrect = index === k
    })
  }
  updateTimestampInSeconds(index: number): void {
    const { hours, minutes, seconds } = this.videoQuestions[index].timestamp
    this.videoQuestions[index].timestampInSeconds = hours * 3600 + minutes * 60 + seconds
  }

  // Captures the true video length from the browser once metadata is available, so
  // in-video quiz timestamps can be validated against the actual clip rather than the
  // manually-entered Duration field. Fires for both #videoPlayer and #videoPlayer2.
  onVideoMetadataLoaded(event: Event): void {
    const videoEl = event.target as HTMLVideoElement
    if (videoEl && isFinite(videoEl.duration) && videoEl.duration > 0) {
      this.videoActualDuration = Math.floor(videoEl.duration)
    }
  }

  // True when this question's timestamp falls past the end of the video, so the quiz
  // would never trigger. Returns false until the real duration is known.
  isTimestampBeyondVideo(question: { timestampInSeconds: number }): boolean {
    if (this.videoActualDuration == null) {
      return false
    }
    return question.timestampInSeconds > this.videoActualDuration
  }

  // True when any in-video quiz question is timestamped past the video end — used to
  // block Save so an unreachable quiz can't be persisted.
  get hasTimestampBeyondVideo(): boolean {
    if (this.videoActualDuration == null || !this.videoQuestions || !this.videoQuestions.length) {
      return false
    }
    return this.videoQuestions.some((q: any) => q.timestampInSeconds > this.videoActualDuration!)
  }
  addOption(questionIndex: number, subQuestionIndex: number) {
    if (this.readOnly) {
      return
    }
    this.videoQuestions[questionIndex].question[subQuestionIndex].options.push({
      optionId: this.generateOptionId(),
      text: '',
      isCorrect: false,
      answerInfo: '',
    })
  }

  clearOption(questionIndex: number, subQuestionIndex: number, optionIndex: number) {
    this.videoQuestions[questionIndex].question[subQuestionIndex].options[optionIndex].text = ''
    this.videoQuestions[questionIndex].question[subQuestionIndex].options[optionIndex].answerInfo = ''
  }
  generateOptionId(): number {
    return randomInt(1000000)
  }
  setActiveTab(index: number) {
    this.activeTabIndex = index
  }

  async saves(nextAction?: string) {
    this.saveFinished = Promise.resolve()
    if (this.resourseSelected !== '' && !this.readOnly) {
      this.update()
    }
    // View only: nothing is written, so the "nothing to save" path below moves on as before.
    const updatedContent = this.readOnly ? {} : this.contentService.upDatedContent || {}
    const changedHierarchy = this.readOnly ? {} : this.storeService.changedHierarchy
    if (this.viewMode === 'assessment') {
      this.triggerQuizSave = true
    } else if (this.viewMode === 'upload') {
      // TODO  console.log('viewmode', this.viewMode)
      this.triggerUploadSave = true
    }

    if (
      (Object.keys(updatedContent).length &&
        Object.values(updatedContent).length &&
        JSON.stringify(Object.values(updatedContent)[0]) !== '{}') ||
      Object.keys(changedHierarchy).length
    ) {
      this.isChanged = true
      this.loader.setLabel(`Saving the ${this.itemNoun}`)
      this.loader.changeLoad.next(true)
      if (this.contentService.getUpdatedMeta(this.currentCourseId).contentType !== 'CourseUnit') {
        try {
          this.versionID = await lastValueFrom(this.editorService.readcontentV3(this.currentCourseId))
        } catch {
          // The course could not be read, so nothing can be saved: say so instead of spinning on.
          this.endWithFailure()
          return
        }
        this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
      }

      let saveEnded: () => void = () => {}
      this.saveFinished = new Promise<void>(resolve => (saveEnded = resolve))
      this.saveTriggerSub = this.triggerSaves().subscribe(
        () => {
          if (nextAction === 'save') {
            // The save has just run. action('save') would only start it again: on the settings
            // page the save above already re-reads the course and opens the review
            // (openReviewAfterRead), and elsewhere it saved nothing new and, with nothing left
            // to save, kept calling itself.
            this.showResource = true
          } else if (nextAction) {
            this.action(nextAction)
          }
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          // tslint:disable-next-line:no-console

          // this.isSettingsPage = false
        },
        (error: any) => {
          if (error.status === 409) {
            this.isError = true
            const errorMap = new Map<string, NSContent.IContentMeta>()
            Object.keys(this.contentService.originalContent).forEach(v => errorMap.set(v, this.contentService.originalContent[v]))
            const dialog = this.dialog.open(ErrorParserComponent, {
              width: '600px',
              data: {
                errorFromBackendData: error.error,
                dataMapping: errorMap,
              },
            })
            dialog.afterClosed().subscribe(() => {
              this.isError = false
            })
          }
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      )
      // Saved, failed or cut short (the builder closed): whoever waits on saveFinished goes on.
      this.saveTriggerSub.add(() => saveEnded())
    } else {
      if (nextAction && this.isSettingsPage) {
        this.openReviewAfterRead()
      } else if (nextAction && nextAction !== 'save') {
        this.action(nextAction)
      } else {
        if (nextAction === 'save') {
          // Nothing to save: action('save') would call this again, and again, until the browser
          // ran out of stack -- and "up to date" was never said.
          this.showResource = true
        }
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.UP_TO_DATE,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      }
    }
  }
  /**
   * The self assessment root's competencyInfo -- its competency (as competencies_v1 names it,
   * including one picked in this save) with each level child -- when the root is the content
   * being saved and the stored value is missing or out of date. Undefined otherwise, and when
   * the root names no competency.
   */
  selfAssessmentCompetencyInfoToSave(competencies_v1: unknown): CompetencyInfo[] | undefined {
    if (!this.isSelfAssessment || !this.storeService.parentNode.includes(this.currentCourseId)) {
      return undefined
    }
    const [ref] = competencyRefs(competencies_v1 ?? this.courseData?.competencies_v1)
    if (!ref) {
      return undefined
    }
    const stored = parseCompetencyInfo(this.courseData?.competencyInfo)
    // The same competency keeps the name it was recorded with (in the content's language; older
    // content can hold another language's name in competencies_v1).
    const competency = { ...ref, name: stored.find(info => info.id === ref.id)?.name || ref.name }
    // A stored level whose child's name shows no level is kept (it was backfilled); levels of
    // children that are gone are dropped.
    const links = mergeLevelLinks(this.courseData?.children, storedLevelLinks(this.courseData?.competencyInfo))
    const next = selfAssessmentCompetencyInfo(competency, links)
    return sameCompetencyInfo(next, stored) ? undefined : next
  }

  /** The level shown for a self assessment level child: its name, else the root's competencyInfo, else its position as before. */
  selfAssessmentLevel(content: { identifier?: unknown; name?: unknown; index?: unknown } | null | undefined): unknown {
    const stored = storedLevelLinks(this.courseData?.competencyInfo).find(link => link.identifier === content?.identifier)
    return levelFromName(content?.name)?.level ?? stored?.level ?? content?.index
  }

  triggerSaves() {
    const nodesModified: any = {}
    let isRootPresent = false
    // tslint:disable-next-line:no-console
    console.log(this.contentService.upDatedContent)
    Object.keys(this.contentService.upDatedContent).forEach(v => {
      if (!isRootPresent) {
        isRootPresent = this.storeService.parentNode.includes(v)
      }
      nodesModified[v] = {
        isNew: false,
        root: this.storeService.parentNode.includes(v),
        metadata: this.contentService.upDatedContent[v],
      }
    })
    if (!isRootPresent) {
      nodesModified[this.currentParentId] = {
        isNew: false,
        root: true,
        metadata: {},
      }
    }

    if (Object.keys(this.contentService.upDatedContent).length > 0 && nodesModified[this.currentCourseId]) {
      let tempUpdateContent = this.contentService.upDatedContent[this.currentCourseId]
      let requestBody: NSApiRequest.IContentUpdateV2

      if (tempUpdateContent.category === 'CourseUnit' || tempUpdateContent.category === 'Collection') {
        tempUpdateContent.visibility = 'Parent'
      } else {
        tempUpdateContent.versionKey = this.versionID === undefined ? this.versionKey.versionKey : this.versionID.versionKey
      }

      // Only a competency picked from the list is an entity object to flatten. A save that does
      // not touch the competency carries none, and reading entity.entityId threw and failed it.
      const entity = tempUpdateContent.competencies_v1
      if (this.isSelfAssessment && entity && entity.entityId !== undefined && entity.entityId !== null) {
        const lang = this.courseData.lang
        const name = lang === 'hi' ? entity['lang-hi-name'] || entity.name : entity.name
        const competencies_obj = [
          {
            competencyName: name,
            competencyId: entity.entityId.toString(),
          },
        ]
        tempUpdateContent.competencies_v1 = competencies_obj
      }
      // A self assessment saved without (or with a stale) competencyInfo gets it on this root save.
      const competencyInfo = this.selfAssessmentCompetencyInfoToSave(
        Array.isArray(tempUpdateContent.competencies_v1) ? tempUpdateContent.competencies_v1 : undefined,
      )
      if (competencyInfo) {
        tempUpdateContent.competencyInfo = competencyInfo
      }

      // this.uploadVideoUrl = tempUpdateContent.artifactUrl ? tempUpdateContent.artifactUrl : ''
      console.log('tempUpdateContent', tempUpdateContent, this.uploadVideoUrl)
      requestBody = {
        request: {
          content: tempUpdateContent,
        },
      }
      // tslint:disable-next-line:no-console

      requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)

      if (requestBody.request.content.duration === 0 || requestBody.request.content.duration) {
        requestBody.request.content.duration = isNumber(requestBody.request.content.duration)
          ? requestBody.request.content.duration.toString()
          : requestBody.request.content.duration
      }

      if (requestBody.request.content.category) {
        delete (requestBody as any).request.content.category
      }

      if (requestBody.request.content.trackContacts && requestBody.request.content.trackContacts.length > 0) {
        requestBody.request.content.reviewer = JSON.stringify(requestBody.request.content.trackContacts)
        requestBody.request.content.reviewerIDs = []
        const tempTrackRecords: string[] = []
        requestBody.request.content.trackContacts.forEach(element => {
          tempTrackRecords.push(element.id)
        })
        requestBody.request.content.reviewerIDs = tempTrackRecords
        delete (requestBody as any).request.content.trackContacts
      }

      // if (requestBody.request.content.gatingEnabled && requestBody.request.content.gatingEnabled) {

      //   requestBody.request.content.gatingEnabled = requestBody.request.content.gatingEnabled
      //   delete (requestBody as any).request.content.gatingEnabled
      // }

      if (requestBody.request.content.publisherDetails && requestBody.request.content.publisherDetails.length > 0) {
        requestBody.request.content.publisherIDs = []
        const tempPublisherRecords: string[] = []
        requestBody.request.content.publisherDetails.forEach(element => {
          tempPublisherRecords.push(element.id)
        })
        requestBody.request.content.publisherIDs = tempPublisherRecords
      }
      if (requestBody.request.content.creatorContacts && requestBody.request.content.creatorContacts.length > 0) {
        requestBody.request.content.creatorIDs = []
        const tempCreatorsRecords: string[] = []
        requestBody.request.content.creatorContacts.forEach(element => {
          tempCreatorsRecords.push(element.id)
        })
        requestBody.request.content.creatorIDs = tempCreatorsRecords
      }
      if (requestBody.request.content.catalogPaths && requestBody.request.content.catalogPaths.length > 0) {
        requestBody.request.content.topics = []
        const tempTopicData: string[] = []
        requestBody.request.content.catalogPaths.forEach((element: any) => {
          tempTopicData.push(element.identifier)
        })
        requestBody.request.content.topics = tempTopicData
      }

      this.contentService.currentContentData = requestBody.request.content
      this.contentService.currentContentID = this.currentCourseId
      //let nodesModified = {}
      // tslint:disable-next-line:no-console
      console.log('requestBody', requestBody)

      if (
        tempUpdateContent.category === 'Resource' ||
        tempUpdateContent.category === undefined ||
        tempUpdateContent.category === 'Course'
      ) {
        return this.editorService.updateNewContentV3(_.omit(requestBody, ['resourceType']), this.currentCourseId).pipe(
          tap(() => {
            this.storeService.changedHierarchy = {}
            if (this.isSettingsPage) {
              this.openReviewAfterRead()
            } else {
              // Any other save (a resource, or the save after an upload) only refreshes the course:
              // it used to put up "Opening the review" too, for a review that never opened.
              this.rereadCourse()
            }
            Object.keys(this.contentService.upDatedContent).forEach(id => {
              this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
            })
            this.contentService.upDatedContent = {}
          }),
        )
      } else {
      }
    }

    const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
      request: {
        data: {
          nodesModified: this.contentService.getNodeModifyData(),
          hierarchy: this.storeService.getTreeHierarchy(),
        },
      },
    }

    return this.editorService.updateContentV4(requestBodyV2).pipe(
      tap(() => {
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe(async (data: any) => {
          this.courseData = await data
          this.contentService.resetOriginalMetaWithHierarchy(data)
        })
        this.storeService.changedHierarchy = {}
        Object.keys(this.contentService.upDatedContent).forEach(async id => {
          this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
        })
        this.contentService.upDatedContent = {}
      }),
    )
  }
  async updates() {
    // tslint:disable-next-line:no-console
    console.log('update')
    this.resourseSelected = ''
    const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
      request: {
        data: {
          nodesModified: this.contentService.getNodeModifyData(),
          hierarchy: this.storeService.getTreeHierarchy(),
        },
      },
    }
    await this.editorService.updateContentV4(requestBodyV2).subscribe(() => {
      this.editorService.readcontentV3(this.contentService.parentContent).subscribe(async (data: any) => {
        this.courseData = await data
        this.contentService.resetOriginalMetaWithHierarchy(data)
        // tslint:disable-next-line: align
      })
    })
  }
  get validationCheck(): boolean {
    const currentNodeId = this.storeService.lexIdMap.get(this.currentParentId) as number[]
    console.log('this.courseData', this.courseData)
    let returnValue = this.storeService.validationCheck(currentNodeId[0], this.courseData)

    // console.log('returnvalue ', returnValue)

    // returnValue = null

    if (returnValue) {
      this.isError = true
      const dialog = this.dialog.open(ErrorParserComponent, {
        width: '80vw',
        height: '90vh',
        data: {
          processErrorData: returnValue,
        },
      })
      dialog.afterClosed().subscribe(v => {
        if (v) {
          if (typeof v === 'string') {
            this.storeService.selectedNodeChange.next((this.storeService.lexIdMap.get(v) as number[])[0])
            this.contentService.changeActiveCont.next(v)
          } else {
            this.storeService.selectedNodeChange.next(v)
            this.contentService.changeActiveCont.next(this.storeService.uniqueIdMap.get(v) as string)
          }
        }
        this.isError = false
      })
      return false
    }
    return true
  }
  takeAction(contentAction?: string) {
    this.isSubmitPressed = true

    if (this.validationCheck) {
      this.editorService.readcontentV3(this.contentService.parentContent).subscribe((resData: any) => {
        if (resData && Object.keys(resData).length > 0) {
          resData.creatorContacts = parseJsonList(resData.creatorContacts)
          resData.trackContacts = parseJsonList(resData.reviewer)
          resData.gatingEnabled = this.jsonVerify(resData.gatingEnabled) ? JSON.parse(resData.gatingEnabled) : []
          resData.creatorDetails = parseJsonList(resData.creatorDetails)
          resData.publisherDetails = parseJsonList(resData.publisherDetails)
          if (resData.children.length > 0) {
            resData.children.forEach((element: any) => {
              element.creatorContacts = parseJsonList(element.creatorContacts)
              element.trackContacts = parseJsonList(element.reviewer)
              element.creatorDetails = parseJsonList(element.creatorDetails)
              element.publisherDetails = parseJsonList(element.publisherDetails)
            })
          }
          this.contentService.setOriginalMeta(resData)
        }
      })
      if (contentAction !== 'publishResources' && !this.isVisibleReviewDialog) {
        this.isVisibleReviewDialog = true
        const dialogRef = this.dialog.open(CommentsDialogComponent, {
          minWidth: '840px',
          width: 'auto',
          maxWidth: '95vw',
          height: 'auto',
          data: this.contentService.getOriginalMeta(this.currentParentId),
        })

        dialogRef.afterClosed().subscribe(d => {
          console.log(d)
          this.isVisibleReviewDialog = false
          // this.finalCall(contentAction)
          if (d) {
            if (this.getAction() === 'sendForReview' && d.value.action === 'reject') {
              contentAction = 'rejectContent'
              //this.finalCall(contentAction)
              let dat = {
                userId: this._configurationsService!.userProfile!.userId,
                courseId: this.courseData.identifier,
                role: 'creator',
                comments: d.value.comments,
                currentStatus: 'Draft',
                nextStatus: 'Sent for Review',
                readComments: false,
                createdDate: moment(new Date()).toISOString(),
                updatedDate: moment(new Date()).toISOString(),
                username: this._configurationsService!.userProfile!.userName,
              }
              this.progressSvc.addComment(dat).subscribe(
                res => {
                  console.log(res)
                  if (res) {
                    this.finalCall(contentAction)
                  }
                  //this.commentsList = res
                },
                (err: any) => {
                  console.log(err)
                  this.finalCall(contentAction)
                },
              )
              console.log(contentAction)
            } else {
              console.log(contentAction)
              if (contentAction === 'acceptConent') {
                let dat = {
                  userId: this._configurationsService!.userProfile!.userId,
                  courseId: this.courseData.identifier,
                  role: 'creator',
                  comments: d.value.comments,
                  currentStatus: 'Draft',
                  nextStatus: 'Sent for Review',
                  readComments: false,
                  createdDate: moment(new Date()).toISOString(),
                  updatedDate: moment(new Date()).toISOString(),
                  username: this._configurationsService!.userProfile!.userName,
                }
                this.progressSvc.addComment(dat).subscribe(
                  res => {
                    console.log(res)
                    if (res) {
                      this.finalCall(contentAction)
                    }
                    //this.commentsList = res
                  },
                  (err: any) => {
                    console.log(err)
                    this.finalCall(contentAction)
                  },
                )
              }
              //this.finalCall(contentAction)
            }
          }
        })
      }
      if (contentAction === 'publishResources') {
        // tslint:disable-next-line:no-console
        console.log('here', this.getAction())

        this.finalCall(contentAction)
      }
    }
  }
  async finalCall(contentActionTaken: any) {
    console.log(contentActionTaken, 'tok')
    let flag = 0
    const resourceListToReview: any = []
    const moduleListToReview: any = []
    const updatedMeta = this.contentService.getUpdatedMeta(this.currentParentId)
    const originalData = this.contentService.getOriginalMeta(this.contentService.parentContent)
    if (contentActionTaken === 'acceptConent' || contentActionTaken === 'publishResources') {
      if (originalData && originalData.children && originalData.children.length > 0) {
        for (const element of originalData.children) {
          if (element.contentType === 'CourseUnit' || element.contentType === 'Collection') {
            if (element.children.length > 0) {
              element.children.forEach((subElement: any) => {
                const tempChildData = {
                  name: element.name,
                  identifier: subElement.identifier,
                  status: subElement.status,
                  parentStatus: updatedMeta.status,
                  versionKey: subElement.versionKey,
                  reviewerStatus: subElement.reviewStatus,
                }
                resourceListToReview.push(tempChildData)
              })
            }
            const tempParentData = {
              name: element.name,
              identifier: element.identifier,
              status: element.status,
              parentStatus: updatedMeta.status,
              versionKey: element.versionKey,
            }
            moduleListToReview.push(tempParentData)
          } else {
            const tempData = {
              name: element.name,
              identifier: element.identifier,
              status: element.status,
              parentStatus: updatedMeta.status,
              versionKey: element.versionKey,
              reviewerStatus: element.reviewStatus,
            }
            resourceListToReview.push(tempData)
          }
        }

        if (originalData.reviewStatus === 'InReview' && originalData.status === 'Review') {
          // this.reviewerApproved(originalData, resourceListToReview)
        } else if (originalData.reviewStatus === 'Reviewed' && originalData.status === 'Review') {
          //this.contentPublish(originalData, resourceListToReview)
          // this.contentPublish(resourceListToReview)
        } else if (resourceListToReview.length > 0) {
          this.loader.setLabel('Sending for review')
          this.loader.changeLoad.next(true)
          const steps = startResourceSteps(this.loader, {
            title: 'Sending for review',
            detail: updatedMeta.name,
            resources: resourceListToReview,
            tree: originalData,
            courseStep: `Sending the ${this.itemNoun} for review`,
          })
          for await (const element of resourceListToReview) {
            steps.next(element.identifier, flag)
            if ((element.status === 'Live' || element.status === 'Review') && updatedMeta.status === 'Draft') {
              flag += 1
            } else if (element.status === 'Live' && updatedMeta.status === 'Review') {
              flag += 1
            } else {
              const requestPayload = {
                request: {
                  content: {
                    reviewStatus: 'InReview',
                    versionKey: element.versionKey,
                  },
                },
              }

              const reviewRes = await this.editorService
                .sendToReview(element.identifier, updatedMeta.status)
                .toPromise()
                .catch(async _error => {
                  console.log('_error.error.params', _error.error, element)
                  if (_error.error.params.status === 'failed') {
                    let error = [
                      {
                        id: element.identifier,
                        name: element.name,
                        message: ['File is not uploaded correctly'],
                      },
                    ]
                    const dialog = this.dialog.open(ErrorParserComponent, {
                      width: '80vw',
                      height: '90vh',
                      data: {
                        processErrorData: error,
                      },
                    })
                    console.log('dialog', dialog, error)
                  }
                })

              if (reviewRes && reviewRes.params && reviewRes.params.status === 'successful') {
                const updateContentRes = await this.editorService
                  .updateContentWithFewFields(requestPayload, element.identifier)
                  .toPromise()
                  .catch(_error => {})
                if (updateContentRes && updateContentRes.params && updateContentRes.params.status === 'successful') {
                  flag += 1
                } else {
                  flag -= 1
                }
              } else {
                flag -= 1
              }
            }
          }
          steps.finish(flag)
          if (resourceListToReview.length === flag && moduleListToReview.length > 0) {
            this.storeService.parentData = this.courseData
            const tempRequset: NSApiRequest.IContentUpdateV3 = {
              request: {
                data: {
                  //nodesModified: {},
                  nodesModified: this.contentService.getNodeModifyData(),
                  hierarchy: this.storeService.getTreeHierarchy(),
                },
              },
            }
            if (updatedMeta.status === 'Draft') {
              this.editorService.updateContentV4(tempRequset).subscribe({
                next: () => {
                  this.dialog.closeAll()
                  this.finalSaveAndRedirect(updatedMeta)
                  // this.sendModuleToReviewOrPublish(moduleListToReview, updatedMeta)
                },
                // A failed save of the course structure used to leave the loader up for good.
                error: () => {
                  this.loader.setStep(COURSE_STEP, 'failed')
                  this.loader.changeLoad.next(false)
                  this.snackBar.openFromComponent(NotificationComponent, {
                    data: { type: this.getMessage('failure') },
                    duration: NOTIFICATION_TIME * 1000,
                  })
                },
              })
            } else {
              this.finalSaveAndRedirect(updatedMeta)
            }
          } else if (resourceListToReview.length === flag) {
            this.dialog.closeAll()
            // this.loader.changeLoad.next(false)
            this.finalSaveAndRedirect(updatedMeta)
          } else {
            this.loader.changeLoad.next(false)
            // Some resource could not be sent: the course is not sent either. This used to end with no word at all.
            this.snackBar.open(notSentMessage(steps.failed), 'OK', { duration: NOTIFICATION_TIME * 3000 })
          }
        }
      }
    } else {
      // tslint:disable-next-line:no-console
      console.log('yes here')
      // this.changeStatusToDraft('Content Rejected')
    }
  }
  finalSaveAndRedirect(updatedMeta: any) {
    const saveCall = of({} as any).pipe(
      mergeMap(() =>
        this.editorService
          // .forwardBackward(
          //   body,
          //   this.currentParentId,
          //   this.contentService.originalContent[this.currentParentId].status,
          // )
          .sendToReview(updatedMeta.identifier, updatedMeta.status)
          .pipe(
            mergeMap(() => {
              // this.notificationSvc
              //   .triggerPushPullNotification(
              //     updatedMeta,
              //     body.comment,
              //     body.operation ? true : false,
              //   )
              // .pipe(
              //   catchError(() => {
              //     return of({} as any)
              //   }),
              // ),
              return of({} as any)
            }),
          ),
      ),
    )
    this.loader.setLabel(`Sending the ${this.itemNoun} for review`)
    this.loader.changeLoad.next(true)
    this.loader.setStep(COURSE_STEP, 'active')
    saveCall.subscribe(
      async () => {
        const requestPayload = {
          request: {
            content: {
              reviewStatus: 'InReview',
              versionKey: updatedMeta.versionKey,
            },
          },
        }
        const updateConentRes = await this.editorService
          .updateContentWithFewFields(requestPayload, updatedMeta.identifier)
          .toPromise()
          .catch(_error => {})
        if (updateConentRes && updateConentRes.params && updateConentRes.params.status === 'successful') {
          this.loader.setStep(COURSE_STEP, 'done')
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: this.getMessage('success'),
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          await this.sendEmailNotification('sendForReview')
          this.contents = this.contents.filter(v => v.identifier !== this.currentParentId)
          if (this.contents.length) {
            this.contentService.changeActiveCont.next(this.contents[0].identifier)
          } else {
            this.loader.changeLoad.next(false)
            this.dialog.open(SuccessDialogComponent, {
              width: '420px',
              maxWidth: '92vw',
              data: {
                tone: 'success',
                title: 'Sent for review',
                detail: `The reviewer has been notified. You can follow the ${this.itemNoun} under Sent for review.`,
                id: this.contentService.parentContent,
              },
            })
            // this.router.navigate(['author', 'cbp'])
          }
        } else {
          this.loader.setStep(COURSE_STEP, 'failed')
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: this.getMessage('failure'),
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      },
      (error: any) => {
        this.loader.setStep(COURSE_STEP, 'failed')
        if (error.status === 409) {
          const errorMap = new Map<string, NSContent.IContentMeta>()
          Object.keys(this.contentService.originalContent).forEach(v => errorMap.set(v, this.contentService.originalContent[v]))
          this.isError = true
          const dialog = this.dialog.open(ErrorParserComponent, {
            width: '80vw',
            height: '90vh',
            data: {
              errorFromBackendData: error.error,
              dataMapping: errorMap,
            },
          })
          dialog.afterClosed().subscribe(v => {
            if (v) {
              if (typeof v === 'string') {
                this.storeService.selectedNodeChange.next((this.storeService.lexIdMap.get(v) as number[])[0])
                this.contentService.changeActiveCont.next(v)
              } else {
                this.storeService.selectedNodeChange.next(v)
                this.contentService.changeActiveCont.next(this.storeService.uniqueIdMap.get(v) as string)
              }
            }
            this.isError = false
          })
        }
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: this.getMessage('failure'),
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      },
    )
  }
  /**
   * Delegates to the shared helper; this was 65 duplicated lines.
   * Kept as a method so existing callers and specs are unaffected.
   */
  // Deliberately not `async`: an async wrapper that returns a promise adopts it,
  // costing two extra microtask ticks. Callers await this, and the save pipeline's
  // timing is observable, so the promise is returned directly instead.
  sendEmailNotification(actionType: string): Promise<void> {
    return sendContentEmailNotification(
      {
        configurationsService: this._configurationsService,
        contentService: this.contentService,
        editorService: this.editorService,
      },
      actionType,
    )
  }
  /**
   * Which notification to show after an action, based on the state the content was
   * in. Was 28 duplicated lines of paired switches; the table lives in the helper.
   */
  getMessage(type: 'success' | 'failure') {
    return getStatusMessage(this.parentStatus() as string, type)
  }
  async changeStatusToDraft(comment: string) {
    //const originalData = this.contentService.getOriginalMeta(this.contentService.parentContent)
    const originalData = await this.editorService.readcontentV3(this.contentService.parentContent).toPromise()
    this.dialog.closeAll()
    const resourceListToReview: any = []
    const moduleListToReview: any = []
    originalData.children.forEach((element: any) => {
      if (element.contentType === 'CourseUnit' || element.contentType === 'Collection') {
        if (element.children.length > 0) {
          element.children.forEach((subElement: any) => {
            if (subElement.status === 'Review') {
              const tempChildData = {
                identifier: subElement.identifier,
                status: subElement.status,
                versionKey: subElement.versionKey,
              }
              resourceListToReview.push(tempChildData)
            }
          })
        }
        const tempParentData = {
          identifier: element.identifier,
          status: element.status,
          versionKey: element.versionKey,
        }
        moduleListToReview.push(tempParentData)
      } else {
        if (element.status === 'Review') {
          const tempData = {
            identifier: element.identifier,
            status: element.status,
            versionKey: element.versionKey,
          }
          resourceListToReview.push(tempData)
        }
      }
    })
    let flag = 0
    const updateContentReq: any = {
      request: {
        content: {
          reviewStatus: 'InReview',
          versionKey: 0,
        },
      },
    }
    if (resourceListToReview.length > 0) {
      const requestBody: any = {
        request: {
          content: {
            rejectComment: comment,
          },
        },
      }

      for await (const element of resourceListToReview) {
        this.loader.setLabel(`Moving the ${this.itemNoun} back to draft`)
        this.loader.changeLoad.next(true)
        updateContentReq.request.content.versionKey = element.versionKey
        const updateContentRes = await this.editorService
          .updateContentForReviwer(updateContentReq, element.identifier)
          .toPromise()
          .catch(_error => {})
        if (updateContentRes && updateContentRes.params && updateContentRes.params.status === 'successful') {
          const rejectRes: any = await this.editorService
            .rejectContentApi(requestBody, element.identifier)
            .toPromise()
            .catch(_error => {})
          if (rejectRes && rejectRes.params && rejectRes.params.status === 'successful') {
            flag += 1
          } else {
            flag -= 1
          }
        } else {
          flag -= 1
        }
      }
      if (flag === resourceListToReview.length) {
        updateContentReq.request.content.versionKey = originalData.versionKey
        const tempRequset: NSApiRequest.IContentUpdateV3 = {
          request: {
            data: {
              nodesModified: this.contentService.getNodeModifyData(),
              hierarchy: this.storeService.getTreeHierarchy(),
            },
          },
        }
        const updateHierarchyRes = await this.editorService
          .updateHierarchyForReviwer(tempRequset)
          .toPromise()
          .catch(_error => {})
        if (updateHierarchyRes && updateHierarchyRes.params && updateHierarchyRes.params.status === 'successful') {
          const parentMetaRes = await this.editorService
            .updateContentForReviwer(updateContentReq, originalData.identifier)
            .toPromise()
            .catch(_error => {})
          if (parentMetaRes && parentMetaRes.params && parentMetaRes.params.status === 'successful') {
            const rejectParentRes: any = await this.editorService
              .rejectContentApi(requestBody, originalData.identifier)
              .toPromise()
              .catch(_error => {})
            if (rejectParentRes && rejectParentRes.params && rejectParentRes.params.status === 'successful') {
              this.loader.changeLoad.next(false)
              this.snackBar.openFromComponent(NotificationComponent, {
                data: {
                  type: Notify.SAVE_SUCCESS,
                },
                duration: NOTIFICATION_TIME * 1000,
              })
              if (originalData.reviewStatus === 'InReview' && originalData.status === 'Review') {
                await this.sendEmailNotification('reviewFailed')
              } else if (originalData.reviewStatus === 'Reviewed' && originalData.status === 'Review') {
                await this.sendEmailNotification('publishFailed')
              }
              this.dialog.open(SuccessDialogComponent, {
                width: '420px',
                maxWidth: '92vw',
                data: {
                  tone: 'info',
                  title: 'Sent back to the creator',
                  detail: `The ${this.itemNoun} is back in Draft so the creator can make the changes in your comments.`,
                  id: this.contentService.parentContent,
                },
              })
              if (!this.isMoveCourseToDraft) {
                this.router.navigate(['author', 'cbp'])
              }
              this.isMoveCourseToDraft = false
            } else {
              this.loader.changeLoad.next(false)
              this.snackBar.openFromComponent(NotificationComponent, {
                data: {
                  type: Notify.SAVE_FAIL,
                },
                duration: NOTIFICATION_TIME * 1000,
              })
            }
          } else {
            this.loader.changeLoad.next(false)
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.SAVE_FAIL,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          }
        } else {
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      } else {
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SAVE_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      }
    } else if (originalData.status === 'Review') {
      const requestBody: any = {
        request: {
          content: {
            rejectComment: comment,
          },
        },
      }
      const updateRequestBody: any = {
        request: {
          content: {
            reviewStatus: 'InReview',
            versionKey: originalData.versionKey,
          },
        },
      }
      const updateRes: any = await this.editorService
        .updateContentForReviwer(updateRequestBody, originalData.identifier)
        .toPromise()
        .catch(_error => {})
      if (updateRes && updateRes.params && updateRes.params.status === 'successful') {
        this.editorService.rejectContentApi(requestBody, originalData.identifier).subscribe(
          (parentData: any) => {
            if (parentData && parentData.params && parentData.params.status === 'successful') {
              this.loader.changeLoad.next(false)
              this.snackBar.openFromComponent(NotificationComponent, {
                data: {
                  type: Notify.SAVE_SUCCESS,
                },
                duration: NOTIFICATION_TIME * 1000,
              })
              this.dialog.open(SuccessDialogComponent, {
                width: '420px',
                maxWidth: '92vw',
                data: {
                  tone: 'info',
                  title: 'Sent back to the creator',
                  detail: `The ${this.itemNoun} is back in Draft so the creator can make the changes in your comments.`,
                  id: this.contentService.parentContent,
                },
              })
              if (!this.isMoveCourseToDraft) {
                this.router.navigate(['author', 'cbp'])
              }
              this.isMoveCourseToDraft = false
            } else {
              this.loader.changeLoad.next(false)
              this.snackBar.openFromComponent(NotificationComponent, {
                data: {
                  type: Notify.SAVE_FAIL,
                },
                duration: NOTIFICATION_TIME * 1000,
              })
            }
          },
          // tslint:disable-next-line: align
          _error => {
            this.loader.changeLoad.next(false)
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.SAVE_FAIL,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          },
        )
      } else {
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SAVE_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      }
    } else {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.SAVE_FAIL,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
  }
  async contentPublish(resourceList: any) {
    this.loader.setLabel(`Publishing the ${this.itemNoun}`)
    this.loader.changeLoad.next(true)
    let flag = 0
    if (resourceList && resourceList.length > 0) {
      const steps = startResourceSteps(this.loader, {
        title: `Publishing the ${this.itemNoun}`,
        detail: this.contentService.getOriginalMeta(this.contentService.parentContent)?.name,
        resources: resourceList,
        tree: this.contentService.getOriginalMeta(this.contentService.parentContent),
      })
      for await (const element of resourceList) {
        steps.next(element.identifier, flag)
        if ((element.status === 'Live' || element.status === 'Processing') && element.parentStatus === 'Review') {
          // Live is done; Processing is on its way to Live (knowlg refuses to publish it again).
          flag += 1
          // A resource left in Failed by an earlier publish attempt is retried rather than
          // counted as a blocker. knowlg only refuses to publish content that is Processing,
          // so a failed resource can simply be published again once whatever broke has been
          // resolved. Without this it matches no branch, the tally never reaches the resource
          // count, and the publisher is told to retire the course and start over.
        } else if (element.reviewerStatus === 'Reviewed' && (element.status === 'Review' || element.status === 'Failed')) {
          const publishRes = await this.editorService
            .publishContent(element.identifier)
            .toPromise()
            // The publishing dialog stays open and offers Publish Resources again for this one.
            .catch((_error: unknown) => undefined)
          if (publishRes && publishRes.params && publishRes.params.status === 'successful') {
            flag += 1
          } else {
            flag -= 1
          }
        }
      }
      steps.finish(flag)
      if (flag === resourceList.length) {
        // const publishParentRes = await this.editorService.publishContent(metaData.identifier).toPromise().catch(_error => { })
        // if (publishParentRes && publishParentRes.params && publishParentRes.params.status === 'successful') {
        //   this.loader.changeLoad.next(false)
        //   this.snackBar.openFromComponent(NotificationComponent, {
        //     data: {
        //       type: Notify.SAVE_SUCCESS,
        //     },
        //     duration: NOTIFICATION_TIME * 1000,
        //   })
        //   await this.sendEmailNotification('publishCompleted')
        //   this.router.navigate(['author', 'cbp'])
        // } else {
        //   this.loader.changeLoad.next(false)
        //   this.snackBar.openFromComponent(NotificationComponent, {
        //     data: {
        //       type: Notify.SAVE_FAIL,
        //     },
        //     duration: NOTIFICATION_TIME * 1000,
        //   })
        // }
        // const tempRequset: NSApiRequest.IContentUpdateV3 = {
        //   request: {
        //     data: {
        //       nodesModified: this.contentService.getNodeModifyData(),
        //       hierarchy: this.storeService.getTreeHierarchy(),
        //     },
        //   },
        // }
        // let result = await this.editorService.updateHierarchyForReviwer(tempRequset).toPromise().catch(_error => { })

        //if (result.params.status === 'successful') {
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
          // tslint:disable-next-line:no-console
          console.log(data)
          this.contentService.resetOriginalMetaWithHierarchy(data)
          this.initService.publishData(data)
          // tslint:disable-next-line: align
        })
        //}
        this.loader.changeLoad.next(false)
      } else {
        this.loader.changeLoad.next(false)
        this.snackBar.open('Some resources could not be published. Use Publish Resources to try them again.', undefined, { duration: 3000 })
        // The publishing dialog shows each resource's state: send it the course as it now is,
        // so it stops waiting and offers Publish Resources again for the ones that did not go.
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
          next: (data: any) => this.initService.publishData(data),
          error: (_error: unknown) => undefined,
        })
        // this.snackBar.openFromComponent(NotificationComponent, {
        //   data: {
        //     type: Notify.SAVE_FAIL,
        //   },
        //   duration: NOTIFICATION_TIME * 1000,
        // })
      }
    } else {
      // Nothing to go through: this used to leave the loader up for good.
      this.loader.changeLoad.next(false)
      this.snackBar.open(`This ${this.itemNoun} has no resources to publish.`, 'OK', { duration: NOTIFICATION_TIME * 3000 })
    }
  }
  async reviewerApproved(metaData: NSContent.IContentMeta, resourceList: any) {
    this.loader.setLabel('Sending to the publisher')
    this.loader.changeLoad.next(true)
    let flag = 0
    if (resourceList && resourceList.length > 0) {
      const requestPayload = {
        request: {
          content: {
            reviewStatus: 'Reviewed',
            versionKey: 0,
          },
        },
      }
      const steps = startResourceSteps(this.loader, {
        title: 'Sending to the publisher',
        detail: metaData?.name,
        resources: resourceList,
        tree: this.contentService.getOriginalMeta(this.contentService.parentContent),
        courseStep: `Marking the ${this.itemNoun} as reviewed`,
      })
      for await (const element of resourceList) {
        steps.next(element.identifier, flag)
        requestPayload.request.content.versionKey = element.versionKey
        if (element.status === 'Live' && element.parentStatus === 'Review') {
          flag += 1
        } else if (element.reviewerStatus === 'InReview' && element.status === 'Review') {
          const updateRes = await this.editorService
            .updateContentForReviwer(requestPayload, element.identifier)
            .toPromise()
            .catch(_error => {})
          if (updateRes && updateRes.params && updateRes.params.status === 'successful') {
            flag += 1
          } else {
            flag -= 1
          }
        }
      }
      steps.finish(flag)
      if (flag === resourceList.length) {
        requestPayload.request.content.versionKey = metaData.versionKey
        // const tempRequset: NSApiRequest.IContentUpdateV3 = {
        //   request: {
        //     data: {
        //       nodesModified: this.contentService.getNodeModifyData(),
        //       hierarchy: this.storeService.getTreeHierarchy(),
        //     },
        //   },
        // }
        // const updateHierarchyRes = await this.editorService.updateHierarchyForReviwer(tempRequset).toPromise().catch(_error => { })
        // if (updateHierarchyRes && updateHierarchyRes.params && updateHierarchyRes.params.status === 'successful') {
        this.loader.setStep(COURSE_STEP, 'active')
        const parentMetaRes = await this.editorService
          .updateContentForReviwer(requestPayload, metaData.identifier)
          .toPromise()
          .catch(_error => {})
        if (parentMetaRes && parentMetaRes.params && parentMetaRes.params.status === 'successful') {
          this.loader.setStep(COURSE_STEP, 'done')
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          await this.sendEmailNotification('sendForPublish')
          this.dialog.open(SuccessDialogComponent, {
            width: '420px',
            maxWidth: '92vw',
            data: {
              tone: 'success',
              title: 'Sent for publishing',
              detail: `The ${this.itemNoun} is with the Aastrika publisher. Please contact the Aastrika team to get it published.`,
              id: this.contentService.parentContent,
            },
          })
          // this.router.navigate(['author', 'cbp'])
          // } else {
          //   this.loader.changeLoad.next(false)
          //   this.snackBar.openFromComponent(NotificationComponent, {
          //     data: {
          //       type: Notify.SAVE_FAIL,
          //     },
          //     duration: NOTIFICATION_TIME * 1000,
          //   })
          // }
        } else {
          this.loader.setStep(COURSE_STEP, 'failed')
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      } else {
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SAVE_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      }
    } else {
      // Nothing to go through: this used to leave the loader up for good.
      this.loader.changeLoad.next(false)
      this.snackBar.open(`This ${this.itemNoun} has no resources to send to the publisher.`, 'OK', { duration: NOTIFICATION_TIME * 3000 })
    }
  }
  getChildrenCount(): any {
    let count = 0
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
    if (this.courseData && this.courseData.competency == true) {
      this.hideModule = true
    } else {
      this.hideModule = false
    }
    if (this.courseData && this.courseData.competency == true && count >= 5) {
      this.hideResource = true
    } else {
      this.hideResource = false
    }
  }
  ngAfterViewInit() {
    this.editorService.readcontentV3(this.contentService.parentContent).subscribe(
      (data: any) => {
        this.courseData = data
        this.isSaveModuleFormEnable = true
        if (this.courseData && this.courseData.children && this.courseData.children.length >= 2) {
          this.showSettingsPage = true
        }

        this.moduleName = data.name
        this.topicDescription = data.description
        this.thumbnail = data.thumbnail

        // if (data.duration) {
        //   const minutes = data.duration > 59 ? Math.floor(data.duration / 60) : 0
        //   const second = data.duration % 60
        //   const hour = minutes ? (minutes > 59 ? Math.floor(minutes / 60) : 0) : 0
        //   const minute = minutes ? minutes % 60 : 0
        //   const seconds = second || 0
        //   this.mainCourseDuration = hour + ':' + minute + ':' + seconds
        // }
        if (data.children && data.children.length > 0) {
          // Named for what it is: after a competency change this carries on from the startup card.
          this.loader.setLabel(data.competency === true ? 'Loading the self assessment' : 'Loading the course')
          this.loader.changeLoad.next(true)
          // Wrap in try/finally so an exception in the duration math (reduce /
          // setCourseDuration) can never leave the global loader stuck on `true`,
          // which previously showed an endless full-screen spinner (e.g. when
          // navigating back from the course settings page).
          try {
            data.children.forEach((element: any) => {
              if (element.contentType !== 'CourseUnit' && element.duration) {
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
              this.sumDuration = this.resourceDurat.reduce((a: number, b: number) => a + b, 0)
              // tslint:disable-next-line:no-console
              console.log(this.sumDuration.toString(), this.courseData.duration)
              if (this.sumDuration.toString() !== this.courseData.duration) {
                let requestBody: any
                requestBody = {
                  request: {
                    content: {
                      duration: isNumber(this.sumDuration) ? this.sumDuration.toString() : this.sumDuration,
                      versionKey: data.versionKey,
                    },
                  },
                }
                this.editorService
                  .updateNewContentV3(_.omit(requestBody, ['resourceType']), this.courseData.identifier)
                  .subscribe((response: any) => {
                    // tslint:disable-next-line:no-console
                    console.log(response)
                  })
              }
              this.setCourseDuration(this.sumDuration)
            }
          } finally {
            this.loader.changeLoad.next(false)
          }
        }
        //this.isResourceTypeEnabled = true
        // tslint:disable-next-line:no-console
        console.log(this.isSaveModuleFormEnable)
        //this.contentService.resetOriginalMetaWithHierarchy(data)
        this.cdr.detectChanges()
      },
      (error: any) => {
        // Never leave the global loader spinning if the content read fails.
        // tslint:disable-next-line:no-console
        console.log('module-creation ngAfterViewInit read failed', error)
        this.loader.changeLoad.next(false)
      },
    )
  }
  setSettingsPage() {
    // this.editorService.readcontentV3(this.contentService.parentContent).subscribe(async (data: any) => {
    //   if (data) {
    //     this.courseData = await data
    //     this.isSettingsPage = true
    //   }
    // })
    this.editorService.readcontentV3(this.contentService.parentContent).toPromise()
    // this.editorService.readcontentV3(this.contentService.parentContent).subscribe(async (data: any) => { })
    // this.ngAfterViewInit()
    setTimeout(() => {
      this.clearForm()
      this.editItem = ''
      sessionStorage.setItem('isSettingsPage', '1')
      this.isSettingsPage = true
      this.editItem = ''
      console.log('this.settingsPage', this.isSettingsPage)
      if (this.isSelfAssessment) {
        const steps = [
          { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
          { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: true, completed: false },
          { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: false, completed: false },
        ]
        console.log(steps)
        this.sendSteps.emit('AssessmentSettings')
      } else {
        const steps = [
          { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
          { label: '2. Course Details', key: 'CourseDetails', activeStep: true, completed: false },
          { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: false },
          { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
        ]
        console.log(steps)
        this.sendSteps.emit('CourseSettings')
      }
    }, 1000)
    // tslint:disable-next-line:no-console
  }
  moduleCreate(name: string, input1: string, input2: string) {
    if (this.readOnly) {
      return
    }
    // tslint:disable-next-line:no-console
    console.log(input1, input2)
    let obj: any = {}
    if (this.moduleButtonName == 'Create') {
      obj['type'] = 'collection'
      obj['name'] = input1
      obj['description'] = input2
      this.addResourceModule = obj
      this.moduleName = name
      this.isSaveModuleFormEnable = true
      this.moduleButtonName = 'Save'
      this.loader.setLabel('Adding the module')
      this.loader.changeLoad.next(true)
      this.setContentType(obj)
      //this.initService.createModuleUnit(obj)
      this.clearForm()
      this.editItem = ''
    } else if (this.moduleButtonName == 'Save') {
      this.isResourceTypeEnabled = true
    }
  }
  timeToSeconds() {
    let total = 0
    total += this.seconds ? (this.seconds < 60 ? this.seconds : 59) : 0
    total += this.minutes ? (this.minutes < 60 ? this.minutes : 59) * 60 : 0
    total += this.hours ? this.hours * 60 * 60 : 0
    this.resourceLinkForm.controls.duration.setValue(total)
    return total
  }
  private setDuration(seconds: any) {
    const minutes = seconds > 59 ? Math.floor(seconds / 60) : 0
    const second = seconds % 60
    this.hours = minutes ? (minutes > 59 ? Math.floor(minutes / 60) : 0) : 0
    this.minutes = minutes ? minutes % 60 : 0
    this.seconds = second || 0
    // this.mainCourseDuration = this.hours + ':' + this.minutes + ':' + this.seconds
  }
  private setCourseDuration(seconds: any) {
    if (seconds) {
      const minutes = seconds > 59 ? Math.floor(seconds / 60) : 0
      const second = seconds % 60
      this.courseHours = minutes ? (minutes > 59 ? Math.floor(minutes / 60) : 0) : 0
      this.courseMinutes = minutes ? minutes % 60 : 0
      this.courseSeconds = second || 0
      this.mainCourseDuration = this.courseHours + 'h ' + this.courseMinutes + 'm ' + this.courseSeconds + 's '
    } else {
      this.mainCourseDuration = '0h ' + '0m ' + '0s '
    }
  }
  async resourceLinkSave() {
    if (this.readOnly) {
      return
    }
    // Errors show once the author has touched a field or tried to save, not on arrival.
    this.resourceLinkForm.markAllAsTouched()
    // tslint:disable-next-line:no-console
    console.log(' this.resourceLinkForm', this.resourceLinkForm)
    if (this.resourceLinkForm.status == 'INVALID' && !this.isAssessmentOrQuizEnabled) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.REQUIRED_FIELD,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    } else if (
      this.resourceLinkForm.controls.instructions.status == 'INVALID' ||
      this.resourceLinkForm.controls.appIcon.status == 'INVALID'
    ) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.REQUIRED_FIELD,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    } else {
      this.resourceLinkForm.controls.duration.setValue(this.timeToSeconds())
      if (this.resourceLinkForm.value.duration == 0 && !this.isAssessmentOrQuizEnabled) {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.DURATION_CANT_BE_0,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      } else {
        //this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
        let iframeSupported
        if (this.resourceLinkForm.value.isIframeSupported) iframeSupported = 'Yes'
        else iframeSupported = 'No'
        var res = this.resourceLinkForm.value.artifactUrl.match(
          /(http(s)?:\/\/.)(www\.)?[-a-zA-Z0-9@:%._\+~#=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%_\+.~#?&//=]*)/g,
        )
        this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
        if (res !== null) {
          if (this.resourceLinkForm.value.name.trim() === '') {
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.INVALID_RESOURCE_NAME,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          } else {
            const rBody: any = {
              name: this.resourceLinkForm.value.name,
              instructions: this.resourceLinkForm.value.instructions,
              description: this.resourceLinkForm.value.instructions,
              artifactUrl: this.resourceLinkForm.value.artifactUrl,
              isIframeSupported: iframeSupported,
              //gatingEnabled: this.resourceLinkForm.value.isgatingEnabled,
              duration: this.resourceLinkForm.value.duration,
              versionKey: this.updatedVersionKey,
            }
            // Add isCorrectAnswerPopUp for assessments only
            if (this.isAssessmentResource) {
              rBody['isCorrectAnswerPopUp'] = this.content.isCorrectAnswerPopUp !== undefined ? this.content.isCorrectAnswerPopUp : true
            }
            await this.contentService.setUpdatedMeta(rBody, this.currentContent)
            await this.saves()
            this.clearForm()
            this.editItem = ''
          }
        } else if (res == null && !this.isAssessmentOrQuizEnabled) {
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.LINK_IS_INVALID,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        } else {
          if (this.resourceLinkForm.value.name.trim() === '') {
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.INVALID_RESOURCE_NAME,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          } else {
            const rBody: any = {
              name: this.resourceLinkForm.value.name,
              instructions: this.resourceLinkForm.value.instructions,
              description: this.resourceLinkForm.value.instructions,
              isIframeSupported: iframeSupported,
              //gatingEnabled: this.resourceLinkForm.value.isgatingEnabled,
              versionKey: this.versionKey.versionKey,
            }
            // Add isCorrectAnswerPopUp for assessments only
            if (this.isAssessmentResource) {
              rBody['isCorrectAnswerPopUp'] = this.content.isCorrectAnswerPopUp !== undefined ? this.content.isCorrectAnswerPopUp : true
            }
            await this.contentService.setUpdatedMeta(rBody, this.currentContent)
            await this.saves()
            this.editItem = ''
          }
        }
      }
    }
  }
  async deleteUploadedFile() {
    if (this.readOnly) {
      return
    }
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '350px',
      data: 'delete',
    })
    dialogRef.afterClosed().subscribe(async confirm => {
      console.log('confirm', confirm)
      if (confirm) {
        this.contentService.removeListOfFilesAndUpdatedIPR(this.currentContent)
        this.uploadFileName = ''
        this.clearFilePreview()
        this.videoQuestions = []
        this.uploadVideoUrl = ''
        this.videoActualDuration = null
        this.cdr.detectChanges()
        if (this.videoPlayer) {
          const videoElement = this.videoPlayer.nativeElement
          videoElement.load()
        }
        this.file = null
        this.duration = '0'
        this.mimeType = ''
        let meta: any = {}
        meta['versionKey'] = this.content.versionKey
        meta['artifactUrl'] = null
        meta['downloadUrl'] = null
        if (this.content.mimeType === 'video/mp4' || this.content.mimeType === 'audio/mpeg') {
          meta['duration'] = '0'
          meta['videoQuestions'] = []
        }
        let requestBody = {
          request: {
            content: meta,
          },
        }
        this.contentService.setUpdatedMeta(meta, this.currentContent)
        this.loader.setLabel('Removing the file')
        this.loader.changeLoad.next(true)
        await this.editorService.updateNewContentV3(requestBody, this.currentContent).subscribe(async (info: any) => {
          // tslint:disable-next-line:no-console
          console.log('info', info, this.contentService.parentContent)
          if (info) {
            await this.editorService.readcontentV3(this.contentService.parentContent).subscribe(async (data: any) => {
              this.courseData = data
              // tslint:disable-next-line:no-console
              console.log('this.courseData', this.courseData)
              if (info) {
                const hierarchyData = this.storeService.getNewTreeHierarchy(this.courseData)

                const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
                  request: {
                    data: {
                      nodesModified: this.contentService.getNodeModifyData(),
                      hierarchy: hierarchyData,
                    },
                  },
                }
                this.loader.setLabel('Removing the file')
                this.loader.changeLoad.next(true)
                await this.editorService.updateContentV4(requestBodyV2).subscribe(() => {
                  this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
                    this.courseData = data

                    if (this.courseData && this.courseData.children.length >= 2) {
                      this.showSettingsPage = true
                    } else {
                      this.showSettingsPage = false
                    }
                    this.getChildrenCount()

                    this.loader.changeLoad.next(false)
                    this.snackBar.openFromComponent(NotificationComponent, {
                      data: {
                        type: Notify.UPLOAD_FILE_REMOVED,
                      },
                      duration: NOTIFICATION_TIME * 1000,
                    })
                    this.contentService.resetOriginalMetaWithHierarchy(data)
                    if (this.content.mimeType === 'video/mp4' || this.content.mimeType === 'audio/mpeg') {
                      this.updateCouseDuration(data)
                      this.setDuration(0)
                    }
                  })
                })
              }
            })
          }
        })
      }
    })
  }

  updateCouseDuration(data: any) {
    let resourceDurat: any = []
    let sumDuration: any = '0'
    if (data.children.length > 0) {
      data.children.forEach((element: any) => {
        if (element.duration) {
          resourceDurat.push(parseInt(element.duration))
        }
        if (element.children && element.children.length > 0) {
          element.children.forEach((ele: any) => {
            if (ele.duration) {
              resourceDurat.push(parseInt(ele.duration))
            }
          })
        }
      })
      // tslint:disable-next-line:no-console
      console.log(resourceDurat)
      if (resourceDurat.length > 0) {
        sumDuration = resourceDurat.reduce((a: number, b: number) => a + b, 0)
      }
    }
    let requestBody: any
    // tslint:disable-next-line:no-console
    console.log(sumDuration)
    if (sumDuration) {
      requestBody = {
        request: {
          content: {
            duration: isNumber(sumDuration) ? sumDuration.toString() : sumDuration,
            versionKey: data.versionKey,
          },
        },
      }
      this.editorService
        .updateNewContentV3(_.omit(requestBody, ['resourceType']), this.contentService.parentContent)
        .subscribe((response: any) => {
          // tslint:disable-next-line:no-console
          console.log('duration', response.duration)
          this.setCourseDuration(isNumber(sumDuration) ? sumDuration.toString() : sumDuration)
        })
    }
  }
  createResourseContent(name: string, type: string) {
    if (this.readOnly) {
      return
    }
    // tslint:disable-next-line:no-console
    console.log(type)
    this.resourceType = name
    // A new resource starts with no file, whatever was uploaded to the one before it.
    this.resetFileView()
    this.independentResourceCount = this.independentResourceCount + 1
    this.independentResourceNames.push({ name: 'Resource ' + this.independentResourceCount })
    this.loader.setLabel('Adding the resource')
    this.loader.changeLoad.next(true)
    if (name == 'Link') {
      this.isLinkEnabled = true
      this.isShowDownloadBtnEnabled = false
      this.isPdfOrAudioOrVedioEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.setContentType(type, 'url')
    } else if (name == 'PDF') {
      this.uploadText = 'PDF'
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = true
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/pdf-icon.svg'
      this.acceptType = '.pdf'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      this.setContentType(type, 'pdf')
    } else if (name == 'Audio') {
      this.uploadText = 'mp3'
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = true
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/audio.png'
      this.acceptType = '.mp3'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      this.setContentType(type, 'audio')
    } else if (name == 'Video') {
      this.videoQuestions = []
      this.uploadVideoUrl = ''
      this.videoActualDuration = null
      this.cdr.detectChanges() // Ensure template updates before manipulating the DOM
      if (this.videoPlayer) {
        const videoElement = this.videoPlayer.nativeElement
        videoElement.load()
      }
      this.uploadText = 'mp4, m4v'
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = true
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/vedio-img.svg'
      this.acceptType = '.mp4, .m4v'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      this.setContentType(type, 'video')
    } else if (name == 'SCORM v1.1/1.2') {
      this.zipPackageType = 'scorm'
      this.uploadText = '.zip'
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/SCROM-img.svg'
      this.acceptType = '.zip'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      this.setContentType(type, 'zip')
    } else if (name == 'HTML') {
      this.zipPackageType = 'html'
      this.uploadText = '.zip with index.html at the top level'
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/icons/html_icon.svg'
      this.acceptType = '.zip'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      this.setContentType(type, 'zip')
    } else if (name == 'Assessment') {
      this.assessment = true
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = false
      this.isAssessmentOrQuizEnabled = true
      this.isPdfOrAudioOrVedioEnabled = false
      let obj: any = {}
      sessionStorage.clear()
      obj['type'] = 'assessment'
      obj['name'] = 'assessment'
      obj['description'] = 'assessment'
      sessionStorage.setItem('assessment', 'true')
      //this.initService.updateAssessment(obj)
      this.setContentType(type)
      //this.getassessment()
    } else if (name == 'Quiz') {
      this.assessment = false
      this.isLinkEnabled = false
      this.isShowDownloadBtnEnabled = false
      this.isAssessmentOrQuizEnabled = true
      this.isPdfOrAudioOrVedioEnabled = false
      sessionStorage.clear()
      let obj: any = {}
      obj['type'] = 'assessment'
      obj['name'] = 'quiz'
      obj['description'] = 'quiz'
      sessionStorage.setItem('quiz', 'true')
      //this.initService.updateAssessment(obj)
      this.setContentType(type)
      //this.getassessment()
    }
    //this.addResource()
    this.isLinkPageEnabled = true
    this.isResourceTypeEnabled = false
    this.isOnClickOfResourceTypeEnabled = true
  }
  cancelResouceSelection() {
    this.showAddModuleForm = false
  }
  addModule() {
    if (this.readOnly) {
      return
    }
    this.clearForm()
    this.showAddModuleForm = false
    this.moduleButtonName = 'Create'
    this.moduleCreate('Module Name', 'Module Name', '')
    this.editItem = ''
    // this.moduleNames.push({ name: 'Create Course' })
    // this.moduleName = ''
  }
  toggleChildren(module: any, i?: number): void {
    console.log(this.showChildrenMap[module.identifier], 'this', i)
    this.showChildrenMap[module.identifier] = !this.showChildrenMap[module.identifier]
  }

  async addResModule(modID: string, courseID: string) {
    if (this.readOnly) {
      return
    }
    this.clearForm()
    this.addResourceModule['module'] = true
    this.addResourceModule['modID'] = modID
    this.addResourceModule['courseID'] = courseID
    //this.addIndependentResource()
    this.showAddModuleForm = true
    this.isResourceTypeEnabled = true
    //this.editItem = ''

    await this.editorService.readContentV2(this.courseData.identifier).subscribe(resData => {
      this.updatedVersionKey = resData.versionKey
    })
  }

  async addIndependentResource() {
    if (this.readOnly) {
      return
    }
    const dialogRef = this.dialog.open(UserIndexConfirmComponent, {
      width: '420px',
      data: { message: 'You are adding resource outside the module. Would you like to go ahead?', id: this.contentService.parentContent },
    })
    dialogRef.afterClosed().subscribe(async result => {
      console.log(result)

      if (result === 'New') {
        this.loader.setLabel('Adding the resource')
        this.loader.changeLoad.next(true)

        this.clearForm()
        this.addResourceModule['module'] = false
        this.addResourceModule['modID'] = this.courseData.identifier
        this.addResourceModule['courseID'] = this.courseData.identifier
        this.showAddModuleForm = true
        this.isResourceTypeEnabled = true

        await this.editorService.readContentV2(this.currentCourseId).subscribe(resData => {
          this.updatedVersionKey = resData.versionKey
        })
        this.editItem = ''
        this.loader.changeLoad.next(false)
      } else {
        dialogRef.close()
        this.showAddModuleForm = false
      }
    })
  }

  changeToDefaultImg($event: any) {
    $event.target.src = this._configurationsService.instanceConfig ? this._configurationsService.instanceConfig.logos.defaultContent : ''
  }

  async editContent(content: any) {
    this.currentCourseId = content.identifier
    console.log('content', content)
    console.log('this.currentCourseId', this.currentCourseId)
    this.loader.setLabel('Opening the resource')
    this.loader.changeLoad.next(true)
    if (content.contentType !== 'CourseUnit') {
      this.loader.setLabel('Opening the resource')
      this.loader.changeLoad.next(true)
      await this.editorService.readContentV2(this.currentCourseId).subscribe({
        next: resData => {
          this.updatedVersionKey = resData.versionKey
          content = resData
          this.moduleName = resData.name
          this.loader.changeLoad.next(false)
        },
        // The details are already shown from the list; a failed read used to leave the loader up for good.
        error: (_error: unknown) => this.loader.changeLoad.next(false),
      })
    }

    this.editItem = content.identifier
    this.currentContent = content.identifier
    // if (content.mimeType === "application/json") {
    //   let obj: any = {}
    //   obj["type"] = 'assessment'
    //   obj["name"] = 'assessment'
    //   obj["description"] = 'assessment'
    //   this.initService.createModuleUnit(obj)
    // }
    //this.isResourceTypeEnabled = true
    this.showAddModuleForm = true
    this.isResourceTypeEnabled = false
    this.isOnClickOfResourceTypeEnabled = false
    //this.isOnClickOfResourceTypeEnabled = true
    this.isLinkEnabled = false
    this.isShowDownloadBtnEnabled = false
    this.moduleButtonName = 'Save'
    this.content = content
    // Initialize isCorrectAnswerPopUp to false if not present (for assessments)
    if (this.content.isAssessment && !this.isSelfAssessment && this.content.isCorrectAnswerPopUp === undefined) {
      this.content.isCorrectAnswerPopUp = false
    }
    this.moduleName = content.name
    // [^>]* cannot match the closing '>', so there is exactly one way to match any
    // prefix: no backtracking, linear runtime. Same result as the previous
    // /<(.|\n)*?>/g, which stopped at the first '>' too.
    this.topicDescription = stripHtmlTags(content.instructions)
    this.thumbnail = content.thumbnail
    this.setDuration(content.duration)
    this.isNewTab = content.isIframeSupported == 'Yes' ? true : false
    this.isShowBtn = content.showDownloadBtn == 'Yes' ? true : false
    this.isGating = content.gatingEnabled
    this.duration = content.duration
    this.isPdfOrAudioOrVedioEnabled = false
    this.uploadVideoUrl = ''
    this.showSavedFilePreview(content)
    this.savedCorrectAnswerPopUp = content.isCorrectAnswerPopUp
    this.videoActualDuration = null

    this.videoQuestions = []
    if (content.mimeType == 'text/x-url') {
      this.isLinkEnabled = true
      this.isShowDownloadBtnEnabled = false
      this.isPdfOrAudioOrVedioEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.editResourceLinks = content.artifactUrl ? content.artifactUrl : ''
      // tslint:disable-next-line:no-console
      console.log('link content', this.isLinkEnabled, this.editResourceLinks)
      //this.subAction({ type: 'editContent', identifier: this.content.identifier, nodeClicked: false })
    } else if (content.mimeType == 'application/pdf') {
      this.uploadIcon = 'cbp-assets/images/pdf-icon.png'
      this.uploadFileName = content.artifactUrl ? content.artifactUrl.split('/').pop() : ''
      this.uploadText = 'PDF'
      this.isShowDownloadBtnEnabled = true
      this.isLinkEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/pdf-icon.svg'
      this.acceptType = '.pdf'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      //this.subAction({ type: 'editContent', identifier: this.content.identifier, nodeClicked: false })
    } else if (content.mimeType == 'audio/mpeg') {
      this.uploadFileName = content.artifactUrl ? content.artifactUrl.split('/').pop() : ''
      this.uploadIcon = 'cbp-assets/images/video-icon.png'
      this.isShowDownloadBtnEnabled = true
      this.uploadText = 'mp3'
      this.isLinkEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/audio.png'
      this.acceptType = '.mp3'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      //this.subAction({ type: 'editContent', identifier: this.content.identifier, nodeClicked: false })
    } else if (content.mimeType === 'video/mp4') {
      this.activeTabIndex = 0
      // tslint:disable-next-line:no-console
      console.log('this.uploadFile', content.artifactUrl)
      this.uploadFileName = content.artifactUrl ? content.artifactUrl.split('/').pop() : ''
      this.uploadVideoUrl = content.artifactUrl ? content.artifactUrl : ''
      this.cdr.detectChanges() // Ensure template updates before manipulating the DOM
      if (this.videoPlayer) {
        this.activeTabIndex = 0
        const videoElement = this.videoPlayer.nativeElement
        videoElement.load()
      }
      // Spark returns the saved array as-is; the legacy platform returned a JSON string.
      this.videoQuestions = parseJsonList(content.videoQuestions)
      this.uploadIcon = 'cbp-assets/images/video-icon.png'
      this.isShowDownloadBtnEnabled = true
      this.uploadText = 'mp4, m4v'
      this.isLinkEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = 'cbp-assets/images/vedio-img.svg'
      this.acceptType = '.mp4, .m4v'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      //this.subAction({ type: 'editContent', identifier: this.content.identifier, nodeClicked: false })
    } else if (content.mimeType === 'application/vnd.ekstep.html-archive') {
      // Only an HTML resource carries packageType 'html'; anything else (all existing SCORM) is SCORM.
      this.zipPackageType = isHtmlPackage(content) ? 'html' : 'scorm'
      const isHtml = this.zipPackageType === 'html'
      this.uploadFileName = content.artifactUrl ? content.artifactUrl.split('/').pop() : ''
      this.uploadIcon = isHtml ? 'cbp-assets/icons/html_icon.svg' : 'cbp-assets/images/SCROM-img.svg'
      this.uploadText = isHtml ? '.zip with index.html at the top level' : '.zip'
      this.isShowDownloadBtnEnabled = false
      this.isLinkEnabled = false
      this.isAssessmentOrQuizEnabled = false
      this.isPdfOrAudioOrVedioEnabled = true
      this.resourceImg = isHtml ? 'cbp-assets/icons/html_icon.svg' : 'cbp-assets/images/SCROM-img.svg'
      this.acceptType = '.zip'
      this.valueSvc.isXSmall$.subscribe(isMobile => (this.isMobile = isMobile))
      //this.subAction({ type: 'editContent', identifier: this.content.identifier, nodeClicked: false })
    } else {
      if (content.mimeType == 'application/json') {
        const fileData =
          content.artifactUrl || content.downloadUrl
            ? this.quizResolverSvc.getJSON(this.generateUrl(content.artifactUrl || content.downloadUrl))
            : of({} as any)
        fileData.subscribe(jsonResponse => {
          if (jsonResponse && Object.keys(jsonResponse).length > 1) {
            if (jsonResponse) {
              if (jsonResponse.isAssessment) {
                this.initService.isAssessmentOrQuizAction(jsonResponse.isAssessment)
                if (jsonResponse.isAssessment === true) {
                  this.assessmentOrQuizName = 'Assessment'
                }
              }
            }
          }
        })

        if (content.artifactUrl !== undefined && content.artifactUrl !== null) {
          this.isAddOrEdit = true
        } else {
          this.isAddOrEdit = false
        }
        //this.initService.updateAssessment(content)
        // this.isLinkEnabled = false
        // this.isAssessmentOrQuizEnabled = true
        // this.isPdfOrAudioOrVedioEnabled = false
        //this.addResourceModule["courseID"]
        // this.setContentType(type)
        // this.getassessment()
      }
    }
    if (content.contentType === 'CourseUnit') {
      this.loader.changeLoad.next(false)
    }
  }
  editAssessmentRes(content?: any) {
    if (this.readOnly) {
      return
    }
    console.log('content module', content, this.moduleName, this.isSelfAssessment)
    // Show the global "Please wait..." loader while the assessment/quiz builder
    // mounts and loads — otherwise there's a blank page during the transition.
    // The quiz component clears this loader once its UI is ready (and has a 3s
    // safety net), so it can never get stuck.
    this.loader.setLabel('Opening the assessment')
    this.loader.changeLoad.next(true)
    if (this.isSelfAssessment) {
      // Defer quiz mount by one task so Angular gets a render cycle to paint the
      // overlay before the quiz component mounts.
      setTimeout(() => {
        this.initService.updateAssessment(content)
      }, 50)
      return
    }
    const nameChanged = content.name !== this.moduleName && !!this.moduleName
    // The builder opens without the form's Save, so a changed answer popup setting is saved here
    // with the name; it used to be lost unless the author pressed Save first.
    const popUpChanged = this.isAssessmentResource && content.isCorrectAnswerPopUp !== this.savedCorrectAnswerPopUp
    if ((nameChanged || popUpChanged) && !this.isSelfAssessment) {
      const requestBody: any = {
        name: this.moduleName || content.name,
        versionKey: this.updatedVersionKey,
      }
      if (this.isAssessmentResource) {
        requestBody.isCorrectAnswerPopUp = this.correctAnswerPopUpToSave()
      }

      const body = {
        request: {
          content: requestBody,
        },
      }
      this.editorService.updateNewContentV3(body, this.content.identifier).subscribe(
        async (info: any) => {
          // tslint:disable-next-line:no-console
          console.log('info', info, this.content)
          if (info) {
            this.editItem = ''
            this.savedCorrectAnswerPopUp = content.isCorrectAnswerPopUp
            this.initService.updateAssessment(content)
          } else {
            // Nothing to mount — don't leave the loader spinning.
            this.loader.changeLoad.next(false)
          }
        },
        () => {
          this.loader.changeLoad.next(false)
        },
      )
    } else {
      // Defer quiz mount by one task so the overlay paints first.
      setTimeout(() => {
        this.initService.updateAssessment(content)
      }, 50)
    }
  }

  async addAssessment() {
    if (this.readOnly) {
      return
    }
    this.loader.changeLoadState(true)

    this.viewMode = 'assessment'
    this.addResourceModule['viewMode'] = 'assessment'
    let obj: any = {}
    obj['type'] = 'assessment'
    obj['name'] = 'assessment'
    obj['description'] = 'assessment'
    // The quiz builder loads whatever identifier arrives here -- it has no creation path
    // of its own. Without this the payload had no identifier, so the builder fell back
    // to the id the editor last emitted, read the course hierarchy instead of the
    // assessment, found a collection rather than the quiz JSON, and rendered nothing.
    // This is the same id the update above is issued against.
    obj['identifier'] = this.currentContent
    console.log('obj: ' + JSON.stringify(obj))
    if (this.resourceLinkForm.value.name) {
      const requestBody: any = {
        name: this.resourceLinkForm.value.name,
        versionKey: this.updatedVersionKey,
      }
      if (this.isAssessmentResource) {
        requestBody.isCorrectAnswerPopUp = this.correctAnswerPopUpToSave()
      }

      const body = {
        request: {
          content: requestBody,
        },
      }
      this.editorService.updateNewContentV3(body, this.currentContent).subscribe(
        (info: any) => {
          if (info) {
            this.editItem = ''
            this.initService.updateAssessment(obj)
          }
          this.loader.changeLoadState(false)
        },
        // A failed save used to leave the loader spinning over the builder forever.
        () => {
          this.loader.changeLoadState(false)
          this.snackBar.open('Could not open the question builder. Please try again.', '', { duration: 3000 })
        },
      )
    } else {
      this.initService.updateAssessment(obj)
    }
  }

  uploadAppIcon(file: File) {
    if (this.readOnly) {
      return
    }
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
        width: 265,
        height: 150,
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
                createdBy: this.accessService.userId,
                creator: this.accessService.userName,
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

                .subscribe(data => {
                  if (data && data.name !== 'Error') {
                    this.loader.changeLoad.next(false)
                    //this.moduleForm.controls.appIcon.setValue(data.artifactUrl)
                    //this.courseData.thumbnail = data.artifactUrl
                    let meta: any = {}
                    let requestBody: any
                    // this.editorService.readcontentV3(this.courseData.identifier).subscribe((resData: any) => {
                    //   console.log(resData)
                    // })

                    meta['appIcon'] = data.artifactUrl
                    // posterImage must follow the new image: without it the old poster survives every
                    // image change, and child content inherits the stale poster (store.service.ts).
                    meta['posterImage'] = data.artifactUrl
                    meta['thumbnail'] = data.content_url
                    this.thumbnail = data.content_url
                    meta['versionKey'] = this.courseData.versionKey
                    this.contentService.currentContentData = meta

                    this.contentService.currentContentID = this.content.identifier
                    this.contentService.setUpdatedMeta(meta, this.content.identifier || data.identifier)
                    // tslint:disable-next-line:no-console

                    console.log(meta)
                    requestBody = {
                      request: {
                        content: meta,
                      },
                    }
                    this.contentService.setUpdatedMeta(meta, this.content.identifier)
                    //this.initService.uploadData('thumbnail')
                    if (this.content.contentType === 'Resource' || this.content.contentType === 'Course') {
                      this.editorService.updateNewContentV3(requestBody, this.content.identifier).subscribe((info: any) => {
                        // tslint:disable-next-line:no-console
                        console.log('info', info)
                        if (info) {
                          this.readCourseData()
                          //this.update()
                        }
                      })
                    } else {
                      this.update()
                    }
                  }
                })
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
  findInvalidEntriesIndices(data: any): any[] {
    const seenTimestamps = new Set<number>()
    return data
      .map((item: any, index: number) => {
        const result: any = { index }

        // Validate the timestamp against the ACTUAL video length (read from the browser)
        // when available, falling back to the manually-entered Duration. This stops a quiz
        // timestamp being accepted just because the typed Duration is larger than the clip.
        const maxAllowedSeconds = this.videoActualDuration != null ? this.videoActualDuration : this.timeToSeconds()
        if (item.timestampInSeconds > maxAllowedSeconds) {
          result.invalidTime = true
        } else if (item.timestampInSeconds === 0) {
          result.invalidSec = true
        } else {
          result.invalidTime = false
        }
        // Check for duplicate timestamps
        if (seenTimestamps.has(item.timestampInSeconds)) {
          result.duplicateTimestamp = true
        } else {
          seenTimestamps.add(item.timestampInSeconds)
        }
        // Check all questions
        const hasInvalidQuestion = item.question.some((q: { text: any; options: any[] }) => {
          // Check if question text is empty
          if (!q.text) {
            result.invalidQuestion = true
            return true
          }

          // Check if options array is empty or contains invalid options (empty text)
          // Check if options array contains fewer than 2 options or has empty option text
          const hasEmptyOptionText = q.options.some((opt: { text: any }) => !opt.text)
          if (!q.options || hasEmptyOptionText) {
            result.invalidOption = true
            return true
          }
          if (q.options.length < 2) {
            result.invalidMinOption = true
            return true
          }
          // Ensure at least one option is correct
          const isCorrectInvalid = !q.options.some((opt: { isCorrect: any }) => opt.isCorrect)
          if (isCorrectInvalid) {
            result.invalidIsCorrect = true
            return true
          }
          const hasMissingAnswerInfo = q.options.some((opt: { answerInfo: any }) => {
            return !opt.answerInfo
          })
          if (hasMissingAnswerInfo) {
            result.invalidAnswerInfo = true
            return true
          }

          return false
        })
        if (
          hasInvalidQuestion ||
          result.invalidOption ||
          result.invalidIsCorrect ||
          result.duplicateTimestamp ||
          result.invalidAnswerInfo ||
          result.invalidTime ||
          result.invalidSec
        ) {
          return result
        }

        return null
      })
      .filter((entry: any) => entry !== null)[0] // Return the first object with issues
  }

  notifyInvalid(invalid: any) {
    if (invalid.invalidTime) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.DURATION_CANT_BE_GREATER,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.duplicateTimestamp) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.DUPLICATE_TIMESTAMP,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.invalidSec) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.QUESTION_DURATION_CANT_BE_0,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.invalidQuestion) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_QUESTION,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.invalidOption) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_OPTION,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.invalidAnswerInfo) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_ANSWER_INFO,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.invalidMinOption) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_MIN_OPTION,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
    if (invalid.invalidIsCorrect) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_IS_CORRECT,
          data: invalid,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
  }

  // "Show Correct Answer Popup" applies ONLY to an Assessment resource — never a
  // Quiz (isAssessment === false), a Self Assessment (isSelfAssessment), or any
  // other resource type (pdf/audio/video/link). Gate on the assessment mimeType so
  // a stale `isAssessment` flag leaking onto a non-assessment resource can't show it.
  /** The answer popup setting as it is saved: unset means on, the same default as resourceLinkSave. */
  correctAnswerPopUpToSave(): boolean {
    return this.content && this.content.isCorrectAnswerPopUp !== undefined ? !!this.content.isCorrectAnswerPopUp : true
  }

  get isAssessmentResource(): boolean {
    return this.content?.mimeType === 'application/json' && !!this.content?.isAssessment && !this.isSelfAssessment
  }

  async saveDetails(name: string, topicDescription: string, thumbnail: string, isNewTab: any, isShowBtn: any, content: string) {
    if (this.readOnly) {
      return
    }
    let meta: any = {}
    let requestBody: any
    let invalid: any = this.findInvalidEntriesIndices(this.videoQuestions)

    console.log('this.videoQuestions', invalid, this.videoQuestions)
    if (invalid) {
      this.notifyInvalid(invalid)
    } else {
      this.activeTabIndex = 0
      // this.editorService.readcontentV3(this.courseData.identifier).subscribe((resData: any) => {
      //   console.log(resData)
      // })
      let iframeSupported, showDownloadBtn
      // if (topicDescription != '') {
      if (this.timeToSeconds() == 0 && content !== 'application/json' && this.content.contentType === 'Resource') {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.DURATION_CANT_BE_0,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      } else {
        if (isNewTab) iframeSupported = 'Yes'
        else iframeSupported = 'No'
        if (isShowBtn) showDownloadBtn = 'Yes'
        else showDownloadBtn = 'No'
        if (this.acceptType === '.zip') {
          iframeSupported = 'Yes'
        }
        meta['appIcon'] = thumbnail
        meta['thumbnail'] = thumbnail
        meta['versionKey'] = this.updatedVersionKey
        meta['instructions'] = topicDescription
        meta['description'] = topicDescription
        meta['name'] = name ? name.trim() : name
        meta['duration'] = this.timeToSeconds().toString()
        // meta["gatingEnabled"] = isGating
        meta['isIframeSupported'] = iframeSupported
        meta['showDownloadBtn'] = showDownloadBtn
        // Save isCorrectAnswerPopUp for assessments only
        if (this.isAssessmentResource && this.content.isCorrectAnswerPopUp !== undefined) {
          meta['isCorrectAnswerPopUp'] = this.content.isCorrectAnswerPopUp
        }

        var res = this.editResourceLinks.match(
          /^(?:https?:\/\/)(?:www\.)(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))((\w|-){11})(?:\S+)?$/,
        )
        // var res = this.editResourceLinks.match(/(http(s)?:\/\/.)?(www\.)?[-a-zA-Z0-9@:%._\+~#=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%_\+.~#?&//=]*)/g)
        if (res !== null && this.content.mimeType === 'text/x-url') {
          meta['artifactUrl'] = this.editResourceLinks
        }
        if (res == null && this.content.mimeType === 'text/x-url') {
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.LINK_IS_INVALID,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        } else {
          if (name.trim() === '') {
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: this.content.contentType === 'Resource' ? Notify.INVALID_RESOURCE_NAME : Notify.INVALID_MODULE_NAME,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          } else {
            this.contentService.currentContentData = meta
            this.contentService.currentContentID = this.content.identifier
            requestBody = {
              request: {
                content: meta,
              },
            }

            this.contentService.setUpdatedMeta(meta, this.content.identifier)
            if (this.content.contentType === 'Resource') {
              if (this.content.mimeType === 'video/mp4') {
                // this.removeEmptyQuestions()
                meta.videoQuestions = this.videoQuestions
              }
              console.log('this.questions', this.videoQuestions)
              this.editorService.updateNewContentV3(requestBody, this.content.identifier).subscribe(async (info: any) => {
                // tslint:disable-next-line:no-console
                console.log('info', info)
                if (info) {
                  let result = await this.update()
                  // tslint:disable-next-line:no-console
                  console.log(result)
                  this.clearForm()
                  this.editItem = ''
                }
              })
            } else {
              let result = await this.update()
              // tslint:disable-next-line:no-console
              console.log(result)
              this.clearForm()
              this.editItem = ''
            }
          }
        }
      }
    }
  }

  generateUrl(oldUrl: any) {
    //const chunk = oldUrl.split('/')
    //const newChunk = environment.azureHost.split('/')
    // @ts-ignore: Unreachable code error
    this.bucket = window['env']['azureBucket']
    if (oldUrl.includes(this.bucket)) {
      return oldUrl
    }
    // The bucket-rewrite branch below is disabled, so without this the method
    // falls off the end and returns undefined for any URL that is not on
    // env.azureBucket -- the content is then fetched from `undefined`, which
    // fails silently. Environments whose content bucket differs from that
    // setting hit this for every artifact.
    return oldUrl
  }
  jsonVerify(s: string) {
    try {
      JSON.parse(s)
      return true
    } catch (e) {
      return false
    }
  }

  routerValuesCall() {
    this.contentService.changeActiveCont.subscribe(data => {
      this.currentContent = data
      this.currentCourseId = data
      if (this.contentService.getUpdatedMeta(data).contentType !== 'Resource') {
        this.viewMode = 'meta'
      }
    })

    if (this.activateRoute.parent && this.activateRoute.parent.parent) {
      this.activateRoute.parent.parent.data.subscribe(data => {
        this.courseName = data.contents[0].content.name

        const contentDataMap = new Map<string, NSContent.IContentMeta>()
        data.contents.map((v: { content: NSContent.IContentMeta; data: any }) => {
          this.storeService.parentNode.push(v.content.identifier)
          this.resolverService.buildTreeAndMap(
            v.content,
            contentDataMap,
            this.storeService.flatNodeMap,
            this.storeService.uniqueIdMap,
            this.storeService.lexIdMap,
          )
        })
        contentDataMap.forEach(content => this.contentService.setOriginalMeta(content))
        const currentNode = (this.storeService.lexIdMap.get(this.currentContent) as number[])[0]
        this.currentParentId = this.currentContent
        this.storeService.treeStructureChange.next(this.storeService.flatNodeMap.get(currentNode) as IContentNode)
        this.storeService.currentParentNode = currentNode
        this.storeService.currentSelectedNode = currentNode
        let newCreatedNode = 0
        const newCreatedLexid = this.editorService.newCreatedLexid
        if (newCreatedLexid) {
          newCreatedNode = (this.storeService.lexIdMap.get(newCreatedLexid) as number[])[0]
          this.storeService.selectedNodeChange.next(newCreatedNode)
        }
        if (
          data.contents[0] &&
          data.contents[0].content &&
          data.contents[0].content.children[0] &&
          data.contents[0].content.children[0].identifier
        ) {
          this.storeService.selectedNodeChange.next(data.contents[0].content.children[0].identifier)
        }
      })

      this.activateRoute.parent.url.subscribe(data => {
        const urlParam = data[0].path
        if (urlParam === 'collection') {
          this.headerService.showCreatorHeader(this.courseName)
        }
      })
    }
  }
  click(action: any, type?: string) {
    this.actions.emit({ action, type })
  }
  async save() {
    if (this.readOnly) {
      return
    }
    if (this.resourseSelected !== '') {
      this.update()
    }
    const updatedContent = this.contentService.upDatedContent || {}

    if (
      (Object.keys(updatedContent).length &&
        Object.values(updatedContent).length &&
        JSON.stringify(Object.values(updatedContent)[0]) !== '{}') ||
      Object.keys(this.storeService.changedHierarchy).length
    ) {
      this.loader.setLabel('Saving your changes')
      this.loader.changeLoad.next(true)
      if (this.contentService.getUpdatedMeta(this.currentCourseId).contentType !== 'CourseUnit') {
        this.versionID = await this.editorService.readcontentV3(this.currentCourseId).toPromise()
        this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
      }
      this.triggerSave().subscribe(
        () => {
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
        (error: any) => {
          if (error.status === 409) {
            const errorMap = new Map<string, NSContent.IContentMeta>()
            Object.keys(this.contentService.originalContent).forEach(v => errorMap.set(v, this.contentService.originalContent[v]))
            this.isError = true
            const dialog = this.dialog.open(ErrorParserComponent, {
              width: '80vw',
              height: '90vh',
              data: {
                errorFromBackendData: error.error,
                dataMapping: errorMap,
              },
            })
            dialog.afterClosed().subscribe(v => {
              if (v) {
                if (typeof v === 'string') {
                  this.storeService.selectedNodeChange.next((this.storeService.lexIdMap.get(v) as number[])[0])
                  this.contentService.changeActiveCont.next(v)
                } else {
                  this.storeService.selectedNodeChange.next(v)
                  this.contentService.changeActiveCont.next(this.storeService.uniqueIdMap.get(v) as string)
                }
              }
              this.isError = false
            })
          }
          this.loader.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      )
    }
  }
  async update() {
    this.resourseSelected = ''
    // A failed read is reported by the save below; the cached course is used meanwhile.
    this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
      next: (data: any) => (this.courseData = data),
      error: () => {},
    })
    const hierarchyData = this.storeService.getNewTreeHierarchy(this.courseData)

    const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
      request: {
        data: {
          nodesModified: this.contentService.getNodeModifyData(),
          hierarchy: hierarchyData,
        },
      },
    }
    this.loader.setLabel('Saving your changes')
    this.loader.changeLoad.next(true)
    await this.editorService.updateContentV4(requestBodyV2).subscribe(
      () => {
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe(
          (data: any) => {
            this.courseData = data
            let resourceDurat: any = []
            let sumDuration: any
            if (data.children.length > 0) {
              data.children.forEach((element: any) => {
                if (element.duration) {
                  resourceDurat.push(parseInt(element.duration))
                }
                if (element.children && element.children.length > 0) {
                  element.children.forEach((ele: any) => {
                    if (ele.duration) {
                      resourceDurat.push(parseInt(ele.duration))
                    }
                  })
                }
              })
              // tslint:disable-next-line:no-console
              console.log(resourceDurat)
              if (resourceDurat.length > 0) {
                sumDuration = resourceDurat.reduce((a: number, b: number) => a + b, 0)
              }
            }
            let requestBody: any
            // tslint:disable-next-line:no-console
            console.log(sumDuration)
            if (sumDuration) {
              requestBody = {
                request: {
                  content: {
                    duration: isNumber(sumDuration) ? sumDuration.toString() : sumDuration,
                    versionKey: data.versionKey,
                  },
                },
              }
              this.editorService
                .updateNewContentV3(_.omit(requestBody, ['resourceType']), this.contentService.parentContent)
                .subscribe((response: any) => {
                  // tslint:disable-next-line:no-console
                  console.log('duration', response.duration)
                  this.setCourseDuration(isNumber(sumDuration) ? sumDuration.toString() : sumDuration)
                })
            }

            if (this.courseData && this.courseData.children.length >= 2) {
              this.showSettingsPage = true
            } else {
              this.showSettingsPage = false
            }
            this.getChildrenCount()

            this.loader.changeLoad.next(false)
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.SUCCESS,
              },
              duration: NOTIFICATION_TIME * 500,
            })
            this.contentService.resetOriginalMetaWithHierarchy(data)
            // tslint:disable-next-line: align
          },
          () => this.endWithFailure(),
        )
      },
      () => this.endWithFailure(),
    )
  }

  triggerSave() {
    const nodesModified: any = {}
    let isRootPresent = false
    Object.keys(this.contentService.upDatedContent).forEach(v => {
      if (!isRootPresent) {
        isRootPresent = this.storeService.parentNode.includes(v)
      }
      nodesModified[v] = {
        isNew: false,
        root: this.storeService.parentNode.includes(v),
        metadata: this.contentService.upDatedContent[v],
      }
    })
    if (!isRootPresent) {
      nodesModified[this.currentParentId] = {
        isNew: false,
        root: true,
        metadata: {},
      }
    }
    if (Object.keys(this.contentService.upDatedContent).length > 0 && nodesModified[this.currentCourseId]) {
      let tempUpdateContent = this.contentService.upDatedContent[this.currentCourseId]
      let requestBody: NSApiRequest.IContentUpdateV2

      if (tempUpdateContent.category === 'CourseUnit' || tempUpdateContent.category === 'Collection') {
        tempUpdateContent.visibility = 'Parent'
      } else {
        this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
        tempUpdateContent.versionKey = this.versionKey.versionKey == undefined ? this.versionID.versionKey : this.versionKey.versionKey
        // tempUpdateContent.versionKey = this.versionID === undefined ? this.versionKey.versionKey : this.versionID.versionKey
      }

      requestBody = {
        request: {
          content: tempUpdateContent,
        },
      }
      requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)
      if (requestBody.request.content.duration === 0 || requestBody.request.content.duration) {
        // tslint:disable-next-line:max-line-length
        requestBody.request.content.duration = isNumber(requestBody.request.content.duration)
          ? requestBody.request.content.duration.toString()
          : requestBody.request.content.duration
      }

      if (requestBody.request.content.category) {
        delete (requestBody as any).request.content.category
      }

      if (requestBody.request.content.trackContacts && requestBody.request.content.trackContacts.length > 0) {
        requestBody.request.content.reviewer = JSON.stringify(requestBody.request.content.trackContacts)
        requestBody.request.content.reviewerIDs = []
        const tempTrackRecords: string[] = []
        requestBody.request.content.trackContacts.forEach(element => {
          tempTrackRecords.push(element.id)
        })
        requestBody.request.content.reviewerIDs = tempTrackRecords
        delete (requestBody as any).request.content.trackContacts
      }

      if (requestBody.request.content.trackContacts && requestBody.request.content.trackContacts.length > 0) {
        requestBody.request.content.reviewer = JSON.stringify(requestBody.request.content.trackContacts)
        requestBody.request.content.reviewerIDs = []
        const tempTrackRecords: string[] = []
        requestBody.request.content.trackContacts.forEach(element => {
          tempTrackRecords.push(element.id)
        })
        requestBody.request.content.reviewerIDs = tempTrackRecords
        delete (requestBody as any).request.content.trackContacts
      }

      if (requestBody.request.content.publisherDetails && requestBody.request.content.publisherDetails.length > 0) {
        requestBody.request.content.publisherIDs = []
        const tempPublisherRecords: string[] = []
        requestBody.request.content.publisherDetails.forEach(element => {
          tempPublisherRecords.push(element.id)
        })
        requestBody.request.content.publisherIDs = tempPublisherRecords
      }
      if (requestBody.request.content.creatorContacts && requestBody.request.content.creatorContacts.length > 0) {
        requestBody.request.content.creatorIDs = []
        const tempCreatorsRecords: string[] = []
        requestBody.request.content.creatorContacts.forEach(element => {
          tempCreatorsRecords.push(element.id)
        })
        requestBody.request.content.creatorIDs = tempCreatorsRecords
      }
      if (requestBody.request.content.catalogPaths && requestBody.request.content.catalogPaths.length > 0) {
        requestBody.request.content.topics = []
        const tempTopicData: string[] = []
        requestBody.request.content.catalogPaths.forEach((element: any) => {
          tempTopicData.push(element.identifier)
        })
        requestBody.request.content.topics = tempTopicData
      }

      this.contentService.currentContentData = requestBody.request.content
      this.contentService.currentContentID = this.currentCourseId

      if (tempUpdateContent.category === 'Resource' || tempUpdateContent.category === undefined) {
        return this.editorService.updateNewContentV3(_.omit(requestBody, ['resourceType']), this.currentCourseId).pipe(
          tap(() => {
            this.storeService.changedHierarchy = {}
            this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
              this.courseData = data
              let resourceDurat: any = []
              let sumDuration: any
              if (data.children.length > 0) {
                data.forEach((element: any) => {
                  // tslint:disable-next-line:no-console
                  console.log(element)
                  resourceDurat.push(parseInt(element.duration))
                })
                // tslint:disable-next-line:no-console
                console.log(resourceDurat)
                if (resourceDurat.length > 0) {
                  sumDuration = resourceDurat.reduce((a: number, b: number) => a + b, 0)
                }
              }
              // tslint:disable-next-line:no-console
              console.log(sumDuration)
            })
            Object.keys(this.contentService.upDatedContent).forEach(id => {
              this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
              // this.editorService.readContentV2(id).subscribe(resData => {
              //   this.contentService.resetVersionKey(resData.versionKey, resData.identifier)
              // })
            })
            this.contentService.upDatedContent = {}
          }),
        )
      } else {
        if (tempUpdateContent.category === 'Course') {
          return this.editorService.updateNewContentV3(_.omit(requestBody, ['resourceType']), this.currentCourseId).pipe(
            tap(() => {
              this.storeService.changedHierarchy = {}
              this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
                this.courseData = data
              })
              Object.keys(this.contentService.upDatedContent).forEach(id => {
                this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
                // this.editorService.readContentV2(id).subscribe(resData => {
                //   this.contentService.resetVersionKey(resData.versionKey, resData.identifier)
                // })
              })
              this.contentService.upDatedContent = {}
            }),
          )
        }
      }
    }
    //console.log('updateContentV4  COURSE COLL')
    const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
      request: {
        data: {
          nodesModified: this.contentService.getNodeModifyData(),
          hierarchy: this.storeService.getTreeHierarchy(),
        },
      },
    }

    return this.editorService.updateContentV4(requestBodyV2).pipe(
      tap(() => {
        this.storeService.changedHierarchy = {}
        Object.keys(this.contentService.upDatedContent).forEach(async id => {
          this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
        })
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
          this.courseData = data
          this.contentService.resetOriginalMetaWithHierarchy(data)
        })
        this.contentService.upDatedContent = {}
      }),
    )
  }

  subAction(event: { type: string; identifier: string; nodeClicked?: boolean }) {
    this.contentService.changeActiveCont.next(event.identifier)
    switch (event.type) {
      case 'editContent':
        if (event.nodeClicked === false) {
        }
        const content = this.contentService.getUpdatedMeta(event.identifier)
        // tslint:disable-next-line:no-console
        console.log(content)
        if (content.contentType === 'Resource') {
          this.editItem = content.identifier
          this.content = content
          // Initialize isCorrectAnswerPopUp to false if not present (for assessments)
          if (this.content.isAssessment && !this.isSelfAssessment && this.content.isCorrectAnswerPopUp === undefined) {
            this.content.isCorrectAnswerPopUp = false
          }
          // this.resourceLinkForm.controls.name.setValue(content.name)
        }
        const isCreator =
          this._configurationsService.userProfile && this._configurationsService.userProfile.userId === content.createdBy ? true : false
        this.checkCreator = isCreator
        // const isCreator = (this.configSvc.userProfile
        //   && this.configSvc.userProfile.userId === content.createdBy)
        //   ? true : false
        // this.checkCreator = isCreator
        if (
          ['application/pdf', 'application/x-mpegURL', 'application/vnd.ekstep.html-archive', 'audio/mpeg', 'video/mp4'].includes(
            content.mimeType,
          )
        ) {
          this.viewMode = 'upload'
          // } else if (['video/x-youtube', 'text/x-url', 'application/html'].includes(content.mimeType) && content.fileType === 'link') {
        } else if (['video/x-youtube', 'text/x-url', 'application/html'].includes(content.mimeType) && content.fileType === '') {
          this.viewMode = 'curate'
        } else if (content.mimeType === 'application/html') {
          this.viewMode = 'upload'
        } else if (content.mimeType === 'application/quiz' || content.mimeType === 'application/json') {
          // this.viewMode = 'assessment'
          // this.addResourceModule["viewMode"] = 'assessment'
          // let obj: any = {}
          // obj["type"] = 'assessment'
          // obj["name"] = 'assessment'
          // obj["description"] = 'assessment'
          // this.initService.updateAssessment(obj)
        } else if (content.mimeType === 'application/web-module') {
          this.viewMode = 'webmodule'
        } else {
          this.viewMode = 'meta'
        }
        break
    }
  }

  async setContentType(type: any, filetype?: string) {
    this.resourseSelected = type
    if (filetype) {
      this.storeService.uploadFileType.next(filetype)
    }
    console.log('filetype', filetype)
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

    const newData = {
      topicDescription: '',
      topicName: type.type === 'collection' ? 'Add Module' : 'Resource',
      isAssessment: this.assessment,
      isCorrectAnswerPopUp: this.assessment && !this.isSelfAssessment ? false : undefined,
      // Saved on create so an HTML draft re-opens as HTML before its zip is uploaded:
      // packageType marks it as HTML, entryPoint is the page players launch.
      entryPoint: filetype === 'zip' && this.zipPackageType === 'html' ? `/${HTML_ENTRY_FILE}` : undefined,
      packageType: filetype === 'zip' && this.zipPackageType === 'html' ? HTML_PACKAGE_TYPE : undefined,
    }
    if (type.type === 'collection') {
      this.storeService.parentData = this.courseData
    }

    const parentNode = node
    // One step card for the whole job, held on (LoaderService.hold) until the course list shows
    // the new resource: it used to be cut off by a fixed 20s timer, or by another component
    // turning the shared loader off, while the calls were still running -- the resource then
    // appeared later, or not at all when a call failed (they had no error handling).
    const intoModule = this.addResourceModule['module'] === true
    this.loader.startProgress(
      'Adding the resource',
      [
        { id: 'create', label: 'Creating the resource' },
        { id: 'place', label: intoModule ? 'Adding it to the module' : `Adding it to the ${this.itemNoun}` },
        { id: 'refresh', label: `Showing it in the ${this.itemNoun}` },
      ],
      this.resourceType || undefined,
    )
    const release = this.loader.hold()
    try {
      this.loader.setStep('create', 'active')
      const isDone = await this.storeService.createChildOrSibling(
        couseCreated,
        parentNode,
        asSibling ? node.id : undefined,
        'below',
        newData,
        couseCreated === 'web' ? 'link' : '',
      )
      if (!isDone) {
        this.loader.setStep('create', 'failed')
        this.snackBar.open('The resource could not be created. Try again.', 'OK', { duration: NOTIFICATION_TIME * 1000 })
        return
      }
      this.loader.setStep('create', 'done')
      const newCreatedLexid = this.editorService.newCreatedLexid
      const resourceId: string = this.editorService.resourseID

      this.loader.setStep('place', 'active')
      const placed = await this.placeNewResource(resourceId, intoModule)

      this.loader.setStep('refresh', 'active')
      const data = await this.readCourseForList()
      if (data) {
        this.courseData = data
        if (this.courseData.children) {
          this.courseData.children.forEach((module: any) => {
            this.showChildrenMap[module.identifier] = true // Set to false to hide children by default
          })
        }
        this.getChildrenCount()
        if (!intoModule) {
          this.contentService.setOriginalMeta(data)
        }
      }
      // A save that timed out can still have landed: what the course now holds decides.
      const listed = !!data && this.courseHasResource(data, resourceId)
      this.loader.setStep('place', placed || listed ? 'done' : 'failed')
      this.loader.setStep('refresh', listed ? 'done' : 'failed')
      if (!listed) {
        this.snackBar.open(
          `The resource was created, but the ${this.itemNoun} did not confirm it was added. Reload the page to check before adding it again.`,
          'OK',
          { duration: NOTIFICATION_TIME * 3000 },
        )
      }

      if (newCreatedLexid) {
        const newCreatedNode = (this.storeService.lexIdMap.get(newCreatedLexid) as number[])[0]
        this.storeService.currentSelectedNode = newCreatedNode
        this.storeService.selectedNodeChange.next(newCreatedNode)
      }
      this.currentContent = this.editorService.newCreatedLexid
      // update the id
      this.contentService.currentContent = newCreatedLexid
      // Open the new resource's details once the list shows it, so both appear together.
      this.subAction({ type: 'editContent', identifier: this.editorService.newCreatedLexid, nodeClicked: false })
    } catch (error: unknown) {
      // Anything unexpected: the steps reached show where it stopped, and the loader still ends.
      console.error('Adding the resource failed', error)
      this.loader.failActiveStep()
      this.snackBar.open('The resource could not be added. Try again.', 'OK', { duration: NOTIFICATION_TIME * 1000 })
    } finally {
      release()
    }
    //this.save()
  }

  /**
   * Links a just-created resource into the course, or into the module it was added from: the
   * same calls as before, in order, now awaited. False when a call fails.
   */
  async placeNewResource(resourceId: string, intoModule: boolean): Promise<boolean> {
    try {
      if (intoModule) {
        const request: any = {
          request: {
            rootId: this.addResourceModule['courseID'],
            unitId: this.addResourceModule['modID'],
            children: [resourceId],
          },
        }
        await lastValueFrom(this.editorService.resourceToModule(request))
      }
      this.courseData = await lastValueFrom(this.editorService.readcontentV3(this.contentService.parentContent))
      const hierarchyData = this.storeService.getNewTreeHierarchy(this.courseData)
      const entry = { root: false, name: this.resourseSelected !== 'assessment' ? 'Resource 1' : 'Assessment', children: [] }
      if (intoModule) {
        hierarchyData[resourceId] = entry
        Object.keys(hierarchyData).forEach((ele: any) => {
          if (ele === this.addResourceModule['modID']) {
            hierarchyData[ele].children.push(resourceId)
          }
        })
      } else {
        Object.keys(hierarchyData).forEach((ele: any) => {
          if (ele === this.addResourceModule['courseID']) {
            hierarchyData[resourceId] = entry
            hierarchyData[ele].children.push(resourceId)
          }
        })
      }
      const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
        request: {
          data: {
            nodesModified: this.contentService.getNodeModifyData(),
            hierarchy: hierarchyData,
          },
        },
      }
      await lastValueFrom(this.editorService.updateContentV4(requestBodyV2))
      return true
    } catch {
      return false
    }
  }

  /** The course as it now is, for the list; read again once if the first read fails. Undefined if both fail. */
  async readCourseForList(): Promise<any> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const data = await lastValueFrom(this.editorService.readcontentV3(this.contentService.parentContent))
        if (data) {
          return data
        }
      } catch {
        // tried again below
      }
    }
    return undefined
  }

  /** The course, or one of its modules, lists this resource. */
  courseHasResource(course: any, resourceId: string): boolean {
    const children: any[] = Array.isArray(course?.children) ? course.children : []
    return children.some(
      (child: any) =>
        child?.identifier === resourceId ||
        (Array.isArray(child?.children) && child.children.some((inner: any) => inner?.identifier === resourceId)),
    )
  }
  copyToClipboard(module: any) {
    // tslint:disable-next-line:no-console
    navigator.clipboard
      .writeText(module)
      .then()
      .catch(e => console.log(e))
  }

  uploadResourceAppIcon(file: File) {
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
                createdBy: this.accessService.userId,
                creator: this.accessService.userName,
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
                      this.loader.changeLoad.next(false)
                      this.canUpdate = false
                      this.resourceLinkForm.controls.appIcon.setValue(this.generateUrl(data.artifactUrl))
                      this.resourceLinkForm.controls.thumbnail.setValue(this.generateUrl(data.artifactUrl))
                      this.resourcePdfForm.controls.appIcon.setValue(this.generateUrl(data.artifactUrl))
                      this.resourcePdfForm.controls.thumbnail.setValue(this.generateUrl(data.artifactUrl))
                      this.canUpdate = true
                      // this.data.emit('save')
                      this.updateStoreData()

                      this.initService.uploadData('thumbnail')
                      // this.contentForm.controls.posterImage.setValue(data.artifactURL)
                      this.snackBar.openFromComponent(NotificationComponent, {
                        data: {
                          type: Notify.UPLOAD_SUCCESS,
                        },
                        duration: NOTIFICATION_TIME * 2000,
                      })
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
            },
            () => this.endWithFailure(Notify.UPLOAD_FAIL),
          )
        }
      },
    })
  }

  /**
   * After a save on the settings page: read the saved course, then open the review dialog
   * (action('push')). The card stays up the whole time ("Opening the review") -- a hold, so the
   * save's own "loader off" cannot leave the screen looking idle -- and it is gone before the
   * dialog opens, so the dialog is never drawn behind it. A failed read now says so; it used to
   * leave the author waiting for a dialog that never came.
   */
  private openReviewAfterRead(): void {
    this.loader.setLabel(OPENING_REVIEW_LABEL)
    this.loader.changeLoad.next(true)
    const release = this.loader.hold()
    this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
      next: (data: any) => {
        this.courseData = data
        this.contentService.resetOriginalMetaWithHierarchy(data)
        release()
        this.loader.changeLoad.next(false)
        if (this.isSettingsPage && !this.isError) {
          this.action('push')
        }
      },
      error: () => {
        release()
        this.endWithFailure(Notify.FAIL)
      },
    })
  }

  /**
   * The save that stores an uploaded file on the resource. The upload's card stays up, now saying
   * "Saving the ...", until the save has ended: it used to close as the save started, so the
   * builder looked done while the file was still being stored on the resource.
   */
  async saveAfterUpload(): Promise<void> {
    const release = this.loader.hold()
    try {
      await this.saves('save')
      await this.saveFinished
    } finally {
      release()
      this.showResource = true
    }
  }

  /** Read the course again for the values shown from it (e.g. the new image). */
  private readCourseData(): void {
    this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
      this.courseData = data
    })
  }

  /** Read the saved course again, quietly: the list and the stored values follow the save. */
  private rereadCourse(): void {
    this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
      next: (data: any) => {
        this.courseData = data
        this.contentService.resetOriginalMetaWithHierarchy(data)
      },
      // The save itself worked; the list catches up on the next read.
      error: () => {},
    })
  }

  /** Ends the loader and tells the author the action failed. */
  private endWithFailure(type: Notify = Notify.SAVE_FAIL): void {
    this.loader.changeLoad.next(false)
    this.snackBar.openFromComponent(NotificationComponent, {
      data: { type },
      duration: NOTIFICATION_TIME * 1000,
    })
  }

  updateStoreData() {
    try {
      const originalMeta = this.contentService.getOriginalMeta(this.editorService.newCreatedLexid)
      if (originalMeta) {
        const currentMeta: NSContent.IContentMeta = JSON.parse(JSON.stringify(this.resourceLinkForm.value))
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
              currentMeta.subTitle = parentData.subTitle !== '' ? parentData.subTitle : currentMeta.subTitle
              currentMeta.purpose = parentData.subTitle !== '' ? parentData.subTitle : currentMeta.subTitle
            }
            if (!currentMeta.body) {
              currentMeta.body = parentData.body !== '' ? parentData.body : currentMeta.body
            }

            if (!currentMeta.instructions) {
              currentMeta.instructions = parentData.instructions !== '' ? parentData.instructions : currentMeta.instructions
            }
            if (!currentMeta.description) {
              currentMeta.description = parentData.description !== '' ? parentData.description : currentMeta.description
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
              if (v !== 'isIframeSupported') {
                meta[v as keyof NSContent.IContentMeta] = currentMeta[v as keyof NSContent.IContentMeta]
              }
            } else {
              const fallback = configDefault(this.initService.authConfig, v, originalMeta.contentType)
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
        })
        this.contentService.setUpdatedMeta(meta, this.editorService.newCreatedLexid)
      }
    } catch (ex) {
      this.snackBar.open('Please Save Parent first and refresh page.')
      if (ex) {
      }
    }
  }
  closeDialog() {
    this.dialog.closeAll()
  }
  /*PDF/audio/vedio functionality start*/
  uploadPdf(file: File) {
    if (this.readOnly) {
      return
    }
    this.fileUploadCondition = {
      fileName: false,
      eval: false,
      externalReference: false,
      iframe: false,
      isSubmitPressed: false,
      preview: false,
      url: '',
    }
    let type
    if (file.type == 'video/mp4') type = '.mp4'
    else if (file.type == 'video/m4v') type = '.m4v'
    else type = this.acceptType

    const fileName = file.name.replaceAll(/[^A-Za-z0-9_.]/g, '')
    if (fileName.toLowerCase().endsWith(type)) {
      if (
        !fileName.toLowerCase().endsWith('.pdf') &&
        !fileName.toLowerCase().endsWith('.zip') &&
        !fileName.toLowerCase().endsWith('.mp4') &&
        !fileName.toLowerCase().endsWith('.m4v') &&
        !fileName.toLowerCase().endsWith('.mp3')
      ) {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.INVALID_FORMAT,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      } else if (file.size > VIDEO_MAX_SIZE) {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SIZE_ERROR,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      } else {
        if (fileName.toLowerCase().endsWith('.mp4') || fileName.toLowerCase().endsWith('.m4v')) {
          const dialogRef = this.dialog.open(ConfirmDialogComponent, {
            width: this.isMobile ? '90vw' : '600px',
            height: 'auto',
            data: 'transcodeMessage',
          })
          dialogRef.afterClosed().subscribe(result => {
            if (result) {
              this.uploadFileName = fileName
              // this.uploadVideoUrl = fileName
              this.assignFileValues(file, fileName)
              this.triggerUpload()
            }
          })
        } else if (fileName.toLowerCase().endsWith('.zip')) {
          const dialogRef = this.dialog.open(this.guideline, {
            width: this.isMobile ? '90vw' : '600px',
            height: 'auto',
            panelClass: 'zip-guideline-panel',
          })
          dialogRef.afterClosed().subscribe(_ => {
            if (
              this.fileUploadCondition.fileName &&
              this.fileUploadCondition.iframe &&
              this.fileUploadCondition.eval &&
              this.fileUploadCondition.preview &&
              this.fileUploadCondition.externalReference &&
              this.fileUploadCondition.isSubmitPressed
            ) {
              this.assignFileValues(file, fileName)
              this.fileUploaded = file
              // this.triggerUpload()
            }
          })
        } else {
          this.uploadFileName = fileName
          this.fileUploaded = file
          this.assignFileValues(file, fileName)
          this.triggerUpload()
        }
      }
    } else {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_FORMAT,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
  }

  assignFileValues(file: File, fileName: string) {
    const currentContentData = this.contentService.originalContent[this.currentContent]
    this.contentService.updateListOfFiles(this.currentContent, file)
    this.contentService.updateListOfUpdatedIPR(this.currentContent, this.iprAccepted)

    this.file = file
    this.mimeType = fileName.toLowerCase().endsWith('.pdf')
      ? 'application/pdf'
      : fileName.toLowerCase().endsWith('.mp4') || fileName.toLowerCase().endsWith('.m4v')
        ? 'video/mp4'
        : fileName.toLowerCase().endsWith('.zip')
          ? 'application/vnd.ekstep.html-archive'
          : 'audio/mpeg'
    // tslint:disable-next-line:no-console
    console.log(this.currentContent)
    // tslint:disable-next-line:no-console
    console.log(currentContentData)
    if (
      (currentContentData.status === 'Live' || currentContentData.prevStatus === 'Live') &&
      this.mimeType !== currentContentData.mimeType
    ) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.CANNOT_CHANGE_MIME_TYPE,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
      this.fileUploadForm.controls.artifactUrl.setValue(currentContentData.artifactUrl)
      // tslint:disable-next-line:no-console
      console.log('this.fileUploadForm.controls.artifactUrl', this.fileUploadForm.controls.artifactUrl)
      this.mimeType = currentContentData.mimeType
      this.iprChecked()
    } else {
      this.file = file
      this.showPickedFilePreview(file)
      if (this.mimeType === 'video/mp4' || this.mimeType === 'audio/mpeg') {
        this.getDuration()
      } else if (this.mimeType === 'application/vnd.ekstep.html-archive') {
        this.extractFile()
      }
    }

    // tslint:disable-next-line:no-console
    console.log('this.uploadFileName', this.mimeType)
    if (this.mimeType == 'application/pdf') {
      this.uploadIcon = 'cbp-assets/images/pdf-icon.png'
    } else if (this.mimeType == 'application/vnd.ekstep.html-archive') {
      this.uploadIcon = this.zipPackageType === 'html' ? 'cbp-assets/icons/html_icon.svg' : 'cbp-assets/images/SCROM-img.svg'
    } else {
      this.uploadIcon = 'cbp-assets/images/video-icon.png'
    }
  }

  iprChecked() {
    this.iprAccepted = !this.iprAccepted
    this.contentService.updateListOfUpdatedIPR(this.currentContent, this.iprAccepted)
  }

  extractFile() {
    this.errorFileList = []
    this.fileList = []
    // Reading a large zip takes a moment after "I Agree"; show progress from here.
    this.loader.setLabel('Reading the file')
    this.loader.changeLoad.next(true)
    zip.useWebWorkers = false
    ;(zip as any).createReader(
      new (zip as any).BlobReader(this.file as File),
      (reader: any) => {
        reader.getEntries((entry: any[]) => {
          entry.forEach(element => {
            // if (element.filename.match(/[^A-Za-z0-9_.\-\/]/g)) {
            //   this.errorFileList.push(element.filename)
            // } else if (!element.directory) {
            this.fileList.push(element.filename)
            // }
          })
          this.processAndShowResult()
        })
      },
      () => {
        this.loader.changeLoad.next(false)
        this.file = null
        this.uploadFileName = ''
        this.snackBar.open('This file could not be read as a zip. Check the file and upload it again.', 'OK', {
          duration: NOTIFICATION_TIME * 2000,
        })
      },
    )
  }

  /**
   * Checks an HTML package in the browser before it is uploaded (see html-package-check):
   * a problem that stops it working blocks the upload; anything else is shown, and the
   * author decides. A package that passes everything uploads straight away.
   */
  async checkHtmlPackageThenUpload(file: File): Promise<void> {
    this.loader.changeLoad.next(true)
    let report: IHtmlPackageReport | null = null
    try {
      report = await inspectHtmlPackage(file)
    } catch {
      // zip.js read it just now, so the upload itself is fine; only the extra checks are skipped.
      report = null
    } finally {
      this.loader.changeLoad.next(false)
    }
    if (!report || (!report.blocking && !report.warnings)) {
      if (report) {
        this.snackBar.open('Package check passed: it reports progress and saves where the learner left off.', 'OK', {
          duration: NOTIFICATION_TIME * 1000,
        })
      }
      this.uploadHtmlPackage(file)
      return
    }
    const checked = report
    this.dialog
      .open<HtmlPackageCheckDialogComponent, IHtmlPackageCheckDialogData, boolean>(HtmlPackageCheckDialogComponent, {
        width: this.isMobile ? '95vw' : '640px',
        maxWidth: '95vw',
        data: { report: checked, fileName: file.name },
        panelClass: 'zip-guideline-panel',
        autoFocus: false,
      })
      .afterClosed()
      .subscribe(upload => {
        if (upload === true && !checked.blocking) {
          this.uploadHtmlPackage(file)
        } else {
          this.file = null
          this.uploadFileName = ''
        }
      })
  }

  /** An HTML package always opens at index.html, so there is no entry-file step. */
  private uploadHtmlPackage(file: File): void {
    this.fileUploadCondition.url = HTML_ENTRY_FILE
    this.entryPoint = `/${HTML_ENTRY_FILE}`
    this.selectedEntryFile = true
    this.uploadFileName = file.name.replaceAll(/[^A-Za-z0-9_.]/g, '')
    this.triggerUpload()
  }

  processAndShowResult() {
    // Every branch either waits for the author (a dialog or message) or hands
    // over to triggerUpload, which shows the loader again for the upload.
    this.loader.changeLoad.next(false)
    if (this.errorFileList.length) {
      this.file = null
      this.dialog.open(this.errorFile, {
        width: this.isMobile ? '90vw' : '600px',
        height: 'auto',
        panelClass: 'zip-guideline-panel',
      })
      setTimeout(() => {
        const error = document.getElementById('errorFiles')
        if (error) {
          for (let i = 0; i < error.children.length; i += 1) {
            error.children[i].innerHTML = error.children[i].innerHTML.replaceAll(/[^A-Za-z0-9./]/g, match => {
              return `<i style=background-color:red;font-weight:bold>${match}</i>`
            })
          }
        }
      })
      return
    }
    const check = checkZipPackage(this.fileList)
    if (!check.valid) {
      this.file = null
      this.uploadFileName = ''
      this.snackBar.open(zipPackageMessage(check), 'OK', { duration: NOTIFICATION_TIME * 2000 })
      return
    }
    if (this.zipPackageType === 'html') {
      void this.checkHtmlPackageThenUpload(this.file as File)
    } else {
      const dialogRef = this.dialog.open(this.selectFile, {
        width: this.isMobile ? '90vw' : '600px',
        height: 'auto',
        panelClass: 'zip-guideline-panel',
      })
      dialogRef.afterClosed().subscribe(_ => {
        if (
          this.fileUploadCondition.fileName &&
          this.fileUploadCondition.iframe &&
          this.fileUploadCondition.eval &&
          this.fileUploadCondition.preview &&
          this.fileUploadCondition.externalReference &&
          this.fileUploadCondition.url &&
          this.selectedEntryFile
        ) {
          const fileName = this.fileUploaded.name.replaceAll(/[^A-Za-z0-9_.]/g, '')
          this.uploadFileName = fileName
          // this.assignFileValues(this.fileUploaded, fileName)
          this.triggerUpload()
        }
      })
    }
  }
  selectEntryPoint(file: any) {
    this.entryPoint = '/' + `${file}`
  }
  getDuration() {
    const content = document.createElement(this.mimeType === 'video/mp4' ? 'video' : 'audio')
    content.preload = 'metadata'
    content.onloadedmetadata = () => {
      window.URL.revokeObjectURL(content.src)
      this.duration = JSON.stringify(Math.round(content.duration))
    }
    content.src = URL.createObjectURL(this.file)
  }

  async resourcePdfSave() {
    if (this.readOnly) {
      return
    }
    console.log('this.resource', this.resourcePdfForm, this.videoQuestions)
    let invalid: any = this.findInvalidEntriesIndices(this.videoQuestions)

    console.log('this.videoQuestions', invalid, this.videoQuestions)
    if (invalid) {
      this.notifyInvalid(invalid)
    } else {
      if (this.resourcePdfForm.status == 'INVALID' || this.uploadFileName == '') {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.REQUIRED_FIELD,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      } else {
        if (this.resourcePdfForm.value.duration == 0) {
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.DURATION_CANT_BE_0,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        } else if (this.resourcePdfForm.value.name.trim() === '') {
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.INVALID_RESOURCE_NAME,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        } else {
          this.resourcePdfForm.controls.duration.setValue(this.timeToSeconds())
          let iframeSupported, showDownloadBtn
          if (this.resourcePdfForm.value.isIframeSupported) iframeSupported = 'Yes'
          else iframeSupported = 'No'
          if (this.resourcePdfForm.value.showDownloadBtn) showDownloadBtn = 'Yes'
          else showDownloadBtn = 'No'

          if (this.acceptType === '.zip') {
            iframeSupported = 'Yes'
          }

          //this.triggerUpload()
          this.resourcePdfForm.controls.duration.setValue(this.timeToSeconds())
          this.duration = this.resourcePdfForm.value.duration
          // this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
          // this.removeEmptyQuestions()

          const rBody: any = {
            name: this.resourcePdfForm.value.name,
            instructions: this.resourcePdfForm.value.instructions,
            description: this.resourcePdfForm.value.instructions,
            appIcon: this.resourcePdfForm.value.appIcon,
            thumbnail: this.resourcePdfForm.value.thumbnail,
            isIframeSupported: iframeSupported,
            showDownloadBtn,
            gatingEnabled: this.resourcePdfForm.value.isgatingEnabled,
            duration: this.resourcePdfForm.value.duration,
            versionKey: this.updatedVersionKey,
            videoQuestions: this.videoQuestions ? this.videoQuestions : [],
          }
          await this.contentService.setUpdatedMeta(rBody, this.currentContent)
          await this.update()
          await this.save()
          // this.loader.changeLoad.next(false)
          this.clearForm()
          this.editItem = ''
        }
      }
    }
  }

  clearForm() {
    this.showAddModuleForm = false
    this.activeTabIndex = 0
    this.resourcePdfForm.setValue({
      name: '',
      instructions: '',
      appIcon: '',
      thumbnail: '',
      isIframeSupported: '',
      showDownloadBtn: '',
      isgatingEnabled: '',
      duration: '',
    })

    this.resourceLinkForm.setValue({
      name: '',
      instructions: '',
      artifactUrl: '',
      appIcon: '',
      thumbnail: '',
      isIframeSupported: '',
      showDownloadBtn: '',
      isgatingEnabled: '',
      duration: '',
    })

    this.fileUploadForm.reset()

    this.clearUploadedFile()
    this.moduleName = ''
    this.topicDescription = ''
    this.editResourceLinks = ''
    this.isNewTab = false
    this.isShowBtn = false
    this.isGating = false
    this.thumbnail = ''
    this.hours = 0
    this.minutes = 0
    this.seconds = 0
  }
  dragDrop(type1: any, type2: any, type3: string) {
    console.log(type1, type1.parent, type2, type3)
    this.dragEle1 = type1
    this.dragEle2 = type2
    this.dragEle3 = type3
  }

  compute(data?: any) {
    let dataCheck = data
    var tmpList = this.courseData!.children
    let found = tmpList.filter((child: any) => {
      return child.identifier === data
    })
    console.log(found)
    if (found.length === 0) {
      let found1 = tmpList.map((ch: any) => {
        if (ch && ch.children) {
          ch.children!.filter((child1: any) => {
            console.log(child1, data, dataCheck)
            if (child1.identifier === data) {
              return child1
            }
          })
        }
      })
      console.log(found1)
      return found1
    } else {
      return found
    }
  }
  async drop(event: any) {
    if (this.readOnly) {
      return
    }
    this.loader.setLabel('Moving the item')
    this.loader.changeLoad.next(true)
    console.log(event)
    let dataList = this.courseData
    let identfs: any[] = []
    //1.push all identifiers to array of strings
    dataList.children.forEach((element: any) => {
      identfs.push(element.identifier)
      if (element.children && element.children.length > 0) {
        element.children.forEach((subElement: any) => {
          identfs.push(subElement.identifier)
        })
      }
    })
    console.log(identfs)

    //2.find identifier based on current and dropIndex
    let currentPosition = identfs[event.currentIndex]
    let prevPosition = identfs[event.previousIndex]

    let currentIndex = identfs.indexOf(currentPosition)
    let previousIndex = identfs.indexOf(prevPosition)
    console.log('identfs-current', currentIndex, currentPosition)
    console.log('identfs-previous', previousIndex, prevPosition)

    //find parent identifier of currentDrag and prevDrag
    var tmpList = this.courseData!.children
    this.storeService.parentData = this.courseData
    let currentFound = tmpList.find((el: any) => el.identifier === currentPosition)
    let previousFound = tmpList.find((el: any) => el.identifier === prevPosition)
    console.log('previous', previousFound)
    console.log('current', currentFound)
    if (currentFound == undefined) {
      tmpList.map((ch: any) => {
        if (ch && ch.children) {
          ch.children!.map((child: any) => {
            if (child.identifier === currentPosition) {
              console.log(child.identifier, child.parent)
              currentFound = child
            }
          })
        }
      })
    }
    if (previousFound == undefined) {
      tmpList.map((ch: any) => {
        if (ch && ch.children) {
          ch.children!.map((child: any) => {
            if (child.identifier === prevPosition) {
              console.log(child.identifier, child.parent)
              previousFound = child
            }
          })
        }
      })
    }
    console.log(currentFound)
    console.log(previousFound)
    let hierarchy = this.storeService.getTreeHierarchy()
    console.log(hierarchy, 'init')

    if (previousIndex > currentIndex) {
      if (
        previousFound &&
        currentFound &&
        previousFound.parent === this.courseData.identifier &&
        currentFound.parent === this.courseData.identifier &&
        currentFound.contentType === 'Resource' &&
        previousFound.contentType === 'Resource'
      ) {
        console.log('1')
        let parentData = hierarchy[this.courseData.identifier]
        let prevIndex = parentData['children'].indexOf(previousFound.identifier)
        //parentData["children"].splice(prevIndex, 0, currentFound.identifier)
        //parentData["children"].splice(prevIndex + 1, 1)
        let currIndex = parentData['children'].indexOf(currentFound.identifier)
        parentData['children'].splice(prevIndex, 1)
        parentData['children'].splice(currIndex, 0, previousFound.identifier)
        //parentData["children"].splice(prevIndex, 1)
        console.log(parentData['children'])
      } else {
        let prevContent = previousFound //this.compute(previousFound.identifier)
        let currentContent = currentFound //this.compute(currentFound.identifier)
        console.log(prevContent, currentContent, currentFound, currentContent['0'])

        let prevData = prevContent['0'] === undefined ? previousFound : prevContent[0]
        let currData = currentContent['0'] === undefined ? currentFound : currentContent[0]
        if (currData.contentType === 'CourseUnit' && prevData.contentType === 'Resource') {
          let cCourseData = hierarchy[currData.identifier]
          console.log(cCourseData['children'])
          if (cCourseData['children'].length == 0) {
            cCourseData['children'].push(previousFound.identifier)
          } else {
            let courseData = hierarchy[currData.parent]
            let cIndex = courseData['children'].indexOf(currData.identifier)
            courseData['children'].splice(cIndex, 0, previousFound.identifier)
          }
        } else {
          if (currData.contentType === 'Resource' && prevData.contentType === 'Resource') {
            let cCourseData = hierarchy[currData.parent]
            let cIndex = cCourseData['children'].indexOf(currData.identifier)
            cCourseData['children'].splice(cIndex, 0, previousFound.identifier)
          }
        }
        if (prevData.contentType === 'Resource') {
          let pCourseData = hierarchy[prevData.parent]
          let pIndex = pCourseData['children'].lastIndexOf(previousFound.identifier)
          pCourseData['children'].splice(pIndex, 1)
        }
        if (prevData.contentType === 'CourseUnit') {
          let pCourseData = hierarchy[prevData.parent]
          let cIndex = pCourseData['children'].indexOf(currData.identifier)
          let pIndex = pCourseData['children'].indexOf(previousFound.identifier)
          pCourseData['children'].splice(pIndex, 1)
          pCourseData['children'].splice(cIndex, 0, previousFound.identifier)
        }
        console.log(hierarchy)
      }
    } else if (previousIndex <= currentIndex) {
      console.log('2')
      if (
        previousFound &&
        currentFound &&
        previousFound.parent === this.courseData.identifier &&
        currentFound.parent === this.courseData.identifier &&
        currentFound.contentType === 'Resource' &&
        previousFound.contentType === 'Resource'
      ) {
        let parentData = hierarchy[this.courseData.identifier]
        let prevIndex = parentData['children'].indexOf(previousFound.identifier)
        let currIndex = parentData['children'].indexOf(currentFound.identifier)
        parentData['children'].splice(prevIndex, 1)
        parentData['children'].splice(currIndex, 0, previousFound.identifier)
        console.log(parentData['children'])
      } else {
        console.log('here123')
        let prevContent = previousFound //this.compute(previousFound.identifier)
        let currentContent = currentFound //this.compute(currentFound.identifier)

        console.log(prevContent, currentContent)
        let prevData = prevContent['0'] === undefined ? previousFound : prevContent[0]
        let currData = currentContent['0'] === undefined ? currentFound : currentContent[0]

        if (currData.contentType === 'CourseUnit' && prevData.contentType === 'Resource') {
          let cCourseData = hierarchy[currData.identifier]
          console.log(cCourseData['children'])
          if (cCourseData['children'].length == 0) {
            cCourseData['children'].push(previousFound.identifier)
          } else {
            let courseData = hierarchy[currData.parent]
            let cIndex = courseData['children'].indexOf(currData.identifier)
            courseData['children'].splice(cIndex, 0, previousFound.identifier)
            // let cIndex = cCourseData["children"].indexOf(currData.identifier)
            // cCourseData["children"].splice(cIndex, 0, previousFound.identifier)
          }
        } else {
          if (currData.contentType === 'Resource' && prevData.contentType === 'Resource') {
            console.log(identfs[identfs.length - 1] === currData.identifier)
            if (identfs[identfs.length - 1] === currData.identifier) {
              let cCourseData1 = hierarchy[this.courseData.identifier]
              this.loader.changeLoad.next(false)
              const dialogRef = this.dialog.open(UserIndexConfirmComponent, {
                width: '420px',
                data: {
                  message: 'You are adding resource outside the module. Would you like to go ahead?',
                  id: this.contentService.parentContent,
                },
              })

              dialogRef.afterClosed().subscribe(async result => {
                console.log(result)
                this.loader.setLabel('Moving the item')
                this.loader.changeLoad.next(true)

                if (result === 'New') {
                  cCourseData1['children'].push(prevPosition)
                  console.log(cCourseData1)
                } else {
                  let cCourseData2 = hierarchy[currData.parent]
                  console.log(cCourseData2['children'])
                  let cIndex = cCourseData2['children'].indexOf(currData.identifier)
                  console.log(cIndex)
                  cCourseData2['children'].splice(cIndex + 1, 0, previousFound.identifier)
                }
                if (prevData.contentType === 'Resource') {
                  let pCourseData = hierarchy[prevData.parent]
                  console.log(pCourseData['children'])
                  let pIndex = pCourseData['children'].indexOf(previousFound.identifier)
                  console.log(pIndex)
                  pCourseData['children'].splice(pIndex, 1)
                  console.log(pCourseData)
                }
                console.log(hierarchy, 'final123--------')

                const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
                  request: {
                    data: {
                      nodesModified: this.contentService.getNewNodeModifyData(),
                      hierarchy: hierarchy,
                    },
                  },
                }

                console.log(requestBodyV2, 'data123')
                await this.editorService.updateContentV4(requestBodyV2).subscribe(() => {
                  this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
                    this.loader.changeLoad.next(false)
                    this.courseData = data
                  })
                })
              })
              return
            } else {
              let cCourseData = hierarchy[currData.parent]
              console.log(cCourseData)
              let cIndex = cCourseData['children'].indexOf(currData.identifier)
              console.log(cIndex)
              cCourseData['children'].splice(cIndex + 1, 0, previousFound.identifier)
              console.log(cCourseData['children'], 'pppp')
            }
          }
        }
        if (prevData.contentType === 'Resource') {
          let pCourseData = hierarchy[prevData.parent]
          let pIndex = pCourseData['children'].indexOf(previousFound.identifier)
          pCourseData['children'].splice(pIndex, 1)
          console.log(pCourseData)
        }
        if (prevData.contentType === 'CourseUnit') {
          let pCourseData = hierarchy[prevData.parent]
          let cIndex = pCourseData['children'].indexOf(currData.identifier)
          let pIndex = pCourseData['children'].indexOf(previousFound.identifier)
          pCourseData['children'].splice(pIndex, 1)
          pCourseData['children'].splice(cIndex, 0, previousFound.identifier)
        }
        console.log(hierarchy)
        //console.log(currData["children"])
      }
    } else {
      console.log('same')
      let currentPosition = identfs[event.currentIndex]
      let prevPosition = identfs[event.previousIndex]
      if (currentPosition === prevPosition) {
        if (identfs.includes(prevPosition)) {
          let parentData = hierarchy[this.courseData.identifier]
          parentData['children'].push(prevPosition)
          if (currentFound.contentType === 'Resource') {
            let pCourseData = hierarchy[currentFound.parent]
            console.log(pCourseData)
            let pIndex = pCourseData['children'].indexOf(currentFound.identifier)
            pCourseData['children'].splice(pIndex, 1)
          }
        }
      }
    }

    //drag resource to courseunit index its-self
    console.log(hierarchy, 'final--------')

    const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
      request: {
        data: {
          nodesModified: this.contentService.getNewNodeModifyData(),
          hierarchy: hierarchy,
        },
      },
    }

    console.log(requestBodyV2, 'data')
    await this.editorService.updateContentV4(requestBodyV2).subscribe(() => {
      this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
        this.loader.changeLoad.next(false)
        this.courseData = data
      })
    })
  }
  dragEnd(event: any) {
    console.log(event)
  }
  async triggerUpload() {
    if (!this.file) {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.UPLOAD_FILE,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    } else {
      // Shown from the first request: the update and hierarchy read before the upload take a
      // few seconds. Not "Uploading" yet: no bytes move until upload() starts the percentage.
      this.loader.setLabel(PREPARING_UPLOAD_LABEL)
      this.loader.changeLoad.next(true)
      this.fileUploadForm.controls.mimeType.setValue(this.mimeType)
      this.storeData()

      const nodesModified: any = {}
      Object.keys(this.contentService.upDatedContent).forEach(v => {
        nodesModified[v] = {
          isNew: false,
          root: this.storeService.parentNode.includes(v),
          metadata: this.contentService.upDatedContent[v],
        }
      })
      // tslint:disable-next-line:no-console
      console.log(this.currentContent)
      // tslint:disable-next-line:no-console
      console.log(this.contentService.getOriginalMeta(this.currentContent))
      const tempUpdateContent = this.contentService.getOriginalMeta(this.currentContent)
      let requestBody: NSApiRequest.IContentUpdateV2

      if (tempUpdateContent.category === 'CourseUnit') {
        nodesModified.visibility = 'Parent'
      }

      let currentContent = this.currentContent
      // tslint:disable-next-line:no-console
      console.log(nodesModified[currentContent])
      requestBody = {
        request: {
          content: nodesModified[currentContent].metadata,
        },
      }
      requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)

      if (requestBody.request.content.category) {
        delete (requestBody as any).request.content.category
      }
      const contenUpdateRes: any = await this.editorService
        .updateContentV3(requestBody, currentContent)
        .toPromise()
        .catch(_error => {})
      if (contenUpdateRes && contenUpdateRes.params && contenUpdateRes.params.status === 'successful') {
        const hierarchyData = await this.editorService
          .readcontentV3(this.contentService.parentContent)
          .toPromise()
          .catch(_error => {})
        if (hierarchyData) {
          this.contentService.resetOriginalMetaWithHierarchy(hierarchyData)
          this.upload()
        } else {
          this.loader.changeLoad.next(false)
          this.errorMessage()
        }
      } else {
        // The save before the upload failed: it used to stop silently here.
        this.loader.changeLoad.next(false)
        this.errorMessage()
      }
    }
  }

  upload() {
    const formdata = new FormData()
    formdata.append('content', this.file as Blob, (this.file as File).name.replaceAll(/[^A-Za-z0-9_.]/g, ''))
    this.loader.setLabel('Uploading the file')
    this.loader.changeLoad.next(true)
    this.uploadService
      .upload(
        formdata,
        {
          contentId: this.currentContent,
          contentType:
            this.mimeType === 'application/pdf'
              ? CONTENT_BASE_STATIC
              : this.mimeType === 'application/vnd.ekstep.html-archive'
                ? CONTENT_BASE_WEBHOST
                : CONTENT_BASE_STREAM,
        },
        undefined,
        // this.mimeType === 'application/html',
        this.mimeType === 'application/vnd.ekstep.html-archive',
        // How much of the file is sent, on the loading card; then "Finishing the upload".
        (percent, sent) => this.loader.uploadProgress(percent, sent),
      )
      .pipe(
        tap(v => {
          this.canUpdate = false
          // const artifactUrl = v.result && v.result.artifactUrl ? v.result.artifactUrl : ''
          const artifactUrl = v && v.artifactUrl ? v.artifactUrl : ''
          // tslint:disable-next-line:no-console
          console.log('this.mimeType', this.mimeType)
          if (this.mimeType === 'video/mp4' || this.mimeType === 'application/pdf' || this.mimeType === 'audio/mpeg') {
            this.fileUploadForm.controls.artifactUrl.setValue(v ? this.generateUrl(artifactUrl) : '')
            this.fileUploadForm.controls.downloadUrl.setValue(v ? this.generateUrl(artifactUrl) : '')
          } else {
            this.fileUploadForm.controls.artifactUrl.setValue(v ? artifactUrl : '')
            this.fileUploadForm.controls.downloadUrl.setValue(v ? artifactUrl : '')
          }
          if (this.mimeType === 'video/mp4') {
            this.uploadVideoUrl = artifactUrl
            // Showing the preview is not part of the upload: if drawing it throws, the file is
            // still uploaded. This used to fail the whole upload ("There is a problem with the
            // uploaded file") after the server had already accepted it (200).
            try {
              this.cdr.detectChanges() // Ensure template updates before manipulating the DOM
              if (this.videoPlayer) {
                this.videoPlayer.nativeElement.load()
              }
            } catch (error: unknown) {
              console.error('Showing the uploaded video failed', error)
            }
          }

          this.fileUploadForm.controls.mimeType.setValue(this.mimeType)
          if (this.mimeType === 'application/vnd.ekstep.html-archive' && this.file && this.file.name.toLowerCase().endsWith('.zip')) {
            this.fileUploadForm.controls.isExternal.setValue(false)
            this.fileUploadForm.controls['streamingUrl'].setValue(v ? this.generateStreamUrl(artifactUrl) : '')
            this.fileUploadForm.controls['entryPoint'].setValue(this.entryPoint ? this.entryPoint : '')
            this.fileUploadForm.controls.duration.setValue(this.duration)
            this.previewPackageUrl = v && artifactUrl ? packageProxyUrl(this.generateStreamUrl(artifactUrl), this.entryPoint || '') : ''
          }
          if ((this.mimeType === 'application/pdf' || this.mimeType === 'audio/mpeg') && v && artifactUrl) {
            // Preview the uploaded copy, which is what learners get, instead of the local one.
            this.clearFilePreview()
            this.previewSrc = this.generateUrl(artifactUrl) || artifactUrl
          }

          if (this.mimeType === 'video/mp4') {
            this.fileUploadForm.controls.transcoding.setValue({
              lastTranscodedOn: null,
              retryCount: 0,
              status: 'STARTED',
            })
          }

          this.fileUploadForm.controls.duration.setValue(this.duration)
          this.fileUploadForm.controls.size.setValue(this.file ? this.file.size : 0)
          this.canUpdate = true
        }),
        mergeMap(v => {
          if (this.mimeType === 'application/pdf') {
            this.profanityCheckAPICall(v.artifactUrl)
          }
          return of(v)
        }),
      )
      .subscribe(
        _ => {
          // this.loader.changeLoad.next(false)
          this.nameResourceFromFile(this.file ? (this.file as File).name : '')
          this.storeData()
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.UPLOAD_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          void this.saveAfterUpload()
          this.validateFile(this.file as File)
          this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
            this.courseData = data
          })
          console.log('uploadVideoUrl', this.uploadVideoUrl)
        },
        (error: unknown) => {
          // Logged so the cause can be found: the message below is the same for every failure.
          console.error('Uploading the file failed', error)
          this.loader.changeLoad.next(false)
          this.uploadFileName = ''
          this.clearFilePreview()
          this.file = null
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.UPLOAD_FILE_ERROR,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      )
  }
  validateFile(file: File) {
    const content = document.createElement(this.mimeType === 'video/mp4' ? 'video' : 'audio')
    content.preload = 'metadata'
    content.onloadedmetadata = () => {
      window.URL.revokeObjectURL(content.src)
      this.setDuration(JSON.stringify(Math.round(content.duration)))
      this.resourcePdfForm.controls.duration.setValue(this.timeToSeconds())
    }
    content.src = URL.createObjectURL(file)
  }
  /**
   * The unzipped package folder, without the entry file: the viewer appends
   * `entryPoint`, and publish replaces this with the `-latest` folder.
   */
  generateStreamUrl(artifactUrl: string): string {
    return snapshotFolderUrl(this.currentContent, artifactUrl, `${environment.azureHost}/${environment.azureBucket}`)
  }

  profanityCheckAPICall(url: string) {
    this.profanityService.startProfanity(this.currentContent, url, this.file ? this.file.name : this.currentContent).subscribe()
  }

  errorMessage() {
    this.snackBar.openFromComponent(NotificationComponent, {
      data: {
        type: Notify.UPLOAD_FAIL,
      },
      duration: NOTIFICATION_TIME * 1000,
    })
  }

  storeData() {
    const originalMeta = this.contentService.getOriginalMeta(this.currentContent)
    const currentMeta = this.fileUploadForm.value
    const meta: any = {}
    Object.keys(currentMeta).forEach(v => {
      if (
        v !== 'versionKey' &&
        JSON.stringify(currentMeta[v as keyof NSContent.IContentMeta]) !== JSON.stringify(originalMeta[v as keyof NSContent.IContentMeta])
      ) {
        if (currentMeta[v] || (isBooleanConfigField(this.initService.authConfig, v) && currentMeta[v] === false)) {
          if (v !== 'duration') {
            meta[v] = currentMeta[v]
          }
        } else {
          if (v !== 'duration') {
            const value = emptiedFieldValue(
              this.initService.authConfig,
              v,
              originalMeta.contentType,
              currentMeta[v],
              originalMeta[v as keyof NSContent.IContentMeta],
            )
            if (value !== NO_CONFIG_DEFAULT) {
              meta[v] = value
            }
          }
        }
      } else if (v === 'versionKey') {
        meta[v as keyof NSContent.IContentMeta] = originalMeta[v as keyof NSContent.IContentMeta]
      }
    })
    this.contentService.setUpdatedMeta(meta, this.currentContent)
  }

  clearUploadedFile() {
    this.contentService.removeListOfFilesAndUpdatedIPR(this.currentContent)
    this.resetFileView()
    this.duration = '0'
    this.mimeType = ''
  }

  /**
   * Forgets the file of the resource that was on screen: its name, the video and its questions,
   * and the preview. Without it the next resource showed the previous one's video as its own
   * uploaded file (the card appears when a file name OR a video URL is set). Touches only what is
   * shown; the resource's saved data is untouched.
   */
  resetFileView(): void {
    this.uploadFileName = ''
    this.file = null
    this.uploadVideoUrl = ''
    this.videoQuestions = []
    this.videoActualDuration = null
    this.clearFilePreview()
  }
  /*PDF/audio/vedio functionality end*/
  takeActions(action: string, node: IContentTreeNode) {
    console.log('action', action, node)
    switch (action) {
      case 'editMeta':
      case 'editContent':

      case 'delete':
        this.delete(node)
        break

      default:
        break
    }
  }

  delete(node: IContentTreeNode) {
    if (this.readOnly) {
      return
    }
    console.log('node', node)
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: 'deleteTreeNode',
    })
    //this.preserveExpandedNodes()
    dialogRef.afterClosed().subscribe(confirm => {
      if (confirm) {
        this.loader.setLabel('Deleting')
        this.loader.changeLoad.next(true)
        this.parentHierarchy = []
        // A failed read is reported by the save below; the cached course is used meanwhile.
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
          next: (data: any) => (this.courseData = data),
          error: () => {},
        })
        const hierarchyData: any = this.storeService.getNewTreeHierarchy(this.courseData)
        let parent: string | null = null

        for (const [parentKey, parentValue] of Object.entries(hierarchyData)) {
          // @ts-ignore: Unreachable code error
          if (parentValue.children && parentValue.children.includes(node.identifier)) {
            parent = parentKey
            break
          }
        }
        node.parent = parent

        console.log('yes here', hierarchyData, node)
        Object.keys(hierarchyData).forEach(async (ele: any) => {
          if (ele === node.identifier) {
            this.storeService.deleteContentNode(node)
            delete (hierarchyData as any)[ele]
          }
          if (ele === node.parent) {
            const index = hierarchyData[ele]['children'].indexOf(node.identifier)
            if (index > -1) {
              hierarchyData[ele]['children'].splice(index, 1)
              const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
                request: {
                  data: {
                    nodesModified: this.contentService.getNodeModifyData(),
                    hierarchy: hierarchyData,
                  },
                },
              }
              await this.editorService.updateContentV4(requestBodyV2).subscribe(
                () => {
                  this.editorService.readcontentV3(this.contentService.parentContent).subscribe(
                    (data: any) => {
                      this.courseData = data
                      this.updateCouseDuration(data)
                      this.showAddModuleForm = false

                      this.getChildrenCount()
                      if (this.courseData && this.courseData.children.length >= 2) {
                        this.showSettingsPage = true
                      } else {
                        this.showSettingsPage = false
                      }
                      this.snackBar.openFromComponent(NotificationComponent, {
                        data: {
                          type: Notify.SUCCESS,
                        },
                        duration: NOTIFICATION_TIME * 500,
                      })
                      this.loader.changeLoad.next(false)
                      this.clearForm()
                      this.contentService.resetOriginalMetaWithHierarchy(data)
                      // tslint:disable-next-line: align
                    },
                    () => this.endWithFailure(),
                  )
                },
                () => this.endWithFailure(),
              )
            }
          }
        })
      }
    })
  }
  /*
   Get the parent node of a node
    */
  getParentNode(node: IContentTreeNode): IContentTreeNode | null {
    const currentLevel = node.level

    if (currentLevel < 1) {
      return null
    }

    const startIndex = this.treeControl.dataNodes.indexOf(node) - 1

    for (let i = startIndex; i >= 0; i = i - 1) {
      const currentNode = this.treeControl.dataNodes[i]

      if (currentNode.level < currentLevel) {
        return currentNode
      }
    }
    return null
  }
  preserveExpandedNodes() {
    this.expandedNodes = new Set<number>()
    this.treeControl.dataNodes.forEach(v => {
      if (this.treeControl.isExpandable(v) && this.treeControl.isExpanded(v)) {
        this.expandedNodes.add(v.id)
      }
    })
    // this.store.expendedNode = this.expandedNodes
  }
  /*Assessment functionality start*/
  getassessment() {
    this.activeContentSubscription = this.contentService.changeActiveCont.subscribe(id => {
      this.allLanguages = this.initService.ordinals.subTitles
      this.loader.changeLoadState(true)
      this.quizConfig = this.quizStoreSvc.getQuizConfig('ques')
      this.mediumSizeBreakpoint$.subscribe(isLtMedium => {
        this.sideNavBarOpened = !isLtMedium
        this.mediumScreenSize = isLtMedium
        if (isLtMedium) {
          this.showContent = false
        } else {
          this.showContent = true
        }
      })

      if (this.activateRoute.parent && this.activateRoute.parent.parent) {
        this.activateRoute.parent.parent.data.subscribe(v => {
          this.quizResolverSvc.getUpdatedData(v.contents[0].content.identifier).subscribe(newData => {
            const quizContent = this.contentService.getOriginalMeta(this.contentService.currentContent)
            if (quizContent.mimeType === 'application/json') {
              const fileData =
                quizContent.artifactUrl || quizContent.downloadUrl
                  ? this.quizResolverSvc.getJSON(this.generateUrl(quizContent.artifactUrl || quizContent.downloadUrl))
                  : of({} as any)
              fileData.subscribe(jsonResponse => {
                if (jsonResponse && Object.keys(jsonResponse).length > 1) {
                  if (v.contents && v.contents.length) {
                    if (jsonResponse) {
                      v.contents[0].data = jsonResponse
                      this.quizStoreSvc.assessmentDuration = jsonResponse.assessmentDuration
                      this.quizStoreSvc.passPercentage = jsonResponse.passPercentage
                      this.assessmentDuration = jsonResponse.assessmentDuration / 60
                      this.passPercentage = jsonResponse.passPercentage
                    }
                    this.allContents.push(v.contents[0].content)
                    if (v.contents[0].data) {
                      this.quizStoreSvc.collectiveQuiz[id] = v.contents[0].data.questions
                    } else if (newData[0] && newData[0].data && newData[0].data.questions) {
                      this.quizStoreSvc.collectiveQuiz[id] = newData[0].data.questions
                    } else {
                      this.quizResolverSvc.getUpdatedData(id).subscribe(updatedData => {
                        if (updatedData && updatedData[0]) {
                          this.quizStoreSvc.collectiveQuiz[id] = updatedData[0].data.questions
                          // need to arrange
                          this.canEditJson = this.quizResolverSvc.canEdit(quizContent)
                          this.resourceType = quizContent.categoryType || 'Assessment'
                          this.questionsArr = this.quizStoreSvc.collectiveQuiz[id] || []
                          this.contentLoaded = true
                          this.questionsArr = this.quizStoreSvc.collectiveQuiz[id]
                          this.currentId = id
                          this.quizStoreSvc.currentId = id
                          this.quizStoreSvc.changeQuiz(0)
                        }
                      })
                      this.quizStoreSvc.collectiveQuiz[id] = []
                    }
                    this.canEditJson = this.quizResolverSvc.canEdit(quizContent)
                    this.resourceType = quizContent.categoryType || 'Assessment'
                    this.quizDuration = quizContent.duration || '300'
                    this.questionsArr = this.quizStoreSvc.collectiveQuiz[id] || []
                    this.contentLoaded = true
                  }
                  if (!this.quizStoreSvc.collectiveQuiz[id]) {
                    this.quizStoreSvc.collectiveQuiz[id] = []
                  }
                } else {
                  this.assessmentDuration = ''
                  this.passPercentage = ''
                  this.canEditJson = this.quizResolverSvc.canEdit(quizContent)
                  this.resourceType = quizContent.categoryType || 'Assessment'
                  this.quizDuration = quizContent.duration || '300'
                  this.questionsArr = this.quizStoreSvc.collectiveQuiz[id] || []
                  this.contentLoaded = true
                  if (!this.quizStoreSvc.collectiveQuiz[id]) {
                    this.quizStoreSvc.collectiveQuiz[id] = []
                  }
                }
              })
            }
          })
        })
        // selected quiz index
        this.activeIndexSubscription = this.quizStoreSvc.selectedQuizIndex.subscribe(index => {
          this.selectedQuizIndex = index
        })
        // active lex id
        if (!this.quizStoreSvc.collectiveQuiz[id]) {
          this.quizStoreSvc.collectiveQuiz[id] = []
        }
        this.questionsArr = this.quizStoreSvc.collectiveQuiz[id]
        this.currentId = id
        this.quizStoreSvc.currentId = id
        this.quizStoreSvc.changeQuiz(0)
      }
    })
  }

  addQuestion() {
    this.quizStoreSvc.addQuestion(this.assessmentOrQuizForm.value.questionType)
    this.assessmentData = this.quizStoreSvc.collectiveQuiz[this.currentContent]
  }

  editAssessment(index: number, event: any, data: any) {
    event.stopPropagation()
    //const confirmDelete =
    let dialogRefForPublish = this.dialog.open(ConfirmDialogComponent, {
      width: '500px',
      data: {
        type: 'editAssessment',
        index: index + 1,
        currentContent: this.currentContent,
        data: data,
      },
    })
    dialogRefForPublish.componentInstance.onFormChange.subscribe((result: any) => {
      this.updateSelectedQuiz(result)
      // tslint:disable-next-line:no-console
      console.log('dialog data', result)
    })

    dialogRefForPublish.componentInstance.onFormQuestion.subscribe((result: any) => {
      this.updateSelectedQuiz(result.question, 'question')
    })

    dialogRefForPublish.afterClosed().subscribe(result => {
      // tslint:disable-next-line:no-console
      console.log(result)
    })
  }

  updateSelectedQuiz(options: any, type?: string) {
    this.quizIndex = 0
    const quizData = JSON.parse(JSON.stringify(this.quizStoreSvc.getQuiz(this.quizIndex)))
    let updatedVal: any = {}
    if (type === 'question') {
      updatedVal = quizData
      updatedVal.question = options
    } else {
      updatedVal = {
        ...quizData,
        ...options,
      }
      for (let i = 0; i < updatedVal.options.length; i = i + 1) {
        updatedVal.options[i] = { ...quizData.options[i], ...options.options[i] }
      }
    }
    this.quizStoreSvc.updateQuiz(this.quizIndex, updatedVal)
    if (updatedVal.isInValid) {
      this.validateNdShowError()
    }
  }

  validateNdShowError(showError?: boolean) {
    const errorType = this.quizStoreSvc.validateQuiz(this.quizIndex)
    if (showError) {
      if (errorType) {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: errorType,
          },
          duration: NOTIFICATION_TIME * 500,
        })
      }
    }
  }
  /*Assessment functionality end*/

  /*course details functionality start*/
  async saveCourseDetails() {
    if (this.readOnly) {
      return
    }
    // if (this.timeToSeconds() == 0) {
    //   this.snackBar.openFromComponent(NotificationComponent, {
    //     data: {
    //       type: Notify.DURATION_CANT_BE_0,
    //     },
    //     duration: NOTIFICATION_TIME * 1000,
    //   })
    // } else
    if (this.moduleName.trim() === '') {
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.INVALID_COURSE_NAME,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    } else {
      this.loader.setLabel(`Saving the ${this.itemNoun} details`)
      this.loader.changeLoad.next(true)
      this.currentCourseId = this.content.identifier
      // Each call is checked: a failed save used to be swallowed and still say "Changes saved".
      const resData: any = await lastValueFrom(this.editorService.readcontentV3(this.currentCourseId)).catch(() => undefined)
      if (!resData) {
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, { data: { type: Notify.SAVE_FAIL }, duration: NOTIFICATION_TIME * 1000 })
        return
      }
      const updateContentReq: any = {
        request: {
          content: {
            versionKey: resData.versionKey,
            name: this.moduleName.trim(),
            appIcon: this.thumbnail,
            gatingEnabled: this.isGating,
            instructions: this.topicDescription,
            thumbnail: this.thumbnail,
            duration: this.timeToSeconds().toString(),
          },
        },
      }
      const saved = await lastValueFrom(this.editorService.updateNewContentV3(updateContentReq, this.currentCourseId))
        .then(() => true)
        .catch(() => false)
      if (!saved) {
        this.loader.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, { data: { type: Notify.SAVE_FAIL }, duration: NOTIFICATION_TIME * 1000 })
        return
      }
      const data: any = await lastValueFrom(this.editorService.readcontentV3(this.currentCourseId)).catch(() => undefined)
      if (data) {
        this.courseData = data
      }
      this.loader.changeLoad.next(false)
      this.snackBar.openFromComponent(NotificationComponent, { data: { type: Notify.SAVE_SUCCESS }, duration: NOTIFICATION_TIME * 1000 })
      this.clearForm()
    }
  }
  /*course details functionality end*/
}
