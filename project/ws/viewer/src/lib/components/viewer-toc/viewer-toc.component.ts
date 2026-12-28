import { NestedTreeControl } from '@angular/cdk/tree'

import { ChangeDetectorRef, Component, EventEmitter, NgZone, OnDestroy, OnInit, Output, Input } from '@angular/core'

import { MatDialog } from '@angular/material/dialog'
import { MatTreeNestedDataSource } from '@angular/material/tree'
import { DomSanitizer, SafeUrl } from '@angular/platform-browser'

import { ActivatedRoute } from '@angular/router'

import { ContentProgressService, NsContent, VIEWER_ROUTE_FROM_MIME, WidgetContentService, isHtmlPackage } from '@ws-widget/collection'

import { NsWidgetResolver } from '@ws-widget/resolver'

import {
  // LoggerService,
  ConfigurationsService,
  UtilityService,
  SafeContentService,
} from '@ws-widget/utils'

import { of, Subscription } from 'rxjs'

import { delay } from 'rxjs/operators'

import { EditorService } from '@ws/author/src/lib/routing/modules/editor/services/editor.service'

import { PlayerStateService } from '../../player-state.service'

import { ViewerDataService } from '../../viewer-data.service'

import { ViewerUtilService } from '../../viewer-util.service'

import { SCORMAdapterService } from 'project/ws/viewer/src/lib/plugins/html/SCORMAdapter/scormAdapter'
import { HtmlPackageDebugService } from 'project/ws/viewer/src/lib/plugins/html/html-package-debug.service'
import {
  HtmlPackageDebugDialogComponent,
  IHtmlPackageDebugDialogData,
} from '../html-package-debug-dialog/html-package-debug-dialog.component'

interface IViewerTocCard {
  artifactUrl: string
  identifier: string
  viewerUrl: string
  thumbnailUrl: string
  title: string
  duration: number
  type: string
  complexity: string
  children: null | IViewerTocCard[]
  mimeType: string
  entryPoint?: string
  /** 'html' marks an HTML package; absent means SCORM. */
  packageType?: string
}

export type TCollectionCardType = 'content' | 'playlist' | 'goals'

interface ICollectionCard {
  type: TCollectionCardType | null
  id: string
  title: string
  thumbnail: string
  subText1: string
  subText2: string
  duration: number
  redirectUrl: string | null
}

@Component({
  standalone: false,
  selector: 'viewer-viewer-toc',
  templateUrl: './viewer-toc.component.html',
  styleUrls: ['./viewer-toc.component.scss'],
  providers: [EditorService],
})
export class ViewerTocComponent implements OnInit, OnDestroy {
  @Output() hidenav = new EventEmitter<boolean>()
  @Input() forPreview = false
  isGetingEnabled!: boolean

  constructor(
    private activatedRoute: ActivatedRoute,
    private domSanitizer: DomSanitizer,
    // private logger: LoggerService,
    private contentSvc: WidgetContentService,
    private utilitySvc: UtilityService,
    private viewerDataSvc: ViewerDataService,
    private viewSvc: ViewerUtilService,
    private configSvc: ConfigurationsService,
    private contentProgressSvc: ContentProgressService,
    private playerStateService: PlayerStateService,
    private editorService: EditorService,
    private scormAdapterService: SCORMAdapterService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private htmlDebug: HtmlPackageDebugService = new HtmlPackageDebugService(),
    private dialog: MatDialog | null = null,
  ) {
    this.nestedTreeControl = new NestedTreeControl<IViewerTocCard>(this._getChildren)
    this.nestedDataSource = new MatTreeNestedDataSource()
  }
  resourceId: string | null = null
  collection: IViewerTocCard | null = null
  /** The open collection is a self assessment root (competency: true), not a course. */
  isSelfAssessment = false
  queue: IViewerTocCard[] = []
  tocMode: 'FLAT' | 'TREE' = 'TREE'
  nestedTreeControl: NestedTreeControl<IViewerTocCard>
  nestedDataSource: MatTreeNestedDataSource<IViewerTocCard>
  defaultThumbnail: SafeUrl | null = null
  isFetching = true
  pathSet = new Set()
  contentProgressHash: { [id: string]: number } | null = null
  errorWidgetData: NsWidgetResolver.IRenderConfigWithTypedData<any> = {
    widgetType: 'errorResolver',
    widgetSubType: 'errorResolver',
    widgetData: {
      errorType: '',
    },
  }
  enumContentTypes = NsContent.EDisplayContentTypes
  collectionCard: ICollectionCard | null = null
  isErrorOccurred = false
  private paramSubscription: Subscription | null = null
  private viewerDataServiceSubscription: Subscription | null = null
  /** Where the open resource sits among the course's resources, 1-based; 0 when it is not one of them. */
  get currentPosition(): number {
    return this.resourceId ? this.queue.findIndex(item => item.identifier === this.resourceId) + 1 : 0
  }

