import {
  buildCompetencyLevels,
  levelChangeMessage,
  levelChildName,
  levelFromName,
  levelsOfCompetency,
  mergeCompetencyLevels,
  orderByLevel,
  parseCompetencyLevels,
  planCompetencyChange,
  sameCompetencyLevels,
  withCompetencyLevel,
} from './competency-levels'

describe('competency-levels', () => {
  describe('levelFromName', () => {
    it.each([
      ['Level 1 : Basic', 1, 'Basic'],
      ['Level 3 : Resource', 3, 'Resource'],
      ['Level 10 : Expert practitioner', 10, 'Expert practitioner'],
      ['Level 2: Advanced', 2, 'Advanced'],
      ['  level 4 :  Spaced  ', 4, 'Spaced'],
      ['Level 2 : टीकाकरण', 2, 'टीकाकरण'],
      ['Level 5 : Has : a colon', 5, 'Has : a colon'],
      ['Level 6', 6, ''],
      // hand-typed forms found on stage
      ['level 1-Knows the guidelines', 1, 'Knows the guidelines'],
      ['Level 2 -Understands eligibility', 2, 'Understands eligibility'],
      ['LEVEL 5- Performs insertion', 5, 'Performs insertion'],
      ['Level 5 : - Interprets results', 5, 'Interprets results'],
      ['L1 समुदाय आधारित गतिविधियों का आयोजन ', 1, 'समुदाय आधारित गतिविधियों का आयोजन'],
    ])('reads %s', (name, level, levelName) => {
      expect(levelFromName(name)).toEqual({ level, name: levelName })
    })

    it.each([
      ['Assessment'],
      ['Resource 1'],
      ['My Level 1 : Basic'],
      ['Level : Basic'],
      ['LAM'],
      ['IUCD/PPIUCD'],
      [''],
      [undefined],
      [null],
      [7],
    ])('returns null for %p', name => {
      expect(levelFromName(name)).toBeNull()
    })
  })

  describe('mergeCompetencyLevels', () => {
    const stored = [
      { level: 2, name: 'Diagnostic Testing', identifier: 'do_2' },
      { level: 1, name: 'Old name', identifier: 'do_1' },
      { level: 5, name: 'Gone', identifier: 'do_gone' },
    ]

    it('takes levels from names, keeps stored links for unnamed children, drops removed children', () => {
      const children = [
        { identifier: 'do_1', name: 'Level 1 : Basic' },
        { identifier: 'do_2', name: 'Diagnostic Testing' },
        { identifier: 'do_3', name: 'Assessment' },
      ]
      expect(mergeCompetencyLevels(children, stored)).toEqual([
        { level: 1, name: 'Basic', identifier: 'do_1' },
        { level: 2, name: 'Diagnostic Testing', identifier: 'do_2' },
      ])
    })

    it('returns an empty map for no children', () => {
      expect(mergeCompetencyLevels(undefined, stored)).toEqual([])
      expect(mergeCompetencyLevels([], stored)).toEqual([])
    })
  })

  describe('buildCompetencyLevels', () => {
    it('maps each level child to its level, ordered by level', () => {
      expect(
        buildCompetencyLevels([
          { identifier: 'do_3', name: 'Level 3 : Expert' },
          { identifier: 'do_1', name: 'Level 1 : Basic' },
        ]),
      ).toEqual([
        { level: 1, name: 'Basic', identifier: 'do_1' },
        { level: 3, name: 'Expert', identifier: 'do_3' },
      ])
    })

    it('takes the level from the name, not the position -- the gap a failed level leaves stays a gap', () => {
      const links = buildCompetencyLevels([
        { identifier: 'do_a', name: 'Level 1 : Basic' },
        { identifier: 'do_b', name: 'Level 3 : Expert' },
      ])
      expect(links.map(link => link.level)).toEqual([1, 3])
    })

    it('leaves out children without a level name or an id', () => {
      expect(
        buildCompetencyLevels([
          { identifier: 'do_1', name: 'Assessment' },
          { identifier: '', name: 'Level 1 : Basic' },
          { name: 'Level 2 : Advanced' },
          null,
          { identifier: 'do_3', name: 'Level 3 : Expert' },
        ]),
      ).toEqual([{ level: 3, name: 'Expert', identifier: 'do_3' }])
    })

    it.each([[undefined], [null], ['children'], [{}]])('returns an empty map for %p', children => {
      expect(buildCompetencyLevels(children)).toEqual([])
    })
  })

  describe('withCompetencyLevel', () => {
    it('adds a link in level order without changing the original map', () => {
      const links = [{ level: 2, name: 'Advanced', identifier: 'do_2' }]
      const next = withCompetencyLevel(links, { level: 1, name: 'Basic', identifier: 'do_1' })
      expect(next).toEqual([
        { level: 1, name: 'Basic', identifier: 'do_1' },
        { level: 2, name: 'Advanced', identifier: 'do_2' },
      ])
      expect(links).toHaveLength(1)
    })

    it('replaces an earlier link for the same child', () => {
      const next = withCompetencyLevel([{ level: 1, name: 'Old', identifier: 'do_1' }], { level: 2, name: 'New', identifier: 'do_1' })
      expect(next).toEqual([{ level: 2, name: 'New', identifier: 'do_1' }])
    })
  })

  describe('parseCompetencyLevels', () => {
    const links = [
      { level: 1, name: 'Basic', identifier: 'do_1' },
      { level: 2, name: 'Advanced', identifier: 'do_2' },
    ]

    it('reads the array Sunbird Spark returns', () => {
      expect(parseCompetencyLevels(links)).toEqual(links)
    })

    it('reads the JSON string that is sent', () => {
      expect(parseCompetencyLevels(JSON.stringify(links))).toEqual(links)
    })

    it('accepts a level number stored as a string and a missing name', () => {
      expect(parseCompetencyLevels([{ level: '2', identifier: 'do_2' }])).toEqual([{ level: 2, name: '', identifier: 'do_2' }])
    })

    it('drops malformed entries', () => {
      expect(
        parseCompetencyLevels([
          { level: 'x', name: 'Bad', identifier: 'do_x' },
          { level: '', identifier: 'do_y' },
          { level: null, identifier: 'do_n' },
          { level: 1.5, identifier: 'do_f' },
          { level: 1, name: 'No id' },
          null,
          { level: 3, name: 'Expert', identifier: 'do_3' },
        ]),
      ).toEqual([{ level: 3, name: 'Expert', identifier: 'do_3' }])
    })

    it.each([[undefined], [null], [''], ['not json']])('returns an empty map for %p', raw => {
      expect(parseCompetencyLevels(raw)).toEqual([])
    })
  })

  describe('sameCompetencyLevels', () => {
    const a = { level: 1, name: 'Basic', identifier: 'do_1' }
    const b = { level: 2, name: 'Advanced', identifier: 'do_2' }

    it('is true for the same links in any order', () => {
      expect(sameCompetencyLevels([a, b], [b, a])).toBe(true)
    })

    it.each([
      ['a missing link', [a]],
      ['a different level', [a, { ...b, level: 3 }]],
      ['a different name', [a, { ...b, name: 'Renamed' }]],
      ['a different child', [a, { ...b, identifier: 'do_9' }]],
    ])('is false for %s', (_case, other) => {
      expect(sameCompetencyLevels([a, b], other)).toBe(false)
    })
  })

  describe('levelChildName', () => {
    it('names a level child the way creation does', () => {
      expect(levelChildName({ level: 3, name: 'Advanced' })).toBe('Level 3 : Advanced')
      expect(levelFromName(levelChildName({ level: 3, name: 'Advanced' }))).toEqual({ level: 3, name: 'Advanced' })
    })

    it('collapses line breaks and repeated spaces from official level names into one line', () => {
      expect(levelChildName({ level: 5, name: 'Administers TD/booster as per protocol \n-Maintains a line-list' })).toBe(
        'Level 5 : Administers TD/booster as per protocol -Maintains a line-list',
      )
      expect(levelChildName({ level: 2, name: 'Identify\r\n\r\nClassify  waste ' })).toBe('Level 2 : Identify Classify waste')
      expect(levelChildName({ level: 1, name: ' \r\n ' })).toBe('Level 1 : Resource')
    })
  })

  describe('levelsOfCompetency', () => {
    it('reads entity levels in level order', () => {
      expect(
        levelsOfCompetency([
          { levelNumber: 2, levelName: 'Advanced', description: 'Two' },
          { levelNumber: 1, levelName: 'Basic' },
        ]),
      ).toEqual([
        { level: 1, name: 'Basic', description: '' },
        { level: 2, name: 'Advanced', description: 'Two' },
      ])
    })

    it('accepts the older level/name shape and a level number as a string', () => {
      expect(levelsOfCompetency([{ level: '3', name: 'Expert' }])).toEqual([{ level: 3, name: 'Expert', description: '' }])
    })

    it('names a level with no name "Resource", as before', () => {
      expect(levelsOfCompetency([{ level: 3 }])).toEqual([{ level: 3, name: 'Resource', description: '' }])
    })

    it('leaves out levels without a whole level number and keeps the first of a repeated one', () => {
      expect(
        levelsOfCompetency([
          { levelName: 'No number' },
          { levelNumber: 'x' },
          { levelNumber: 1.5 },
          { levelNumber: 1, levelName: 'First' },
          { levelNumber: 1, levelName: 'Repeat' },
        ]),
      ).toEqual([{ level: 1, name: 'First', description: '' }])
    })

    it.each([[undefined], [null], ['levels']])('returns no levels for %p', levels => {
      expect(levelsOfCompetency(levels)).toEqual([])
    })
  })

  describe('planCompetencyChange', () => {
    const nutrition = levelsOfCompetency([
      { levelNumber: 1, levelName: 'Aware' },
      { levelNumber: 2, levelName: 'Informed' },
      { levelNumber: 3, levelName: 'Skilled' },
      { levelNumber: 4, levelName: 'Leader' },
    ])

    it('keeps each child at its level number and adds the level that was missing', () => {
      // Created for a 4-level competency whose Level 2 failed to create.
      const plan = planCompetencyChange(
        [
          { identifier: 'do_A', name: 'Level 1 : Basic' },
          { identifier: 'do_B', name: 'Level 3 : Proficient' },
          { identifier: 'do_C', name: 'Level 4 : Expert' },
        ],
        [],
        nutrition,
      )
      expect(plan.renames).toEqual([
        { level: 1, name: 'Aware', description: '', identifier: 'do_A' },
        { level: 3, name: 'Skilled', description: '', identifier: 'do_B' },
        { level: 4, name: 'Leader', description: '', identifier: 'do_C' },
      ])
      expect(plan.toCreate).toEqual([{ level: 2, name: 'Informed', description: '' }])
      expect(plan.unmatched).toEqual([])
    })

    it('adds the levels a smaller self assessment has no child for', () => {
      const plan = planCompetencyChange(
        [
          { identifier: 'do_A', name: 'Level 1 : Basic' },
          { identifier: 'do_B', name: 'Level 2 : Intermediate' },
        ],
        [],
        nutrition,
      )
      expect(plan.renames.map(rename => rename.identifier)).toEqual(['do_A', 'do_B'])
      expect(plan.toCreate.map(spec => spec.level)).toEqual([3, 4])
    })

    it('keeps a child whose level the new competency does not have', () => {
      const plan = planCompetencyChange(
        [
          { identifier: 'do_A', name: 'Level 1 : Basic' },
          { identifier: 'do_E', name: 'Level 5 : Master' },
        ],
        [],
        nutrition.slice(0, 1),
      )
      expect(plan.renames.map(rename => rename.identifier)).toEqual(['do_A'])
      expect(plan.unmatched).toEqual([{ identifier: 'do_E', name: 'Level 5 : Master' }])
      expect(plan.toCreate).toEqual([])
    })

    it('uses the stored map for a child without a level name', () => {
      const plan = planCompetencyChange(
        [{ identifier: 'do_X', name: 'Assessment' }],
        [{ level: 3, name: 'Old', identifier: 'do_X' }],
        nutrition,
      )
      expect(plan.renames).toEqual([{ level: 3, name: 'Skilled', description: '', identifier: 'do_X' }])
    })

    it('prefers the name the author sees over a stale stored map', () => {
      const plan = planCompetencyChange(
        [{ identifier: 'do_X', name: 'Level 2 : Old' }],
        [{ level: 3, name: 'Old', identifier: 'do_X' }],
        nutrition,
      )
      expect(plan.renames[0].level).toBe(2)
    })

    it('pairs children with no known level by position, after the others take their own levels', () => {
      const plan = planCompetencyChange(
        [
          { identifier: 'do_unknown1' },
          { identifier: 'do_named', name: 'Level 1 : Basic' },
          { identifier: 'do_unknown2', name: 'Assessment' },
        ],
        [],
        nutrition,
      )
      expect(plan.renames.map(rename => [rename.identifier, rename.level])).toEqual([
        ['do_named', 1],
        ['do_unknown1', 2],
        ['do_unknown2', 3],
      ])
      expect(plan.toCreate.map(spec => spec.level)).toEqual([4])
    })

    it('keeps an unnamed child when every level is already taken', () => {
      const plan = planCompetencyChange(
        [{ identifier: 'do_A', name: 'Level 1 : Basic' }, { identifier: 'do_X' }],
        [],
        nutrition.slice(0, 1),
      )
      expect(plan.unmatched).toEqual([{ identifier: 'do_X', name: '' }])
    })

    it('keeps the second of two children at the same level', () => {
      const plan = planCompetencyChange(
        [
          { identifier: 'do_A', name: 'Level 1 : Basic' },
          { identifier: 'do_A2', name: 'Level 1 : Basic again' },
        ],
        [],
        nutrition.slice(0, 1),
      )
      expect(plan.renames.map(rename => rename.identifier)).toEqual(['do_A'])
      expect(plan.unmatched.map(child => child.identifier)).toEqual(['do_A2'])
    })
  })

  describe('orderByLevel', () => {
    it('orders level children by level, with unnamed ones after in their own order', () => {
      const names = new Map<string, unknown>([
        ['do_3', 'Level 3 : C'],
        ['do_x', 'Assessment'],
        ['do_1', 'Level 1 : A'],
        ['do_y', undefined],
        ['do_2', 'Level 2 : B'],
      ])
      expect(orderByLevel(['do_3', 'do_x', 'do_1', 'do_y', 'do_2'], names)).toEqual(['do_1', 'do_2', 'do_3', 'do_x', 'do_y'])
    })
  })

  describe('levelChangeMessage', () => {
    it('is empty when there is nothing to point out', () => {
      expect(levelChangeMessage([], [], [])).toBe('')
    })

    it('names the added levels', () => {
      expect(levelChangeMessage([2], [], [])).toBe('Added Level 2 for this competency. Add questions to it.')
      expect(levelChangeMessage([5, 4], [], [])).toBe('Added Level 4 and Level 5 for this competency. Add questions to them.')
    })

    it('names the levels that failed', () => {
      expect(levelChangeMessage([], [3, 1, 2], [])).toBe(
        'Level 1, Level 2 and Level 3 could not be updated. Choose the competency again to retry.',
      )
    })

    it('names the children kept outside the new competency', () => {
      expect(levelChangeMessage([], [], ['Level 5 : Master'])).toBe(
        '"Level 5 : Master" is not a level of this competency, so it was kept as it is with its questions.',
      )
      expect(levelChangeMessage([], [], ['Level 5 : Master', ''])).toBe(
        '"Level 5 : Master", "Untitled" are not levels of this competency, so they were kept as they are with their questions.',
      )
    })

    it('puts every note in one message', () => {
      expect(levelChangeMessage([4], [2], ['Level 6 : X'])).toBe(
        'Added Level 4 for this competency. Add questions to it. Level 2 could not be updated. Choose the competency again to retry. "Level 6 : X" is not a level of this competency, so it was kept as it is with its questions.',
      )
    })
  })
})
