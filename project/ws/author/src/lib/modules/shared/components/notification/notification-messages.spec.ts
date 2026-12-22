import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

import { NOTIFICATION_MESSAGES, notificationMessage } from './notification-messages'

describe('notification messages', () => {
  const types = Object.values(Notify) as Notify[]

  it.each(types)('%s has a tone and non-empty text', type => {
    const message = NOTIFICATION_MESSAGES[type]
    expect(['success', 'error', 'warning', 'info']).toContain(message.tone)
    expect(message.text({ index: 0 }).trim().length).toBeGreaterThan(0)
  })

  it('never shows the old generic success text', () => {
    for (const type of types) {
      expect(NOTIFICATION_MESSAGES[type].text()).not.toMatch(/action is successful/i)
    }
  })

  it('shows every *_SUCCESS type as a success, and every *_FAIL type as an error', () => {
    for (const type of types) {
      if (/_SUCCESS$/.test(type) && type !== Notify.CONTENT_SELF_ASSESSMENT_SUCCESS && type !== Notify.EMAIL_PARTIAL_SUCCESS) {
        expect([type, NOTIFICATION_MESSAGES[type].tone]).toEqual([type, 'success'])
      }
      if (/_FAIL(URE)?$/.test(type) && type !== Notify.TRANSCODE_FAIL) {
        expect([type, NOTIFICATION_MESSAGES[type].tone]).toEqual([type, 'error'])
      }
    }
  })

  it('gives warnings, not a thumbs-up, for missing input', () => {
    expect(NOTIFICATION_MESSAGES[Notify.DURATION_CANT_BE_0].tone).toBe('warning')
    expect(NOTIFICATION_MESSAGES[Notify.REQUIRED_FIELD].tone).toBe('warning')
  })

  it('names the question, counting from 1', () => {
    expect(NOTIFICATION_MESSAGES[Notify.INVALID_QUESTION].text({ index: 2 })).toBe('Question 3: The question cannot be empty.')
    expect(NOTIFICATION_MESSAGES[Notify.INVALID_QUESTION].text()).toBe('The question cannot be empty.')
  })

  it('still says something for a type it does not know', () => {
    expect(notificationMessage('SOMETHING_FAIL')).toEqual(expect.objectContaining({ tone: 'error' }))
    expect(notificationMessage('SOMETHING_ERROR').text()).toBe('That did not work. Try again.')
    expect(notificationMessage('')).toEqual(expect.objectContaining({ tone: 'info' }))
    expect(notificationMessage(undefined).text()).toBe('Done')
  })
})
