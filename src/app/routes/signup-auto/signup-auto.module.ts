import { NgModule } from '@angular/core'

import { CommonModule } from '@angular/common'

import { SignupAutoRoutingModule } from './signup-auto-routing.module'

import { SignupAutoComponent } from './signup-auto.component'

import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { SignupAutoService } from './signup-auto.service'
import { SkeletonModule } from '@ws-widget/utils'

@NgModule({
  declarations: [SignupAutoComponent],
  imports: [SkeletonModule, CommonModule, SignupAutoRoutingModule, MatProgressSpinnerModule],
  providers: [SignupAutoService],
})
export class SignupAutoModule {}
