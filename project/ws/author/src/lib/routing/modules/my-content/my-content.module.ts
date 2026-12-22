import { CommonModule } from '@angular/common'

import { SkeletonModule } from '@ws-widget/utils'
import { NgModule } from '@angular/core'

import { PipeContentRouteModule } from '@ws-widget/collection'

import { SharedModule } from '@ws/author/src/lib/modules/shared/shared.module'

import { ContentCardComponent } from './components/content-card/content-card.component'

import { MyContentComponent } from './components/my-content/my-content.component'

import { MyContentRoutingModule } from './my-content-routing.module'

import { MyContentService } from './services/my-content.service'

import { ContentCardV2Component } from './components/content-card-v2/content-card-v2.component'

import { PipeDurationTransformModule } from '@ws-widget/utils'

import { AIStudioModule } from '../ai-studio/ai-studio.module'
import { AiReviewedMarkComponent } from './components/ai-reviewed-mark/ai-reviewed-mark.component'

@NgModule({
  declarations: [MyContentComponent, ContentCardComponent, ContentCardV2Component, AiReviewedMarkComponent],
  imports: [
    CommonModule,
    SharedModule,
    SkeletonModule,
    MyContentRoutingModule,
    PipeContentRouteModule,
    PipeDurationTransformModule,
    AIStudioModule,
  ],
  providers: [MyContentService],
})
export class MyContentModule {}
