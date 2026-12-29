import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { Component, Inject, Optional } from '@angular/core'

import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar'

import { NotificationTone, notificationMessage } from './notification-messages'

interface IData {
  type: keyof typeof Notify
  data: any
}

/**
 * The body of every authoring snackbar (snackBar.openFromComponent(NotificationComponent, ...)):
 * an icon for how it went (success, error, warning, info), what happened in words, and a close
 * button. The text comes from NOTIFICATION_MESSAGES, which covers every Notify type.
 */
@Component({
  standalone: false,
  selector: 'ws-auth-root-notification',
  templateUrl: './notification.component.html',
  styleUrls: ['./notification.component.scss'],
})
export class NotificationComponent {
  type: any = ''
  notify: any = Notify
  otherData: any
  readonly tone: NotificationTone
  readonly message: string

  constructor(
    @Inject(MAT_SNACK_BAR_DATA) data: IData,
    @Optional() private snackBarRef?: MatSnackBarRef<NotificationComponent>,
  ) {
    this.type = data.type
    this.otherData = data.data
    const message = notificationMessage(this.type)
    this.tone = message.tone
    this.message = message.text(this.otherData)
  }

  dismiss(): void {
    this.snackBarRef?.dismiss()
  }

  /** Kept for callers and tests that ask which group a type belongs to. */
  canShow(msg: string) {
    switch (this.type) {
      case Notify.SAVE_SUCCESS:
      case Notify.UPLOAD_SUCCESS:
      case Notify.REVIEW_SUCCESS:
      case Notify.PUBLISH_SUCCESS:
      case Notify.EMAIL_SUCCESS:
      case Notify.SUCCESS:
      case Notify.SEND_FOR_REVIEW_SUCCESS:
        return msg === 'success'

      case Notify.SAVE_FAIL:
      case Notify.UPLOAD_FAIL:
      case Notify.SEND_FOR_REVIEW_FAIL:
      case Notify.REVIEW_FAIL:
      case Notify.PUBLISH_FAIL:
      case Notify.EMAIL_FAIL:
      case Notify.FAIL:
      case Notify.CONTENT_FAIL:
        return msg === 'failure'

      default:
        return false
    }
  }
}