  hasNestedChild = (_: number, nodeData: IViewerTocCard) => nodeData && nodeData.children && nodeData.children.length
  private _getChildren = (node: IViewerTocCard) => {
    return node && node.children ? node.children : []
  }

  ngOnInit() {
    if (this.configSvc.instanceConfig) {
      this.defaultThumbnail = SafeContentService.trustedResourceUrl(this.domSanitizer, this.configSvc.instanceConfig.logos.defaultContent)
    }
    this.paramSubscription = this.activatedRoute.queryParamMap.subscribe(async params => {
      const collectionId = params.get('collectionId')
      const collectionType = params.get('collectionType')
      if (collectionId && collectionType) {
        if (collectionType.toLowerCase() === NsContent.EMiscPlayerSupportedCollectionTypes.PLAYLIST.toLowerCase()) {
          this.collection = await this.getPlaylistContent(collectionId, collectionType)
        } else if (
          collectionType.toLowerCase() === NsContent.EContentTypes.MODULE.toLowerCase() ||
          collectionType.toLowerCase() === NsContent.EContentTypes.COURSE.toLowerCase() ||
          collectionType.toLowerCase() === NsContent.EContentTypes.PROGRAM.toLowerCase()
        ) {
          this.collection = await this.getCollection(collectionId, collectionType)
        } else {
          this.isErrorOccurred = true
        }
        if (this.collection) {
          this.queue = this.utilitySvc.getLeafNodes(this.collection, [])
        }

        this.editorService.readcontentV3(collectionId).subscribe((res: any) => {
          this.ngZone.run(() => {
            this.isGetingEnabled = Boolean(res.gatingEnabled)
            this.cdr.detectChanges()
          })
        })
      }
      if (this.resourceId) {
        this.processCurrentResourceChange()
      }
    })
    this.viewerDataServiceSubscription = this.viewerDataSvc.changedSubject.subscribe(_data => {
      if (this.resourceId !== this.viewerDataSvc.resourceId) {
        this.resourceId = this.viewerDataSvc.resourceId
        this.processCurrentResourceChange()
      }
    })
  }

  private getContentProgressHash() {
    this.contentProgressSvc.getProgressHash().subscribe(progressHash => {
      this.contentProgressHash = progressHash
    })
  }

  ngOnDestroy() {
    if (this.paramSubscription) {
      this.paramSubscription.unsubscribe()
    }
    if (this.viewerDataServiceSubscription) {
      this.viewerDataServiceSubscription.unsubscribe()
    }
  }
  changeTocMode() {
    if (this.tocMode === 'FLAT') {
      this.tocMode = 'TREE'
      // this.processCollectionForTree()
    } else {
      this.tocMode = 'FLAT'
    }
  }

