import { NgModule } from '@angular/core'

import { CommonModule } from '@angular/common'

import { HorizontalScrollerComponent } from './horizontal-scroller.component'

import { MatButtonModule } from '@angular/material/button'
import { MatIconModule } from '@angular/material/icon'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { SkeletonModule } from '../../components/skeleton/skeleton.module'
@NgModule({
  declarations: [HorizontalScrollerComponent],
  imports: [SkeletonModule, CommonModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  exports: [HorizontalScrollerComponent],
})
export class HorizontalScrollerModule {}
