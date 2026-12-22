import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, OnInit } from '@angular/core'

import { MatDialog } from '@angular/material/dialog'
import { DomSanitizer, SafeStyle } from '@angular/platform-browser'

import { ActivatedRoute, Event, NavigationEnd, Router } from '@angular/router'

import { ContentProgressService, NsContent, NsGoal, NsPlaylist, viewerRouteGenerator, WidgetContentService } from '@ws-widget/collection'

import { ConfigurationsService, TFetchStatus, ResourceDownloadService, isActivationKey } from '@ws-widget/utils'

import { UtilityService } from '@ws-widget/utils/src/lib/services/utility.service'

import { AccessControlService } from '@ws/author'

import { Subscription } from 'rxjs'

import { NsAppToc, NsCohorts } from '../../models/app-toc.model'

import { AppTocService } from '../../services/app-toc.service'

import { AppTocDialogIntroVideoComponent } from '../app-toc-dialog-intro-video/app-toc-dialog-intro-video.component'

import { MobileAppsService } from 'src/app/services/mobile-apps.service'

@Component({
  standalone: false,
  selector: 'ws-app-toc-banner',
  templateUrl: './app-toc-banner.component.html',
  styleUrls: ['./app-toc-banner.component.scss'],
  providers: [AccessControlService],
})
export class AppTocBannerComponent implements OnInit, OnChanges, OnDestroy {
  /** Enter/Space keyboard equivalent for (click) handlers. */
  readonly isActivationKey = isActivationKey

  @Input() banners: NsAppToc.ITocBanner | null = null
  @Input() content: NsContent.IContent | null = null
  /** A self assessment root (competency: true) is labelled as one, not as a course. */
  get isSelfAssessment(): boolean {
    return (this.content as { competency?: unknown } | null)?.competency === true
  }
  @Input() resumeData: NsContent.IContinueLearningData | null = null
  @Input() forPreview = false
  contentProgress = 0
  bannerUrl: string | null = null
  routePath = 'overview'
  validPaths = new Set(['overview', 'contents'])
  routerParamSubscription: Subscription | null = null
  routeSubscription: Subscription | null = null
  routeDataSubscription: Subscription | null = null
  firstResourceLink: { url: string; queryParams: { [key: string]: any } } | null = null
  resumeDataLink: { url: string; queryParams: { [key: string]: any } } | null = null
  isAssessVisible = false
  isPracticeVisible = false
  editButton = false
  reviewButton = false
  btnPlaylistConfig: NsPlaylist.IBtnPlaylist | null = null
  btnGoalsConfig: NsGoal.IBtnGoal | null = null
  isRegistrationSupported = false
  checkRegistrationSources: Set<string> = new Set(['SkillSoft Digitalization', 'SkillSoft Leadership', 'Pluralsight'])
  roles: string[] = ['reviewer', 'publisher', 'creator']
  isUserRegistered = false
  actionBtnStatus = 'wait'
  showIntranetMessage = false
  showTakeAssessment: NsAppToc.IPostAssessment | null = null
  externalContentFetchStatus: TFetchStatus = 'done'
  registerForExternal = false
  isGoalsEnabled = false
  contextId?: string
  contextPath?: string
  tocConfig: any = null
  defaultSLogo = ''
  cohortResults: {
    [key: string]: { hasError: boolean; contents: NsCohorts.ICohortsContent[]; count: Number }
  } = {}
  cohortTypesEnum = NsCohorts.ECohortTypes
  isReviewer: boolean = false
  isDownloadingResources = false
  isCreator: boolean = false
  isPublisher: boolean = false
  allowExternalContentReviewer: boolean = false
  commentsList: any
  historyList: any
  constructor(
    private sanitizer: DomSanitizer,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private tocSvc: AppTocService,
    private configSvc: ConfigurationsService,
    private progressSvc: ContentProgressService,
    private contentSvc: WidgetContentService,
    private utilitySvc: UtilityService,
    private mobileAppsSvc: MobileAppsService,
    private authAccessService: AccessControlService,
    private cdr: ChangeDetectorRef,
    public resourceDownloadSvc: ResourceDownloadService,
  ) {}

