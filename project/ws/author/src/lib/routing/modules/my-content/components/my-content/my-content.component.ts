import { AI_REVIEW_HOME } from '../../../ai-review/utils/routes'
import { AuthExpiryDateConfirmComponent } from '@ws/author/src/lib/modules/shared/components/auth-expiry-date-confirm/auth-expiry-date-confirm.component'

import { FlatTreeControl } from '@angular/cdk/tree'

import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, signal } from '@angular/core'

import { FormGroup } from '@angular/forms'

import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { MatTreeFlatDataSource, MatTreeFlattener } from '@angular/material/tree'
import { ActivatedRoute, Router } from '@angular/router'

import { NOTIFICATION_TIME } from '@ws/author/src/lib/constants/constant'

import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { NSApiRequest } from '@ws/author/src/lib/interface/apiRequest'

import { IAuthoringPagination, IFilterMenuNode, IMenuFlatNode } from '@ws/author/src/lib/interface/authored'

import { NSContent } from '@ws/author/src/lib/interface/content'

import { CommentsDialogComponent } from '@ws/author/src/lib/modules/shared/components/comments-dialog/comments-dialog.component'

import { ConfirmDialogComponent } from '@ws/author/src/lib/modules/shared/components/confirm-dialog/confirm-dialog.component'

import { ErrorParserComponent } from '@ws/author/src/lib/modules/shared/components/error-parser/error-parser.component'

import { NotificationComponent } from '@ws/author/src/lib/modules/shared/components/notification/notification.component'

import { AccessControlService } from '@ws/author/src/lib/modules/shared/services/access-control.service'

import { AuthInitService } from '@ws/author/src/lib/services/init.service'

import { LoaderService } from '@ws/author/src/lib/services/loader.service'

import { Observable, Subscription } from 'rxjs'

import { MyContentService } from '../../services/my-content.service'

import { FilterStateService } from '../../services/filter-state.service'

import { map } from 'rxjs/operators'

// import {
//   REVIEW_ROLE,
//   PUBLISH_ROLE,
//   CREATE_ROLE
// } from '@ws/author/src/lib/constants/content-role'

import * as l from 'lodash'

import { ConfigurationsService, getRolesFromProfile, isActivationKey } from '@ws-widget/utils'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'
import { competencyLanguage } from '@ws/author/src/lib/utils/competency-info'

import { AI_STUDIO_FEATURES, AIStudioFeature, aiStudioFeaturesFor, hasAnyAIStudioRole } from '../../../ai-studio/ai-studio.features'

/** What a card gets while its language's competency list is not loaded. */
const NO_COMPETENCIES: any[] = []

@Component({
  standalone: false,
  selector: 'ws-auth-my-content',
  templateUrl: './my-content.component.html',
  styleUrls: ['./my-content.component.scss'],
})
export class MyContentComponent implements OnInit, OnDestroy {
  /** Enter/Space keyboard equivalent for (click) handlers. */
  readonly isActivationKey = isActivationKey

  constructor(
    private myContSvc: MyContentService,
    private activatedRoute: ActivatedRoute,
    private router: Router,
    private loadService: LoaderService,
    private accessService: AccessControlService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private authInitService: AuthInitService,
    private configService: ConfigurationsService,
    private editorService: EditorService,
    private filterStateService: FilterStateService,
    private cdr: ChangeDetectorRef,
  ) {
    this.filterMenuTreeControl = new FlatTreeControl<IMenuFlatNode>(
      node => node.levels,
      node => node.expandable,
    )
    this.filterMenuTreeFlattener = new MatTreeFlattener(
      this._transformer,
      node => node.levels,
      node => node.expandable,
      node => node.content,
    )
    this.dataSource = new MatTreeFlatDataSource(this.filterMenuTreeControl, this.filterMenuTreeFlattener)
    this.dataSource.data = this.filterMenuItems
    this.userId = this.accessService.userId
    this.isAdmin = this.accessService.hasRole(['admin', 'super-admin', 'content-admin', 'editor'])
    this.workspaceRoles = this.rolesOf()
  }

  /** The signed-in user's authoring roles, shown under "My Workspace" (e.g. "Creator · Reviewer"). */
  workspaceRoles = ''

  private rolesOf(): string {
    const roles: [string[], string][] = [
      [['content_creator'], 'Creator'],
      [['content_reviewer'], 'Reviewer'],
      [['content_publisher'], 'Publisher'],
      [['external_content_reviewer_live'], 'External Reviewer'],
      [['admin', 'super-admin', 'content-admin'], 'Admin'],
    ]
    return roles
      .filter(([keys]) => this.accessService.hasRole(keys))
      .map(([, label]) => label)
      .join(' · ')
  }
  public sideNavBarOpened = false
  newDesign = true
  filterMenuTreeControl: FlatTreeControl<IMenuFlatNode>
  filterMenuTreeFlattener: any
  public cardContent!: any[]
  public filters: any[] = []
  public status = 'draft'
  public fetchError = false
  /**
   * The list is loading: 'list' replaces it with shimmer cards, 'more' adds shimmer cards
   * under it. The page itself stays usable -- this used to cover it with the app loader.
   */
  readonly listLoading = signal<'list' | 'more' | null>(null)
  /** The shimmer cards shown while the list loads. */
  readonly skeletonCards = [1, 2, 3, 4, 5, 6]
  /** Counts list requests, so a slower, older response never overwrites a newer one. */
  private fetchSeq = 0
  contentType: string[] = []
  complexityLevel: string[] = []
  unit: string[] = []
  finalFilters: any = []
  allLanguages: any[] = [
    {
      name: 'English',
      value: 'en',
    },
    {
      name: 'Hindi',
      value: 'hi',
    },
  ]
  searchLanguage = ''
  allLanguages$!: Observable<any>
  sourceNames$!: Observable<any>
  sourceName: string[] = []
  selectedSourceName = ''
  public pagination!: IAuthoringPagination
  userId!: string
  totalContent!: number
  showLoadMore!: boolean
  routerSubscription = <Subscription>{}
  queryFilter = ''
  ordinals: any
  isAdmin = false
  currentAction: 'author' | 'reviewer' | 'expiry' | 'deleted' = 'author'
  listview = true
  links = ['Draft', 'Sent for review', 'Courses to publish', 'Published Courses', 'Retired']
  activeLink = this.links[0]
  isSelectedColor: boolean = true
  isSelectedReviewCourse: boolean = false
  isSelectedRevisionCourse: boolean = false
  isSelectedSelfRevisionCourse: boolean = false
  isSelectedPublishCourse: boolean = false
  isSelectedToPublishCourse: boolean = false
  isSelectedToExternalCouseReview: boolean = false
  isSelectedToExternalSelfAssessmentReview: boolean = false
  isSelectedAllCourse: boolean = false
  isSelectedCourseWithoutCertificate: boolean = false
  isSelectedCourseWithCertificate: boolean = false
  isSelectedRetiredCourse: boolean = false
  isSelectedCertificate: boolean = false
  link: string = ''
  isContentExpanded: boolean = false
  isCouseExpanded: boolean = false
  /** On an AI review page (a course's review, new file review, or past reviews): the AI Review section opens. */
  get isAiReviewRoute(): boolean {
    return (this.router.url || '').startsWith('/author/ai-review')
  }

  /** The AI Review item shows only for AI reviewers and AI review admins. */
  get canUseAiReview(): boolean {
    return this.accessService.canUseAiReview()
  }

  /** AI Review opens Past reviews (every review this account started, with New review on top). */
  openAiReview(): void {
    this.router.navigate([AI_REVIEW_HOME])
  }
  isSelfAssessmentExpanded: boolean = false
  /**
   * Whether the AI Studio panel in the sidebar is open.
   *
   * Bound two-way. It used to be bound one-way and never assigned anywhere, so
   * a click opened the panel inside Material while this stayed false — the next
   * change detection pass re-applied false and shut it again. The first click
   * appeared to do nothing.
   */
  isAiStudioExpanded: boolean = false
  isSelfAssessmentSelectedColor: boolean = false
  isSelectedSelfPublishCourse: boolean = false
  isSelectedSelfReviewCourse: boolean = false
  isSelectedToSelfPublishCourse: boolean = false
  isSelectedSelfRetiredCourse: boolean = false
  @ViewChild('searchInput', { static: false }) searchInputElem: ElementRef<any> = {} as ElementRef<any>

