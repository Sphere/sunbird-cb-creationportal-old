import {
  Component,
  OnDestroy,
  OnInit,
  AfterViewChecked,
  HostListener,
  ElementRef,
  ViewChild,
  ChangeDetectorRef,
  signal,
} from '@angular/core'

import { ActivatedRoute, Data } from '@angular/router'

import { NsContent, WidgetContentService, ContentProgressService } from '@ws-widget/collection'

import { NsWidgetResolver } from '@ws-widget/resolver'

import { ConfigurationsService, LoggerService, NsPage, isActivationKey, SafeContentService } from '@ws-widget/utils'

import { Subscription, Observable } from 'rxjs'

import { share } from 'rxjs/operators'

import { NsAppToc } from '../../models/app-toc.model'

import { AppTocService } from '../../services/app-toc.service'

import { SafeHtml, DomSanitizer } from '@angular/platform-browser'

import { AccessControlService } from '@ws/author/src/public-api'

import { Location } from '@angular/common'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'
import { competencyLanguage } from '@ws/author/src/lib/utils/competency-info'

export enum ErrorType {
  internalServer = 'internalServer',
  serviceUnavailable = 'serviceUnavailable',
  somethingWrong = 'somethingWrong',
}
@Component({
  standalone: false,
  selector: 'ws-app-app-toc-home',
  templateUrl: './app-toc-home.component.html',
  styleUrls: ['./app-toc-home.component.scss'],
})
export class AppTocHomeComponent implements OnInit, OnDestroy, AfterViewChecked {
  /** Enter/Space keyboard equivalent for (click) handlers. */
  readonly isActivationKey = isActivationKey

  banners: NsAppToc.ITocBanner | null = null
  content: any | null = null
  /** A self assessment root (competency: true); anything else is a course. */
  get isSelfAssessment(): boolean {
    return this.content?.competency === true
  }
  hasPublishAccess: any = false
  errorCode: NsAppToc.EWsTocErrorCode | null = null
  resumeData: NsContent.IContinueLearningData | null = null
  routeSubscription: Subscription | null = null
  pageNavbar: Partial<NsPage.INavBackground> = this.configSvc.pageNavBar
  isCohortsRestricted = false
  sticky = false
  isInIframe = false
  forPreview = window.location.href.includes('/author/')
  errorWidgetData: NsWidgetResolver.IRenderConfigWithTypedData<any> = {
    widgetType: 'errorResolver',
    widgetSubType: 'errorResolver',
    widgetData: {
      errorType: 'internalServer',
    },
  }
  proficiencyList: any
  isAuthor = false
  authorBtnWidget: NsPage.INavLink = {
    actionBtnId: 'feature_authoring',
    config: {
      type: 'mat-button',
    },
  }
  optmisticPercentage: number = 0
  // Define roles array
  roles: string[] = ['reviewer', 'publisher', 'creator']
  // Filter comments for each role
  filteredComments: { [key: string]: any } = {}
  tocConfig: any = null
  contentTypes = NsContent.EContentTypes
  askAuthorEnabled = true
  trainingLHubEnabled = false
  trainingLHubCount$?: Observable<number>
  body: SafeHtml | null = null
  viewMoreRelatedTopics = false
  hasTocStructure = false
  tocStructure: NsAppToc.ITocStructure | null = null
  contentParents: { [key: string]: NsAppToc.IContentParentResponse[] } = {}
  objKeys = Object.keys
  fragment!: string
  activeFragment = this.route.fragment.pipe(share())
  currentFragment = 'overview'
  showScroll!: boolean
  showScrollHeight = 300
  hideScrollHeight = 10
  elementPosition: any
  changeText: string = 'home'
  commentsList: any
  /**
   * The comments / activity log, as their panel shows it: shimmer rows while they load, a
   * retry when they fail. They used to load with nothing on screen and fail silently.
   */
  readonly commentsState = signal<'loading' | 'error' | 'ready'>('ready')
  @ViewChild('stickyMenu', { static: true }) menuElement!: ElementRef
  @HostListener('window:scroll', ['$event'])
  isLoading: boolean = false
  isReviewer: boolean = false
  isPublisher: boolean = false
  isCreator: boolean = false
  handleScroll() {
    const windowScroll = window.pageYOffset
    if (windowScroll >= this.elementPosition - 100) {
      this.sticky = true
    } else {
      this.sticky = false
    }
  }