  ngOnInit() {
    if (this.authAccessService.hasRole(['content_reviewer'])) {
      this.isReviewer = true
    } else {
      this.isReviewer = false
    }
    if (this.authAccessService.hasRole(['content_creator'])) {
      this.isCreator = true
    }
    this.allowExternalContentReviewer = this.authAccessService.hasRole(['external_content_reviewer_live'])

    this.routeDataSubscription = this.route.data.subscribe(data => {
      this.tocConfig = data.pageData.data
      if (this.content && this.isPostAssessment) {
        this.tocSvc.fetchPostAssessmentStatus(this.content.identifier).subscribe(res => {
          const assessmentData = res.result
          for (const o of assessmentData) {
            if (o.contentId === (this.content && this.content.identifier)) {
              this.showTakeAssessment = o
              break
            }
          }
        })
      }
    })

    if (this.content) {
      this.progressSvc.getComments(this.content.identifier).subscribe(res => {
        this.historyList = res
        this.isCreator = this.authAccessService.hasRole(['content_creator'])
        this.isReviewer = this.authAccessService.hasRole(['content_reviewer'])
        this.isPublisher = this.authAccessService.hasRole(['content_publisher'])
        if (this.isCreator) {
          this.roles = ['reviewer', 'publisher']
        } else if (this.isReviewer) {
          this.roles = ['creator', 'publisher']
        } else if (this.isPublisher) {
          this.roles = ['creator', 'reviewer']
        }
        const filteredComments = res.filter((comment: { role: string }) => this.roles.includes(comment.role))
        this.commentsList = filteredComments.filter((item: any) => item.currentStatus !== 'course-created')
        this.cdr.detectChanges()
      })
    }

    const instanceConfig = this.configSvc.instanceConfig
    if (instanceConfig) {
      this.defaultSLogo = instanceConfig.logos.defaultSourceLogo
    }
    if (this.configSvc.restrictedFeatures) {
      this.isGoalsEnabled = !this.configSvc.restrictedFeatures.has('goals')
    }
    this.routeSubscription = this.route.queryParamMap.subscribe(qParamsMap => {
      const contextId = qParamsMap.get('contextId')
      const contextPath = qParamsMap.get('contextPath')
      if (contextId && contextPath) {
        this.contextId = contextId
        this.contextPath = contextPath
      }
    })
    if (this.configSvc.restrictedFeatures) {
      this.isRegistrationSupported = this.configSvc.restrictedFeatures.has('registrationExternal')
      this.showIntranetMessage = !this.configSvc.restrictedFeatures.has('showIntranetMessageDesktop')
    }

    if (this.authAccessService.hasAccess(this.content as any) && !this.isInIFrame) {
      const status: string = (this.content as any).status
      if (!this.forPreview) {
        this.editButton = true
      } else if (['Draft', 'Live'].includes(status)) {
        this.editButton = true
      } else if (['InReview', 'Reviewed', 'QualityReview'].includes(status)) {
        this.reviewButton = true
      }
    }
    this.checkRegistrationStatus()
    this.routerParamSubscription = this.router.events.subscribe((routerEvent: Event) => {
      if (routerEvent instanceof NavigationEnd) {
        this.assignPathAndUpdateBanner(routerEvent.url)
      }
    })

    if (this.configSvc.restrictedFeatures) {
      this.isGoalsEnabled = !this.configSvc.restrictedFeatures.has('goals')
    }

    if (this.content) {
      this.btnPlaylistConfig = {
        contentId: this.content.identifier,
        contentName: this.content.name,
        contentType: this.content.contentType,
        mode: 'dialog',
      }
      // this.btnGoalsConfig = {
      //   contentId: this.content.identifier,
      //   contentName: this.content.name,
      //   contentType: this.content.contentType,
      // }
    }
  }

  get showIntranetMsg() {
    if (this.isMobile) {
      return true
    }
    return this.showIntranetMessage
  }

  get showStart() {
    return this.tocSvc.showStartButton(this.content)
  }

  get isPostAssessment(): boolean {
    if (!(this.tocConfig && this.tocConfig.postAssessment)) {
      return false
    }
    if (this.content) {
      return this.content.contentType === NsContent.EContentTypes.COURSE && this.content.learningMode === 'Instructor-Led'
    }
    return false
  }

  get isMobile(): boolean {
    return this.utilitySvc.isMobile
  }

  get showSubtitleOnBanner() {
    return this.tocSvc.subtitleOnBanners
  }

  ngOnChanges() {
    this.assignPathAndUpdateBanner(this.router.url)
    if (this.content) {
      // this.content.status = 'Deleted'
      this.fetchExternalContentAccess()
      this.modifySensibleContentRating()
      this.assignPathAndUpdateBanner(this.router.url)
      this.getLearningUrls()
    }
    if (this.resumeData && this.content) {
      this.resumeDataLink = viewerRouteGenerator(
        this.resumeData.identifier,
        this.resumeData.mimeType,
        this.isResource ? undefined : this.content.identifier,
        this.isResource ? undefined : this.content.contentType,
        this.forPreview,
      )
    }
  }

