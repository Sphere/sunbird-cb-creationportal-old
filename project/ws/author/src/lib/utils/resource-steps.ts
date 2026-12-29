import { LoaderService } from '@ws/author/src/lib/services/loader.service'

/** A node of a course tree, as far as naming its resources goes. */
interface NamedNode {
  identifier?: string
  name?: string
  children?: NamedNode[]
}

/** The id of a resource's step on the loading overlay. */
export const resourceStepId = (identifier: string): string => `resource-${identifier}`

/** The id of the step for the course itself, after its resources. */
export const COURSE_STEP = 'course'

/** The name of the node with this identifier anywhere in the tree, or '' when it is not there. */
export function nameInTree(root: NamedNode | null | undefined, identifier: string): string {
  if (!root) {
    return ''
  }
  if (root.identifier === identifier) {
    return typeof root.name === 'string' ? root.name.trim() : ''
  }
  for (const child of root.children ?? []) {
    const found = nameInTree(child, identifier)
    if (found) {
      return found
    }
  }
  return ''
}

/**
 * Show a loop over a course's resources (sending for review, approving, publishing) step by
 * step: one step per resource, by its name, then optionally the course itself. Turning the
 * loader on is left to the caller, as it always was.
 */
export function startResourceSteps(
  loader: LoaderService,
  options: {
    title: string
    detail?: string
    resources: Array<{ identifier: string }>
    /** The course tree the resource names are read from. */
    tree: NamedNode | null | undefined
    /** A last step for the course, after its resources. */
    courseStep?: string
  },
): ResourceStepTracker {
  const seen = new Set<string>()
  const steps: Array<{ id: string; label: string }> = []
  options.resources.forEach(resource => {
    if (!resource || typeof resource.identifier !== 'string' || seen.has(resource.identifier)) {
      return
    }
    seen.add(resource.identifier)
    steps.push({
      id: resourceStepId(resource.identifier),
      label: nameInTree(options.tree, resource.identifier) || `Resource ${steps.length + 1}`,
    })
  })
  if (options.courseStep) {
    steps.push({ id: COURSE_STEP, label: options.courseStep })
  }
  loader.startProgress(options.title, steps, options.detail || undefined)
  return new ResourceStepTracker(loader)
}

/**
 * Follows a loop that counts each resource it gets through in a tally (`flag`): call `next` at
 * the top of each turn and `finish` after the loop. A resource whose turn raised the tally is
 * done; one that lowered it, or left it as it was, is what stops the course going through.
 */
export class ResourceStepTracker {
  /** Resources that did not go through. */
  failed = 0

  private current: string | null = null
  private before = 0

  constructor(private readonly loader: LoaderService) {}

  /** Close the previous resource's step and start this one's. */
  next(identifier: string, flag: number): void {
    this.finish(flag)
    this.current = resourceStepId(identifier)
    this.before = flag
    this.loader.setStep(this.current, 'active')
  }

  /** Close the last resource's step. */
  finish(flag: number): void {
    if (this.current !== null) {
      const done = flag > this.before
      if (!done) {
        this.failed += 1
      }
      this.loader.setStep(this.current, done ? 'done' : 'failed')
      this.current = null
    }
  }
}

/** What the author is told when some resources could not be sent for review. */
export function notSentMessage(failed: number): string {
  if (failed <= 0) {
    return 'The course could not be sent for review. Try again.'
  }
  const resources = failed === 1 ? '1 resource' : `${failed} resources`
  return `${resources} could not be sent for review, so the course was not sent. Check ${failed === 1 ? 'it' : 'them'} and try again.`
}
