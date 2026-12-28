import { DeleteDialogComponent } from '@ws/author/src/lib/modules/shared/components/delete-dialog/delete-dialog.component'

import { COURSE_STEP, notSentMessage, startResourceSteps } from '@ws/author/src/lib/utils/resource-steps'
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core'

import { FormGroup, FormBuilder, FormControl, Validators } from '@angular/forms'

import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { ActivatedRoute, Router } from '@angular/router'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { IActionButton, IActionButtonConfig } from '@ws/author/src/lib/interface/action-button'

import { parseJsonList } from '@ws/author/src/lib/utils/json-field'

import { NSApiRequest } from '@ws/author/src/lib/interface/apiRequest'

import { IAuthSteps } from '@ws/author/src/lib/interface/auth-stepper'

import { NSContent } from '@ws/author/src/lib/interface/content'

import {
  CommentsDialogComponent,
  PUBLISH_CALLS_ENDED,
} from '@ws/author/src/lib/modules/shared/components/comments-dialog/comments-dialog.component'

import { ConfirmDialogComponent } from '@ws/author/src/lib/modules/shared/components/confirm-dialog/confirm-dialog.component'

import { ErrorParserComponent } from '@ws/author/src/lib/modules/shared/components/error-parser/error-parser.component'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { EditorContentService } from '@ws/author/src/lib/routing/modules/editor/services/editor-content.service'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { AuthInitService } from '@ws/author/src/lib/services/init.service'

import { LoaderService } from '@ws/author/src/lib/services/loader.service'

import { Observable, of, Subscription } from 'rxjs'

// import { map, mergeMap, tap, catchError } from 'rxjs/operators'

import { map, mergeMap, tap } from 'rxjs/operators'

import { IContentNode, IContentTreeNode } from '../../interface/icontent-tree'

import { CollectionResolverService } from './../../services/resolver.service'

import { CollectionStoreService } from './../../services/store.service'

// import { VIEWER_ROUTE_FROM_MIME, WidgetContentService } from '@ws-widget/collection'

import { VIEWER_ROUTE_FROM_MIME } from '@ws-widget/collection'

// import { NotificationService } from '@ws/author/src/lib/services/notification.service'

import { AccessControlService } from '@ws/author/src/lib/modules/shared/services/access-control.service'

import { BreakpointObserver, Breakpoints, BreakpointState } from '@angular/cdk/layout'

import { HeaderServiceService } from './../../../../../../../../../../../../../src/app/services/header-service.service'

import { RootService } from 'src/app/component/root/root.service'

import { FlatTreeControl } from '@angular/cdk/tree'

import { isNumber } from 'lodash'

import { environment } from '../../../../../../../../../../../../../src/environments/environment'

import { sendContentEmailNotification } from '../../services/content-email-notification'

import { getStatusMessage } from '../../services/content-status-message'

import { ConfigurationsService } from '../../../../../../../../../../../../../library/ws-widget/utils/src/public-api'

/* tslint:disable */
import _ from 'lodash'

import moment from 'moment'

import { SuccessDialogComponent } from '../../../../../../../../modules/shared/components/success-dialog/success-dialog.component'

// import { VariableAst } from '@angular/compiler'

import { ContentProgressService } from '@ws-widget/collection'

/**
 * Records, under sessionStorage 'assessment', the id the quiz builder should open.
 *
 * Editing sends the assessment itself (it has an artifactUrl or is JSON); adding sends
 * { type: 'assessment', identifier } for a resource that has no questions yet. Both
 * name the content to open. Anything else clears the key so a stale id from an earlier
 * assessment is not reopened.
 */
export function storeAssessmentToOpen(data: { identifier?: string; artifactUrl?: string; mimeType?: string; type?: string }): void {
  sessionStorage.removeItem('assessment')
  const opensAssessment = !!data.artifactUrl || data.mimeType === 'application/json' || data.type === 'assessment'
  if (data.identifier && opensAssessment) {
    sessionStorage.setItem('assessment', JSON.stringify(data.identifier))
  }
}

@Component({
  standalone: false,
  // tslint:disable-next-line:component-selector
  selector: 'ws-author-course-collection',
  templateUrl: './course-collection.component.html',
  styleUrls: ['./course-collection.component.scss'],
  providers: [CollectionStoreService, CollectionResolverService],
})
export class CourseCollectionComponent implements OnInit, OnDestroy {
  contents: NSContent.IContentMeta[] = []
  couseCreated = ''
  currentParentId!: string
  stepper: IAuthSteps[] = [
    { title: 'Choose Type', disabled: true },
    { title: 'Content', disabled: false },
    { title: 'Details', disabled: false },
  ]
  currentSteps!: string
  isSubmitPressed = false
  showLanguageBar = false
  actionButton: IActionButtonConfig | null = null
  currentStep = 1
  currentContent!: string
  currentCourseId!: string
  activeContentSubscription: Subscription | null = null
  routerSubscription: Subscription | null = null
  changeMessageSubscription: Subscription | null = null
  isChanged = false
  previewIdentifier: string | null = null
  viewMode = 'meta'
  mimeTypeRoute = ''
  courseData: any
  courseID: any
  mediumScreen = false
  sideBarOpened = false
  mediumSizeBreakpoint$ = this.breakpointObserver
    .observe([Breakpoints.XSmall, Breakpoints.Small])
    .pipe(map((res: BreakpointState) => res.matches))
  mode$ = this.mediumSizeBreakpoint$.pipe(map(isMedium => (isMedium ? 'over' : 'side')))
  leftArrow = true
  showAddchapter = false
  createTopicForm: FormGroup | undefined
  reloadTOC = false
  public sideNavBarOpened = false
  callSaveFn!: boolean
  courseName: any
  parentNodeId!: number
  expandedNodes = new Set<number>()
  treeControl!: FlatTreeControl<IContentTreeNode>
  triggerQuizSave = false
  triggerUploadSave = false
  courseId = ''
  checkCreator = false
  versionKey: any
  versionID: any
  resourseSelected = ''
  isModelHeaderView: boolean = false
  showResource: boolean = false
  clickedNext: boolean = false
  triggerEditMetaNext = false
  triggerModuleCreationNext = false
  // Live validity reported by the step children, used to disable the stepper Next.
  isCourseDetailsValid = false
  isCourseBuilderValid = false
  isCourseSettingsValid = false
  isSelfAssessment: boolean = false

