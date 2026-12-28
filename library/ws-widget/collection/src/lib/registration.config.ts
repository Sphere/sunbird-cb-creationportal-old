import { NsWidgetResolver } from '@ws-widget/resolver'

// Components
import { BtnAppsComponent } from './btn-apps/btn-apps.component'

// Modules

import { BtnAppsModule } from './btn-apps/btn-apps.module'

import { BtnContentLikeComponent } from './btn-content-like/btn-content-like.component'

import { BtnContentLikeModule } from './btn-content-like/btn-content-like.module'

import { BtnContentShareComponent } from './btn-content-share/btn-content-share.component'

import { BtnContentShareModule } from './btn-content-share/btn-content-share.module'

import { BtnContentDownloadComponent } from './btn-content-download/btn-content-download.component'

import { BtnContentDownloadModule } from './btn-content-download/btn-content-download.module'

import { BtnFeatureComponent } from './btn-feature/btn-feature.component'

import { BtnFeatureModule } from './btn-feature/btn-feature.module'

import { BtnFullscreenComponent } from './btn-fullscreen/btn-fullscreen.component'

import { BtnFullscreenModule } from './btn-fullscreen/btn-fullscreen.module'

import { BtnPageBackComponent } from './btn-page-back/btn-page-back.component'

import { BtnPageBackModule } from './btn-page-back/btn-page-back.module'

import { BtnProfileComponent } from './btn-profile/btn-profile.component'

import { BtnProfileModule } from './btn-profile/btn-profile.module'

import { CardContentComponent } from './card-content/card-content.component'

import { CardContentModule } from './card-content/card-content.module'

// import { CardLearnComponent } from './card-learn/card-learn.component'

// import { CardLearnModule } from './card-learn/card-learn.module'

// import { CardWelcomeComponent } from './card-welcome/card-welcome.component'

// import { CardNetworkComponent } from './card-network/card-network.component'

// import { CardBrowseCourseModule } from './card-browse-course/card-browse-course.module'

import { ROOT_WIDGET_CONFIG } from './collection.config'

import { ErrorResolverComponent } from './error-resolver/error-resolver.component'

import { ErrorResolverModule } from './error-resolver/error-resolver.module'

import { PlayerAudioComponent } from './player-audio/player-audio.component'

import { PlayerAudioModule } from './player-audio/player-audio.module'

import { PlayerPdfComponent } from './player-pdf/player-pdf.component'

import { PlayerPdfModule } from './player-pdf/player-pdf.module'

import { PlayerVideoComponent } from './player-video/player-video.component'

import { PlayerVideoModule } from './player-video/player-video.module'

import { PlayerYoutubeComponent } from './player-youtube/player-youtube.component'

import { PlayerYoutubeModule } from './player-youtube/player-youtube.module'

// import { CardNetworkHomeComponent } from './card-network-home/card-network-home.component'

// import { CardBrowseCourseComponent } from './card-browse-course/card-browse-course.component'

// import { CardNetworkHomeModule } from './card-network-home/card-network-home.module'

// import { CardActivityComponent } from './card-activity/card-activity.component'

// import { CardActivityModule } from './card-activity/card-activity.module'

import { LeftMenuModule } from './left-menu/left-menu.module'

import { LeftMenuComponent } from './left-menu/left-menu.component'

import { CardTableModule } from './card-table/card-table.module'

import { CardTableComponent } from './card-table/card-table.component'

// import { UserListDisplayComponent } from './ui-table/components/user-list-display/user-list-display.component'

export const WIDGET_REGISTERED_MODULES = [
  BtnAppsModule,

  BtnContentDownloadModule,
  BtnContentLikeModule,
  BtnContentShareModule,
  BtnFullscreenModule,
  BtnPageBackModule,
  BtnProfileModule,
  CardContentModule,
  CardTableModule,
  // CardLearnModule,
  // CardWelcomeModule,
  // CardNetworkModule,

  // CardBrowseCourseModule,
  // UITableModule,
  LeftMenuModule,
  PlayerAudioModule,
  PlayerPdfModule,
  PlayerVideoModule,
  PlayerYoutubeModule,
  ErrorResolverModule,
  BtnFeatureModule,
]

export const WIDGET_REGISTRATION_CONFIG: NsWidgetResolver.IRegistrationConfig[] = [
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.apps,
    component: BtnAppsComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.contentDownload,
    component: BtnContentDownloadComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.contentLike,
    component: BtnContentLikeComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.contentShare,
    component: BtnContentShareComponent,
  },
  // {
  //   widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
  //   widgetSubType: ROOT_WIDGET_CONFIG.actionButton.contentShare,
  //   component: BtnContentShareComponent,
  // },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.fullscreen,
    component: BtnFullscreenComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.pageBack,
    component: BtnPageBackComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.newProfile,
    component: BtnProfileComponent,
  },

  {
    widgetType: ROOT_WIDGET_CONFIG.card._type,
    widgetSubType: ROOT_WIDGET_CONFIG.card.content,
    component: CardContentComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.card._type,
    widgetSubType: ROOT_WIDGET_CONFIG.table.cardTable,
    component: CardTableComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.menus._type,
    widgetSubType: ROOT_WIDGET_CONFIG.menus.leftMenu,
    component: LeftMenuComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.player._type,
    widgetSubType: ROOT_WIDGET_CONFIG.player.audio,
    component: PlayerAudioComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.player._type,
    widgetSubType: ROOT_WIDGET_CONFIG.player.pdf,
    component: PlayerPdfComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.player._type,
    widgetSubType: ROOT_WIDGET_CONFIG.player.video,
    component: PlayerVideoComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.player._type,
    widgetSubType: ROOT_WIDGET_CONFIG.player.youtube,
    component: PlayerYoutubeComponent,
  },

  {
    widgetType: ROOT_WIDGET_CONFIG.errorResolver._type,
    widgetSubType: ROOT_WIDGET_CONFIG.errorResolver.errorResolver,
    component: ErrorResolverComponent,
  },
  {
    widgetType: ROOT_WIDGET_CONFIG.actionButton._type,
    widgetSubType: ROOT_WIDGET_CONFIG.actionButton.feature,
    component: BtnFeatureComponent,
  },
  // {
  //   widgetType: ROOT_WIDGET_CONFIG.selector._type,
  //   widgetSubType: ROOT_WIDGET_CONFIG.selector.intranet,
  //   component: UserListDisplayComponent,
  // },
]
