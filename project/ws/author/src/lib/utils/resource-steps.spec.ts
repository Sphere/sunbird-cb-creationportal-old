import { LoaderService } from '@ws/author/src/lib/services/loader.service'

import { COURSE_STEP, ResourceStepTracker, nameInTree, notSentMessage, resourceStepId, startResourceSteps } from './resource-steps'

describe('resource steps', () => {
  const tree = {
    identifier: 'do_course',
    name: 'Course',
    children: [
      { identifier: 'do_m1', name: 'Module 1', children: [{ identifier: 'do_r1', name: '  Video one ' }] },
      { identifier: 'do_r2', name: 'Quiz two' },
      { identifier: 'do_r3' },
    ],
  }

  describe('nameInTree', () => {
    it('finds a node at any depth, trimmed', () => {
      expect(nameInTree(tree, 'do_r1')).toBe('Video one')
      expect(nameInTree(tree, 'do_r2')).toBe('Quiz two')
      expect(nameInTree(tree, 'do_course')).toBe('Course')
    })

    it('gives an empty name for a missing node, a node with no name, or no tree', () => {
      expect(nameInTree(tree, 'do_none')).toBe('')
      expect(nameInTree(tree, 'do_r3')).toBe('')
      expect(nameInTree(null, 'do_r1')).toBe('')
      expect(nameInTree(undefined, 'do_r1')).toBe('')
    })
  })

  describe('startResourceSteps', () => {
    let loader: LoaderService

    beforeEach(() => {
      jest.useFakeTimers()
      loader = new LoaderService()
    })
    afterEach(() => jest.useRealTimers())

    it('lists each resource by name, then the course, all waiting', () => {
      startResourceSteps(loader, {
        title: 'Sending for review',
        detail: 'Course',
        resources: [{ identifier: 'do_r1' }, { identifier: 'do_r2' }],
        tree,
        courseStep: 'Sending the course for review',
      })
      expect(loader.progress.value).toEqual({
        title: 'Sending for review',
        detail: 'Course',
        steps: [
          { id: 'resource-do_r1', label: 'Video one', state: 'pending' },
          { id: 'resource-do_r2', label: 'Quiz two', state: 'pending' },
          { id: COURSE_STEP, label: 'Sending the course for review', state: 'pending' },
        ],
      })
    })

    it('numbers a resource with no name, skips repeats and bad entries, and leaves out the course step when not asked', () => {
      startResourceSteps(loader, {
        title: 'Publishing the course',
        resources: [{ identifier: 'do_r3' }, { identifier: 'do_r3' }, null as any, { identifier: 7 } as any, { identifier: 'do_r2' }],
        tree,
      })
      expect(loader.progress.value!.steps.map(step => `${step.id}:${step.label}`)).toEqual([
        'resource-do_r3:Resource 1',
        'resource-do_r2:Quiz two',
      ])
      expect(loader.progress.value!.detail).toBeUndefined()
    })

    it('treats an empty detail as none', () => {
      startResourceSteps(loader, { title: 'T', detail: '', resources: [], tree })
      expect(loader.progress.value!.detail).toBeUndefined()
    })
  })

  describe('ResourceStepTracker', () => {
    const loader = { setStep: jest.fn() } as any

    beforeEach(() => loader.setStep.mockClear())

    it('starts each resource and closes the previous one: a raised tally is done, anything else failed', () => {
      const steps = new ResourceStepTracker(loader)
      let flag = 0
      steps.next('do_a', flag)
      flag += 1
      steps.next('do_b', flag)
      flag -= 1
      steps.next('do_c', flag)
      steps.finish(flag)
      expect(loader.setStep.mock.calls).toEqual([
        [resourceStepId('do_a'), 'active'],
        [resourceStepId('do_a'), 'done'],
        [resourceStepId('do_b'), 'active'],
        [resourceStepId('do_b'), 'failed'],
        [resourceStepId('do_c'), 'active'],
        [resourceStepId('do_c'), 'failed'],
      ])
      expect(steps.failed).toBe(2)
    })

    it('closes nothing when nothing was started, and finishes only once', () => {
      const steps = new ResourceStepTracker(loader)
      steps.finish(3)
      expect(loader.setStep).not.toHaveBeenCalled()
      steps.next('do_a', 0)
      steps.finish(1)
      steps.finish(1)
      expect(loader.setStep).toHaveBeenCalledTimes(2)
      expect(steps.failed).toBe(0)
    })
  })

  describe('notSentMessage', () => {
    it('names how many resources were not sent', () => {
      expect(notSentMessage(1)).toBe('1 resource could not be sent for review, so the course was not sent. Check it and try again.')
      expect(notSentMessage(3)).toBe('3 resources could not be sent for review, so the course was not sent. Check them and try again.')
    })

    it('falls back to a plain message when no resource is to blame', () => {
      expect(notSentMessage(0)).toBe('The course could not be sent for review. Try again.')
    })
  })
})