  /**
   * What is being built, for messages: a self assessment is not called a course. Also read from
   * the course data, since isSelfAssessment is only set on some routes (publishing a self
   * assessment said "The course is live").
   */
  get itemNoun(): string {
    const meta = this.contentService?.getOriginalMeta(this.contentService.parentContent)
    return this.isSelfAssessment || meta?.competency === true ? 'self assessment' : 'course'
  }
  isMoveCourseToDraft: boolean = false
  createModule: any
  isLoading: boolean = false
  backToCourse?: Subscription
  // Separate handle for the currentNavigationMessage subscription, which previously
  // shared the `backToCourse` field with isBackButtonClickedMessage and was leaked
  // (overwritten without unsubscribe). Tracked so ngOnDestroy can clean it up.
  navigationMessageSub?: Subscription
  // updateAssessmentMessage is a plain Subject on a service that outlives this
  // component; without a handle every visit to the editor added another handler.
  updateAssessmentSub?: Subscription
  isModulePageEnabled: boolean = false
  isReviewChecklistEnabled: boolean = false
  // isReviewChecklistSkipEnabled: boolean = false;
  backToDashboard: boolean = false
  steps: any = [
    { label: '1. Introduction', key: 'Introduction', activeStep: true, completed: false },
    { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: false },
    { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: false },
    { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
  ]
  allowAuthorContentCreate = false
  header: any = 'Course Details'
  /**
   * The stepper title: the active step's name ("Self Assessment Builder"), so it no longer
   * reads "Details" while the author is on the builder or settings step. Falls back to
   * `header` when no step is active.
   */
  get stepperHeader(): string {
    const active = (this.steps || []).find(step => step && step.activeStep)
    const name = active && typeof active.label === 'string' ? active.label.replace(/^\s*\d+\.\s*/, '').trim() : ''
    return name || this.header
  }
  constructor(
    private contentService: EditorContentService,
    private activateRoute: ActivatedRoute,
    private storeService: CollectionStoreService,
    private resolverService: CollectionResolverService,
    private initService: AuthInitService,
    private loaderService: LoaderService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private editorService: EditorService,
    private router: Router,
    // private notificationSvc: NotificationService,
    private accessControlSvc: AccessControlService,
    private breakpointObserver: BreakpointObserver,
    private fb: FormBuilder,
    private headerService: HeaderServiceService,
    private rootSvc: RootService,
    // private contentSvc: WidgetContentService,
    private _configurationsService: ConfigurationsService,
    private progressSvc: ContentProgressService,
    private cdr: ChangeDetectorRef,
  ) {
    if (sessionStorage.getItem('isReviewChecklist')) {
      this.dialog.closeAll()
      sessionStorage.removeItem('isReviewChecklist')
      this.isReviewChecklistEnabled = true
    }

    this.callSaveFn = this.headerService.isSavePressed
    this.rootSvc.showNavbarDisplay$.next(false)
    this.headerService.headerSaveData.subscribe(data => {
      if (data) {
        this.save()
      }
    })
    if (!this.showAddchapter) {
      if (this.viewMode === 'meta' && !this.clickedNext) {
        this.backToDashboard = true
        this.initService.isEditMetaPageAction('backFromModulePage')
      }
    }
    this.changeMessageSubscription = this.initService.currentMessage.subscribe((data: any) => {
      if (data === 'publishResources') {
        this.takeAction('publishResources')
      }
      if (data === 'PublishCBP') {
        this.PublishCBP()
      }
      if (data === 'MoveCourseToDraft') {
        this.isMoveCourseToDraft = true
        this.changeStatusToDraft('Content Rejected')
      }
      if (data === 'backToCourseDetailsPage') {
        this.isModulePageEnabled = false
        this.showAddchapter = false
        this.viewMode = 'meta'
        this.clickedNext = false
        this.isSubmitPressed = false
      }
    })
    this.navigationMessageSub = this.initService.currentNavigationMessage.subscribe((data: any) => {
      // tslint:disable-next-line:no-console
      console.log('data: ', data, this.currentSteps)
      if (sessionStorage.getItem('isSettingsPage') === '1') {
        sessionStorage.setItem('isSettingsPage', '0')
        this.initService.backToHome('fromSettings')
      }
      if (this.viewMode === 'assessment' && data === 'CourseDetails') {
        this.initService.isEditMetaPageAction('backFromModulePage')
        this.clickedNext = false
        this.showAddchapter = false
        this.isModulePageEnabled = false
        this.viewMode = 'meta'
      }
      if (data === 'CourseDetails') {
        this.loaderService.changeLoad.next(false)
        this.viewMode = 'meta'
        this.initService.publishData('backToCourseDetailsPage')
        this.initService.isEditMetaPageAction('backFromModulePage')
        this.clickedNext = false
        this.showAddchapter = false
        this.isModulePageEnabled = false
        this.isSubmitPressed = false
      } else if (data === 'CourseBuilder') {
        this.loaderService.changeLoad.next(false)
        this.clickedNext = true
        this.showAddchapter = false
        this.isModulePageEnabled = false
      } else if (data === 'AssessmentBuilder') {
        this.loaderService.changeLoad.next(false)
        this.clickedNext = true
      }
    })

    this.backToCourse = this.initService.isBackButtonClickedMessage.subscribe((data: any) => {
      // tslint:disable-next-line:no-console
      console.log('data: ', data, this.isSelfAssessment)
      if (sessionStorage.getItem('isSettingsPage') === '1') {
        if (this.isSelfAssessment) {
          this.receiveSteps('AssessmentBuilder')
        } else {
          this.receiveSteps('CourseBuilder')
        }
        sessionStorage.setItem('isSettingsPage', '0')
        this.initService.backToHome('fromSettings')
      } else {
        sessionStorage.setItem('isSettingsPage', '0')
        if (this.viewMode === 'assessment') {
          if (this.isSelfAssessment) {
            this.receiveSteps('AssessmentBuilder')
          } else {
            this.receiveSteps('CourseBuilder')
          }
          this.initService.isBackButtonClickedFromAssessmentAction('backFromAssessmentDetails')
        } else if (this.showAddchapter) {
          if (this.viewMode === 'meta' && this.clickedNext) {
            if (this.isSelfAssessment) {
              this.router.navigateByUrl('/author/home')
            }
            if (this.isSelfAssessment) {
              this.receiveSteps('AssessmentBuilder')
            } else {
              this.receiveSteps('CourseDetails')
            }
            console.log('fadfasdf')
            this.initService.isEditMetaPageAction('backFromModulePage')
            this.clickedNext = false
            this.showAddchapter = false
            this.isModulePageEnabled = false
          } else if (this.viewMode === '') {
            if (this.isSelfAssessment) {
              this.receiveSteps('AssessmentBuilder')
            } else {
              this.receiveSteps('CourseDetails')
            }
            console.log('this.viewMode')
            this.viewMode = 'meta'
            this.initService.publishData('backToCourseDetailsPage')
          }
        } else {
          if (this.isSelfAssessment && this.clickedNext) {
            this.router.navigateByUrl('/author/home')
          }
          if (this.viewMode === 'meta' && this.clickedNext && !this.isSelfAssessment) {
            console.log('this.meta')
            if (this.isSelfAssessment) {
              this.receiveSteps('AssessmentBuilder')
            } else {
              this.receiveSteps('CourseDetails')
            }
            this.initService.publishData('backToCourseDetailsPage')
          } else {
            if (!this.isSelfAssessment) {
              this.router.navigateByUrl('/author/home')
            }
          }
        }
      }
    })
    this.initService.publishMessage.subscribe((data: any) => {
      if (data === 'backToCourseDetailsPage' && this.viewMode !== 'assessment') {
        this.isModulePageEnabled = false
        this.isLoading = true
        this.showAddchapter = false
        this.viewMode = 'meta'
        this.clickedNext = false
        setTimeout(() => {
          this.isLoading = false
        }, 500)
      }
      setTimeout(() => {
        this.isLoading = false
      }, 500)
    })
    this.initService.isBackButtonFromAssessmentClickedMessage.subscribe((data: any) => {
      this.isLoading = true
      if (data === 'backFromAssessmentDetails' && this.viewMode === 'assessment') {
        // tslint:disable-next-line:no-console
        console.log('course-collection: ' + JSON.stringify(data))
        this.showAddchapter = true
        this.viewMode = ''
        this.clickedNext = true
        if (this.isSelfAssessment) {
          this.header = 'Self Assessment Details'
          this.steps = [
            { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
            { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: true, completed: false },
            { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: false, completed: false },
          ]
        } else {
          this.steps = [
            { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
            { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
            { label: '3. Course Builder', key: 'CourseBuilder', activeStep: true, completed: false },
            { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
          ]
        }

        setTimeout(() => {
          this.isLoading = false
        }, 500)
        // this.save()
      }
      setTimeout(() => {
        this.isLoading = false
      }, 500)
    })

    this.initService.uploadMessage.subscribe((data: any) => {
      if (data) {
        this.save('upload')
      }
    })
    this.initService.saveContentMessage.subscribe((data: any) => {
      if (data) {
        this.isModulePageEnabled = true
        this.showAddchapter = true
        this.viewMode = ''
        this.save()
      }
    })
    this.initService.createModuleMessage.subscribe((data: any) => {
      // tslint:disable-next-line:no-console
      console.log('data: ' + JSON.stringify(data))
      if (data) {
        this.createModule = data
        this.setContentType(data['type'])
        this.showAddchapter = true
        if (data['type'] === 'assessment') {
          this.clickedNext = false
        }
        // this.viewMode = ''
        // this.clickedNext = true
        //this.save()
      }
    })
    if (this.viewMode == 'meta' && !this.clickedNext && !this.showAddchapter && !this.isReviewChecklistEnabled) {
      console.log('this.viewMeta', this.viewMode, this.clickedNext, this.showAddchapter, this.isReviewChecklistEnabled)
      console.log('fasrwerweeeeeeeee')
      this.initService.isEditMetaPageAction('backFromModulePage')
      if (this.isSelfAssessment) {
        this.header = 'Self Assessment Details'
        this.steps = [
          { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
          { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: false, completed: true },
          { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: true, completed: false },
        ]
      } else {
        this.steps = [
          { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
          { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
          { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: true },
          { label: '4. Course Settings', key: 'CourseSettings', activeStep: true, completed: false },
        ]
      }
    }
    if (this.updateAssessmentSub) {
      this.updateAssessmentSub.unsubscribe()
    }
    this.updateAssessmentSub = this.initService.updateAssessmentMessage.subscribe((data: any) => {
      if (data) {
        this.createModule = data
        this.showAddchapter = true
        this.clickedNext = false
        // The quiz builder reads this key in its ngOnInit, which runs inside the
        // detectChanges below. It used to be written after that call, so the builder
        // found it empty, fell back to whatever id the editor last emitted (often the
        // course) and rendered blank until a reload. Write it first.
        storeAssessmentToOpen(data)
        this.viewMode = 'assessment'
        this.cdr.detectChanges()
      }
    })

    // this.initService.editAssessmentMessage.subscribe(
    //   (data: any) => {
    //     if (data) {
    //       console.log(data)
    //       //this.createModule = data
    //       //this.setContentType(data['type'])
    //       this.showAddchapter = true
    //       this.viewMode = 'assessment'
    //       //this.clickedNext = false

    //       if (data.artifactUrl) {
    //         this.initService.editAssessmentAction(data)
    //         this.clickedNext = false
    //       }
    //       //this.editPublishCourse()
    //     }
    //   })
  }

  receiveSteps(steps: any) {
    this.currentSteps = steps
    if (this.isSelfAssessment) {
      this.header = 'Self Assessment Details'
      if (steps === 'AssessmentBuilder') {
        this.steps = [
          { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
          { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: true, completed: false },
          { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: false, completed: false },
        ]
      } else if (steps === 'AssessmentSettings') {
        this.steps = [
          { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
          { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: false, completed: true },
          { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: true, completed: false },
        ]
      }
    } else {
      if (steps === 'CourseDetails') {
        this.steps = [
          { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
          { label: '2. Course Details', key: 'CourseDetails', activeStep: true, completed: false },
          { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: false },
          { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
        ]
      } else if (steps === 'CourseBuilder') {
        this.loaderService.changeLoad.next(false)
        this.steps = [
          { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
          { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
          { label: '3. Course Builder', key: 'CourseBuilder', activeStep: true, completed: false },
          { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
        ]
      } else if (steps === 'CourseSettings') {
        this.steps = [
          { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
          { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
          { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: true },
          { label: '4. Course Settings', key: 'CourseSettings', activeStep: true, completed: false },
        ]
      }
    }
  }
  /** View only: the signed-in user may not change this course (see AccessControlService.canEditCourse). */
  isReadOnlyCourse(): boolean {
    const id = this.currentCourseId || this.courseId || this.router.url.split('/')[3]
    const course = id ? this.contentService.getUpdatedMeta(id) : undefined
    return !!course && !this.accessControlSvc.canEditCourse(course)
  }

  canShow(role: string): boolean {
    switch (role) {
      case 'review':
        //return this.accessService.hasRole(REVIEW_ROLE)
        return this._configurationsService.userRoles!.has('content_reviewer')
      case 'publish':
        //return this.accessService.hasRole(PUBLISH_ROLE)
        return this._configurationsService.userRoles!.has('content_publisher')
      case 'author':
        // return this.accessService.hasRole(CREATE_ROLE) || this.accessService.hasRole(REVIEW_ROLE)
        //   || this.accessService.hasRole(PUBLISH_ROLE)
        return (
          this._configurationsService.userRoles!.has('content_reviewer') ||
          this._configurationsService.userRoles!.has('content_creator') ||
          this._configurationsService.userRoles!.has('content_publisher')
        )
      case 'author_create':
        //return this.accessService.hasRole(CREATE_ROLE)
        return this._configurationsService.userRoles!.has('content_creator')
      default:
        return false
    }
  }
  ngOnInit() {
    this.routerValuesCall()
    this.allowAuthorContentCreate = this.canShow('author_create')
    this.courseId = this.storeService.parentNode[0]
    this.parentNodeId = this.storeService.currentParentNode

    const content = this.contentService.getUpdatedMeta(this.courseId)
    const isCreator =
      this._configurationsService.userProfile && this._configurationsService.userProfile.userId === content.createdBy ? true : false
    this.checkCreator = isCreator && !this.isReadOnlyCourse()
    // console.log("this.parentNodeId = " + this.courseId)
    // this.expandNodesById([this.parentNodeId])
    this.createTopicForm = this.fb.group({
      topicName: new FormControl('', [Validators.required]),
      topicDescription: new FormControl('', [Validators.required]),
    })

    this.stepper = this.initService.collectionConfig.stepper
    this.showLanguageBar = this.initService.collectionConfig.languageBar
    const actionButton: IActionButton[] = []

    this.initService.collectionConfig.actionButtons.buttons.forEach(action => {
      if (
        this.contentService.checkConditionV2(this.contentService.getOriginalMeta(this.currentParentId), action.conditions, action.title)
      ) {
        actionButton.push({
          title: action.title,
          icon: action.icon,
          event: action.event,
          conditions: action.conditions,
        })
      }
    })
    this.actionButton = {
      enabled: this.initService.collectionConfig.actionButtons.enabled,
      buttons: actionButton,
    }
    this.mediumSizeBreakpoint$.subscribe(isLtMedium => {
      this.mediumScreen = isLtMedium
      this.sideBarOpened = !isLtMedium
    })
    if (sessionStorage.getItem('isReviewClicked')) {
      // sessionStorage.removeItem('isReviewClicked')
      this.clickedNext = true

      if (this.isSelfAssessment) {
        this.header = 'Self Assessment Details'
        this.steps = [
          { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
          { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: false, completed: true },
          { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: true, completed: false },
        ]
      } else {
        this.steps = [
          { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
          { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
          { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: true },
          { label: '4. Course Settings', key: 'CourseSettings', activeStep: true, completed: false },
        ]
      }
      this.showAddchapter = true
    }
    if (sessionStorage.getItem('isReviewChecklistSkip')) {
      // this.dialog.closeAll()
      sessionStorage.removeItem('isReviewChecklistSkip')
      // this.isReviewChecklistSkipEnabled = true
      this.action('push')
    }
    if (this.viewMode === 'meta' && !this.clickedNext) {
      this.steps = [
        { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
        { label: '2. Course Details', key: 'CourseDetails', activeStep: true, completed: false },
        { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: false },
        { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
      ]
    }
  }

  routerValuesCall() {
    this.contentService.changeActiveCont.subscribe(data => {
      // changeActiveCont is a BehaviorSubject seeded with '' — without this guard the
      // empty seed clobbers a valid currentCourseId, causing save() to 404 on /hierarchy/?mode=edit.
      if (!data) {
        return
      }
      this.currentContent = data
      this.currentCourseId = data
      if (this.contentService.getUpdatedMeta(data).contentType !== 'Resource') {
        this.viewMode = 'meta'
      }
    })
    if (this.activateRoute.parent && this.activateRoute.parent.parent) {
      this.routerSubscription = this.activateRoute.parent.parent.data.subscribe(data => {
        this.courseName = data.contents[0].content.name
        this.clickedNext = data.contents[0].content.competency
        this.isSelfAssessment = data.contents[0].content.competency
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
        // tslint:disable-next-line:no-console
        console.log(this.storeService.lexIdMap.get(this.currentContent) as number[])
        const currentNode = (this.storeService.lexIdMap.get(this.currentContent) as number[])[0]
        // tslint:disable-next-line:no-console
        console.log(currentNode)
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
          // this.subAction({ type: 'editContent', identifier: data.contents[0].content.children[0].identifier, nodeClicked: true })
          // this.storeService.selectedNodeChange.next(data.contents[0].content.children[0].identifier)
          this.subAction({
            type: 'editContent',
            identifier: data.contents[0].content.identifier,
            nodeClicked: true,
          })
          this.storeService.selectedNodeChange.next(data.contents[0].content.identifier)
        }

        // this.storeService.selectedNodeChange.subscribe(node => {
        //   if (node) {
        //     console.log('selected node', node)
        //     const getNodeId = (this.storeService.lexIdMap.get(node.toString()) as number[])[0]
        //     this.storeService.currentSelectedNode = getNodeId

        //     // this.contentService.currentContent = node.toString()

        //     // this.contentService.changeActiveCont.next(node.toString())

        //   }
        // })
      })

      this.activateRoute.parent.url.subscribe(data => {
        const urlParam = data[0].path
        if (urlParam === 'collection') {
          this.headerService.showCreatorHeader(this.courseName)
        }
      })
    }
  }

  expandNodesById(ids?: number[]) {
    const idSet = ids ? new Set(ids) : this.expandedNodes
    this.treeControl.dataNodes.forEach(node => {
      if (idSet.has(node.id)) {
        this.treeControl.expand(node)
        let parent = this.getParentNode(node)
        while (parent) {
          this.treeControl.expand(parent)
          parent = this.getParentNode(parent)
        }
      }
    })
  }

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

  ngOnDestroy() {
    if (this.changeMessageSubscription) {
      this.changeMessageSubscription.unsubscribe()
    }
    this.loaderService.changeLoad.next(false)
    this.headerService.showCreatorHeader('showlogo')
    this.rootSvc.showNavbarDisplay$.next(true)
    if (this.backToCourse) {
      this.backToCourse.unsubscribe()
    }
    if (this.navigationMessageSub) {
      this.navigationMessageSub.unsubscribe()
    }
    if (this.updateAssessmentSub) {
      this.updateAssessmentSub.unsubscribe()
    }
  }

  addChapterName() {
    // console.log('newchap', this.newChapterName)
  }

  async setContentType(param: string, filetype?: string) {
    this.resourseSelected = param
    if (filetype) {
      this.storeService.uploadFileType.next(filetype)
    }
    if (this.createTopicForm && this.createTopicForm.value) {
      this.couseCreated = param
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
        topicDescription: this.createModule.description,
        topicName: this.createModule.name,
      }
      const parentNode = node
      this.loaderService.setLabel('Adding the resource')
      this.loaderService.changeLoad.next(true)
      const isDone = await this.storeService.createChildOrSibling(
        this.couseCreated,
        parentNode,
        asSibling ? node.id : undefined,
        'below',
        newData,
        param === 'web' ? 'link' : '',
      )

      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: isDone ? Notify.SUCCESS : Notify.FAIL,
        },
        duration: NOTIFICATION_TIME * 1000,
      })

      if (isDone) {
        const newCreatedLexid = this.editorService.newCreatedLexid

        if (newCreatedLexid) {
          const newCreatedNode = (this.storeService.lexIdMap.get(newCreatedLexid) as number[])[0]
          this.storeService.currentSelectedNode = newCreatedNode
          this.storeService.selectedNodeChange.next(newCreatedNode)
        }
        this.currentContent = this.editorService.newCreatedLexid
        // update the id
        this.contentService.currentContent = newCreatedLexid
        this.loaderService.changeLoad.next(false)
      }
      this.showAddchapter = true
      this.loaderService.changeLoad.next(false)
      this.subAction({ type: 'editContent', identifier: this.editorService.newCreatedLexid, nodeClicked: false })
      this.createTopicForm.reset()
      //this.save()
    }
  }

  sidenavClose() {
    setTimeout(() => (this.leftArrow = true), 500)
  }

  async tempSave() {
    if (this.contentService.getUpdatedMeta(this.currentCourseId)) {
      this.versionKey = await this.editorService.readcontentV3(this.editorService.newCreatedLexid || this.currentCourseId).toPromise()
    }

    this.loaderService.setLabel('Saving your changes')
    this.loaderService.changeLoad.next(true)
    this.triggerSave().subscribe(
      () => {
        this.loaderService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SAVE_SUCCESS,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
        // window.location.reload()
      },
      (error: any) => {
        this.handleSaveConflict(error, { width: '80vw', height: '90vh' })
      },
    )
  }

  async save(nextAction?: string) {
    if (this.isModulePageEnabled && this.viewMode !== 'assessment') {
      this.loaderService.setLabel('Saving your changes')
      this.loaderService.changeLoad.next(true)
    }

    if (this.resourseSelected !== '' && !this.isReadOnlyCourse()) {
      this.update()
    }
    const url = this.router.url
    const id = url.split('/')

    this.courseID = id[3]
    // Recover the active course id from the route if it was cleared by an empty
    // changeActiveCont emission — guards against the /hierarchy/?mode=edit 404.
    if (!this.currentCourseId) {
      this.currentCourseId = this.courseID
    }
    console.log('this.currentCourseId', this.currentCourseId)
    // View only (a reviewer, a publisher, or the creator while it is in review): nothing is
    // written, so the "nothing to save" path below moves to the next step as before.
    const readOnly = this.isReadOnlyCourse()
    const updatedContent = readOnly ? {} : this.contentService.upDatedContent || {}
    const changedHierarchy = readOnly ? {} : this.storeService.changedHierarchy
    // console.log(updatedContent)
    if (this.viewMode === 'assessment') {
      this.triggerQuizSave = !readOnly
    } else if (this.viewMode === 'upload') {
      // TODO  console.log('viewmode', this.viewMode)
      this.triggerUploadSave = !readOnly
    }

    if (
      (Object.keys(updatedContent).length &&
        Object.values(updatedContent).length &&
        JSON.stringify(Object.values(updatedContent)[0]) !== '{}') ||
      Object.keys(changedHierarchy).length
    ) {
      this.isChanged = true
      this.loaderService.setLabel('Saving your changes')
      this.loaderService.changeLoad.next(true)
      if (this.currentCourseId && this.contentService.getUpdatedMeta(this.currentCourseId).contentType !== 'CourseUnit') {
        this.versionID = await this.editorService.readcontentV3(this.currentCourseId).toPromise()
        this.versionKey = this.contentService.getUpdatedMeta(this.currentCourseId)
      }

      this.triggerSave().subscribe(
        () => {
          if (nextAction) {
            this.action(nextAction)
          }
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })

          if (this.isModulePageEnabled && this.viewMode !== 'assessment') {
            this.clickedNext = true
            console.log('this.viewMode', this.viewMode)

            this.steps = [
              { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
              { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
              { label: '3. Course Builder', key: 'CourseBuilder', activeStep: true, completed: false },
              { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
            ]
            this.cdr.detectChanges()
          }

          // window.location.reload()
        },
        (error: any) => {
          this.handleSaveConflict(error, { width: '80vw', height: '90vh' })
        },
      )
    } else {
      if (nextAction) {
        this.action(nextAction)
      } else {
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.UP_TO_DATE,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
        if (this.isModulePageEnabled && this.viewMode !== 'assessment') {
          this.clickedNext = true

          this.steps = [
            { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
            { label: '2. Course Details', key: 'CourseDetails', activeStep: false, completed: true },
            { label: '3. Course Builder', key: 'CourseBuilder', activeStep: true, completed: false },
            { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
          ]
          // This branch runs synchronously inside edit-meta's ngOnChanges, i.e.
          // during the parent's change-detection pass that has already checked
          // this component — so the Course Details → Course Builder view swap
          // won't render until some later event ticks change detection (the
          // "blank page until you move the mouse" bug). The successful-save
          // branch above already does this; the up-to-date path must too.
          this.cdr.detectChanges()
        }
      }
    }
  }

  get validationCheck(): boolean {
    const currentNodeId = this.storeService.lexIdMap.get(this.currentParentId) as number[]
    let returnValue = this.storeService.validationCheck(currentNodeId[0], this.courseData)
    // console.log('returnvalue ', returnValue)

    // returnValue = null

    if (returnValue) {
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
      })
      return false
    }
    return true
  }

  takeAction(contentAction?: string) {
    this.isSubmitPressed = true
    // const needSave = Object.keys(this.contentService.upDatedContent || {}).length

    // if (!needSave && !this.isChanged) {
    //   // if (!this.isChanged) {
    //   this.snackBar.openFromComponent(NotificationComponent, {
    //     data: {
    //       type: Notify.UP_TO_DATE,
    //     },
    //     duration: NOTIFICATION_TIME * 1000,
    //   })
    //   return
    // }

    // console.log('this.validationCheck', this.validationCheck)

    if (this.validationCheck) {
      // tslint:disable-next-line:no-console
      console.log('validationCheck', contentAction)

      this.editorService.readcontentV3(this.contentService.parentContent).subscribe((resData: any) => {
        if (resData && Object.keys(resData).length > 0) {
          resData.creatorContacts = parseJsonList(resData.creatorContacts)
          resData.trackContacts = parseJsonList(resData.reviewer)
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
      if (contentAction !== 'publishResources') {
        const dialogRef = this.dialog.open(CommentsDialogComponent, {
          minWidth: '840px',
          width: 'auto',
          maxWidth: '95vw',
          height: 'auto',
          data: this.contentService.getOriginalMeta(this.currentParentId),
        })

        // dialogRef.afterClosed().subscribe((commentsForm: FormGroup) => {
        //   this.finalCall(commentsForm)
        // })
        dialogRef.afterClosed().subscribe(d => {
          console.log(d)
          // this.finalCall(contentAction)
          if (d) {
            if (this.getAction() === 'sendForReview' && d.value.action === 'reject') {
              contentAction = 'rejectContent'
              // tslint:disable-next-line:no-console
              console.log('rejectContent')
              let dat = {
                userId: this._configurationsService!.userProfile!.userId,
                courseId: this.courseData.identifier,
                role: 'reviewer',
                comments: d.value.comments,
                currentStatus: 'Sent for Review',
                nextStatus: 'Draft',
                readComments: false,
                createdDate: moment(new Date()).toISOString(),
                updatedDate: moment(new Date()).toISOString(),
                username: this._configurationsService!.userProfile!.userName,
              }
              console.log(dat)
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

              //this.finalCall(contentAction)
            } else {
              // tslint:disable-next-line:no-console
              console.log('contentAction', contentAction)
              let dat = {
                userId: this._configurationsService!.userProfile!.userId,
                courseId: this.courseData.identifier,
                role: 'reviewer',
                comments: d.value.comments,
                currentStatus: 'Sent for Review',
                nextStatus: 'Sent for Publish',
                readComments: false,
                createdDate: moment(new Date()).toISOString(),
                updatedDate: moment(new Date()).toISOString(),
                username: this._configurationsService!.userProfile!.userName,
              }
              console.log(dat)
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
              //this.finalCall(contentAction)
            }
          }
        })
      }
      if (contentAction === 'publishResources') {
        this.finalCall(contentAction)
      }
    }
  }

  // finalCall(commentsForm: FormGroup) {
  //   if (commentsForm) {
  //     const body: NSApiRequest.IForwardBackwardActionGeneral = {
  //       comment: commentsForm.controls.comments.value,
  //       operation:
  //         commentsForm.controls.action.value === 'accept' ||
  //           ['Draft', 'Live'].includes(
  //             this.contentService.originalContent[this.currentParentId].status,
  //           )
  //           ? 1
  //           : 0,
  //     }
  //     const updatedMeta = this.contentService.getUpdatedMeta(this.currentParentId)
  //     const needSave =
  //       Object.keys(this.contentService.upDatedContent || {}).length ||
  //       Object.keys(this.storeService.changedHierarchy).length
  //     const saveCall = (needSave ? this.triggerSave() : of({} as any)).pipe(
  //       mergeMap(() =>
  //         this.editorService
  //           .forwardBackward(
  //             body,
  //             this.currentParentId,
  //             this.contentService.originalContent[this.currentParentId].status,
  //           )
  //           .pipe(
  //             mergeMap(() =>
  //               this.notificationSvc
  //                 .triggerPushPullNotification(
  //                   updatedMeta,
  //                   body.comment,
  //                   body.operation ? true : false,
  //                 )
  //                 .pipe(
  //                   catchError(() => {
  //                     return of({} as any)
  //                   }),
  //                 ),
  //             ),
  //           ),
  //       ),
  //     )
  //     this.loaderService.changeLoad.next(true)
  //     saveCall.subscribe(
  //       () => {
  //         this.loaderService.changeLoad.next(false)
  //         this.snackBar.openFromComponent(NotificationComponent, {
  //           data: {
  //             type: this.getMessage('success'),
  //           },
  //           duration: NOTIFICATION_TIME * 1000,
  //         })
  //         this.contents = this.contents.filter(v => v.identifier !== this.currentParentId)
  //         if (this.contents.length) {
  //           this.contentService.changeActiveCont.next(this.contents[0].identifier)
  //         } else {
  //           this.router.navigateByUrl('/author/home')
  //         }
  //       },
  //       (error: any) => {
  //         if (error.status === 409) {
  //           const errorMap = new Map<string, NSContent.IContentMeta>()
  //           Object.keys(this.contentService.originalContent).forEach(v =>
  //             errorMap.set(v, this.contentService.originalContent[v]),
  //           )
  //           const dialog = this.dialog.open(ErrorParserComponent, {
  //             width: '80vw',
  //             height: '90vh',
  //             data: {
  //               errorFromBackendData: error.error,
  //               dataMapping: errorMap,
  //             },
  //           })
  //           dialog.afterClosed().subscribe(v => {
  //             if (v) {
  //               if (typeof v === 'string') {
  //                 this.storeService.selectedNodeChange.next(
  //                   (this.storeService.lexIdMap.get(v) as number[])[0],
  //                 )
  //                 this.contentService.changeActiveCont.next(v)
  //               } else {
  //                 this.storeService.selectedNodeChange.next(v)
  //                 this.contentService.changeActiveCont.next(
  //                   this.storeService.uniqueIdMap.get(v) as string,
  //                 )
  //               }
  //             }
  //           })
  //         }
  //         this.loaderService.changeLoad.next(false)
  //         this.snackBar.openFromComponent(NotificationComponent, {
  //           data: {
  //             type: this.getMessage('failure'),
  //           },
  //           duration: NOTIFICATION_TIME * 1000,
  //         })
  //       },
  //     )
  //   }
  // }

  // async finalCall(commentsForm: FormGroup) {
  //   let flag = 0
  //   if (commentsForm) {
  //     const body: NSApiRequest.IForwardBackwardActionGeneral = {
  //       comment: commentsForm.controls.comments.value,
  //       operation:
  //         commentsForm.controls.action.value === 'accept' ||
  //           ['Draft', 'Live'].includes(
  //             this.contentService.originalContent[this.currentParentId].status,
  //           )
  //           ? 1
  //           : 0,
  //     }

  //     console.log('Body ===  ', body)

  //     const updatedMeta = this.contentService.getUpdatedMeta(this.currentParentId)
  //     const originalData = this.contentService.getOriginalMeta(this.contentService.parentContent)
  //     const needSave =
  //       Object.keys(this.contentService.upDatedContent || {}).length ||
  //       Object.keys(this.storeService.changedHierarchy).length

  //     console.log('updatedMeta  ', updatedMeta)
  //     console.log('originalData  ', originalData)
  //     console.log('needSave ', needSave)

  //     if (body.operation) {
  //       if (originalData && originalData.children && updatedMeta.children.length > 0) {
  //         for (const element of originalData.children) {
  //           console.log('Takeaction course 222222', element.identifier, element.status, updatedMeta.status)
  //           await this.editorService.sendToReview(element.identifier, element.status, updatedMeta.status).subscribe(() => {
  //             flag += 1
  //             if (updatedMeta.children.length === flag) {
  //               console.log('IFG flag')
  //               this.finalSaveAndRedirect(needSave, updatedMeta, body)
  //             }
  //           })
  //         }
  //       }
  //     } else {
  //       console.log('ELSE Final call')
  //       // this.changeStatusToDraft(body.comment)
  //     }

  //     // const saveCall = (needSave ? this.triggerSave() : of({} as any)).pipe(
  //     //   mergeMap(() =>
  //     //     this.editorService
  //     //       .forwardBackward(
  //     //         body,
  //     //         this.currentParentId,
  //     //         this.contentService.originalContent[this.currentParentId].status,
  //     //       )
  //     //       .pipe(
  //     //         mergeMap(() =>
  //     //           this.notificationSvc
  //     //             .triggerPushPullNotification(
  //     //               updatedMeta,
  //     //               body.comment,
  //     //               body.operation ? true : false,
  //     //             )
  //     //             .pipe(
  //     //               catchError(() => {
  //     //                 return of({} as any)
  //     //               }),
  //     //             ),
  //     //         ),
  //     //       ),
  //     //   ),
  //     // )

  //   }
  // }

  /**
   * Last changed
   */
  // async finalCall(commentsForm: FormGroup) {
  //   let flag = 0
  //   const resourceListToReview: any = []
  //   const moduleListToReview: any = []
  //   if (commentsForm) {
  //     const body: NSApiRequest.IForwardBackwardActionGeneral = {
  //       comment: commentsForm.controls.comments.value,
  //       operation:
  //         commentsForm.controls.action.value === 'accept' ||
  //           ['Draft', 'Live'].includes(
  //             this.contentService.originalContent[this.currentParentId].status,
  //           )
  //           ? 1
  //           : 0,
  //     }
  //     const updatedMeta = this.contentService.getUpdatedMeta(this.currentParentId)
  //     const originalData = this.contentService.getOriginalMeta(this.contentService.parentContent)
  //     const needSave =
  //       Object.keys(this.contentService.upDatedContent || { }).length ||
  //       Object.keys(this.storeService.changedHierarchy).length

  //     // console.log('body ', body)
  //     // console.log('updatedMeta ', updatedMeta)
  //     // console.log('originalData ', originalData)

  //     // console.log('this.contentService.upDatedContent ', this.contentService.upDatedContent)
  //     // console.log('this.storeService.changedHierarchy ', this.storeService.changedHierarchy)
  //     // console.log('needSave ', needSave)

  //     if (body.operation) {
  //       if (originalData && originalData.children && updatedMeta.children.length > 0) {
  //         for (const element of originalData.children) {
  //           if (element.contentType === 'Collection') {
  //             if (element.children.length > 0) {
  //               element.children.forEach((subElement: any) => {
  //                 const tempChildData = {
  //                   identifier: subElement.identifier,
  //                   status: subElement.status,
  //                   parentStatus: updatedMeta.status,
  //                 }
  //                 resourceListToReview.push(tempChildData)
  //               })
  //             }
  //             const tempParentData = {
  //               identifier: element.identifier,
  //               status: element.status,
  //               parentStatus: updatedMeta.status,
  //             }
  //             moduleListToReview.push(tempParentData)

  //           } else {
  //             const tempData = {
  //               identifier: element.identifier,
  //               status: element.status,
  //               parentStatus: updatedMeta.status,
  //             }
  //             resourceListToReview.push(tempData)
  //           }
  //         }

  //         // console.log('resourceListToReview ', resourceListToReview)
  //         // console.log('moduleListToReview ', moduleListToReview)

  //         if (resourceListToReview.length > 0) {
  //           for await (const element of resourceListToReview) {
  //             if ((element.status === 'Live' || element.status === 'Review') && updatedMeta.status === 'Draft') {
  //               flag += 1
  //             } else if ((element.status === 'Live') && updatedMeta.status === 'Review') {
  //               flag += 1
  //             } else {
  //               const tempRes = await this.editorService.sendToReview(element.identifier, element.status, updatedMeta.status).toPromise()
  //               if (tempRes && tempRes.params && tempRes.params.status) {
  //                 flag += 1
  //               }
  //             }
  //           }
  //           if (resourceListToReview.length === flag && moduleListToReview.length > 0) {
  //             const tempRequset: NSApiRequest.IContentUpdateV3 = {
  //               request: {
  //                 data: {
  //                   nodesModified: { },
  //                   hierarchy: this.storeService.getTreeHierarchy(),
  //                 },
  //               },
  //             }
  //             if (updatedMeta.status === 'Draft') {
  //               console.log('3333 updateeeeeee')
  //               this.editorService.updateContentV4(tempRequset).subscribe(() => {
  //                 this.finalSaveAndRedirect(needSave, updatedMeta)
  //                 // this.sendModuleToReviewOrPublish(moduleListToReview, needSave, updatedMeta, body)
  //               })
  //             } else {
  //               this.finalSaveAndRedirect(needSave, updatedMeta)
  //             }
  //           } else if (resourceListToReview.length === flag) {
  //             this.finalSaveAndRedirect(needSave, updatedMeta)
  //           }
  //         }
  //       }
  //     } else {
  //       this.changeStatusToDraft(body.comment)
  //     }
  //   }
  // }

  async finalCall(contentActionTaken: any) {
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
              identifier: element.identifier,
              status: element.status,
              parentStatus: updatedMeta.status,
              versionKey: element.versionKey,
            }
            moduleListToReview.push(tempParentData)
          } else {
            const tempData = {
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
          this.reviewerApproved(originalData, resourceListToReview)
        } else if (originalData.reviewStatus === 'Reviewed' && originalData.status === 'Review') {
          //this.contentPublish(originalData, resourceListToReview)
          this.contentPublish(resourceListToReview)
        } else if (resourceListToReview.length > 0) {
          this.loaderService.setLabel('Sending for review')
          this.loaderService.changeLoad.next(true)
          const steps = startResourceSteps(this.loaderService, {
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
                .catch(_error => {})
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
            this.storeService.parentData = originalData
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
                  this.finalSaveAndRedirect(updatedMeta)
                  // this.sendModuleToReviewOrPublish(moduleListToReview, updatedMeta)
                },
                // A failed save of the course structure used to leave the loader up for good.
                error: () => {
                  this.loaderService.setStep(COURSE_STEP, 'failed')
                  this.loaderService.changeLoad.next(false)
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
            this.finalSaveAndRedirect(updatedMeta)
          } else {
            this.loaderService.changeLoad.next(false)
            // Some resource could not be sent: the course is not sent either. This used to end with no word at all.
            this.snackBar.open(notSentMessage(steps.failed), 'OK', { duration: NOTIFICATION_TIME * 3000 })
          }
        }
      }
    } else {
      this.changeStatusToDraft('Content Rejected')
    }
  }

  //async contentPublish(metaData: NSContent.IContentMeta, resourceList: any) {
  async contentPublish(resourceList: any) {
    // This step publishes the resources; the course itself is published later, by Publish Course.
    this.loaderService.setLabel('Publishing the resources')
    this.loaderService.changeLoad.next(true)
    let flag = 0
    if (resourceList && resourceList.length > 0) {
      const steps = startResourceSteps(this.loaderService, {
        title: 'Publishing the resources',
        detail: this.contentService.getOriginalMeta(this.contentService.parentContent)?.name,
        resources: resourceList,
        tree: this.contentService.getOriginalMeta(this.contentService.parentContent),
      })
      for await (const element of resourceList) {
        steps.next(element.identifier, flag)
        if ((element.status === 'Live' || element.status === 'Processing') && element.parentStatus === 'Review') {
          // Live is done; Processing was accepted by an earlier publish and is on its way to Live.
          // knowlg refuses to publish a Processing resource again, and counting it as a failure
          // told the publisher it "could not be published" while it was publishing.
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
            // The publishing dialog stays open: it shows which resource did not go and offers
            // Publish Resources again. Closing every dialog here lost that, behind a one-second message.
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
        //   this.loaderService.changeLoad.next(false)
        //   this.snackBar.openFromComponent(NotificationComponent, {
        //     data: {
        //       type: Notify.SAVE_SUCCESS,
        //     },
        //     duration: NOTIFICATION_TIME * 1000,
        //   })
        //   await this.sendEmailNotification('publishCompleted')
        //   this.router.navigate(['author', 'cbp'])
        // } else {
        //   this.loaderService.changeLoad.next(false)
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
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
          next: (data: any) => {
            this.contentService.resetOriginalMetaWithHierarchy(data)
            this.initService.publishData(data)
          },
          // The dialog still has to hear that the calls ended, or it waits on them for good.
          error: (_error: unknown) => this.initService.publishData(PUBLISH_CALLS_ENDED),
        })
        //}
        this.loaderService.changeLoad.next(false)
      } else {
        this.loaderService.changeLoad.next(false)
        this.snackBar.open('Some resources could not be published. Use Publish Resources to try them again.', undefined, { duration: 3000 })
        // The publishing dialog shows each resource's state: send it the course as it now is,
        // so it stops waiting and offers Publish Resources again for the ones that did not go.
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe({
          next: (data: any) => this.initService.publishData(data),
          error: (_error: unknown) => this.initService.publishData(PUBLISH_CALLS_ENDED),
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
      this.loaderService.changeLoad.next(false)
      this.snackBar.open('This course has no resources to publish.', 'OK', { duration: NOTIFICATION_TIME * 3000 })
      this.initService.publishData(PUBLISH_CALLS_ENDED)
    }
  }

  async PublishCBP() {
    this.loaderService.setLabel(`Publishing the ${this.itemNoun}`)
    this.loaderService.changeLoad.next(true)
    const url = this.router.url
    const id = url.split('/')
    const publishParentRes = await this.editorService
      .publishContent(id[3])
      .toPromise()
      .catch(_error => {})
    if (publishParentRes && publishParentRes.params && publishParentRes.params.status === 'successful') {
      this.loaderService.changeLoad.next(false)
      this.dialog.closeAll()
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.SAVE_SUCCESS,
        },
        duration: NOTIFICATION_TIME * 2000,
      })
      setTimeout(() => {
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe(async (data: any) => {
          // tslint:disable-next-line:no-console
          console.log(data)
          if (data && data.lastPublishedBy === undefined) {
            let obj = {
              request: {
                courseId: this.contentService.parentContent,
                name: 'Open Batch',
                description: 'Open Batch',
                enrollmentType: 'open',
                startDate: moment(new Date()).format('YYYY-MM-DD'),
                endDate: '2031-01-01',
                enrollmentEndDate: '2030-12-01',
                createdBy: this._configurationsService.userProfile!.userId,
              },
            }
            let dat = {
              userId: this._configurationsService!.userProfile!.userId,
              courseId: this.courseData.identifier,
              role: 'publisher',
              comments: 'Publisher approved this course to go live.',
              currentStatus: 'Sent for Publish',
              nextStatus: 'Course Published',
              readComments: false,
              createdDate: moment(new Date()).toISOString(),
              updatedDate: moment(new Date()).toISOString(),
              username: this._configurationsService!.userProfile!.userName,
            }
            console.log(dat)
            this.progressSvc.addComment(dat).subscribe(
              res => {
                console.log(res)
                //this.commentsList = res
              },
              (err: any) => {
                console.log(err)
              },
            )
            // tslint:disable-next-line:no-console
            console.log(obj)
            let data = await this.editorService
              .createBatch(obj)
              .toPromise()
              .catch(_error => {})
            // tslint:disable-next-line:no-console
            console.log(data)
          }
          // this.contentService.resetOriginalMetaWithHierarchy(data)
          // this.initService.publishData(data)
          // tslint:disable-next-line: align
        })
      }, 700)
      await this.sendEmailNotification('publishCompleted')
      this.dialog.open(SuccessDialogComponent, {
        width: '420px',
        maxWidth: '92vw',
        data: {
          tone: 'success',
          title: `The ${this.itemNoun} is live`,
          detail: 'It can take 5 to 30 minutes to appear for learners.',
          id: this.contentService.parentContent,
        },
      })
    } else {
      this.loaderService.changeLoad.next(false)
      this.snackBar.openFromComponent(NotificationComponent, {
        data: {
          type: Notify.SAVE_FAIL,
        },
        duration: NOTIFICATION_TIME * 1000,
      })
    }
  }

  async reviewerApproved(metaData: NSContent.IContentMeta, resourceList: any) {
    this.loaderService.setLabel('Sending to the publisher')
    this.loaderService.changeLoad.next(true)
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
      const steps = startResourceSteps(this.loaderService, {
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
        }
        //added to verify element status is Review
        else if (element.status === 'Review' && element.reviewerStatus === 'Reviewed' && element.parentStatus === 'Review') {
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
      console.log('here', flag, resourceList)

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
        this.loaderService.setStep(COURSE_STEP, 'active')
        const parentMetaRes = await this.editorService
          .updateContentForReviwer(requestPayload, metaData.identifier)
          .toPromise()
          .catch(_error => {})
        if (parentMetaRes && parentMetaRes.params && parentMetaRes.params.status === 'successful') {
          this.loaderService.setStep(COURSE_STEP, 'done')
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          // await this.sendEmailNotification('sendForPublish')
          this.dialog.open(SuccessDialogComponent, {
            width: '420px',
            maxWidth: '92vw',
            data: {
              tone: 'success',
              title: 'Sent for publishing',
              detail: 'The course is with the Aastrika publisher. Please contact the Aastrika team to get it published.',
              id: this.contentService.parentContent,
            },
          })
          // this.router.navigate(['author', 'cbp'])
          // } else {
          //   this.loaderService.changeLoad.next(false)
          //   this.snackBar.openFromComponent(NotificationComponent, {
          //     data: {
          //       type: Notify.SAVE_FAIL,
          //     },
          //     duration: NOTIFICATION_TIME * 1000,
          //   })
          // }
        } else {
          this.loaderService.setStep(COURSE_STEP, 'failed')
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      } else {
        this.loaderService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SAVE_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      }
    } else {
      // Nothing to go through: this used to leave the loader up for good.
      this.loaderService.changeLoad.next(false)
      this.snackBar.open('This course has no resources to send to the publisher.', 'OK', { duration: NOTIFICATION_TIME * 3000 })
    }
  }

  // changeStatusToDraft(comment: string) {
  //   const originalData = this.contentService.getOriginalMeta(this.contentService.parentContent)
  //   const updatedData: any = []
  //   originalData.children.forEach((ele: any) => {
  //     updatedData.push(ele)
  //   })
  //   updatedData.push(originalData)
  //   let flag = 0
  //   updatedData.forEach((element: any) => {
  //     const requestBody: any = {
  //       request: {
  //         content: {
  //           rejectComment: comment,
  //         },
  //       },
  //     }
  //     this.loaderService.changeLoad.next(true)
  //     this.editorService.rejectContentApi(requestBody, element.identifier).subscribe((resData: any) => {
  //       if (resData && resData.params.status === 'successful') {
  //         flag += 1
  //         if (flag === updatedData.length) {
  //           this.loaderService.changeLoad.next(false)
  //           this.snackBar.openFromComponent(NotificationComponent, {
  //             data: {
  //               type: Notify.SAVE_SUCCESS,
  //             },
  //             duration: NOTIFICATION_TIME * 1000,
  //           })
  //           this.router.navigate(['author', 'cbp'])
  //         } else {
  //           this.loaderService.changeLoad.next(false)
  //           this.snackBar.openFromComponent(NotificationComponent, {
  //             data: {
  //               type: Notify.SAVE_FAIL,
  //             },
  //             duration: NOTIFICATION_TIME * 1000,
  //           })
  //         }
  //       }
  //     },
  //       // tslint:disable-next-line: align
  //       _error => {
  //         this.loaderService.changeLoad.next(false)
  //         this.snackBar.openFromComponent(NotificationComponent, {
  //           data: {
  //             type: Notify.SAVE_FAIL,
  //           },
  //           duration: NOTIFICATION_TIME * 1000,
  //         })
  //       })
  //   })
  // }

  async editPublishCourse() {
    //this.changeStatusToDraft('Content Edit')

    const originalData = await this.editorService.readcontentV3(this.contentService.parentContent).toPromise()
    const resourceListToReview: any = []
    const tempData = {
      identifier: originalData.identifier,
      status: originalData.status,
      versionKey: originalData.versionKey,
    }
    resourceListToReview.push(tempData)

    originalData.children.forEach((element: any) => {
      if (element.contentType === 'CourseUnit' || element.contentType === 'Collection') {
        if (element.children && element.children.length > 0) {
          element.children.forEach((subElement: any) => {
            const tempChildData = {
              identifier: subElement.identifier,
              status: subElement.status,
              versionKey: subElement.versionKey,
            }
            resourceListToReview.push(tempChildData)
          })
        }
      } else {
        const tempData = {
          identifier: element.identifier,
          status: element.status,
          versionKey: element.versionKey,
        }
        resourceListToReview.push(tempData)
      }
    })
    let flag = 0
    const updateContentReq: any = {
      request: {
        content: {
          versionKey: 0,
        },
      },
    }
    if (resourceListToReview.length > 0) {
      for await (const element of resourceListToReview) {
        this.loaderService.setLabel(`Opening the ${this.itemNoun} for editing`)
        this.loaderService.changeLoad.next(true)
        updateContentReq.request.content.versionKey = element.versionKey
        const updateContentRes = await this.editorService
          .updateNewContentV3(_.omit(updateContentReq, 'status'), element.identifier)
          .toPromise()
          .catch(_error => {})
        if ((updateContentRes as any) !== undefined) {
          flag += 1
        } else {
          flag -= 1
        }
      }
      if (flag === resourceListToReview.length) {
        this.loaderService.changeLoad.next(false)
      } else {
        this.loaderService.changeLoad.next(false)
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

  async changeStatusToDraft(comment: string) {
    const url = this.router.url
    const id = url.split('/')
    // const originalData = this.contentService.getOriginalMeta(this.contentService.parentContent)
    const originalData = await this.editorService.readcontentV3(id[3]).toPromise()
    this.storeService.parentData = originalData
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
        this.loaderService.setLabel(`Moving the ${this.itemNoun} back to draft`)
        this.loaderService.changeLoad.next(true)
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
              this.loaderService.changeLoad.next(false)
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
                  detail: 'The course is back in Draft so the creator can make the changes in your comments.',
                  id: this.contentService.parentContent,
                },
              })
              if (!this.isMoveCourseToDraft) {
                this.router.navigate(['author', 'cbp'])
              }
              this.isMoveCourseToDraft = false
            } else {
              this.loaderService.changeLoad.next(false)
              this.snackBar.openFromComponent(NotificationComponent, {
                data: {
                  type: Notify.SAVE_FAIL,
                },
                duration: NOTIFICATION_TIME * 1000,
              })
            }
          } else {
            this.loaderService.changeLoad.next(false)
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.SAVE_FAIL,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          }
        } else {
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SAVE_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      } else {
        this.loaderService.changeLoad.next(false)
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
              this.loaderService.changeLoad.next(false)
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
                  detail: 'The course is back in Draft so the creator can make the changes in your comments.',
                  id: this.contentService.parentContent,
                },
              })
              if (!this.isMoveCourseToDraft) {
                this.router.navigate(['author', 'cbp'])
              }
              this.isMoveCourseToDraft = false
            } else {
              this.loaderService.changeLoad.next(false)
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
            this.loaderService.changeLoad.next(false)
            this.snackBar.openFromComponent(NotificationComponent, {
              data: {
                type: Notify.SAVE_FAIL,
              },
              duration: NOTIFICATION_TIME * 1000,
            })
          },
        )
      } else {
        this.loaderService.changeLoad.next(false)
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

  // sendModuleToReviewOrPublish(moduleList: any, needSave: any, updatedMeta: any) {
  //   let flag = 0
  //   moduleList.forEach(async (element: any) => {
  //     await this.editorService.sendToReview(element.identifier, element.status, element.parentStatus).subscribe(() => {
  //       flag += 1
  //       if (moduleList.length === flag) {
  //         this.finalSaveAndRedirect(needSave, updatedMeta)
  //       }
  //     })
  //   })
  // }

  sendModuleToReviewOrPublish(moduleList: any, updatedMeta: any) {
    let flag = 0
    moduleList.forEach(async (element: any) => {
      await this.editorService.sendToReview(element.identifier, element.parentStatus).subscribe(() => {
        flag += 1
        if (moduleList.length === flag) {
          this.finalSaveAndRedirect(updatedMeta)
        }
      })
    })
  }

  /**
   * Last changed
   */

  // finalSaveAndRedirect(needSave: any, updatedMeta: any) {
  //   // console.log('finalSaveAndRedirect Need save ', needSave, 'updatedMeta ', updatedMeta)
  //   // needSave = 0
  //   const saveCall = (needSave ? this.triggerSave() : of({ } as any)).pipe(
  //     mergeMap(() =>
  //       this.editorService
  //         .sendToReview(updatedMeta.identifier, updatedMeta.status, updatedMeta.status)
  //         .pipe(
  //           mergeMap(() => {
  //             // this.notificationSvc
  //             //   .triggerPushPullNotification(
  //             //     updatedMeta,
  //             //     body.comment,
  //             //     body.operation ? true : false,
  //             //   )
  //             // .pipe(
  //             //   catchError(() => {
  //             //     return of({} as any)
  //             //   }),
  //             // ),
  //             return of({ } as any)
  //           }
  //           ),
  //         ),
  //     ),
  //   )

  //   this.loaderService.changeLoad.next(true)
  //   saveCall.subscribe(
  //     () => {
  //       this.loaderService.changeLoad.next(false)
  //       this.snackBar.openFromComponent(NotificationComponent, {
  //         data: {
  //           type: this.getMessage('success'),
  //         },
  //         duration: NOTIFICATION_TIME * 1000,
  //       })
  //       this.contents = this.contents.filter(v => v.identifier !== this.currentParentId)
  //       if (this.contents.length) {
  //         this.contentService.changeActiveCont.next(this.contents[0].identifier)
  //       } else {
  //         this.router.navigate(['author', 'cbp'])
  //       }
  //     },
  //     (error: any) => {
  //       if (error.status === 409) {
  //         const errorMap = new Map<string, NSContent.IContentMeta>()
  //         Object.keys(this.contentService.originalContent).forEach(v =>
  //           errorMap.set(v, this.contentService.originalContent[v]),
  //         )
  //         const dialog = this.dialog.open(ErrorParserComponent, {
  //           width: '80vw',
  //           height: '90vh',
  //           data: {
  //             errorFromBackendData: error.error,
  //             dataMapping: errorMap,
  //           },
  //         })
  //         dialog.afterClosed().subscribe(v => {
  //           if (v) {
  //             if (typeof v === 'string') {
  //               this.storeService.selectedNodeChange.next(
  //                 (this.storeService.lexIdMap.get(v) as number[])[0],
  //               )
  //               this.contentService.changeActiveCont.next(v)
  //             } else {
  //               this.storeService.selectedNodeChange.next(v)
  //               this.contentService.changeActiveCont.next(
  //                 this.storeService.uniqueIdMap.get(v) as string,
  //               )
  //             }
  //           }
  //         })
  //       }
  //       this.loaderService.changeLoad.next(false)
  //       this.snackBar.openFromComponent(NotificationComponent, {
  //         data: {
  //           type: this.getMessage('failure'),
  //         },
  //         duration: NOTIFICATION_TIME * 1000,
  //       })
  //     },
  //   )

  // }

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
    this.loaderService.setLabel(`Sending the ${this.itemNoun} for review`)
    this.loaderService.changeLoad.next(true)
    this.loaderService.setStep(COURSE_STEP, 'active')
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
          this.loaderService.setStep(COURSE_STEP, 'done')
          this.loaderService.changeLoad.next(false)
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
            this.loaderService.changeLoad.next(false)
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
          this.loaderService.setStep(COURSE_STEP, 'failed')
          this.loaderService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: this.getMessage('failure'),
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        }
      },
      (error: any) => {
        this.loaderService.setStep(COURSE_STEP, 'failed')
        if (error.status === 409) {
          const errorMap = new Map<string, NSContent.IContentMeta>()
          Object.keys(this.contentService.originalContent).forEach(v => errorMap.set(v, this.contentService.originalContent[v]))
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
          })
        }
        this.loaderService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: this.getMessage('failure'),
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      },
    )
  }
  async preview(id: string) {
    const updatedContent = this.contentService.upDatedContent || {}
    let isContentUpdated = false
    this.versionID = await this.editorService.readcontentV3(this.currentCourseId).toPromise()
    this.versionKey = await this.contentService.getUpdatedMeta(this.currentCourseId)

    _.each(updatedContent, i => {
      if (Object.keys(i).length > 0) {
        isContentUpdated = true
      }
    })

    // const saveCall =
    //   Object.keys(updatedContent).length || Object.keys(this.storeService.changedHierarchy).length
    //     ? this.triggerSave()
    //     : of({ } as any)
    const saveCall =
      (isContentUpdated || Object.keys(this.storeService.changedHierarchy).length) && this.checkForEmptyData
        ? this.triggerSave()
        : of({} as any)

    this.loaderService.setLabel('Opening the preview')
    this.loaderService.changeLoad.next(true)
    saveCall.subscribe(
      () => {
        this.mimeTypeRoute = VIEWER_ROUTE_FROM_MIME(this.contentService.getUpdatedMeta(id).mimeType as any)
        this.loaderService.changeLoad.next(false)
        // this.previewIdentifier = id
        this.loaderService.changeLoad.next(false)
        const url = `author/viewer/${this.mimeTypeRoute}/${id}?collectionId=${this.courseId}&collectionType=Course`
        this.router.navigateByUrl(url)
      },
      error => {
        this.handleSaveConflict(error, { width: '750px', height: '450px' })
      },
    )
  }

  closePreview() {
    this.previewIdentifier = null
  }

  // triggerSave() {

  //   const nodesModified: any = {}
  //   let isRootPresent = false
  //   Object.keys(this.contentService.upDatedContent).forEach(v => {
  //     if (!isRootPresent) {
  //       isRootPresent = this.storeService.parentNode.includes(v)
  //     }
  //     nodesModified[v] = {
  //       isNew: false,
  //       root: this.storeService.parentNode.includes(v),
  //       metadata: this.contentService.upDatedContent[v],
  //     }
  //   })
  //   if (!isRootPresent) {
  //     nodesModified[this.currentParentId] = {
  //       isNew: false,
  //       root: true,
  //       metadata: {},
  //     }
  //   }
  //   const requestBody: NSApiRequest.IContentUpdate = {
  //     nodesModified,
  //     hierarchy: this.storeService.changedHierarchy,
  //   }
  //   console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBody, this.storeService.changedHierarchy)

  //   return this.editorService.updateContentV2(requestBody).pipe(
  //     tap(() => {
  //       this.storeService.changedHierarchy = {}
  //       Object.keys(this.contentService.upDatedContent).forEach(id => {
  //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //       })
  //       this.contentService.upDatedContent = {}
  //       // window.location.reload()
  //     }),
  //   )
  // }

  // triggerSave() {
  //   const nodesModified: any = {}
  //   let isRootPresent = false
  //   console.log('TTTTTTTTTTTTTTTTTTT ', this.contentService.upDatedContent)

  //   // let isRootPresent = (parentNode && parentNode.identifier) ? true : false
  //   Object.keys(this.contentService.upDatedContent).forEach(v => {
  //     console.log('AAAAAAAAAA STORE SERVICE ', v, this.storeService.parentNode.includes(v))
  //     if (!isRootPresent) {
  //       isRootPresent = this.storeService.parentNode.includes(v)
  //     }
  //     nodesModified[v] = {
  //       isNew: false,
  //       root: this.storeService.parentNode.includes(v),
  //       metadata: this.contentService.upDatedContent[v],
  //     }
  //   })
  //   if (!isRootPresent) {
  //     nodesModified[this.currentParentId] = {
  //       isNew: false,
  //       root: true,
  //       metadata: {},
  //     }
  //   }
  //   // const requestBody: NSApiRequest.IContentUpdate = {
  //   //   nodesModified,
  //   //   hierarchy: this.storeService.changedHierarchy,
  //   // }

  //   const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
  //     request: {
  //       data: {
  //         nodesModified,
  //         hierarchy: this.storeService.changedHierarchy,
  //       },
  //     },
  //   }
  //   console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBodyV2)
  //   console.log('this.contentService.upDatedContent ', this.contentService.upDatedContent)
  //   console.log('nodesModified ', nodesModified)

  //   // if (Object.keys(this.contentService.upDatedContent).length > 0 && nodesModified[this.contentService.currentContent]) {
  //   if (Object.keys(this.contentService.upDatedContent)[0] && nodesModified[Object.keys(this.contentService.upDatedContent)[0]]) {
  //     const requestBody: NSApiRequest.IContentUpdateV2 = {
  //       request: {
  //         content: nodesModified[this.contentService.currentContent].metadata,
  //       },
  //     }
  //     requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)
  //     if (requestBody.request.content.duration) {
  //       requestBody.request.content.duration =
  //         (isNumber(requestBody.request.content.duration)
  //           ? `${requestBody.request.content.duration}` : requestBody.request.content.duration)
  //     }
  //     // if (requestBody.request.content.trackContacts && requestBody.request.content.trackContacts.length > 0) {
  //     //   requestBody.request.content.reviewer = ''
  //     //   requestBody.request.content.trackContacts.forEach((element, index) => {
  //     //     if (index === 0) {
  //     //       requestBody.request.content.reviewer = requestBody.request.content.reviewer + element.id
  //     //     } else {
  //     //       /* tslint:disable */
  //     //       requestBody.request.content.reviewer = requestBody.request.content.reviewer + ', ' + element.id
  //     //     }
  //     //   })
  //     //   delete (requestBody as any).request.content.trackContacts
  //     // }

  //     if (requestBody.request.content.category) {
  //       delete (requestBody as any).request.content.category
  //     }
  //     console.log('requestBody updateContentV3', requestBody)
  //     return this.editorService.updateContentV3(requestBody, this.contentService.currentContent).pipe(
  //       tap(() => {
  //         console.log('SUCCESS RESPONSE')
  //         this.storeService.changedHierarchy = {}
  //         Object.keys(this.contentService.upDatedContent).forEach(id => {
  //           this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //           // this.editorService.readContentV2(id).subscribe(resData => {
  //           //   this.editorStore.resetVersionKey(resData.versionKey, resData.identifier)
  //           // })
  //         })
  //         this.contentService.upDatedContent = {}
  //       }),
  //     )

  //   }

  //   console.log('updateContentV4  COURSE COLL')
  //   return this.editorService.updateContentV4(requestBodyV2).pipe(
  //     tap(() => {
  //       this.storeService.changedHierarchy = {}
  //       Object.keys(this.contentService.upDatedContent).forEach(async id => {
  //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //       })
  //       this.contentService.upDatedContent = {}
  //     }),
  //   )

  //   // return this.editorService.updateContentV2(requestBody).pipe(
  //   //   tap(() => {
  //   //     this.storeService.changedHierarchy = {}
  //   //     Object.keys(this.contentService.upDatedContent).forEach(id => {
  //   //       this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //   //     })
  //   //     this.contentService.upDatedContent = {}
  //   //     // window.location.reload()
  //   //   }),
  //   // )
  // }

  // triggerSave1() {
  //   const nodesModified: any = {}
  //   let isRootPresent = false
  //   // console.log('TTTTTTTTTTTTTTTTTTT ', this.contentService.upDatedContent)

  //   // console.log(Object.keys(this.storeService.changedHierarchy).length === 0)

  //   if (Object.keys(this.storeService.changedHierarchy).length === 0) {  // changedHierarchy is empty == Edit update
  //     Object.keys(this.contentService.upDatedContent).forEach(v => {
  //       // console.log('AAAAAAAAAA STORE SERVICE ', v, this.storeService.parentNode.includes(v))
  //       if (!isRootPresent) {
  //         isRootPresent = this.storeService.parentNode.includes(v)
  //       }
  //       nodesModified[v] = {
  //         isNew: false,
  //         root: this.storeService.parentNode.includes(v),
  //         metadata: this.contentService.upDatedContent[v],
  //       }
  //     })
  //     if (!isRootPresent) {
  //       nodesModified[this.currentContent] = {
  //         isNew: false,
  //         root: true,
  //         metadata: {},
  //       }
  //     }
  //     if (Object.keys(this.contentService.upDatedContent)[0] && nodesModified[Object.keys(this.contentService.upDatedContent)[0]]) {
  //       const requestBody: NSApiRequest.IContentUpdateV2 = {
  //         request: {
  //           content: nodesModified[Object.keys(this.contentService.upDatedContent)[0]].metadata,
  //         },
  //       }
  //       requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)
  //       if (requestBody.request.content.duration) {
  //         requestBody.request.content.duration =
  //           (isNumber(requestBody.request.content.duration)
  //             ? `${requestBody.request.content.duration}` : requestBody.request.content.duration)
  //       }

  //       if (requestBody.request.content.category) {
  //         delete (requestBody as any).request.content.category
  //       }
  //       // console.log('requestBody updateContentV3', requestBody)
  //       return this.editorService.updateContentV3(requestBody, this.contentService.currentContent).pipe(
  //         tap(() => {
  //           // console.log('SUCCESS RESPONSE')
  //           this.storeService.changedHierarchy = {}
  //           Object.keys(this.contentService.upDatedContent).forEach(id => {
  //             this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //             this.editorService.readContentV2(id).subscribe(resData => {
  //               this.contentService.resetVersionKey(resData.versionKey, resData.identifier)
  //             })
  //           })
  //           this.contentService.upDatedContent = {}
  //         }),
  //       )

  //     }

  //   }
  //   // else {  // this.storeService.changedHierarchy is empty == Create update

  //   //   const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
  //   //     request: {
  //   //       data: {
  //   //         nodesModified,
  //   //         hierarchy: this.storeService.changedHierarchy,
  //   //       },
  //   //     },
  //   //   }
  //   //   console.log('parentNodeId  ', this.parentNodeId, 'currentParentId  ', this.currentParentId)
  //   //   let childArr: any[] = []
  //   //   let hierarchyOb = this.storeService.changedHierarchy
  //   //   this.storeService.changedHierarchy[this.currentParentId]['children'].forEach((e: any) => {
  //   //     childArr.push(e.identifier)
  //   //   })
  //   //   hierarchyOb[this.currentParentId]['children'] = childArr

  //   //   console.log('------ ', hierarchyOb)

  //   //   console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBodyV2)

  //   //   const requestBodyV22: NSApiRequest.IContentUpdateV3 = {
  //   //     request: {
  //   //       data: {
  //   //         nodesModified,
  //   //         hierarchy: hierarchyOb,
  //   //       },
  //   //     },
  //   //   }

  //   //   console.log('updateContentV4  COURSE COLL')
  //   //   return this.editorService.updateContentV4(requestBodyV22).pipe(
  //   //     tap(() => {
  //   //       this.storeService.changedHierarchy = {}
  //   //       Object.keys(this.contentService.upDatedContent).forEach(async id => {
  //   //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //   //       })
  //   //       this.contentService.upDatedContent = {}
  //   //     }),
  //   //   )
  //   // }

  //   // const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
  //   //   request: {
  //   //     data: {
  //   //       nodesModified,
  //   //       hierarchy: this.storeService.changedHierarchy,
  //   //     },
  //   //   },
  //   // }
  //   // console.log('parentNodeId  ', this.parentNodeId, 'currentParentId  ', this.currentParentId)
  //   const childArr: any[] = []
  //   const hierarchyOb = this.storeService.changedHierarchy
  //   this.storeService.changedHierarchy[this.currentParentId]['children'].forEach((e: any) => {
  //     childArr.push(e.identifier)
  //   })
  //   hierarchyOb[this.currentParentId]['children'] = childArr
  //   // console.log('------ ', hierarchyOb)
  //   // console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBodyV2)

  //   const requestBodyV22: NSApiRequest.IContentUpdateV3 = {
  //     request: {
  //       data: {
  //         nodesModified,
  //         hierarchy: hierarchyOb,
  //       },
  //     },
  //   }
  //   // console.log('updateContentV4  COURSE COLL')
  //   return this.editorService.updateContentV4(requestBodyV22).pipe(
  //     tap(() => {
  //       this.storeService.changedHierarchy = {}
  //       Object.keys(this.contentService.upDatedContent).forEach(async id => {
  //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //       })
  //       this.contentService.upDatedContent = {}
  //     }),
  //   )

  //   // const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
  //   //   request: {
  //   //     data: {
  //   //       nodesModified,
  //   //       hierarchy: this.storeService.changedHierarchy,
  //   //     },
  //   //   },
  //   // }
  //   // console.log('parentNodeId  ', this.parentNodeId, 'currentParentId  ', this.currentParentId)
  //   // let childArr: any[] = []
  //   // let hierarchyOb = this.storeService.changedHierarchy
  //   // this.storeService.changedHierarchy[this.currentParentId]['children'].forEach((e: any) => {
  //   //   childArr.push(e.identifier)
  //   // })
  //   // hierarchyOb[this.currentParentId]['children'] = childArr

  //   // console.log('------ ', hierarchyOb)
  //   // console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBodyV2)
  //   // const requestBodyV22: NSApiRequest.IContentUpdateV3 = {
  //   //   request: {
  //   //     data: {
  //   //       nodesModified,
  //   //       hierarchy: hierarchyOb,
  //   //     },
  //   //   },
  //   // }

  //   // console.log('updateContentV4  COURSE COLL')
  //   // return this.editorService.updateContentV4(requestBodyV22).pipe(
  //   //   tap(() => {
  //   //     this.storeService.changedHierarchy = {}
  //   //     Object.keys(this.contentService.upDatedContent).forEach(async id => {
  //   //       this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //   //     })
  //   //     this.contentService.upDatedContent = {}
  //   //   }),
  //   // )

  // }

  // triggerSave2() {

  //   const nodesModified: any = {}
  //   let isRootPresent = false

  //   // console.log('TTTTTTTTTTTTTTTTTTT ', this.contentService.upDatedContent)
  //   // console.log('@@@@@@@  ', this.contentService.currentContent)

  //   Object.keys(this.contentService.upDatedContent).forEach(v => {
  //     if (!isRootPresent) {
  //       isRootPresent = this.storeService.parentNode.includes(v)
  //     }
  //     nodesModified[v] = {
  //       isNew: false,
  //       root: this.storeService.parentNode.includes(v),
  //       metadata: this.contentService.upDatedContent[v],
  //     }
  //   })
  //   if (!isRootPresent) {
  //     nodesModified[this.currentParentId] = {
  //       isNew: false,
  //       root: true,
  //       metadata: {},
  //     }
  //   }

  //   // console.log('parentNodeId  ', this.parentNodeId, 'currentParentId  ', this.currentParentId)

  //   // let childArr: any[] = []
  //   // let hierarchyOb = this.storeService.changedHierarchy
  //   // if (Object.keys(hierarchyOb).length !== 0) {
  //   //   this.storeService.changedHierarchy[this.currentParentId]['children'].forEach((e: any) => {
  //   //     childArr.push(e.identifier)
  //   //   })
  //   //   hierarchyOb[this.currentParentId]['children'] = childArr
  //   // }

  //   const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
  //     request: {
  //       data: {
  //         nodesModified: {},
  //         hierarchy: this.storeService.changedHierarchy,
  //       },
  //     },
  //   }

  //   // console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBodyV2, this.storeService.changedHierarchy)
  //   if (Object.keys(this.storeService.changedHierarchy).length === 0) {
  //     if (Object.keys(this.contentService.upDatedContent)[0] && nodesModified[Object.keys(this.contentService.upDatedContent)[0]]) {
  //       const requestBody: NSApiRequest.IContentUpdateV2 = {
  //         request: {
  //           // content: nodesModified[Object.keys(this.contentService.upDatedContent)[0]].metadata,
  //           content: nodesModified[this.currentCourseId].metadata,
  //         },
  //       }
  //       requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)
  //       if (requestBody.request.content.duration) {
  //         // tslint:disable-next-line:max-line-length
  //         requestBody.request.content.duration =
  //           (isNumber(requestBody.request.content.duration) ?
  //             `${requestBody.request.content.duration}` :
  //             requestBody.request.content.duration)
  //       }
  //       if (requestBody.request.content.category) {
  //         delete (requestBody as any).request.content.category
  //       }

  //       // console.log('UPDATE AUTH TABLE Parent ', requestBody)
  //       return this.editorService.updateContentV3(requestBody, this.currentCourseId).pipe(
  //         tap(() => {
  //           this.storeService.changedHierarchy = {}
  //           Object.keys(this.contentService.upDatedContent).forEach(id => {
  //             this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //             this.editorService.readContentV2(id).subscribe(resData => {
  //               this.contentService.resetVersionKey(resData.versionKey, resData.identifier)
  //             })
  //           })
  //           this.contentService.upDatedContent = {}
  //         }),
  //       )
  //     }
  //   }

  //   // console.log('updateContentV4  COURSE COLL')
  //   return this.editorService.updateContentV4(requestBodyV2).pipe(
  //     tap(() => {
  //       this.storeService.changedHierarchy = {}
  //       Object.keys(this.contentService.upDatedContent).forEach(async id => {
  //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
  //       })
  //       this.contentService.upDatedContent = {}
  //     }),
  //   )

  // }

  triggerSave(): Observable<true | null> {
    if (this.showAddchapter) {
      if (!this.clickedNext) {
        this.backToDashboard = false
        this.initService.isEditMetaPageAction(this.backToDashboard)
      }
    }
    const nodesModified: any = {}
    let isRootPresent = false

    // console.log('TTTTTTTTTTTTTTTTTTT ', this.contentService.upDatedContent)
    // console.log('@@@@@@@  ', this.contentService.currentContent)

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

    // console.log('parentNodeId  ', this.parentNodeId, 'currentParentId  ', this.currentParentId)

    // console.log('COURSE COLLECTION UPDFATEARERTAEA', requestBodyV2, this.storeService.changedHierarchy)

    // if (Object.keys(this.storeService.changedHierarchy).length === 0) {
    // if (Object.keys(this.contentService.upDatedContent).length > 0 && nodesModified[this.contentService.currentContent]) {

    if (Object.keys(this.contentService.upDatedContent).length > 0 && nodesModified[this.currentCourseId]) {
      let tempUpdateContent = this.contentService.upDatedContent[this.currentCourseId]
      let requestBody: NSApiRequest.IContentUpdateV2

      if (tempUpdateContent.category === 'CourseUnit' || tempUpdateContent.category === 'Collection') {
        tempUpdateContent.visibility = 'Parent'
        // tempUpdateContent.versionKey = this.versionID === undefined ? this.versionKey.versionKey : this.versionID.versionKey
      } else {
        tempUpdateContent.versionKey = this.versionID === undefined ? this.versionKey.versionKey : this.versionID.versionKey
      }

      requestBody = {
        request: {
          content: tempUpdateContent,
        },
      }

      requestBody.request.content = this.contentService.cleanProperties(requestBody.request.content)

      if (requestBody.request.content.duration === 0 || requestBody.request.content.duration) {
        // tslint:disable-next-line:max-line-length
        requestBody.request.content.duration =
          // (isNumber(requestBody.request.content.duration) ?
          //   `${requestBody.request.content.duration}` :
          //   requestBody.request.content.duration)
          isNumber(requestBody.request.content.duration)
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
            // this.storeService.getHierarchyTreeStructure()
            // Object.keys(this.contentService.upDatedContent).forEach(v => {
            //   nodesModified = {
            //     [v]: {
            //       isNew: false,
            //       objectType: "Content",
            //       root: this.storeService.parentNode.includes(v),
            //       metadata: _.omit(requestBody.request.content, ['versionKey', 'status'])
            //     }
            //   }
            // })
            // modifydata(data) {
            //   let filtered = {}
            //   for (const key in data) {
            //     if (key !== 'visibility' && key !== 'versionKey') {
            //       filtered[key] = data[key]
            //     }
            //     console.log(filtered)
            //     return filtered
            //   }
            // }
            this.storeService.changedHierarchy = {}
            Object.keys(this.contentService.upDatedContent).forEach(id => {
              this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
              // this.editorService.readContentV2(id).subscribe(resData => {
              //   this.contentService.resetVersionKey(resData.versionKey, resData.identifier)
              // })
            })
            this.contentService.upDatedContent = {}
            // .pipe(
            //   tap(() => {

            //     this.storeService.changedHierarchy = {}
            //     Object.keys(this.contentService.upDatedContent).forEach(async id => {
            //       this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
            //     })
            //     this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
            //       this.contentService.resetOriginalMetaWithHierarchy(data)
            //     })
            //     this.contentService.upDatedContent = {}
            //   }),
            // )
          }),

          // ,
          // tap(async () => {
          //   const tempRequset: NSApiRequest.IContentUpdateV3 = {
          //     request: {
          //       data: {
          //         nodesModified: this.contentService.getNodeModifyData(),
          //         hierarchy: this.storeService.getTreeHierarchy(),
          //       },
          //     },
          //   }

          //   await this.editorService.updateContentV4(tempRequset).subscribe(() => {
          //    this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
          //     this.contentService.resetOriginalMetaWithHierarchy(data)
          //     // tslint:disable-next-line: align
          //   })
          //   })
          //   // await this.contentSvc.fetchAuthoringContentHierarchy(this.currentCourseId).subscribe((data) => {
          //   //   console.log('datatata =======  ', data)
          //   // })
          // })
        )
      } else {
        if (tempUpdateContent.category === 'Course') {
          let resourceDurat: any = []
          let sum: any
          if (this.versionKey && this.versionKey.children && this.versionKey.children.length > 0) {
            this.versionKey.children.forEach((element: any) => {
              resourceDurat.push(parseInt(element.duration))
            })
            if (resourceDurat.length > 0) {
              sum = resourceDurat.reduce((a: any, b: any) => a + b)
            }
          } else {
            requestBody.request.content.duration = null
          }
          // tslint:disable-next-line:no-console
          console.log('sum', sum)
          if (!this.versionKey.competency) {
            requestBody.request.content.competency = false
            console.log(requestBody, this.versionKey, this.versionKey.competency)
          }
          if (this.courseID !== this.currentCourseId) {
            return of(true) // <- wrap boolean in Observable
          }
          return this.editorService.updateNewContentV3(_.omit(requestBody, ['resourceType']), this.currentCourseId).pipe(
            tap(() => {
              this.storeService.changedHierarchy = {}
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
        // Object.keys(this.contentService.upDatedContent).forEach(v => {
        //           nodesModified = {
        //             [v]: {
        //               isNew: false,
        //               objectType: "Content",
        //               root: this.storeService.parentNode.includes(v),
        //               metadata: _.omit(requestBody.request.content, ['versionKey', 'status', 'isIframeSupported'])
        //             }
        //           }
        //         })
        //           console.log(nodesModified)
        //           console.log((Object.keys(nodesModified)[0]))
        //           console.log(nodesModified[Object.keys(nodesModified)[0]])
        //           Object.keys(this.contentService.getNodeModifyData()).forEach((ele: any) => {
        //             console.log(ele)
        //             if(ele === Object.keys(nodesModified)[0]) {

        //             }
        //           })
        //         const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
        //   request: {
        //     data: {
        //       nodesModified: this.contentService.getNodeModifyData(),
        //       hierarchy: this.storeService.getTreeHierarchy(),
        //     },
        //   },
        // }
        //         if (this.storeService.createdModuleUpdate === false) {
        //   return this.editorService.updateContentV4(requestBodyV2).pipe(
        //     tap(() => {
        //       this.storeService.changedHierarchy = {}
        //       Object.keys(this.contentService.upDatedContent).forEach(async id => {
        //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
        //       })
        //       this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
        //         this.contentService.resetOriginalMetaWithHierarchy(data)
        //       })
        //       this.contentService.upDatedContent = {}
        //     }),
        //   )
        // }
      }

      /**--------------------end------------------ */

      //  return this.editorService.updateContentV3(requestBody, this.currentCourseId).pipe(
      //     tap(() => {
      //       this.storeService.changedHierarchy = {}
      //       // Object.keys(this.contentService.upDatedContent).forEach(id => {
      //         console.log('this.contentService.upDatedContent === ', this.contentService.upDatedContent[this.currentCourseId])
      //         this.contentService.resetOriginalMeta(this.contentService.upDatedContent[this.currentCourseId], this.currentCourseId)
      //         this.editorService.readContentV2(this.currentCourseId).subscribe(resData => {
      //           this.contentService.resetVersionKey(resData.versionKey, resData.identifier)
      //         })
      //       // })
      //       // this.contentService.upDatedContent[this.currentCourseId] = {}
      //     }),
      //   )
    }
    // }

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
          this.contentService.resetOriginalMetaWithHierarchy(data)
        })
        this.contentService.upDatedContent = {}
      }),
    )

    //     return this.editorService.readcontentV3(this.contentService.parentContent).pipe(
    //   tap(() => {
    //     console.log("ll")
    //     this.storeService.changedHierarchy = {}
    //     Object.keys(this.contentService.upDatedContent).forEach(async id => {
    //       this.contentService.resetOriginalMeta(this.contentService.upDatedContent[id], id)
    //     })
    //     this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
    //       this.contentService.resetOriginalMetaWithHierarchy(data)
    //     })
    //     this.contentService.upDatedContent = {}
    //   })
    // )
  }
  async update() {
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
      this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
        this.contentService.resetOriginalMetaWithHierarchy(data)
        // tslint:disable-next-line: align
      })
    })
  }
  /**
   * Which notification to show after an action, based on the state the content was
   * in. Was 28 duplicated lines of paired switches; the table lives in the helper.
   */
  getMessage(type: 'success' | 'failure') {
    return getStatusMessage(this.parentStatus() as string, type)
  }

  async subAction(event: { type: string; identifier: string; nodeClicked?: boolean }) {
    // const nodeClicked = event.nodeClicked
    this.contentService.changeActiveCont.next(event.identifier)
    switch (event.type) {
      case 'editMeta':
        this.viewMode = 'meta'
        break
      case 'editContent':
        if (event.nodeClicked === false) {
          //this.tempSave()
          //this.update()
        }
        //this.save()
        //this.update()
        // const url = this.router.url
        // const id = url.split('/')
        //  this.editorService.contentRead(id[3])
        //    //this.editorService.readcontentV3(id[3])
        //      .subscribe((res: any) => {
        //        console.log(res)
        //        if(res.params.status === 'successful') {
        //          console.log(res)
        //          this.editPublishCourse('editPublishCourse')
        //        }
        //      }, error => {
        //        if (error) {
        //          console.log(error)
        //          //this.courseEdited = false
        //        }
        //      })
        this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
          this.courseData = data
        })
        const content = this.contentService.getUpdatedMeta(event.identifier)
        if (this.createModule) {
          //const hierarchyData = this.storeService.getTreeHierarchy()
          const hierarchyData = this.storeService.getNewTreeHierarchy(this.courseData)
          Object.keys(hierarchyData).forEach((ele: any) => {
            if (ele === content.parent) {
              hierarchyData[content.identifier] = {
                root: false,
                contentType: 'CourseUnit',
                primaryCategory: 'Course Unit',
                children: [],
              }
              hierarchyData[ele].children.push(content.identifier)
            }
          })
          const requestBodyV2: NSApiRequest.IContentUpdateV3 = {
            request: {
              data: {
                nodesModified: this.contentService.getNodeModifyData(),
                hierarchy: hierarchyData,
              },
            },
          }
          await this.editorService.updateContentV4(requestBodyV2).subscribe(() => {
            this.editorService.readcontentV3(this.contentService.parentContent).subscribe((data: any) => {
              // tslint:disable-next-line:no-console
              console.log(data)
              this.showAddchapter = true
              this.initService.updateResources('update')
            })
          })
        }
        const isCreator =
          this._configurationsService.userProfile && this._configurationsService.userProfile.userId === content.createdBy ? true : false
        // The quiz, link and file editors lock their forms on this: also when the course is view only.
        this.checkCreator = isCreator && !this.isReadOnlyCourse()
        if (this.isSelfAssessment) {
          this.header = 'Self Assessment Details'
          this.steps = [
            { label: '1. Self Assessment Details', key: 'AssessmentDetails', activeStep: false, completed: true },
            { label: '2. Self Assessment Builder', key: 'AssessmentBuilder', activeStep: true, completed: false },
            { label: '3. Self Assessment Settings', key: 'AssessmentSettings', activeStep: false, completed: false },
          ]
        } else {
          this.steps = [
            { label: '1. Introduction', key: 'Introduction', activeStep: false, completed: true },
            { label: '2. Course Details', key: 'CourseDetails', activeStep: true, completed: false },
            { label: '3. Course Builder', key: 'CourseBuilder', activeStep: false, completed: false },
            { label: '4. Course Settings', key: 'CourseSettings', activeStep: false, completed: false },
          ]
        }

        // if (['application/pdf', 'application/x-mpegURL'].includes(content.mimeType)) {
        //   this.viewMode = 'upload'
        // } else if (['video/x-youtube', 'application/html'].includes(content.mimeType) && content.fileType === 'link') {
        //   this.viewMode = 'curate'
        // } else if (content.mimeType === 'application/html') {
        //   this.viewMode = 'upload'
        // } else if (content.mimeType === 'application/quiz') {
        //   this.viewMode = 'assessment'
        // } else if (content.mimeType === 'application/web-module') {
        //   this.viewMode = 'webmodule'
        // }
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

        // this.save()
        // localStorage.setItem('afterClick', nodeClicked)
        // if (nodeClicked) {
        //   window.location.reload()
        // }
        // this.routerValuesCall()

        break
      case 'preview':
        this.preview(event.identifier)
        break
      case 'showAddChapter':
        this.showAddchapter = false
    }
  }

  // Validity reported up from the step children (course-details form / course-builder
  // resource count). Drives whether the stepper Next button is enabled.
  onCourseDetailsValidity(valid: boolean) {
    this.isCourseDetailsValid = valid
  }

  onCourseBuilderValidity(valid: boolean) {
    this.isCourseBuilderValid = valid
  }

  onCourseSettingsValidity(valid: boolean) {
    this.isCourseSettingsValid = valid
  }

  // Disable the stepper Next until the current step's mandatory inputs are complete:
  // Course Details needs a valid form, Course Builder needs at least 2 resources,
  // Course Settings needs its mandatory fields (Reviewers / Publishers / Source Name / Certificate).
  get isNextDisabled(): boolean {
    const activeStep = this.steps.find((s: any) => s.activeStep)
    if (!activeStep) {
      return false
    }
    if (activeStep.key === 'CourseDetails') {
      return !this.isCourseDetailsValid
    }
    if (activeStep.key === 'CourseBuilder') {
      return !this.isCourseBuilderValid
    }
    if (activeStep.key === 'CourseSettings') {
      return !this.isCourseSettingsValid
    }
    return false
  }

  handleStepperNext() {
    const activeStep = this.steps.find((s: any) => s.activeStep)
    if (!activeStep) {
      return
    }
    if (activeStep.key === 'CourseDetails') {
      this.isSubmitPressed = true
      this.triggerEditMetaNext = true
      setTimeout(() => {
        this.triggerEditMetaNext = false
      }, 50)
    } else {
      this.triggerModuleCreationNext = true
      setTimeout(() => {
        this.triggerModuleCreationNext = false
      }, 50)
    }
  }

  action(type: string) {
    // recheck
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
        this.save('save')
        this.showResource = true
        break

      case 'saveAndNext':
        this.save('next')
        break

      case 'preview':
        this.preview(this.currentContent)
        break

      case 'push':
        console.log('yes here push', this.getAction())
        if (this.getAction() === 'publish') {
          const dialogRefForPublish = this.dialog.open(ConfirmDialogComponent, {
            width: '70%',
            data: 'publishMessage',
          })
          dialogRefForPublish.afterClosed().subscribe(result => {
            if (true) {
              this.takeAction()
            }
          })
        } else {
          this.takeAction('acceptConent')
        }
        break

      case 'delete':
        const dialog = this.dialog.open(DeleteDialogComponent, {
          width: '600px',
          height: 'auto',
          data: this.contentService.getUpdatedMeta(this.currentParentId),
        })
        dialog.afterClosed().subscribe(confirm => {
          if (confirm) {
            this.contents = this.contents.filter(v => v.identifier !== this.currentParentId)
            if (this.contents.length) {
              this.contentService.changeActiveCont.next(this.contents[0].identifier)
            } else {
              this.router.navigateByUrl('/author/home')
            }
          }
        })
        break

      case 'fullscreen':
        this.fullScreenToggle()
        break

      case 'close':
        this.router.navigateByUrl('/author/home')
        break

      case 'acceptConent':
        this.takeAction('acceptConent')
        break

      case 'rejectContent':
        this.takeAction('rejectContent')
        break
    }
  }

  delete() {
    this.loaderService.setLabel('Deleting')
    this.loaderService.changeLoad.next(true)
    this.editorService.deleteContent(this.currentParentId).subscribe(
      () => {
        this.loaderService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SUCCESS,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
        this.contents = this.contents.filter(v => v.identifier !== this.currentParentId)
        if (this.contents.length) {
          this.contentService.changeActiveCont.next(this.contents[0].identifier)
        } else {
          this.router.navigateByUrl('/author/home')
        }
      },
      error => {
        if (error.status === 409) {
          const errorMap = new Map<string, NSContent.IContentMeta>()
          Object.keys(this.contentService.originalContent).forEach(v => errorMap.set(v, this.contentService.originalContent[v]))
          const dialog = this.dialog.open(ErrorParserComponent, {
            width: '750px',
            height: '450px',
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

  fullScreenToggle = () => {
    const doc: any = document
    const elm: any = doc.getElementById('auth-toc')
    if (elm.requestFullscreen) {
      !doc.fullscreenElement ? elm.requestFullscreen() : doc.exitFullscreen()
    } else if (elm.mozRequestFullScreen) {
      !doc.mozFullScreen ? elm.mozRequestFullScreen() : doc.mozCancelFullScreen()
    } else if (elm.msRequestFullscreen) {
      !doc.msFullscreenElement ? elm.msRequestFullscreen() : doc.msExitFullscreen()
    } else if (elm.webkitRequestFullscreen) {
      !doc.webkitIsFullscreen ? elm.webkitRequestFullscreen() : doc.webkitCancelFullscreen()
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

  canDelete() {
    return (
      this.accessControlSvc.hasRole(['editor', 'admin']) ||
      (['Draft', 'Live'].includes(this.parentStatus() as string) &&
        (this.contentService.originalContent[this.currentParentId]?.creatorContacts || []).some(v => v.id === this.accessControlSvc.userId))
    )
  }

  get checkForEmptyData(): boolean {
    const updatedContent = this.contentService.upDatedContent || {}
    let nodesModified = {}
    let flag = false
    Object.keys(updatedContent).forEach(ele => {
      nodesModified = this.contentService.cleanProperties(updatedContent[ele])
    })
    if (Object.keys(nodesModified).length > 0) {
      if (Object.keys(nodesModified).length === 1) {
        Object.keys(nodesModified).forEach(subEle => {
          if (subEle === 'versionKey') {
            flag = false
          }
        })
      } else {
        flag = true
      }
    }
    return flag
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

  jsonVerify(s: string) {
    try {
      JSON.parse(s)
      return true
    } catch (e) {
      return false
    }
  }

  courseEditFormSubmit(e: boolean) {
    this.isModelHeaderView = e
  }

  /**
   * Shared failure path for every save on this screen.
   *
   * A 409 means the collection changed underneath the author, so the error parser
   * dialog is opened and selecting an entry in it navigates to the offending node.
   * Either way the loader is cleared and a save-failure notification is shown. The
   * dialog size is the only thing the call sites ever varied.
   */
  private handleSaveConflict(error: any, dialogSize: { width: string; height: string }) {
    if (error.status === 409) {
      const errorMap = new Map<string, NSContent.IContentMeta>()
      Object.keys(this.contentService.originalContent).forEach(v => errorMap.set(v, this.contentService.originalContent[v]))
      const dialog = this.dialog.open(ErrorParserComponent, {
        width: dialogSize.width,
        height: dialogSize.height,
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
      })
    }
    this.loaderService.changeLoad.next(false)
    this.snackBar.openFromComponent(NotificationComponent, {
      data: {
        type: Notify.SAVE_FAIL,
      },
      duration: NOTIFICATION_TIME * 1000,
    })
  }
}