  constructor(
    private route: ActivatedRoute,
    private contentSvc: WidgetContentService,
    private tocSvc: AppTocService,
    private loggerSvc: LoggerService,
    private configSvc: ConfigurationsService,
    private domSanitizer: DomSanitizer,
    private authAccessControlSvc: AccessControlService,
    private location: Location,
    private progressSvc: ContentProgressService,
    private cdr: ChangeDetectorRef,
    private editorService: EditorService,
  ) {
    // Initialize filteredComments for each role as an empty array
    this.roles.forEach(role => {
      this.filteredComments[role] = []
    })
    this.isCreator = this.authAccessControlSvc.hasRole(['content_creator'])

    this.isReviewer = this.authAccessControlSvc.hasRole(['content_reviewer'])
    this.isPublisher = this.authAccessControlSvc.hasRole(['content_publisher'])
    if (this.isCreator) {
      this.roles = ['reviewer', 'publisher']
    } else if (this.isReviewer) {
      this.roles = ['creator', 'publisher']
    } else if (this.isPublisher) {
      this.roles = ['creator', 'reviewer']
    }
    this.tocSvc.currentMessage.subscribe(async (data: any) => {
      console.log('yes here', data)
      if (data === 'comments') {
        this.changeText = 'comments'
        this.loadComments()
      } else if (data === 'preview') {
        const lang = competencyLanguage((this.content as any)?.lang) || 'en'
        // Enriches the competency dialog with codes and level names. It is optional
        // -- the dialog falls back to what the content stores -- but the failure path
        // was unhandled, which left the list undefined with nothing said about it.
        this.editorService.getAllEntities(lang).subscribe(
          (res: any) => {
            this.proficiencyList = res?.result?.entity || []
          },
          () => {
            this.proficiencyList = []
          },
        )
        this.changeText = 'preview'
        this.cdr.detectChanges()
      } else if (data === 'history') {
        this.changeText = 'history'
        this.loadComments()
      } else if (data === 'backFromPreview') {
        this.changeText = 'backFromPreview'
      }
      this.isLoading = false
    })
  }

  /** Load the comments, which both the comments panel and the activity log show. */
  loadComments(): void {
    if (!this.content) {
      return
    }
    this.commentsState.set('loading')
    this.progressSvc.getComments(this.content.identifier).subscribe({
      next: (res: any) => {
        this.commentsList = Array.isArray(res) ? res : []
        this.roles.forEach(role => {
          this.filteredComments[role] = this.commentsList.filter((comment: { role: string }) => comment.role === role)
        })
        this.commentsState.set('ready')
        this.cdr.detectChanges()
      },
      error: () => {
        this.commentsState.set('error')
        this.cdr.detectChanges()
      },
    })
  }

  /** The comments panel has something to show (the creation entry is not a comment). */
  get hasRoleComments(): boolean {
    return this.roles.some(role =>
      (this.filteredComments[role] || []).some((comment: { currentStatus?: string }) => comment.currentStatus !== 'course-created'),
    )
  }

  ngOnInit() {
    // this.route.fragment.subscribe(fragment => { this.fragment = fragment })
    this.location.subscribe((event: any) => {
      console.log(event)
      if (event) {
        window.location.assign(`${location.origin}/${event.url}`)
      }
    })
    try {
      this.isInIframe = window.self !== window.top
    } catch (_ex) {
      this.isInIframe = false
    }
    if (this.route) {
      this.routeSubscription = this.route.data.subscribe((data: Data) => {
        // CHecking for JSON DATA
        if (this.checkJson(data.content.data && data.content.data.creatorContacts)) {
          data.content.data.creatorContacts = JSON.parse(data.content.data.creatorContacts)
        }

        if (this.checkJson(data.content.data && data.content.data.creatorDetails)) {
          data.content.data.creatorDetails = JSON.parse(data.content.data.creatorDetails)
        }

        if (this.checkJson(data.content.data && data.content.data.reviewer)) {
          data.content.data.reviewer = JSON.parse(data.content.data.reviewer)
        }

        if (this.checkJson(data.content.data && data.content.data.publisherDetails)) {
          data.content.data.publisherDetails = JSON.parse(data.content.data.publisherDetails)
        }

        this.banners = data.pageData.data.banners
        this.tocSvc.subtitleOnBanners = data.pageData.data.subtitleOnBanners || false
        this.tocSvc.showDescription = data.pageData.data.showDescription || false
        this.tocConfig = data.pageData.data
        this.initData(data)
      })
    }
    this.currentFragment = 'overview'
    this.route.fragment.subscribe((fragment: string | null) => {
      this.currentFragment = fragment || 'overview'
    })
  }

  toggleComments(item: any) {
    item.readComments = !item.readComments
  }

