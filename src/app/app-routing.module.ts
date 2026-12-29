import { NgModule } from '@angular/core'

import { RouterModule, Routes } from '@angular/router'

import { ErrorResolverComponent } from '@ws-widget/collection'

import { PageResolve } from '@ws-widget/utils'

// import { LearningGuard } from '../../project/ws/app/src/lib/routes/my-learning/guards/my-learning.guard'

import { InvalidUserComponent } from './component/invalid-user/invalid-user.component'

import { LoginRootComponent } from './component/login-root/login-root.component'

import { ETopBar } from './constants/topBar.constants'

// import { ETopBar } from './constants/topBar.constants'

import { EmptyRouteGuard } from './guards/empty-route.guard'

import { ExternalUrlResolverService } from './guards/external-url-resolver.service'

import { GeneralGuard } from './guards/general.guard'

import { LoginGuard } from './guards/login.guard'

import { TncComponent } from './routes/tnc/tnc.component'

import { TncAppResolverService } from './services/tnc-app-resolver.service'

import { TncPublicResolverService } from './services/tnc-public-resolver.service'

// import { AppTocResolverService } from '@ws/app/src/lib/routes/app-toc/resolvers/app-toc-resolver.service'

// import { QualityJSONResolver } from '../../../../../../author/src/lib/services/quality-json-resolver.service'

import { QualityJSONResolver } from '../../project/ws/author/src/lib/services/quality-json-resolver.service'

import { InitResolver } from '@ws/author/src/lib/services/init-resolve.service'

// 💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥💥
// Please declare routes in alphabetical order
// 😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵😵

const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [EmptyRouteGuard],
    component: LoginRootComponent,
  },
  {
    path: 'app/invalid-user',
    component: InvalidUserComponent,
    data: {
      pageType: 'feature',
      pageKey: 'invalid-user',
    },
    resolve: {
      pageData: PageResolve,
    },
  },
  {
    path: 'app/tnc',
    component: TncComponent,
    resolve: {
      tnc: TncAppResolverService,
    },
  },
  {
    path: 'author',
    data: {
      // requiredRoles: [
      //   'content-creator',
      //   'ka-creator',
      //   'kb-creator',
      //   'channel-creator',
      //   'reviewer',
      //   'publisher',
      //   'editor',
      //   'admin',
      // ],
    },
    canActivate: [GeneralGuard],
    loadChildren: () => import('./routes/route-authoring-app.module').then(u => u.AuthoringAppModule),
  },
  {
    path: 'error-access-forbidden',
    component: ErrorResolverComponent,
    data: {
      errorType: 'accessForbidden',
    },
  },
  {
    path: 'error-content-unavailable',
    component: ErrorResolverComponent,
    data: {
      errorType: 'contentUnavailable',
    },
  },
  {
    path: 'error-feature-disabled',
    component: ErrorResolverComponent,
    data: {
      errorType: 'featureDisabled',
    },
  },
  {
    path: 'error-feature-unavailable',
    component: ErrorResolverComponent,
    data: {
      errorType: 'featureUnavailable',
    },
  },
  {
    path: 'error-internal-server',
    component: ErrorResolverComponent,
    data: {
      errorType: 'internalServer',
    },
  },
  {
    path: 'error-service-unavailable',
    component: ErrorResolverComponent,
    data: {
      errorType: 'serviceUnavailable',
    },
  },
  {
    path: 'error-somethings-wrong',
    component: ErrorResolverComponent,
    data: {
      errorType: 'somethingsWrong',
    },
  },
  {
    path: 'externalRedirect',
    canActivate: [ExternalUrlResolverService],
    component: ErrorResolverComponent,
  },
  { path: 'home', redirectTo: '/author/cbp/me', pathMatch: 'full' },
  {
    path: 'login',
    canActivate: [LoginGuard],
    component: LoginRootComponent,
    data: {
      pageType: 'feature',
      pageKey: 'login',
    },
    resolve: {
      pageData: PageResolve,
    },
  },
  {
    path: 'page/toc',
    redirectTo: '/',
    pathMatch: 'full',
  },
  {
    path: 'author/toc',
    loadChildren: () => import('./routes/route-app-toc.module').then(u => u.RouteAppTocModule),
    data: {
      // requiredRoles: [
      //   'content-creator',
      //   'ka-creator',
      //   'kb-creator',
      //   'channel-creator',
      //   'reviewer',
      //   'publisher',
      //   'editor',
      //   'admin',
      // ],
    },
    canActivate: [GeneralGuard],
  },
  {
    path: 'public/tnc',
    component: TncComponent,
    data: {
      isPublic: true,
    },
    resolve: {
      tnc: TncPublicResolverService,
    },
  },
  {
    path: 'viewer',
    data: {
      topBar: ETopBar.NONE,
      // requiredRoles: [
      //   'content-creator',
      //   'ka-creator',
      //   'kb-creator',
      //   'channel-creator',
      //   'reviewer',
      //   'publisher',
      //   'editor',
      //   'admin',
      // ],
    },
    loadChildren: () => import('./routes/route-viewer.module').then(u => u.RouteViewerModule),
    canActivate: [GeneralGuard],
  },
  {
    path: 'author/viewer',
    resolve: {
      qualityJSON: QualityJSONResolver,
      script: InitResolver,
    },
    data: {
      // requiredRoles: [
      //   'content-creator',
      //   'ka-creator',
      //   'kb-creator',
      //   'channel-creator',
      //   'reviewer',
      //   'publisher',
      //   'editor',
      //   'admin',
      // ],
    },
    loadChildren: () => import('./routes/route-viewer.module').then(u => u.RouteViewerModule),
    canActivate: [GeneralGuard],
  },
  {
    path: 'embed',
    data: {
      topBar: ETopBar.NONE,
      // requiredRoles: [
      //   'content-creator',
      //   'ka-creator',
      //   'kb-creator',
      //   'channel-creator',
      //   'reviewer',
      //   'publisher',
      //   'editor',
      //   'admin',
      // ],
    },
    loadChildren: () => import('./routes/route-viewer.module').then(u => u.RouteViewerModule),
    canActivate: [GeneralGuard],
  },
  {
    path: '**',
    component: ErrorResolverComponent,
    data: {
      errorType: 'notFound',
    },
  },
]
@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      anchorScrolling: 'enabled',
      scrollPositionRestoration: 'top',
      urlUpdateStrategy: 'eager',
      onSameUrlNavigation: 'reload',
      scrollOffset: [0, 80],
    }),
  ],
  exports: [RouterModule],
  providers: [QualityJSONResolver],
})
export class AppRoutingModule {}