  // sideNavBarOpened = true
  isAiStudio = false

  /**
   * The AI Hub feature on screen, or '' when AI Hub is not open.
   *
   * One value rather than one boolean per feature: they are mutually exclusive,
   * so five flags would only be five chances for them to disagree. The strings
   * double as the `status` query parameter, which is what restores the view on
   * reload — see the AI Studio branch of ngOnInit and onClickReviewCourse.
   */
  aiStudioFeature = ''

  /**
   * The AI Hub menu, in the order it is shown.
   *
   * Driving the template from data keeps the markup to a single loop, so adding
   * a feature is one entry here rather than a copied block of HTML.
   */
  /**
   * The AI Studio features, from the module that owns them.
   *
   * One list defines the menu here, the routes, the dashboard's tabs and the
   * page heading. It used to be written out again in this file, which is a
   * second copy free to drift from the URLs it is supposed to match.
   */
  aiStudioFeatures: AIStudioFeature[] = AI_STUDIO_FEATURES

  /**
   * Whether the AI Studio panel is shown at all.
   *
   * Hidden until ngOnInit has read the roles, so a partially initialised view
   * shows nothing rather than briefly showing a menu the person may not have.
   */
  showAiStudio = false

  /**
   * Whether this user holds any AI Studio role, i.e. whether the roles decide
   * rather than the author_create fallback. Also what makes AI Studio a landing
   * page: a person whose grant is AI Studio should open on it.
   */
  hasAiStudioRole = false

  panelOpenState = false
  allowReview = false
  allowAuthor = false
  allowAuthorContentCreate = false
  allowRedo = false
  allowPublish = false
  allowExternalContentReviewer = false
  allowExpiry = false
  allowRestore = false
  isNewDesign = false
  currentTab = 'My Courses'
  currentStatus = 'Drafts'
  createCourseBtn = true
  proficiencyList: any
  /**
   * Competency lists by language code. A page can hold English and Hindi content side by side,
   * so each card is matched against its own language's list (competencyListFor) -- one list in
   * the first card's language showed the wrong language's names on the others.
   */
  competencyLists: Record<string, any[]> = {}
  public filterMenuItems: any = []

  dataSource: any

  count: any = {}
  hasChild = (_: number, node: IMenuFlatNode) => node.expandable

  private _transformer = (node: IFilterMenuNode, level: number) => {
    return {
      // expandable: !!node.content && node.content.length > 0,
      // displayName: node.displayName,
      // checked: node.checked,
      // type: node.type,
      // count: node.count,
      // levels: level,

      expandable: !!node.values && node.values.length > 0,
      displayName: node.name,
      checked: node.checked,
      type: node.name,
      count: node.count ? node.count : 0,
      levels: level,
    }
  }

  ngOnDestroy() {
    if (this.routerSubscription.unsubscribe) {
      this.routerSubscription.unsubscribe()
    }
    this.loadService.changeLoad.next(false)
  }