  get showInstructorLedMsg() {
    return (
      this.showActionButtons &&
      this.content &&
      this.content.learningMode === 'Instructor-Led' &&
      !this.content.children.length &&
      !this.content.artifactUrl
    )
  }

  get isHeaderHidden() {
    return this.isResource && this.content && !this.content.artifactUrl.length
  }

  // get showStart() {
  //   return this.content && this.content.resourceType !== 'Certification'
  // }

  get showActionButtons() {
    return this.actionBtnStatus !== 'wait' && this.content && this.content.status !== 'Deleted' && this.content.status !== 'Expired'
  }

  get showButtonContainer() {
    return (
      this.actionBtnStatus === 'grant' &&
      !(this.isMobile && this.content && this.content.isInIntranet) &&
      !(this.content && this.content.contentType === 'Course' && this.content.children.length === 0 && !this.content.artifactUrl) &&
      !(this.content && this.content.contentType === 'Resource' && !this.content.artifactUrl)
    )
  }

  get isResource() {
    if (this.content) {
      const isResource =
        this.content.contentType === NsContent.EContentTypes.KNOWLEDGE_ARTIFACT ||
        this.content.contentType === NsContent.EContentTypes.RESOURCE ||
        !this.content.children.length
      if (isResource) {
        this.mobileAppsSvc.sendViewerData(this.content)
      }
      return isResource
    }
    return false
  }
  ngOnDestroy() {
    if (this.routerParamSubscription) {
      this.routerParamSubscription.unsubscribe()
    }
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe()
    }
    if (this.routeDataSubscription) {
      this.routeDataSubscription.unsubscribe()
    }
  }
  private modifySensibleContentRating() {
    if (this.content && this.content.averageRating && typeof this.content.averageRating !== 'number') {
      this.content.averageRating = (this.content.averageRating as any)[this.configSvc.rootOrg || '']
    }
    if (this.content && this.content.totalRating && typeof this.content.totalRating !== 'number') {
      this.content.totalRating = (this.content.totalRating as any)[this.configSvc.rootOrg || '']
    }
  }
  private getLearningUrls() {
    if (this.content) {
      if (!this.forPreview) {
        this.progressSvc.getProgressFor(this.content.identifier).subscribe(data => {
          this.contentProgress = data
        })
      }
      // this.progressSvc.fetchProgressHashContentsId({
      //   "contentIds": [
      //     "lex_29959473947367270000",
      //     "lex_5501638797018560000"
      //   ]
      // }
      // ).subscribe(data => {
      //   console.log("DATA: ", data)
      // })
      this.isPracticeVisible = Boolean(this.tocSvc.filterToc(this.content, NsContent.EFilterCategory.PRACTICE))
      this.isAssessVisible = Boolean(this.tocSvc.filterToc(this.content, NsContent.EFilterCategory.ASSESS))
      const firstPlayableContent = this.contentSvc.getFirstChildInHierarchy(this.content)
      this.firstResourceLink = viewerRouteGenerator(
        firstPlayableContent.identifier,
        firstPlayableContent.mimeType,
        this.isResource ? undefined : this.content.identifier,
        this.isResource ? undefined : this.content.contentType,
        this.forPreview,
      )
    }
  }
  private assignPathAndUpdateBanner(url: string) {
    const path = url.split('/').pop()
    if (path && this.validPaths.has(path)) {
      this.routePath = path
      this.updateBannerUrl()
    }
  }
  private updateBannerUrl() {
    if (this.banners) {
      this.bannerUrl = `url(${this.banners[this.routePath]})`
    }
  }
  playIntroVideo() {
    if (this.content) {
      this.dialog.open(AppTocDialogIntroVideoComponent, {
        data: this.content.introductoryVideo,
        height: '350px',
        width: '620px',
      })
    }
  }
  get sanitizedIntroductoryVideoIcon() {
    if (this.content && this.content.introductoryVideoIcon) {
      return `url(${this.content.introductoryVideoIcon})`
    }
    return null
  }
  private fetchExternalContentAccess() {
    if (this.content && this.content.registrationUrl) {
      if (!this.forPreview) {
        this.externalContentFetchStatus = 'fetching'
        this.registerForExternal = false
        this.tocSvc.fetchExternalContentAccess(this.content.identifier).subscribe(
          data => {
            this.externalContentFetchStatus = 'done'
            this.registerForExternal = data.hasAccess
          },
          _ => {
            this.externalContentFetchStatus = 'done'
            this.registerForExternal = false
          },
        )
      } else {
        this.externalContentFetchStatus = 'done'
        this.registerForExternal = true
      }
    }
  }
  getRatingIcon(ratingIndex: number): 'star' | 'star_border' | 'star_half' {
    if (this.content && this.content.averageRating) {
      const avgRating = this.content.averageRating
      const ratingFloor = Math.floor(avgRating)
      if (ratingIndex <= ratingFloor) {
        return 'star'
      }
      if (ratingFloor === ratingIndex - 1 && avgRating % 1 > 0) {
        return 'star_half'
      }
    }
    return 'star_border'
  }

  private checkRegistrationStatus() {
    const source = (this.content && this.content.sourceShortName) || ''
    if (!this.forPreview && !this.isRegistrationSupported && this.checkRegistrationSources.has(source)) {
      this.contentSvc
        .getRegistrationStatus(source)
        .then(res => {
          if (res.hasAccess) {
            this.actionBtnStatus = 'grant'
          } else {
            this.actionBtnStatus = 'reject'
            if (res.registrationUrl && this.content) {
              this.content.registrationUrl = res.registrationUrl
            }
          }
        })
        .catch(_err => {})
    } else {
      this.actionBtnStatus = 'grant'
    }
  }
  gotoHistory() {
    this.tocSvc.changeMessage('history')
  }
  goToPreview() {
    this.tocSvc.changeMessage('preview')
  }

  // True only for the creator of THIS course (owner) — reviewers/publishers and
  // other creators don't get the download option.
  get isCourseCreator(): boolean {
    const userId = this.configSvc.userProfile && this.configSvc.userProfile.userId
    return !!userId && !!this.content && (this.content as any).createdBy === userId
  }

  // External live reviewers may only review live content — never download. Redundant
  // with isCourseCreator (they're not the owner) but kept explicit for this role.
  get isExternalLiveReviewer(): boolean {
    return this.authAccessService.hasRole(['external_content_reviewer_live'])
  }

  // Download every resource in the course as one zip (named after the course).
  async downloadAllResources(event?: MouseEvent): Promise<void> {
    if (event) {
      event.stopPropagation()
    }
    if (this.isDownloadingResources || !this.resourceDownloadSvc.hasDownloadableResources(this.content as any)) {
      return
    }
    this.isDownloadingResources = true
    try {
      await this.resourceDownloadSvc.downloadAllAsZip(this.content as any)
    } catch {
      // swallow — a failed download shouldn't break the page
    } finally {
      this.isDownloadingResources = false
      this.cdr.detectChanges()
    }
  }
  gotoComments() {
    this.tocSvc.changeMessage('comments')
  }
  /**
   * AI review is offered on a course only to users with the AI_REVIEWER role who are its creator
   * or one of the reviewers and publishers added to it. The service checks the membership too.
   */
  get canAiReview(): boolean {
    return (
      !!this.content &&
      this.content.contentType === NsContent.EContentTypes.COURSE &&
      // The widget content type does not declare the authoring fields; the TOC read carries them.
      this.authAccessService.canAiReviewCourse(this.content as { createdBy?: string; reviewerIDs?: string[]; publisherIDs?: string[] })
    )
  }

  gotoAiReview(): void {
    if (this.content) {
      // The AI review of a course: /author/ai-review/courses/<courseId> (author's ai-review/utils/routes.ts).
      this.router.navigate(['/author/ai-review/courses', this.content.identifier])
    }
  }

  gotoReviewerChecklist() {
    if (this.content) {
      this.router.navigate(['/author/reviewerChecklist/' + this.content.identifier])
    }
  }
  generateQuery(type: 'RESUME' | 'START_OVER' | 'START'): { [key: string]: string } {
    if (this.firstResourceLink && (type === 'START' || type === 'START_OVER')) {
      let qParams: { [key: string]: string } = {
        ...this.firstResourceLink.queryParams,
        viewMode: type,
      }
      if (this.contextId && this.contextPath) {
        qParams = {
          ...qParams,
          collectionId: this.contextId,
          collectionType: this.contextPath,
        }
      }
      if (this.forPreview) {
        delete qParams.viewMode
      }
      return qParams
    }
    if (this.resumeDataLink && type === 'RESUME') {
      let qParams: { [key: string]: string } = {
        ...this.resumeDataLink.queryParams,
        viewMode: 'RESUME',
      }
      if (this.contextId && this.contextPath) {
        qParams = {
          ...qParams,
          collectionId: this.contextId,
          collectionType: this.contextPath,
        }
      }
      if (this.forPreview) {
        delete qParams.viewMode
      }
      return qParams
    }
    if (this.forPreview) {
      return {}
    }
    return {
      viewMode: type,
    }
  }

  get isInIFrame(): boolean {
    try {
      return window.self !== window.top
    } catch (e) {
      return true
    }
  }

  showOrgprofile(orgId: string) {
    this.router.navigate(['/app/org-details'], { queryParams: { orgId } })
  }
}
