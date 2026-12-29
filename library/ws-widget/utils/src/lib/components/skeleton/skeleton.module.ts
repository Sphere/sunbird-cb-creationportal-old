import { NgModule } from '@angular/core'
import { CommonModule } from '@angular/common'

import { SkeletonComponent, SkeletonGroupComponent } from './skeleton.component'
import { SpinnerComponent } from './spinner.component'

/**
 * Loading states: shimmer placeholders (`<ws-skeleton-group>`, `<ws-skeleton>`) for content
 * that is on its way, and the busy ring (`<ws-spinner>`) for a wait inside a control.
 */
@NgModule({
  declarations: [SkeletonComponent, SkeletonGroupComponent, SpinnerComponent],
  imports: [CommonModule],
  exports: [SkeletonComponent, SkeletonGroupComponent, SpinnerComponent],
})
export class SkeletonModule {}