  private processCurrentResourceChange() {
    if (this.collection && this.resourceId) {
      const currentIndex = this.queue.findIndex(c => c.identifier === this.resourceId)
      const next = currentIndex + 1 < this.queue.length ? this.queue[currentIndex + 1].viewerUrl : null
      const prev = currentIndex - 1 >= 0 ? this.queue[currentIndex - 1].viewerUrl : null
      this.viewerDataSvc.updateNextPrevResource(Boolean(this.collection), prev, next)
      this.processCollectionForTree()
      this.expandThePath()
      this.getContentProgressHash()
    }
  }
  private async getCollection(collectionId: string, _collectionType: string): Promise<IViewerTocCard | null> {
    try {
      let content: NsContent.IContent = await (
        this.forPreview
          ? this.contentSvc.fetchAuthoringContentHierarchy(collectionId)
          : this.contentSvc.fetchContent(collectionId, 'detail')
      ).toPromise()
      content = content.result.content
      this.isSelfAssessment = (content as { competency?: unknown }).competency === true
      this.collectionCard = this.createCollectionCard(content)
      const viewerTocCardContent = this.convertContentToIViewerTocCard(content)
      this.ngZone.run(() => {
        this.isFetching = false
        this.cdr.detectChanges()
      })
      return viewerTocCardContent
    } catch (err: any) {
      switch (err.status) {
        case 403: {
          this.errorWidgetData.widgetData.errorType = 'accessForbidden'
          break
        }
        case 404: {
          this.errorWidgetData.widgetData.errorType = 'notFound'
          break
        }
        case 500: {
          this.errorWidgetData.widgetData.errorType = 'internalServer'
          break
        }
        case 503: {
          this.errorWidgetData.widgetData.errorType = 'serviceUnavailable'
          break
        }
        default: {
          this.errorWidgetData.widgetData.errorType = 'somethingWrong'
          break
        }
      }
      this.ngZone.run(() => {
        this.isFetching = false
        this.cdr.detectChanges()
      })
      return null
    }
  }

  private async getPlaylistContent(collectionId: string, _collectionType: string): Promise<IViewerTocCard | null> {
    try {
      const playlistFetchResponse = await this.contentSvc.fetchCollectionHierarchy('playlist', collectionId, 0, 1000).toPromise()

      const content: NsContent.IContent = playlistFetchResponse.data
      this.collectionCard = this.createCollectionCard(content)
      const viewerTocCardContent = this.convertContentToIViewerTocCard(content)
      this.ngZone.run(() => {
        this.isFetching = false
        this.cdr.detectChanges()
      })
      return viewerTocCardContent
    } catch (err: any) {
      switch (err.status) {
        case 403: {
          this.errorWidgetData.widgetData.errorType = 'accessForbidden'
          break
        }
        case 404: {
          this.errorWidgetData.widgetData.errorType = 'notFound'
          break
        }
        case 500: {
          this.errorWidgetData.widgetData.errorType = 'internalServer'
          break
        }
        case 503: {
          this.errorWidgetData.widgetData.errorType = 'serviceUnavailable'
          break
        }
        default: {
          this.errorWidgetData.widgetData.errorType = 'somethingWrong'
          break
        }
      }
      this.ngZone.run(() => {
        this.isFetching = false
        this.cdr.detectChanges()
      })
      return null
    }
  }

  private convertContentToIViewerTocCard(content: NsContent.IContent): IViewerTocCard {
    // return {
    //   identifier: content.identifier,
    //   viewerUrl: `/viewer/${VIEWER_ROUTE_FROM_MIME(content.mimeType)}/${content.identifier}`,
    //   thumbnailUrl: content.appIcon,
    //   title: content.name,
    //   duration: content.duration,
    //   type: content.displayContentType,
    //   complexity: content.complexityLevel,
    //   children: Array.isArray(content.children) && content.children.length ?
    //     content.children.map(child => this.convertContentToIViewerTocCard(child)) : null,
    // }
    return {
      artifactUrl: content.artifactUrl,
      identifier: content.identifier,
      viewerUrl: `${this.forPreview ? '/author' : ''}/viewer/${VIEWER_ROUTE_FROM_MIME(content.mimeType)}/${content.identifier}`,
      thumbnailUrl: content.appIcon,
      // this.forPreview
      //   ? this.viewSvc.getAuthoringUrl(content.appIcon)
      //   : content.appIcon,
      title: content.name,
      duration: content.duration,
      type: content.resourceType ? content.resourceType : content.contentType,
      complexity: content.complexityLevel,
      mimeType: content.mimeType,
      entryPoint: content.entryPoint,
      packageType: content.packageType,
      children:
        Array.isArray(content.children) && content.children.length
          ? content.children.map(child => this.convertContentToIViewerTocCard(child))
          : null,
    }
  }
  /** Readable from the template: HTML packages and SCORM share the zip mimeType. */
  readonly isHtmlPackage = isHtmlPackage