  showMenuItem(menuType: string) {
    let returnValue = false
    switch (menuType) {
      case 'edit':
      case 'delete':
        if (this.content.status === 'Draft' || this.content.status === 'Live') {
          returnValue = this.authAccessControlSvc.hasAccess(this.content)
        }
        if (this.content.authoringDisabled && menuType === 'edit') {
          returnValue = false
        }
        break
      case 'moveToDraft':
        if (
          this.content.status === 'InReview' ||
          this.content.status === 'Unpublished' ||
          this.content.status === 'Reviewed' ||
          this.content.status === 'QualityReview' ||
          this.content.status === 'Draft'
        ) {
          returnValue = this.authAccessControlSvc.hasAccess({ ...this.content, status: 'Draft' })
        }
        break
      case 'moveToInReview':
        if (this.content.status === 'Reviewed' || this.content.status === 'QualityReview') {
          returnValue = this.authAccessControlSvc.hasAccess({ ...this.content, status: 'InReview' })
        }
        break
      case 'publish':
        // if (this.content.status === 'Reviewed') {
        if (this.content.reviewStatus === 'Reviewed' && this.content.status === 'Review') {
          returnValue = this.authAccessControlSvc.hasAccess(this.content)
        }
        break
      case 'unpublish':
        if (this.content.status === 'Live') {
          returnValue = this.authAccessControlSvc.hasAccess(this.content)
        }
        break
      case 'review':
        // if (this.content.status === 'Review' || this.content.status === 'QualityReview') {
        if (this.content.reviewStatus === 'InReview' && this.content.status === 'Review') {
          returnValue = this.authAccessControlSvc.hasAccess(this.content)
        }
        break
      case 'preview':
        // if (this.content.status === 'Review' || this.content.status === 'QualityReview') {
        if (
          (this.content.reviewStatus === 'InReview' && this.content.status === 'Review') ||
          (this.content.reviewStatus === 'Reviewed' && this.content.status === 'Review')
        ) {
          returnValue = this.authAccessControlSvc.hasAccess(this.content)
        }
        break
      case 'lang':
        returnValue = this.authAccessControlSvc.hasAccess({ ...this.content, status: 'Draft' })
        break
    }
    return returnValue
  }
  showTocBanner(): void {
    // Set changeText to a value other than 'comments', 'history', or 'preview'
    // so that ws-app-toc-banner is visible.
    // For example, an empty string will work if ws-app-toc-banner is shown when changeText !== 'preview'
    this.changeText = ''
  }
  redirect(url: string) {
    window.location.assign(`${location.origin}${url}`)
  }

  // ngAfterViewInit() {
  //   this.elementPosition = this.menuElement.nativeElement.parentElement.offsetTop
  // }
  ngOnDestroy() {
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe()
    }
  }

  ngAfterViewChecked(): void {
    try {
      if (this.fragment) {
        // tslint:disable-next-line: no-non-null-assertion
        document!.querySelector(`#${this.fragment}`)!.scrollTo({
          top: 80,
          behavior: 'smooth',
        })
      }
    } catch (e) {}
  }

  checkJson(str: any) {
    try {
      JSON.parse(str)
    } catch (e) {
      return false
    }
    return true
  }

  private initData(data: Data) {
    const initData = this.tocSvc.initData(data)
    this.content = initData.content
    this.hasPublishAccess = this.showMenuItem('publish')
    this.errorCode = initData.errorCode
    switch (this.errorCode) {
      case NsAppToc.EWsTocErrorCode.API_FAILURE: {
        this.errorWidgetData.widgetData.errorType = ErrorType.internalServer
        break
      }
      case NsAppToc.EWsTocErrorCode.INVALID_DATA: {
        this.errorWidgetData.widgetData.errorType = ErrorType.internalServer
        break
      }
      case NsAppToc.EWsTocErrorCode.NO_DATA: {
        this.errorWidgetData.widgetData.errorType = ErrorType.internalServer
        break
      }
      default: {
        this.errorWidgetData.widgetData.errorType = ErrorType.somethingWrong
        break
      }
    }
    if (this.content && this.content.identifier && !this.forPreview) {
      this.getContinueLearningData(this.content.identifier)
    }
    this.body = SafeContentService.trustedHtml(
      this.domSanitizer,
      this.content && this.content.body
        ? this.forPreview
          ? this.authAccessControlSvc.proxyToAuthoringUrl(this.content.body)
          : this.content.body
        : '',
    )
    this.contentParents = {}
  }

  private getContinueLearningData(contentId: string) {
    this.resumeData = null
    this.contentSvc.fetchContentHistory(contentId).subscribe(
      data => {
        this.resumeData = data
      },
      (error: any) => {
        this.loggerSvc.error('CONTENT HISTORY FETCH ERROR >', error)
      },
    )
  }

  // @HostListener('window:scroll', [])
  // onWindowScroll() {
  //   if ((window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop) > this.showScrollHeight) {
  //     this.showScroll = true
  //   } else if (this.showScroll && (window.pageYOffset || document.documentElement.scrollTop
  //     || document.body.scrollTop) < this.hideScrollHeight) {
  //     this.showScroll = false
  //   }
  // }

  scrollToTop() {
    ;(function smoothscroll() {
      const currentScroll = document.documentElement.scrollTop || document.body.scrollTop
      if (currentScroll > 0) {
        // window.requestAnimationFrame(smoothscroll)
        // window.scrollTo(0, currentScroll - (currentScroll / 5))
        window.scrollTo({
          top: 0,
          behavior: 'smooth',
        })
      }
    })()
  }
}
