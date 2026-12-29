import { hasChip, uniqueChips } from './chips'

describe('chip helpers', () => {
  it('matches text chips ignoring case and spaces', () => {
    expect(hasChip(['ANM'], ' anm ')).toBe(true)
    expect(hasChip(['ANM'], 'GNM')).toBe(false)
  })

  it('matches people by id when both have one, whatever the name', () => {
    expect(hasChip([{ id: 'u1', name: 'Reviewer Aastrika' }], { id: 'u1', name: 'Renamed' })).toBe(true)
    expect(hasChip([{ id: 'u1', name: 'Same Name' }], { id: 'u2', name: 'Same Name' })).toBe(false)
  })

  it('matches people by name when either has no id (typed authors)', () => {
    expect(hasChip([{ id: '', name: 'Likhith' }], { id: '', name: 'likhith' })).toBe(true)
    expect(hasChip([{ id: 'u1', name: 'Likhith' }], { id: '', name: 'Likhith' })).toBe(true)
  })

  it('never treats an empty chip as a match, and copes with no list', () => {
    expect(hasChip([''], '')).toBe(false)
    expect(hasChip(null, 'ANM')).toBe(false)
    expect(hasChip(undefined, 'ANM')).toBe(false)
  })

  it('drops later repeats and keeps the order', () => {
    expect(uniqueChips(['ANM', 'GNM', 'anm', 'ASHA', 'GNM'])).toEqual(['ANM', 'GNM', 'ASHA'])
    expect(
      uniqueChips([
        { id: 'u1', name: 'A' },
        { id: 'u1', name: 'A' },
        { id: 'u2', name: 'B' },
      ]),
    ).toEqual([
      { id: 'u1', name: 'A' },
      { id: 'u2', name: 'B' },
    ])
  })

  it('leaves anything that is not a list alone', () => {
    expect(uniqueChips('ANM')).toBe('ANM')
    expect(uniqueChips(null)).toBeNull()
    const date = new Date()
    expect(uniqueChips(date)).toBe(date)
  })
})