  /**
   * Debug: a SCORM package shows what it stored through the SCORM API; an HTML
   * package shows the progress events it posted while playing.
   */
  showAlert(content?: IViewerTocCard) {
    if (content && isHtmlPackage(content)) {
      if (!this.dialog) {
        alert(this.htmlDebug.summary(content.identifier))
        return
      }
      this.dialog.open<HtmlPackageDebugDialogComponent, IHtmlPackageDebugDialogData>(HtmlPackageDebugDialogComponent, {
        data: { contentId: content.identifier, name: content.title },
        width: '640px',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: '85vh',
        autoFocus: false,
      })
      return
    }
    this.scormAdapterService.LMSCommit()
  }
  private createCollectionCard(collection: NsContent.IContent | NsContent.IContentMinimal): ICollectionCard {
    // return {
    //   type: this.getCollectionTypeCard(collection.displayContentType),
    //   id: collection.identifier,
    //   title: collection.name,
    //   thumbnail: collection.appIcon,
    //   subText1: collection.displayContentType || collection.contentType,
    //   subText2: collection.complexityLevel,
    //   duration: collection.duration,
    //   redirectUrl: this.getCollectionTypeRedirectUrl(collection.displayContentType, collection.identifier),
    // }
    return {
      type: this.getCollectionTypeCard(collection.displayContentType),
      id: collection.identifier,
      title: collection.name,
      thumbnail: this.forPreview ? this.viewSvc.getAuthoringUrl(collection.appIcon) : collection.appIcon,
      subText1: collection.resourceType ? collection.resourceType : collection.contentType,
      subText2: collection.complexityLevel,
      duration: collection.duration,
      redirectUrl: this.getCollectionTypeRedirectUrl(collection.identifier, collection.displayContentType),
    }
  }

  private getCollectionTypeCard(displayContentType?: NsContent.EDisplayContentTypes): TCollectionCardType | null {
    switch (displayContentType) {
      case NsContent.EDisplayContentTypes.PROGRAM:
      case NsContent.EDisplayContentTypes.COURSE:
      case NsContent.EDisplayContentTypes.MODULE:
        return 'content'
      case NsContent.EDisplayContentTypes.GOALS:
        return 'goals'
      case NsContent.EDisplayContentTypes.PLAYLIST:
        return 'playlist'
      default:
        return null
    }
  }

  private getCollectionTypeRedirectUrl(identifier: string, displayContentType?: NsContent.EDisplayContentTypes): string | null {
    switch (displayContentType) {
      case NsContent.EDisplayContentTypes.PROGRAM:
      case NsContent.EDisplayContentTypes.COURSE:
      case NsContent.EDisplayContentTypes.MODULE:
        return `${this.forPreview ? '/author' : '/app'}/toc/${identifier}/overview`
      case NsContent.EDisplayContentTypes.GOALS:
        return `/app/goals/${identifier}`
      case NsContent.EDisplayContentTypes.PLAYLIST:
        return `/app/playlist/${identifier}`
      default:
        return null
    }
  }

  private processCollectionForTree() {
    if (this.collection && this.collection.children) {
      this.nestedDataSource.data = this.collection.children
      this.pathSet = new Set()
      // if (this.resourceId && this.tocMode === 'TREE') {
      if (this.resourceId) {
        of(true)
          .pipe(delay(2000))
          .subscribe(() => {
            this.expandThePath()
          })
      }
      this.updateResourceChange()
    }
  }

  expandThePath() {
    if (this.collection && this.resourceId) {
      const path = this.utilitySvc.getPath(this.collection, this.resourceId)
      this.pathSet = new Set(path.map((u: { identifier: any }) => u.identifier))
      path.forEach((node: IViewerTocCard) => {
        this.nestedTreeControl.expand(node)
      })
    }
  }

  minimizenav() {
    this.hidenav.emit(false)
  }

  updateResourceChange() {
    const currentIndex = this.queue.findIndex(c => c.identifier === this.resourceId)
    const next = currentIndex + 1 < this.queue.length ? this.queue[currentIndex + 1].viewerUrl : null
    const prev = currentIndex - 1 >= 0 ? this.queue[currentIndex - 1].viewerUrl : null

    // tslint:disable-next-line:object-shorthand-properties-first
    this.playerStateService.setState({
      isValid: Boolean(this.collection),
      // tslint:disable-next-line:object-shorthand-properties-first
      prev,
      next,
    })
  }
}