  ngOnInit() {
    // FIRST, before the queryParams subscription below: that callback fires
    // synchronously while subscribing, and it decides which tab an arriving URL
    // lands on. Computed further down — where the other allow* flags are set —
    // it would still hold the unfiltered catalogue on the one pass that matters.
    this.initAiStudioAccess()
    this.pagination = {
      offset: 0,
      limit: 24,
    }
    // this.router.navigate(['/author/my-content'], { queryParams: { status: 'draft' } })

    // tslint:disable-next-line:no-console
    console.log(this.configService.unMappedUser.roles, this.configService.userRoles)

    // this.newDesign = this.accessService.authoringConfig.newDesign
    this.newDesign = l.get(this.accessService, 'authoringConfig.newDesign')
    this.ordinals = this.authInitService.ordinals
    this.allLanguages$ = (this.editorService.languageList() || []) as any
    this.allLanguages$.subscribe((langs: any) => {
      this.allLanguages = langs
    })
    this.sourceNames$ = this.editorService.sourceNames() // Assign the observable
    this.sourceNames$.subscribe(async (data: any) => {
      if (data.length > 0) {
        this.sourceName = data
      }
    })
    console.log('this.allLanguages', this.authInitService.ordinals.subTitles)

    // Restore filters from service
    const savedFilters = this.filterStateService.getFilters()
    if (savedFilters && savedFilters.length > 0) {
      this.finalFilters = savedFilters
    }

    // Restore selected source name from service
    const savedSourceName = this.filterStateService.getSourceName()
    if (savedSourceName) {
      this.selectedSourceName = savedSourceName
    }

    // Restore selected language from service
    const savedLanguage = this.filterStateService.getLanguage()
    if (savedLanguage) {
      this.searchLanguage = savedLanguage
    }

    // Track the queryParams subscription so ngOnDestroy actually tears it down.
    // (routerSubscription was an empty `{}` that never held this sub, so it leaked.)
    this.routerSubscription = this.activatedRoute.queryParams.subscribe(params => {
      const profileRoles = getRolesFromProfile(this.configService.unMappedUser)
      if (profileRoles.length === 1 && profileRoles[0] === 'PUBLIC') {
        this.status = 'draft'
        this.links = ['Draft']
        this.navigateContents('Draft')
      } else {
        let status = params.status
        // Reviewers and publishers have no Draft tab. When they land on the default
        // 'draft' (course) or 'selfAssessmentDraft' (self-assessment) — e.g. via the
        // Courses / Self Assessment header — remap to their first real tab so they
        // don't see an empty Draft list. Creators keep the Draft default.
        if (!this.canShow('author_create')) {
          if (!status || status === 'draft') {
            if (this.canShow('publish')) {
              status = 'reviewed'
            } // Courses to publish
            else if (this.canShow('review')) {
              status = 'inreview'
            } // For Review
            // LAST, deliberately. An AI Studio role is additive — people hold it
            // alongside the authoring roles — so anyone who already has a queue
            // of their own keeps landing on it. This fires only for a user who
            // had no tab here at all, who before AI Studio existed had nothing
            // to open: there is no previous behaviour to change. A creator never
            // reaches this block; it sits inside !author_create, so Draft stays
            // their landing whatever else they hold.
            else if (this.hasAiStudioRole && this.aiStudioFeatures.length) {
              status = this.aiStudioFeatures[0].id
            }
          } else if (status === 'selfAssessmentDraft') {
            if (this.canShow('publish')) {
              status = 'selfToPublishedCourse'
            } else if (this.canShow('review')) {
              status = 'selfSentForReview'
            }
          }
          if (status !== params.status) {
            this.router.navigate(['/author/my-content'], { queryParams: { status } })
          }
        }
        this.status = status
      }

      this.setAction()

      // The AI Studio panes render their own elements and never read
      // cardContent — the course list is *ngIf="!isAiStudio". Fetching it anyway
      // ran a full content search, plus an entity lookup, on every click in the
      // AI Studio menu, and then threw all of it away. That search is the pause
      // between clicking a feature and seeing it.
      //
      // `this.status`, not a bare `status`: the local one is scoped to the else
      // block above, so a bare `status` here silently resolves to the DOM's
      // global `window.status` — a string, so it type-checks, and always empty,
      // so the guard never matched. Both branches above set this.status.
      if (!this.isAiStudioStatus(this.status)) {
        this.fetchContent(false)
      }
    })
    // 'Draft', 'Sent for review', 'Courses to publish', 'Published Courses', 'Retired'
    this.allowAuthor = this.canShow('author')
    this.allowAuthorContentCreate = this.canShow('author_create')
    // An AI Studio role is the only way in. The list is empty without one, so
    // this says exactly that — content_creator does not imply AI Studio, and
    // used to only while the roles were still unissued.
    this.showAiStudio = this.aiStudioFeatures.length > 0
    this.allowRedo = this.accessService.authoringConfig.allowRedo
    this.allowRestore = this.accessService.authoringConfig.allowRestore
    this.allowExpiry = this.accessService.authoringConfig.allowExpiry
    this.allowReview = this.canShow('review') && this.accessService.authoringConfig.allowReview
    this.allowPublish = this.canShow('publish') && this.accessService.authoringConfig.allowPublish
    this.allowExternalContentReviewer = this.canShow('external_content_reviewer')
    this.isContentExpanded = true
    console.log('status: ', this.status)
    if (this.status === 'allCourses' || this.status === 'coursesWithoutCertificate' || this.status === 'courseWithCertificate') {
      this.links = ['All Courses', 'Courses without certificate', 'Courses with certificate']
      this.isContentExpanded = false
      this.isCouseExpanded = true
      this.isSelectedColor = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedPublishCourse = false
      this.isSelectedToPublishCourse = false
      if (this.status === 'allCourses') {
        this.currentTab = 'Manage Courses'
        this.currentStatus = 'All Courses'
        this.link = 'All Courses'
        this.activeLink = 'All Courses'
        this.isSelectedAllCourse = true
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
      } else if (this.status === 'coursesWithoutCertificate') {
        this.currentTab = 'Manage Courses'
        this.currentStatus = 'Courses without certificate'
        this.link = 'Courses without certificate'
        this.activeLink = 'Courses without certificate'
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = true
        this.isSelectedCourseWithCertificate = false
      } else if (this.status === 'courseWithCertificate') {
        this.currentTab = 'Manage Courses'
        this.currentStatus = 'Courses with certificate'
        this.link = 'Courses with certificate'
        this.activeLink = 'Courses with certificate'
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = true
      }
    } else if (this.status === 'Draft') {
      this.link = 'Draft'
      this.links = ['Draft', 'Sent for review', 'Published Courses', 'Retired']
      this.activeLink = 'Draft'
      this.isSelectedColor = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedPublishCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
    }
    // else if (this.allowPublish) {
    //   this.link = 'Courses to publish'
    //   this.links = ['Courses to publish', 'Published Courses']
    //   this.activeLink = this.links[0]
    //   this.isSelectedColor = false
    //   this.isSelectedReviewCourse = false
    //   this.isSelectedPublishCourse = false
    //   this.isSelectedToPublishCourse = true
    //   this.isSelectedAllCourse = false
    //   this.isSelectedCourseWithoutCertificate = false
    //   this.isSelectedCourseWithCertificate = false
    // } else if (this.allowReview) {
    //   this.link = 'Sent for review'
    //   this.links = ['Sent for review', 'Published Courses', 'Retired']
    //   this.activeLink = this.links[0]
    //   this.isSelectedColor = false
    //   this.isSelectedReviewCourse = true
    //   this.isSelectedPublishCourse = false
    //   this.isSelectedToPublishCourse = true
    //   this.isSelectedAllCourse = false
    //   this.isSelectedCourseWithoutCertificate = false
    //   this.isSelectedCourseWithCertificate = false
    // }
    // else if (this.allowAuthorContentCreate) {
    //   this.link = 'Draft'
    //   this.links = ['Draft', 'Sent for review', 'Published Courses', 'Retired']
    //   this.activeLink = 'Draft'
    //   this.isSelectedColor = true
    //   this.isSelectedReviewCourse = false
    //   this.isSelectedPublishCourse = false
    //   this.isSelectedToPublishCourse = false
    //   this.isSelectedAllCourse = false
    //   this.isSelectedCourseWithoutCertificate = false
    //   this.isSelectedCourseWithCertificate = false
    // }
    else if (this.status === 'selfAssessmentDraft') {
      console.log('yes here')
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Draft'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = true
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'selfSentForReview') {
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Sent for review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = true
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'selfToPublishedCourse') {
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Courses to Pubish'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = true
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
      console.log('this tab', this.currentTab)
    } else if (this.status === 'selfPublishedCourse') {
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Published'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = true
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'selfRetiredCourse') {
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Retired'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = true
    } else if (this.status === 'inreview') {
      this.isSelfAssessmentExpanded = false
      this.createCourseBtn = false
      this.currentTab = 'My Courses'
      this.currentStatus = 'Sent For Review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = true
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'reviewed') {
      this.isSelfAssessmentExpanded = false
      this.createCourseBtn = false
      this.currentTab = 'My Courses'
      this.currentStatus = 'Published'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = true
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'externalCourseReview') {
      this.isSelfAssessmentExpanded = false
      this.createCourseBtn = false
      this.currentTab = 'Live Courses'
      this.currentStatus = 'Courses to Review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
      this.isSelectedToExternalCouseReview = true
      this.isSelectedToExternalSelfAssessmentReview = false
    } else if (this.status == 'externalSelfAssessmentReview') {
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Live Self Assessment'
      this.currentStatus = 'Self Assessment to Review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false

      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
      this.isSelectedToExternalCouseReview = false
      this.isSelectedToExternalSelfAssessmentReview = true
    } else if (this.status === 'published') {
      this.isSelfAssessmentExpanded = false
      this.createCourseBtn = false
      this.currentTab = 'My Courses'
      this.currentStatus = 'Published'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = true
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'unpublished') {
      this.isSelfAssessmentExpanded = false
      this.createCourseBtn = false
      this.currentTab = 'My Courses'
      this.currentStatus = 'Retired'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = true
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (this.status === 'courseRevision') {
      this.isSelfAssessmentExpanded = false
      this.createCourseBtn = false
      this.currentTab = 'My Courses'
      this.currentStatus = 'For Revision'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = true
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
      // 'AIHub' keeps working for any existing link; a feature id restores the
      // view the user was last on.
    } else if (this.isAiStudioStatus(this.status)) {
      this.aiStudioFeature = this.allowedAiStudioFeature(this.status)
      this.createCourseBtn = false
      // Same heading as a click, from the same helper: a reload or a shared
      // link must not read differently from having navigated there.
      this.setAiStudioHeading(this.aiStudioFeature)
      this.link = 'AI STUDIO'
      this.activeLink = 'AI STUDIO'
      this.isSelectedColor = true
      this.isSelectedPublishCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedCertificate = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isAiStudio = true
      this.isAiStudioExpanded = true
    } else if (this.status === 'selfCourseRevision') {
      this.isSelfAssessmentExpanded = true
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'For Revision'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = true
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    }
    console.log('this.currentTab', this.currentTab)
  }

  onClickReviewCourse(status: string) {
    console.log('status: ', status)
    // Reviewers/publishers (without a creator role) have no Draft tab — remap the
    // Courses / Self Assessment header click to their first real tab. Creators keep
    // Draft. Role-based (not config-gated) so it stays correct for every reviewer.
    if (!this.canShow('author_create')) {
      if (status == 'Draft') {
        if (this.canShow('publish')) {
          status = 'Courses to publish'
        } else if (this.canShow('review')) {
          status = 'Sent for review'
        }
      } else if (status == 'selfAssessmentDraft') {
        if (this.canShow('publish')) {
          status = 'Self Courses to publish'
        } else if (this.canShow('review')) {
          status = 'Self Sent for review'
        }
      }
    }
    this.link = status
    this.activeLink = status
    if (status == 'All Courses' || status == 'Courses without certificate' || status == 'Courses with certificate') {
      this.links = ['All Courses', 'Courses without certificate', 'Courses with certificate']
    } else if (this.allowAuthorContentCreate) {
      this.links = ['Draft', 'Sent for review', 'Published Courses', 'Retired']
    } else if (this.allowReview) {
      this.links = ['Sent for review', 'Published Courses', 'Retired']
    } else if (this.allowPublish) {
      this.links = ['Courses to publish', 'Published Courses']
    } else if (this.allowExternalContentReviewer) {
      this.links = ['Courses to Review']
    }
    if (status == 'Sent for review') {
      this.createCourseBtn = true
      this.currentTab = 'My Courses'
      this.currentStatus = 'Sent for review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = true
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedCertificate = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Courses to publish') {
      this.createCourseBtn = true
      this.currentTab = 'My Courses'
      this.currentStatus = 'Courses to publish'
      this.isSelectedColor = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedPublishCourse = false
      this.isSelectedToPublishCourse = true
      this.isSelectedRetiredCourse = false
      this.isSelectedCertificate = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Published') {
      this.createCourseBtn = true
      this.currentTab = 'My Courses'
      this.currentStatus = 'Published'
      this.isSelectedColor = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedPublishCourse = true
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedCertificate = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Retired') {
      this.createCourseBtn = true
      this.currentTab = 'My Courses'
      this.currentStatus = 'Retired'
      this.isSelectedColor = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedPublishCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = true
      this.isSelectedCertificate = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Draft') {
      this.createCourseBtn = true
      this.currentTab = 'My Courses'
      this.currentStatus = 'Draft'
      this.isSelectedColor = true
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedCertificate = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'All Courses') {
      this.currentTab = 'Manage Courses'
      this.currentStatus = 'All Courses'
      this.isSelectedColor = true
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = true
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Courses without certificate') {
      this.currentTab = 'Manage Courses'
      this.currentStatus = 'Courses without certificate'
      this.isSelectedColor = true
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = true
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Courses with certificate') {
      this.currentTab = 'Manage Courses'
      this.currentStatus = 'Courses with certificate'
      this.isSelectedColor = true
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = true
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Self Assessment Draft' || status == 'selfAssessmentDraft') {
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Draft'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = true
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Self Sent for review') {
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Sent for review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = true
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Self Courses to publish') {
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Courses to publish'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = true
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Self Published Courses') {
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Published'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = true
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'Self Retired Courses') {
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'Retired'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = true
    } else if (status == 'for revision') {
      this.createCourseBtn = true
      this.currentTab = 'For revision'
      this.currentStatus = 'For revision'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = true
      this.isSelectedSelfRevisionCourse = false
      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'self for revision') {
      this.createCourseBtn = false
      this.currentTab = 'Self Assessment'
      this.currentStatus = 'For revision'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = true

      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
    } else if (status == 'External Courses to Review') {
      this.createCourseBtn = false
      this.currentTab = 'Live Courses'
      this.currentStatus = 'Courses to Review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false

      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
      this.isSelectedToExternalCouseReview = true
      this.isSelectedToExternalSelfAssessmentReview = false
    } else if (status == 'External Self Assessment to Review') {
      this.createCourseBtn = false
      this.currentTab = 'Live Self Assessment'
      this.currentStatus = 'Self Assessment to Review'
      this.isSelectedColor = false
      this.isSelectedPublishCourse = false
      this.isSelectedReviewCourse = false
      this.isSelectedRevisionCourse = false
      this.isSelectedSelfRevisionCourse = false

      this.isSelectedToPublishCourse = false
      this.isSelectedRetiredCourse = false
      this.isSelectedAllCourse = false
      this.isSelectedCourseWithoutCertificate = false
      this.isSelectedCourseWithCertificate = false
      this.isSelfAssessmentSelectedColor = false
      this.isSelectedSelfReviewCourse = false
      this.isSelectedSelfPublishCourse = false
      this.isSelectedToSelfPublishCourse = false
      this.isSelectedSelfRetiredCourse = false
      this.isSelectedToExternalCouseReview = false
      this.isSelectedToExternalSelfAssessmentReview = true
    }

    this.navigateContents(status)
  }

  navigateContents(data: string): void {
    switch (data) {
      case 'External Courses to Review':
        this.createCourseBtn = false
        this.currentTab = 'Live Courses'
        this.currentStatus = 'Courses to Review'
        this.link = 'Courses to Review'
        this.activeLink = 'Courses to Review'
        this.isSelectedColor = true
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.isSelectedToExternalCouseReview = true
        this.isSelectedToExternalSelfAssessmentReview = false

        this.isAiStudio = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'externalCourseReview' } })
        break
      case 'External Self Assessment to Review':
        this.createCourseBtn = false
        this.currentTab = 'Live Self Assessment'
        this.currentStatus = 'Self Assessment to Review'
        this.link = 'Self Assessment to Review'
        this.activeLink = 'Self Assessment to Review'
        this.isSelectedColor = true
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.isSelectedToExternalCouseReview = false
        this.isSelectedToExternalSelfAssessmentReview = true

