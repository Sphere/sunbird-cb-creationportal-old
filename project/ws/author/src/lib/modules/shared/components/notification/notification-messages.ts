import { Notify } from '@ws/author/src/lib/constants/notificationMessage'

/** How a message reads: what happened, and whether it worked. */
export type NotificationTone = 'success' | 'error' | 'warning' | 'info'

export interface NotificationMessage {
  tone: NotificationTone
  /** The text, given the data the caller passed (e.g. a question index). */
  text: (data?: any) => string
}

const text = (value: string) => () => value
/** "Question 3: ..." from the caller's zero-based index. */
const question = (value: string) => (data?: any) => {
  const index = Number(data?.index)
  return Number.isFinite(index) ? `Question ${index + 1}: ${value}` : value
}

/**
 * Every notification the authoring tool shows, by type. A Record over the whole enum, so a new
 * type without a message does not compile -- it used to show an empty snackbar. The texts say
 * what happened ("Changes saved") rather than "Your action is successful".
 */
export const NOTIFICATION_MESSAGES: Record<Notify, NotificationMessage> = {
  // Saving, uploading, review and publish
  [Notify.SAVE_SUCCESS]: { tone: 'success', text: text('Changes saved') },
  [Notify.SAVE_FAIL]: { tone: 'error', text: text('Your changes could not be saved. Try again.') },
  [Notify.UPLOAD_SUCCESS]: { tone: 'success', text: text('File uploaded') },
  [Notify.UPLOAD_FAIL]: { tone: 'error', text: text('The file could not be uploaded. Try again.') },
  [Notify.UPLOAD_FILE_ERROR]: { tone: 'error', text: text('There is a problem with the uploaded file. Check it and try again.') },
  [Notify.SEND_FOR_REVIEW_SUCCESS]: { tone: 'success', text: text('Sent for review') },
  [Notify.SEND_FOR_REVIEW_FAIL]: { tone: 'error', text: text('It could not be sent for review. Try again.') },
  [Notify.REVIEW_SUCCESS]: { tone: 'success', text: text('Review submitted') },
  [Notify.REVIEW_FAIL]: { tone: 'error', text: text('The review could not be submitted. Try again.') },
  [Notify.PUBLISH_SUCCESS]: { tone: 'success', text: text('Published') },
  [Notify.PUBLISH_SUCCESS_LATE]: { tone: 'success', text: text('Published. It will show for learners in a few minutes.') },
  [Notify.PUBLISH_FAIL]: { tone: 'error', text: text('It could not be published. Try again.') },
  [Notify.PROCESS_FAIL]: { tone: 'error', text: text('The file could not be processed.') },
  [Notify.EMAIL_SUCCESS]: { tone: 'success', text: text('Email sent') },
  [Notify.EMAIL_FAIL]: { tone: 'error', text: text('The email could not be sent. Try again.') },
  [Notify.EMAIL_PARTIAL_SUCCESS]: { tone: 'warning', text: text('Some of the emails could not be sent.') },
  [Notify.CONTENT_FAIL]: { tone: 'error', text: text('Something went wrong with this content. Try again.') },
  [Notify.SUCCESS]: { tone: 'success', text: text('Done') },
  [Notify.FAIL]: { tone: 'error', text: text('That did not work. Try again.') },
  [Notify.UP_TO_DATE]: { tone: 'info', text: text('Everything is already saved') },
  [Notify.FORCE_SAVE]: { tone: 'warning', text: text('Save your changes, then try again.') },
  [Notify.CREATE_CONTENT]: { tone: 'warning', text: text('Create and save the content first, then try again.') },
  [Notify.CONTENT_CREATE_SUCCESS]: { tone: 'success', text: text('Content created. Add its details.') },
  [Notify.CONTENT_SELF_ASSESSMENT_SUCCESS]: { tone: 'info', text: text('Creating the self assessment. Please wait.') },
  [Notify.TRANSCODE_FAIL]: { tone: 'warning', text: text('The video could not be converted, so it may play slowly.') },
  [Notify.CANNOT_CHANGE_MIME_TYPE]: {
    tone: 'warning',
    text: text('A published resource keeps its file type. Upload a file of the same type.'),
  },
  [Notify.DELETED]: { tone: 'warning', text: text('This content was already deleted.') },
  [Notify.COPY]: { tone: 'success', text: text('Copied') },

  // Files and fields
  [Notify.UPLOAD_FILE]: { tone: 'warning', text: text('Choose a file to upload.') },
  [Notify.UPLOAD_FILE_REMOVED]: { tone: 'success', text: text('File removed. Upload a new one.') },
  [Notify.UPLOAD_EXCEL_FILE]: { tone: 'warning', text: text('Upload an Excel file (.xlsx or .xls).') },
  [Notify.INVALID_FORMAT]: { tone: 'error', text: text('This file type is not supported.') },
  [Notify.SIZE_ERROR]: { tone: 'error', text: text('The file is larger than allowed. Check the size limit.') },
  [Notify.LINK_UPLOAD]: { tone: 'warning', text: text('Enter the link.') },
  [Notify.LINK_IS_INVALID]: { tone: 'error', text: text('This link is not valid.') },
  [Notify.BODY_OR_URL]: { tone: 'warning', text: text('Give either a URL or the body.') },
  [Notify.DATA_PRESENT]: { tone: 'warning', text: text('This is already added.') },
  [Notify.MANDATORY_FIELD_ERROR]: { tone: 'warning', text: text('Fill in all the required fields.') },
  [Notify.REQUIRED_FIELD]: { tone: 'warning', text: text('Fill in the required fields.') },
  [Notify.CURATE_MANDATORY_MISS]: { tone: 'warning', text: text('Add the thumbnail, name, description, subtitle and duration.') },
  [Notify.CREATE_MANDATORY_MISS]: { tone: 'warning', text: text('Add the thumbnail, name, description, subtitle and duration.') },
  [Notify.KBOARD_MANDATORY_MISS]: { tone: 'warning', text: text('Add the thumbnail, name and description.') },
  [Notify.DURATION_CANT_BE_0]: { tone: 'warning', text: text('The duration cannot be 0.') },
  [Notify.ENTER_DURATION_FIELD]: { tone: 'warning', text: text('Enter the duration.') },
  [Notify.INVALID_RESOURCE_NAME]: { tone: 'warning', text: text('Give the resource a name.') },
  [Notify.INVALID_MODULE_NAME]: { tone: 'warning', text: text('Give the module a name.') },
  [Notify.INVALID_COURSE_NAME]: { tone: 'warning', text: text('Give the course a name.') },
  [Notify.INVALID_COMPETENCY]: { tone: 'warning', text: text('This competency is already added.') },
  [Notify.SELF_ASSESSMENT_COMPETENCY]: { tone: 'warning', text: text('Competencies with a level will be removed.') },
  [Notify.REMOVE_SELF_ASSESSMENT_COMPETENCY]: { tone: 'warning', text: text('The self assessment will be removed.') },
  [Notify.IPR_DECLARATION]: { tone: 'warning', text: text('Read the IPR declaration and accept its terms.') },
  [Notify.IPR_DECLARATION_PF]: { tone: 'warning', text: text('Accept the Resource Hub terms and conditions.') },

  // Access and screen
  [Notify.NO_ACCESS]: { tone: 'error', text: text('You do not have access to this.') },
  [Notify.NO_ROLE]: { tone: 'warning', text: text('This person does not have the role needed for this.') },
  [Notify.WINDOW_SIZE_ERROR]: { tone: 'info', text: text('This tool works best on a screen 12 inches or larger.') },
  [Notify.NOT_READY]: { tone: 'info', text: text('This is not available yet.') },
  [Notify.NO_CONTENT]: { tone: 'info', text: text('There is no content here.') },
  [Notify.ROLE_REQUEST_SUBMIT_SUCCESS]: { tone: 'success', text: text('Your request has been submitted.') },
  [Notify.ROLE_REQUEST_SUBMIT_FAILURE]: { tone: 'error', text: text('Your request could not be submitted. Try again.') },

  // Widgets and generated code
  [Notify.DUPLICTE]: { tone: 'warning', text: text('Some IDs were not added because they are duplicates.') },
  [Notify.DELETE]: { tone: 'warning', text: text('Delete the data in the "Paste Generated Code" tab.') },
  [Notify.RESOLUTION_MISMATCH]: { tone: 'warning', text: text('Check the number of columns this widget needs.') },
  [Notify.MULTI_STRIP_VIOLATION]: { tone: 'warning', text: text('Choose automatic height to fix the alignment.') },

  // Quiz and assessment editor
  [Notify.RESOURCE_NO_QUIZ]: { tone: 'warning', text: text('Add at least one question.') },
  [Notify.ASSESSMENT_MIN_QUIZ]: { tone: 'warning', text: text('An assessment needs at least 10 questions.') },
  [Notify.MAX_QUIZ_REACHED]: { tone: 'warning', text: text('You have reached the most questions allowed.') },
  [Notify.MAX_OPTIONS_REACHED]: { tone: 'warning', text: text('You have reached the most options allowed.') },
  [Notify.QUESTION_EMPTY]: { tone: 'warning', text: text('The question cannot be empty.') },
  [Notify.QUESTION_SPACES_ALONE]: { tone: 'warning', text: text('The question cannot be only spaces.') },
  [Notify.OPTION_EMPTY]: { tone: 'warning', text: text('Options cannot be empty.') },
  [Notify.OPTION_SPACES_ALONE]: { tone: 'warning', text: text('Options cannot be only spaces.') },
  [Notify.MCQ_NO_OPTION_CORRECT]: { tone: 'warning', text: text('Mark at least one option as correct.') },
  [Notify.MCQ_ALL_OPTIONS_CORRECT]: { tone: 'warning', text: text('Not every option can be correct.') },
  [Notify.FILLUPS_BLANKS_OPTIONS]: { tone: 'warning', text: text('Each blank needs its own answer.') },
  [Notify.DURATION_CANT_BE_GREATER]: { tone: 'warning', text: question("The question's time is after the end of the video.") },
  [Notify.INVALID_QUESTION]: { tone: 'warning', text: question('The question cannot be empty.') },
  [Notify.INVALID_OPTION]: { tone: 'warning', text: question('Options cannot be empty.') },
  [Notify.INVALID_IS_CORRECT]: { tone: 'warning', text: question('Mark at least one option as correct.') },
  [Notify.INVALID_MIN_OPTION]: { tone: 'warning', text: question('Add at least 2 options.') },
  [Notify.QUESTION_DURATION_CANT_BE_0]: { tone: 'warning', text: question("The question's time cannot be 0.") },
  [Notify.INVALID_ANSWER_INFO]: { tone: 'warning', text: question('The answer explanation cannot be empty.') },
  [Notify.DUPLICATE_TIMESTAMP]: { tone: 'warning', text: question('Each question needs its own time.') },

  // Web module editor
  [Notify.WEB_MODULE_MIN_PAGE_REQUIRED]: { tone: 'warning', text: text('A module needs at least one page.') },
  [Notify.WEB_MODULE_PAGE_EMPTY]: { tone: 'warning', text: text('The page cannot be empty.') },
  [Notify.WEB_MODULE_AUDIO_ALL_LANGUAGES_PRESENT]: { tone: 'info', text: text('Audio is already added for every language.') },

  // Class diagram editor
  [Notify.EMPTY_PROBLEM_STATEMENT]: { tone: 'warning', text: text('The question cannot be empty.') },
  [Notify.CLASS_DIAGRAM_NO_CLASS]: { tone: 'warning', text: text('Add at least one class.') },
  [Notify.EMPTY_CLASS_NAME]: { tone: 'warning', text: text('The class name cannot be empty.') },
  [Notify.CLASS_NO_ATTRIBUTE_NO_METHOD]: { tone: 'warning', text: text('A class needs at least one attribute or method.') },
  [Notify.CLASS_USED_IN_RELATION]: { tone: 'warning', text: text('This class is used in a relation, so it cannot be deleted.') },
  [Notify.CLASS_NAME_TAKEN]: { tone: 'warning', text: text('This class is already defined.') },
  [Notify.RELATION_MIN_CLASS_REQUIRED]: { tone: 'warning', text: text('Add at least two classes to create a relation.') },
  [Notify.RELATION_EXISTS]: { tone: 'warning', text: text('This relation is already declared.') },
}

/** The message for a type; an unknown one still says something, by its name. */
export function notificationMessage(type: unknown): NotificationMessage {
  const known = NOTIFICATION_MESSAGES[type as Notify]
  if (known) {
    return known
  }
  const failed = typeof type === 'string' && /FAIL|ERROR/i.test(type)
  return failed ? { tone: 'error', text: text('That did not work. Try again.') } : { tone: 'info', text: text('Done') }
}
