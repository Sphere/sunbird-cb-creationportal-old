import { CommonModule } from '@angular/common'
import { TextFieldModule } from '@angular/cdk/text-field'

import { NgModule } from '@angular/core'

import { DisplayContentTypeModule } from '@ws-widget/collection'

import { DefaultThumbnailModule, PipeDurationTransformModule, SkeletonModule } from '@ws-widget/utils'

import { SharedModule } from '@ws/author/src/lib/modules/shared/shared.module'

import { CKEditorModule } from 'ckeditor4-angular'

import { CatalogSelectModule } from '../shared/components/catalog-select/catalog-select.module'

import { EditMetaComponent } from './components/edit-meta/edit-meta.component'

import { PlainCKEditorComponent } from './components/plain-ckeditor/plain-ckeditor.component'

import { DragDropDirective } from './directives/drag-drop.directive'

import { UploadService } from './services/upload.service'

import { CourseSettingsComponent } from './components/course-settings/course-settings.component'

import { ContentQualityService } from './services/content-quality.service'
import { MatSelectModule } from '@angular/material/select'

@NgModule({
  declarations: [PlainCKEditorComponent, EditMetaComponent, DragDropDirective, CourseSettingsComponent],
  imports: [
    MatSelectModule,
    CommonModule,
    TextFieldModule,
    DefaultThumbnailModule,
    PipeDurationTransformModule,
    SkeletonModule,
    DisplayContentTypeModule,
    CKEditorModule,
    SharedModule,
    CatalogSelectModule,
  ],
  exports: [PlainCKEditorComponent, EditMetaComponent, DragDropDirective, CourseSettingsComponent],
  providers: [UploadService, ContentQualityService],
})
export class EditorSharedModule {}