        this.isAiStudio = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'externalSelfAssessmentReview' } })
        break
      case 'AIHub':
        this.createCourseBtn = false
        this.currentTab = 'AIHub'
        this.currentStatus = 'AIHub'
        this.link = 'AIHub'
        this.activeLink = 'AIHub'
        this.isSelectedColor = true
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.isAiStudio = true
        this.isAiStudioExpanded = true
        // Default to the first feature, so opening AI Hub always lands on
        // something rather than an empty pane.
        this.aiStudioFeature = this.allowedAiStudioFeature(this.aiStudioFeature)
        // The third way in (the AI Hub header itself) needs the heading too —
        // see setAiStudioHeading for why every path has to set it.
        this.setAiStudioHeading(this.aiStudioFeature)
        this.router.navigate(['/author/my-content'], { queryParams: { status: this.aiStudioFeature } })
        break
      case 'Draft':
        this.isAiStudio = false
        this.createCourseBtn = true
        this.currentTab = 'My Courses'
        this.currentStatus = 'Draft'
        this.link = 'Draft'
        this.activeLink = 'Draft'
        this.isSelectedColor = true
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'draft' } })
        break

      case 'Sent for review':
        this.isAiStudio = false
        this.link = 'Sent for review'
        this.activeLink = 'Sent for review'
        this.isSelectedColor = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = true
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false

        this.router.navigate(['/author/my-content'], { queryParams: { status: 'inreview' } })
        break
      case 'for revision':
        this.currentTab = 'My Courses'
        this.link = 'for revision'
        this.activeLink = 'for revision'
        this.isSelectedColor = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = true
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false

        this.router.navigate(['/author/my-content'], { queryParams: { status: 'courseRevision' } })
        break
      case 'self for revision':
        this.currentTab = 'Self Assessment'
        this.link = 'for revision'
        this.activeLink = 'for revision'
        this.isSelectedColor = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = true
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false

        this.router.navigate(['/author/my-content'], { queryParams: { status: 'selfCourseRevision' } })
        break
      case 'Courses to publish':
        this.isAiStudio = false
        this.link = 'Courses to publish'
        this.activeLink = 'Courses to publish'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = true
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false

        this.router.navigate(['/author/my-content'], { queryParams: { status: 'reviewed' } })
        break

      case 'Published Courses':
        this.isAiStudio = false
        this.createCourseBtn = true
        this.currentTab = 'My Courses'
        this.currentStatus = 'Published'
        this.link = 'Published Courses'
        this.activeLink = 'Published Courses'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = true
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'published' } })
        break

      case 'Retired':
        this.isAiStudio = false
        this.link = 'Retired'
        this.activeLink = 'Retired'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = true
        this.isSelectedCertificate = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'unpublished' } })
        break
      case 'All Courses':
        this.isAiStudio = false
        this.createCourseBtn = true
        this.link = 'All Courses'
        this.activeLink = 'All Courses'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = true
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'allCourses' } })
        break
      case 'Courses without certificate':
        this.isAiStudio = false
        this.createCourseBtn = true
        this.link = 'Courses without certificate'
        this.activeLink = 'Courses without certificate'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = true
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'coursesWithoutCertificate' } })
        break
      case 'Courses with certificate':
        this.isAiStudio = false
        this.createCourseBtn = true
        this.link = 'Courses with certificate'
        this.activeLink = 'Courses with certificate'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = true
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'courseWithCertificate' } })
        break
      case 'selfAssessmentDraft':
      case 'Self Assessment Draft':
        this.isAiStudio = false
        this.createCourseBtn = false
        this.link = 'Self Assessment Draft'
        this.activeLink = 'Self Assessment Draft'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'selfAssessmentDraft' } })
        break
      case 'Self Sent for review':
        this.isAiStudio = false
        this.link = 'Self Sent for review'
        this.activeLink = 'Self Sent for review'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'selfSentForReview' } })
        break
      case 'Self Courses to publish':
        this.isAiStudio = false
        this.link = 'Self Courses to publish'
        this.activeLink = 'Self Courses to publish'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'selfToPublishedCourse' } })
        break
      case 'Self Published Courses':
        this.isAiStudio = false
        this.link = 'Self Published Courses'
        this.activeLink = 'Self Published Courses'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'selfPublishedCourse' } })
        break
      case 'Self Retired Courses':
        this.isAiStudio = false
        this.link = 'Self Retired Courses'
        this.activeLink = 'Self Retired Courses'
        this.isSelectedColor = false
        this.isSelectedReviewCourse = false
        this.isSelectedRevisionCourse = false
        this.isSelectedSelfRevisionCourse = false
        this.isSelectedPublishCourse = false
        this.isSelectedToPublishCourse = false
        this.isSelectedRetiredCourse = false
        this.isSelectedAllCourse = false
        this.isSelectedCourseWithoutCertificate = false
        this.isSelectedCourseWithCertificate = false
        this.router.navigate(['/author/my-content'], { queryParams: { status: 'selfRetiredCourse' } })
        break
    }
  }

  /**
   * The order of the list, newest first. A list of only published or retired courses goes by
   * when each was published (lastPublishedOn); any other list by when each was last updated.
   * lastUpdatedOn also moves with background updates, so it would reshuffle published courses.
   */
  listSortField(): 'lastPublishedOn' | 'lastUpdatedOn' {
    const published = ['Live', 'Retired', 'Unpublished']
    return this.fetchStatus().every(s => published.includes(s)) ? 'lastPublishedOn' : 'lastUpdatedOn'
  }

  fetchStatus() {
    switch (this.status) {
      case 'draft':
      case 'courseRevision':
      case 'selfCourseRevision':
      case 'rejected':
        return ['Draft']
      case 'selfSentForReview':
      case 'inreview':
        return ['Review', 'QualityReview']
      // return ['InReview', 'Reviewed', 'QualityReview']
      case 'review':
        return ['Review']
      case 'selfPublishedCourse':
      case 'published':
      case 'expiry':
        return ['Live']
      case 'allCourses':
        return ['Live']
      case 'coursesWithoutCertificate':
      case 'externalCourseReview':
      case 'externalSelfAssessmentReview':
        return ['Live']
      case 'courseWithCertificate':
        return ['Live']
      case 'publish':
        return ['Review']
      // return ['Reviewed']
      case 'processing':
        return ['Processing']
      case 'unpublished':
      case 'selfRetiredCourse':
        return ['Unpublished', 'Retired']
      case 'deleted':
        return ['Deleted']
      case 'reviewed':
        return ['Review']
    }
    return ['Draft']
  }

  setAction() {
    switch (this.status) {
      case 'draft':
      case 'rejected':
      case 'inreview':
      case 'review':
      case 'published':
      case 'publish':
      case 'processing':
      case 'unpublished':
      case 'issueCertification':
      case 'allCourses':
      case 'coursesWithoutCertificate':
      case 'courseWithCertificate':
      case 'courseRevision':
      case 'selfCourseRevision':
      case 'deleted':
        this.currentAction = 'author'
        break
      case 'expiry':
        this.currentAction = 'expiry'
        break
    }
  }

  /**
   * The competency list in a content's own language. Until it loads (or when it fails) the card
   * gets one shared empty list, so it shows the competency names the content stores -- the same
   * array every time, so change detection does not rebuild the card's chips on each pass.
   */
  competencyListFor(content: any): any[] {
    return this.competencyLists[competencyLanguage(content?.lang) || 'en'] ?? NO_COMPETENCIES
  }

  /**
   * Load the competency list of every language among these contents, once per language. The
   * list in the first content's language is also kept as proficiencyList, as before.
   */
  private loadCompetencyLists(contents: any[]): void {
    const firstLanguage = competencyLanguage((contents?.[0] as any)?.lang) || 'en'
    const languages = new Set((contents || []).map((content: any) => competencyLanguage(content?.lang) || 'en'))
    languages.add(firstLanguage)
    for (const language of languages) {
      if (this.competencyLists[language]) {
        if (language === firstLanguage) {
          this.proficiencyList = this.competencyLists[language]
        }
        continue
      }
      this.editorService.getAllEntities(language).subscribe({
        next: (res: any) => {
          const list = Array.isArray(res?.result?.entity) ? res.result.entity : []
          this.competencyLists = { ...this.competencyLists, [language]: list }
          if (language === firstLanguage) {
            this.proficiencyList = list
          }
          this.cdr.detectChanges()
        },
        // The cards fall back to the competency names the content stores.
        error: (_error: unknown) => undefined,
      })
    }
  }
  fetchContent(loadMoreFlag: boolean, changeFilter = true) {
    const searchV6Data = this.myContSvc.getSearchBody(
      this.status,
      this.searchLanguage ? [this.searchLanguage] : [],
      loadMoreFlag ? this.pagination.offset : 0,
      this.queryFilter,
      this.isAdmin,
    )

    const requestData = {
      locale: this.searchLanguage ? [this.searchLanguage] : ['en'],
      query: this.queryFilter,
      request: {
        query: this.queryFilter,
        // filters: {
        //   status: this.fetchStatus(),
        //   // creatorContacts: <string[]>[],
        //   // trackContacts: <string[]>[],
        //   // publisherDetails: <string[]>[],
        //   // isMetaEditingDisabled: [false],
        //   // isContentEditingDisabled: [false],
        //   // sourceName: [_.get(this.departmentData, 'data.deptName')],
        //   contentType: [                              // filter according to type
        //     'Collection',
        //     'Course',
        //     'Learning Path',
        //   ],
        //   createdBy: this.configService.userProfile ? this.configService.userProfile.userId : '',
        //   // createdFor: (this.configService.userProfile) ? [this.configService.userProfile.rootOrgId] : [],
        // },
        filters: <any>{},
        // pageNo: loadMoreFlag ? this.pagination.offset : 0,
        sort_by: { [this.listSortField()]: 'desc' },
        // pageSize: this.pagination.limit,
        facets: ['primaryCategory', 'mimeType'],
        // pageNo: loadMoreFlag ? this.pagination.offset : 0,
        // sort: [{ lastUpdatedOn: 'desc' }],
        // pageSize: this.pagination.limit,
        // uuid: this.userId,
        // rootOrg: this.accessService.rootOrg,
        // // this is for Author Only
        // isUserRecordEnabled: true,
      },
    }
    // if (this.searchLanguage)
    requestData.request.filters['lang'] = this.searchLanguage ? [this.searchLanguage] : []
    requestData.request.filters['status'] = this.fetchStatus()
    if (this.selectedSourceName) {
      requestData.request.filters['sourceName'] = [this.selectedSourceName]
    }
    if (this.status == 'allCourses') {
      // Manage Courses lists courses only: a self assessment (competency: true) has its own section.
      requestData.request.filters['competency'] = false
    } else if (this.status == 'coursesWithoutCertificate') {
      requestData.request.filters['issueCertification'] = false
      requestData.request.filters['competency'] = false
    } else if (this.status == 'courseRevision' || this.status == 'selfCourseRevision') {
      requestData.request.filters['prevStatus'] = 'Review'
    } else if (this.status == 'courseWithCertificate') {
      requestData.request.filters['issueCertification'] = true
      requestData.request.filters['competency'] = false
    } else if (this.status == 'selfAssessmentDraft') {
      requestData.request.filters['competency'] = true
    } else if (this.status == 'selfSentForReview') {
      requestData.request.filters['competency'] = true
      requestData.request.filters['reviewStatus'] = 'InReview'
    } else if (this.status == 'selfToPublishedCourse' || this.status == 'selfPublishedCourse') {
      requestData.request.filters['competency'] = true
    } else if (this.status == 'published') {
      requestData.request.filters['competency'] = false
    } else if (this.status == 'selfRetiredCourse' || this.status == 'selfCourseRevision') {
      requestData.request.filters['competency'] = true
    } else if (this.status == 'externalCourseReview') {
      requestData.request.filters['competency'] = false
    } else if (this.status == 'externalSelfAssessmentReview') {
      requestData.request.filters['competency'] = true
    }

    // requestData.request.filters['contentType'] = ['Collection', 'Course', 'Learning Path']
    requestData.request.filters['contentType'] = ['Course', 'Learning Path']

    if (this.finalFilters.length) {
      this.finalFilters.forEach((v: any) => {
        searchV6Data.filters.forEach((filter: any) => {
          filter.andFilters[0] = {
            ...filter.andFilters[0],
            [v.key]: v.value,
          }
        })
        requestData.request.filters = { ...requestData.request.filters, [v.key]: v.value }
      })
    }

    if (requestData.request.filters.status.includes('Unpublished')) {
      requestData.request.filters.status = ['Retired']
    }
    // if (this.queryFilter) {
    //   // tslint:disable
    //   delete requestData.request.sort
    //   // tslint:enable
    // }
    // if (
    //   [
    //     'draft',
    //     'rejected',
    //     'inreview',
    //     'published',
    //     'unpublished',
    //     'processing',
    //     'deleted',
    //   ].indexOf(this.status) > -1 &&
    //   !this.isAdmin
    // ) {
    //   requestData.request.filters.creatorContacts.push(this.userId)
    // }
    // if (this.status === 'review' && !this.isAdmin) {
    //   requestData.request.filters.trackContacts.push(this.userId)
    // }
    // if (this.status === 'publish' && !this.isAdmin) {
    //   requestData.request.filters.publisherDetails.push(this.userId)
    // }

    switch (this.status) {
      case 'allCourses':
      case 'coursesWithoutCertificate':
      case 'courseWithCertificate':
      case 'published':
      case 'selfAssessmentDraft':
      case 'selfSentForReview':
      case 'selfPublishedCourse':
        if (this.accessService.hasRole(['content_creator'])) {
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        } else if (this.accessService.hasRole(['content_reviewer'])) {
          requestData.request.filters['reviewerIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        } else if (this.accessService.hasRole(['content_publisher'])) {
          requestData.request.filters['publisherIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        }

        break
      case 'publish':
        requestData.request.filters['reviewStatus'] = 'Reviewed'
        requestData.request.filters['competency'] = false
        requestData.request.filters['publisherIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        break
      case 'processing':
        if (this.accessService.hasRole(['content_publisher'])) {
          requestData.request.filters['publisherIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        } else if (this.accessService.hasRole(['content_creator'])) {
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        } else if (this.accessService.hasRole(['content_reviewer'])) {
          requestData.request.filters['reviewerIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        }
        // else if (this.accessService.hasRole(['content_publisher'])) {
        //   requestData.request.filters['publisherIDs'] = (this.configService.userProfile) ? [this.configService.userProfile.userId] : []
        // }
        break
      case 'reviewed':
        requestData.request.filters['reviewStatus'] = 'Reviewed'
        if (this.accessService.hasRole(['content_publisher'])) {
          requestData.request.filters['publisherIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        }
        requestData.request.filters['competency'] = false
        break
      case 'inreview':
        requestData.request.filters['reviewStatus'] = 'InReview'
        if (this.accessService.hasRole(['content_creator'])) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        } else if (this.accessService.hasRole(['content_reviewer'])) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['reviewerIDs'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        } else if (this.accessService.hasRole(['content_publisher'])) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['publisherIDs'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        }
        break
      case 'draft':
        // case 'unpublished':
        if (
          this.accessService.hasRole(['content_creator']) ||
          this.accessService.hasRole(['content_reviewer']) ||
          this.configService.userRoles!.has('public') ||
          this.accessService.hasRole(['content_publisher'])
        ) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        }
        break
      case 'courseRevision':
        // case 'unpublished':
        if (
          this.accessService.hasRole(['content_creator']) ||
          this.accessService.hasRole(['content_reviewer']) ||
          this.configService.userRoles!.has('public') ||
          this.accessService.hasRole(['content_publisher'])
        ) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        }
        break
      case 'selfCourseRevision':
        // case 'unpublished':
        if (
          this.accessService.hasRole(['content_creator']) ||
          this.accessService.hasRole(['content_reviewer']) ||
          this.configService.userRoles!.has('public') ||
          this.accessService.hasRole(['content_publisher'])
        ) {
          requestData.request.filters['competency'] = true
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        }
        break
      case 'unpublished':
        if (this.accessService.hasRole(['content_creator'])) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        } else if (this.accessService.hasRole(['content_reviewer'])) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['reviewerIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        } else if (this.accessService.hasRole(['content_publisher'])) {
          requestData.request.filters['competency'] = false
          requestData.request.filters['publisherIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        }
        break
      case 'selfRetiredCourse':
        if (this.accessService.hasRole(['content_creator'])) {
          requestData.request.filters['createdBy'] = this.configService.userProfile ? this.configService.userProfile.userId : ''
        }
        requestData.request.filters['competency'] = true
        break
      case 'selfToPublishedCourse':
        requestData.request.filters['reviewStatus'] = 'Reviewed'
        requestData.request.filters['status'] = 'Review'
        if (this.accessService.hasRole(['content_publisher'])) {
          requestData.request.filters['publisherIDs'] = this.configService.userProfile ? [this.configService.userProfile.userId] : []
        }
        break
    }

    const request = ++this.fetchSeq
    this.listLoading.set(loadMoreFlag ? 'more' : 'list')

    const observable =
      this.status === 'expiry' || this.newDesign
        ? this.myContSvc.fetchFromSearchV6(searchV6Data, this.isAdmin).pipe(
            map((v: any) => {
              return {
                result: {
                  response: v,
                },
              }
            }),
          )
        : this.myContSvc.fetchContent(requestData)
    observable.subscribe(
      data => {
        if (request !== this.fetchSeq) {
          // A newer request (another tab, filter or search) has started: this answer is stale.
          return
        }
        this.listLoading.set(null)
        if (changeFilter) {
          this.filterMenuItems = data && data.result && data.result.facets ? data.result.facets : this.filterMenuItems
          this.dataSource.data = this.filterMenuItems
        }
        console.log('1667', data.result.content)
        this.cardContent =
          loadMoreFlag && !this.queryFilter
            ? (this.cardContent || []).concat(data && data.result ? data.result.content : [])
            : data && data.result.content
              ? data.result.content
              : []
        this.loadCompetencyLists(this.cardContent)
        if (this.status === 'draft' || this.status === 'selfAssessmentDraft') {
          console.log('this.status = ', this.status)
          const filteredContent =
            data && data.result && data.result.content ? data.result.content.filter((item: any) => item.prevStatus !== 'Review') : []
          this.cardContent = filteredContent
        }

        console.log('this.cardContent', this.cardContent)

        this.totalContent = data && data.result ? data.result.count : 0
        this.count[this.status] = this.totalContent
        this.showLoadMore = this.pagination.offset * this.pagination.limit + this.pagination.limit < this.totalContent ? true : false
        this.fetchError = false
        // Force a CD pass now that all state is set (cardContent is a plain field).
        this.cdr.detectChanges()
      },
      () => {
        if (request !== this.fetchSeq) {
          return
        }
        this.fetchError = true
        this.cardContent = []
        this.showLoadMore = false
        this.listLoading.set(null)
        this.cdr.detectChanges()
      },
    )
  }

  /**
   * The open list holds self assessments ("Self Assessment" / "Live Self Assessment" tabs), not
   * courses. The search box and the create buttons follow it; createCourseBtn does not, because
   * several course statuses (For Review, Published, …) also set it to false.
   */
  get isSelfAssessmentView(): boolean {
    return /self assessment/i.test(this.currentTab || '')
  }

  /** What the open list holds, for the search box wording. */
  get itemNoun(): string {
    return this.isSelfAssessmentView ? 'self assessment' : 'course'
  }

  /**
   * The heading shown for the open list. currentStatus also drives which side
   * menu link is active, so its values stay as they are; this only maps the
   * spellings that differ from the side menu ("Draft", "Sent for review",
   * "Courses to Pubish") to the menu's own label.
   */
  get pageTitle(): string {
    const labels: Record<string, string> = {
      draft: 'Drafts',
      'sent for review': 'For Review',
      'courses to pubish': 'Courses to Publish',
      'courses to publish': 'Courses to Publish',
      'for revision': 'For Revision',
      'courses with certificate': 'Courses With Certificate',
      'courses without certificate': 'Courses Without Certificate',
    }
    const status = this.currentStatus || ''
    return labels[status.toLowerCase()] || status
  }

  /** The language picker shows the language's name, not its code. */
  get selectedLanguageName(): string {
    const match = (this.allLanguages || []).find((l: any) => l && l.value === this.searchLanguage)
    return match && match.name ? match.name : (this.searchLanguage || '').toUpperCase()
  }

  /** Drafts are where new items start, so only their empty state offers Create. */
  get isDraftStatus(): boolean {
    return this.status === 'draft' || this.status === 'selfAssessmentDraft'
  }

  clearSearch(): void {
    if (this.searchInputElem && this.searchInputElem.nativeElement) {
      this.searchInputElem.nativeElement.value = ''
    }
    this.queryFilter = ''
    this.fetchContent(false, false)
  }

  search() {
    if (this.searchInputElem.nativeElement) {
      this.queryFilter = this.searchInputElem.nativeElement.value.trim()
    }
    this.fetchContent(false, false)
  }

  filterApplyEvent(node: any) {
    this.pagination.offset = 0
    this.sideNavBarOpened = false
    const filterIndex = this.filters.findIndex(v => v.displayName === node.displayName)
    const filterMenuItemsIndex = this.filterMenuItems.findIndex((obj: any) => obj.content.some((val: any) => val.type === node.type))
    const ind = this.finalFilters.indexOf(this.filterMenuItems[filterMenuItemsIndex].type)
    if (filterIndex === -1 && node.checked) {
      this.filters.push(node)
      this.filterMenuItems[filterMenuItemsIndex].content.find((v: any) => v.displayName === node.displayName).checked = true

      if (ind === -1) {
        this.finalFilters.push({
          key: this.filterMenuItems[filterMenuItemsIndex].type,
          value: [node.type],
        })
      } else {
        this.finalFilters[ind].value.push(node.type)
      }
    } else {
      this.filterMenuItems[filterMenuItemsIndex].content.find((v: any) => v.displayName === node.displayName).checked = false
      this.filters.splice(filterIndex, 1)
      this.finalFilters.splice(ind, 1)
    }
    // Save filters to service for persistence across navigation
    this.filterStateService.setFilters(this.finalFilters)
    this.dataSource.data = this.filterMenuItems
    this.fetchContent(false, false)
  }

  deleteContent(request: NSContent.IContentMeta) {
    this.loadService.setLabel('Deleting')
    this.loadService.changeLoad.next(true)
    this.myContSvc
      // .deleteContent(request.identifier, request.contentType === 'Knowledge Board')
      .deleteOrUnpublishContent(request.identifier)
      .subscribe(
        () => {
          this.loadService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          console.log('1760')

          this.cardContent = (this.cardContent || []).filter(v => v.identifier !== request.identifier)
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
          this.loadService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.CONTENT_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      )
  }

  restoreContent(request: NSContent.IContentMeta) {
    this.loadService.setLabel('Restoring the content')
    this.loadService.changeLoad.next(true)
    this.myContSvc.restoreContent(request.identifier).subscribe(
      () => {
        this.loadService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SUCCESS,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
        console.log('1797')

        this.cardContent = (this.cardContent || []).filter(v => v.identifier !== request.identifier)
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
        this.loadService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.CONTENT_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      },
    )
  }

  createContent(request: NSContent.IContentMeta) {
    this.loadService.setLabel('Creating the copy in another language')
    this.loadService.changeLoad.next(true)
    this.myContSvc.createInAnotherLanguage(request.identifier, request.locale).subscribe(
      (id: string) => {
        this.loadService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.CONTENT_CREATE_SUCCESS,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
        this.router.navigateByUrl(`/author/editor/${id}`)
      },
      error => {
        if (error.status === 409) {
          this.dialog.open(ErrorParserComponent, {
            width: '750px',
            height: '450px',
            data: {
              errorFromBackendData: error.error,
            },
          })
        }
        this.loadService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.CONTENT_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      },
    )
  }

  clearAllFilters() {
    this.finalFilters = []
    this.searchInputElem.nativeElement.value = ''
    this.queryFilter = ''
    this.filterMenuItems.map((val: any) => val.content.map((v: any) => (v.checked = false)))
    this.dataSource.data = this.filterMenuItems
    this.filters = []
    // Clear filters from service
    this.filterStateService.clearFilters()
    this.fetchContent(false)
  }

  loadMore() {
    this.pagination.offset += 1
    this.fetchContent(true, false)
  }

  confirmAction(content: any) {
    let message = ''
    if (content.type === 'delete') {
      message = 'delete'
    } else if (content.type === 'restoreDeleted') {
      message = 'restoreDeleted'
    } else if (content.type === 'unpublish') {
      message = 'unpublish'
    } else if (content.type === 'moveToDraft' || content.type === 'moveToInReview') {
      if (content.data.mimeType.indexOf('collection') >= 0) {
        message = 'retrieveParent'
      } else {
        message = 'retrieveChild'
      }
    } else {
      this.forwardBackward(content)
      return
    }
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      height: '200px',
      data: message,
    })

    dialogRef.afterClosed().subscribe((confirm: any) => {
      if (confirm) {
        if (content.type === 'delete') {
          this.deleteContent(content.data)
        } else if (content.type === 'restoreDeleted') {
          this.restoreContent(content.data)
        } else if (content.type === 'unpublish' || (content.type === 'moveToDraft' && content.data.status === 'Unpublished')) {
          this.unPublishOrDraft(content.data)
        } else {
          this.forwardBackward(content)
        }
      }
    })
  }

  unPublishOrDraft(request: NSContent.IContentMeta) {
    this.loadService.setLabel('Updating the status')
    this.loadService.changeLoad.next(true)
    // this.myContSvc.upPublishOrDraft(request.identifier, request.status !== 'Unpublished').subscribe(
    this.myContSvc.upPublishOrDraft(request.identifier).subscribe(
      () => {
        this.loadService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.SUCCESS,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
        console.log('1926')

        this.cardContent = (this.cardContent || []).filter(v => v.identifier !== request.identifier)
      },
      error => {
        if (error.status === 409) {
          this.dialog.open(ErrorParserComponent, {
            width: '750px',
            height: '450px',
            data: {
              errorFromBackendData: error.error,
            },
          })
        }
        this.loadService.changeLoad.next(false)
        this.snackBar.openFromComponent(NotificationComponent, {
          data: {
            type: Notify.CONTENT_FAIL,
          },
          duration: NOTIFICATION_TIME * 1000,
        })
      },
    )
  }

  forwardBackward(content: any) {
    const dialogRef = this.dialog.open(CommentsDialogComponent, {
      width: '750px',
      height: '450px',
      data: { ...content.data, status: 'Draft' },
    })

    dialogRef.afterClosed().subscribe((commentsForm: FormGroup) => {
      if (commentsForm) {
        this.finalCall(commentsForm, content)
      }
    })
  }

  finalCall(commentsForm: FormGroup, content: any) {
    if (commentsForm) {
      let operationValue: any
      switch (content.type) {
        case 'moveToDraft':
          operationValue = 0
          break
        case 'moveToInReview':
          operationValue = -1
          break
      }
      const body: NSApiRequest.IForwardBackwardActionGeneral = {
        comment: commentsForm.controls.comments.value,
        operation: operationValue,
      }
      this.loadService.setLabel('Updating the status')
      this.loadService.changeLoad.next(true)
      this.myContSvc.forwardBackward(body, content.data.identifier, content.data.status).subscribe(
        () => {
          this.loadService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.SUCCESS,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
          console.log('1989')

          this.cardContent = (this.cardContent || []).filter(v => v.identifier !== content.data.identifier)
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
          this.loadService.changeLoad.next(false)
          this.snackBar.openFromComponent(NotificationComponent, {
            data: {
              type: Notify.CONTENT_FAIL,
            },
            duration: NOTIFICATION_TIME * 1000,
          })
        },
      )
    }
  }

  action(event: { data: NSContent.IContentMeta; type: string }) {
    switch (event.type) {
      case 'create':
        this.createContent(event.data)
        break

      case 'review':
      case 'publish':
      case 'edit':
        this.router.navigateByUrl(`/author/editor/${event.data.identifier}`)
        break
      case 'remove':
        console.log('2030')

        this.cardContent = (this.cardContent || []).filter(v => v.identifier !== event.data.identifier)
        break
      case 'moveToInReview':
      case 'moveToDraft':
      case 'delete':
        this.confirmAction(event)
        break
      case 'unpublish':
      case 'restoreDeleted':
        this.confirmAction(event)
        break
      case 'expiryExtend':
        this.actionOnExpiry(event.data)
    }
  }

  actionOnExpiry(content: NSContent.IContentMeta) {
    const dialogRef = this.dialog.open(AuthExpiryDateConfirmComponent, {
      width: '750px',
      height: '300px',
      data: content,
    })

    dialogRef.afterClosed().subscribe((userAction?: { isExtend: boolean; expiryDate?: string }) => {
      if (userAction) {
        console.log('2059')

        this.cardContent = (this.cardContent || []).filter(v => v.identifier !== content.identifier)
      }
    })
  }

  setCurrentLanguage(lang: string) {
    this.searchLanguage = lang
    // Save language to service for persistence across navigation
    this.filterStateService.setLanguage(lang)
    this.fetchContent(false)
  }

  setCurrentSourceName(sourceName: string) {
    this.selectedSourceName = sourceName
    // Save source name to service for persistence across navigation
    this.filterStateService.setSourceName(sourceName)
    this.fetchContent(false)
  }

  /**
   * Reads the AI Studio roles once, into the two fields the rest of the screen
   * uses.
   *
   * A method rather than an initialiser so it can be called before the
   * queryParams subscription, which is the only caller whose timing matters.
   */
  private initAiStudioAccess() {
    const hasRole = (roles: string[]) => this.accessService.hasRole(roles)
    this.hasAiStudioRole = hasAnyAIStudioRole(hasRole)
    this.aiStudioFeatures = aiStudioFeaturesFor(hasRole)
  }

  /**
   * Whether a `?status=` value opens an AI Studio pane rather than a course
   * list. 'AIHub' is still accepted for links made before the rename.
   */
  private isAiStudioStatus(status: string): boolean {
    // Nothing opens an AI Studio pane for someone with no AI Studio role: the
    // status falls through to the course list instead of rendering a pane with
    // no feature in it, which is what a bare 'AIHub' link used to do.
    if (!this.aiStudioFeatures.length) {
      return false
    }
    // The whole catalogue, not the allowed list: a link to a feature this user
    // may not open is still a link INTO AI Studio, and has to be recognised as
    // one so it lands on the pane rather than falling through. Which feature it
    // opens is allowedAiStudioFeature's decision.
    return status === 'AIHub' || AI_STUDIO_FEATURES.some(f => f.id === status)
  }

  /**
   * The feature to actually open for a `?status=` value.
   *
   * 'AIHub', an empty value, an unknown id and a feature this user's roles do
   * not cover all resolve the same way — to the first feature they may open.
   * Silently landing somewhere usable is the same choice the route guard makes,
   * and for the same reason: these are stale links and shared URLs, not attacks,
   * and the service checks the caller regardless.
   */
  private allowedAiStudioFeature(status: string): string {
    const fallback = this.aiStudioFeatures.length ? this.aiStudioFeatures[0].id : ''
    if (!status || status === 'AIHub') {
      return fallback
    }
    return this.aiStudioFeatures.some(f => f.id === status) ? status : fallback
  }

  /**
   * Opens one AI Studio feature.
   *
   * The id goes into the URL as `status`, which is how the rest of this screen
   * already remembers what is on show — so a reload or a shared link lands back
   * on the same feature.
   */
  onClickAiStudioFeature(featureId: string) {
    this.aiStudioFeature = featureId
    this.isAiStudio = true
    this.isAiStudioExpanded = true
    this.setAiStudioHeading(featureId)
    this.activeLink = 'AI STUDIO'
    this.router.navigate(['/author/my-content'], { queryParams: { status: featureId } })
  }

  /**
   * Puts the open feature in the page heading — "AI-HUB : Content Studio".
   *
   * currentStatus has to be set on EVERY path into AI Hub, not just some: the
   * heading is one shared pair of fields for the whole screen, so a path that
   * leaves currentStatus alone keeps whatever the last tab put there. That is
   * the bug this fixes — opening a feature from Published read
   * "AI STUDIO : Published".
   *
   * The label is read from aiStudioFeatures rather than written out again, so the
   * heading cannot drift from the menu and a new feature needs no change here.
   */
  private setAiStudioHeading(featureId: string) {
    // Read from the catalogue rather than the allowed list, so the heading is
    // right for whatever is on screen even if the two ever disagree.
    const feature = AI_STUDIO_FEATURES.find(f => f.id === featureId)
    this.currentTab = 'AI STUDIO'
    this.currentStatus = feature ? feature.label : ''
  }

  canShow(role: string): boolean {
    switch (role) {
      case 'review':
        //return this.accessService.hasRole(REVIEW_ROLE)
        return this.configService.userRoles!.has('content_reviewer')
      case 'publish':
        //return this.accessService.hasRole(PUBLISH_ROLE)
        return this.configService.userRoles!.has('content_publisher')
      case 'author':
        // return this.accessService.hasRole(CREATE_ROLE) || this.accessService.hasRole(REVIEW_ROLE)
        //   || this.accessService.hasRole(PUBLISH_ROLE)
        return (
          this.configService.userRoles!.has('content_reviewer') ||
          this.configService.userRoles!.has('content_creator') ||
          this.configService.userRoles!.has('content_publisher')
        )
      case 'author_create':
        //return this.accessService.hasRole(CREATE_ROLE)
        return this.configService.userRoles!.has('content_creator')
      case 'external_content_reviewer':
        //return this.accessService.hasRole(CREATE_ROLE)
        return this.configService.userRoles!.has('external_content_reviewer_live')
      default:
        return false
    }
  }
  createCourse(course: any) {
    if (course == 'selfAssessment') {
      this.router.navigate(['/author/create'], { queryParams: { status: 'selfAssessment' } })
      // localStorage.removeItem('course')
      // localStorage.setItem('course', 'selfAssessment')
    } else {
      this.router.navigate(['/author/create'], { queryParams: { status: 'courseWithLevel' } })
      // localStorage.removeItem('course')
      // localStorage.setItem('course', 'courseWithLevel')
    }
  }
}
