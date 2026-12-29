import { isPlaceholderResourceName, nameAfterUpload, resourceNameFromFile, RESOURCE_NAME_MAX } from './resource-name'

describe('resource name from an uploaded file', () => {
  describe('isPlaceholderResourceName', () => {
    it.each(['', '   ', null, undefined, 'Resource', 'resource', ' Resource 3 '])('treats %p as a placeholder', value => {
      expect(isPlaceholderResourceName(value)).toBe(true)
    })

    it.each(['PDF', 'Resource notes', 'Week 1', 'My Resource'])('keeps %p, which the author typed', value => {
      expect(isPlaceholderResourceName(value)).toBe(false)
    })
  })

  describe('resourceNameFromFile', () => {
    it('drops the extension and turns separators into spaces', () => {
      expect(resourceNameFromFile('Week_1-intro.final.pdf')).toBe('Week 1 intro final')
    })

    it('keeps a name without separators as it is', () => {
      expect(resourceNameFromFile('TestBihar14122026822da145certificate2.pdf')).toBe('TestBihar14122026822da145certificate2')
    })

    it('uses only the last part of a path', () => {
      expect(resourceNameFromFile('C:\\fakepath\\lesson  two.mp4')).toBe('lesson two')
    })

    it('is empty for no file', () => {
      expect(resourceNameFromFile('')).toBe('')
      expect(resourceNameFromFile(null)).toBe('')
    })

    it('fits the name field', () => {
      const name = resourceNameFromFile(`${'a'.repeat(150)}.zip`)
      expect(name.length).toBe(RESOURCE_NAME_MAX)
    })
  })

  describe('nameAfterUpload', () => {
    it('fills a placeholder name from the file', () => {
      expect(nameAfterUpload('Resource', 'safe_handling.pdf')).toBe('safe handling')
      expect(nameAfterUpload('', 'safe_handling.pdf')).toBe('safe handling')
    })

    it('never replaces a name the author typed', () => {
      expect(nameAfterUpload('Hand washing', 'safe_handling.pdf')).toBe('Hand washing')
    })

    it('keeps the current name when the file name gives nothing', () => {
      expect(nameAfterUpload('Resource', '.pdf')).toBe('Resource')
    })
  })
})
