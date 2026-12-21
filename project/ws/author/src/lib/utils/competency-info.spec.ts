import {
  cleanName,
  competencyLanguage,
  competencyRefs,
  courseCompetencyInfo,
  levelChildCompetencyInfo,
  officialLevelName,
  parseCompetencyInfo,
  relabelCompetencies,
  sameCompetencyInfo,
  selfAssessmentCompetencyInfo,
  storedLevelLinks,
} from './competency-info'

describe('competency-info', () => {
  const competency = { id: '296', name: 'Conducts Community based events' }

  describe('cleanName', () => {
    it('collapses line breaks and runs of spaces into one line', () => {
      expect(cleanName(' Administers TD \r\n -Maintains  a line-list ')).toBe('Administers TD -Maintains a line-list')
    })

    it.each([[undefined], [null], [3]])('returns "" for %p', value => {
      expect(cleanName(value)).toBe('')
    })
  })

  describe('competencyRefs', () => {
    it('reads the array, the JSON string and the single object of older content', () => {
      const entry = { competencyId: 296, competencyName: 'Conducts Community based events' }
      expect(competencyRefs([entry])).toEqual([competency])
      expect(competencyRefs(JSON.stringify([entry]))).toEqual([competency])
      expect(competencyRefs(entry)).toEqual([competency])
    })

    it('keeps one entry per competency id, in order, and skips entries without an id', () => {
      expect(
        competencyRefs([
          { competencyId: 'UP-C2', competencyName: 'A', level: '1' },
          { competencyId: 'UP-C2', competencyName: 'A', level: '2' },
          { competencyName: 'No id' },
          { competencyId: '  ', competencyName: 'Blank id' },
          { competencyId: '7' },
        ]),
      ).toEqual([
        { id: 'UP-C2', name: 'A' },
        { id: '7', name: '' },
      ])
    })

    it.each([[undefined], [null], [''], ['not json'], [[]]])('returns [] for %p', value => {
      expect(competencyRefs(value)).toEqual([])
    })
  })

  describe('selfAssessmentCompetencyInfo', () => {
    it('lists every level with its child, in level order, id kept a string', () => {
      expect(
        selfAssessmentCompetencyInfo(competency, [
          { level: 3, name: 'Counsels  PW', identifier: 'do_3' },
          { level: 1, name: 'Understands', identifier: 'do_1' },
        ]),
      ).toEqual([
        {
          id: '296',
          name: 'Conducts Community based events',
          levels: [
            { level: 1, name: 'Understands', identifier: 'do_1' },
            { level: 3, name: 'Counsels PW', identifier: 'do_3' },
          ],
        },
      ])
    })

    it('records the competency with no levels before any child exists', () => {
      expect(selfAssessmentCompetencyInfo(competency, [])).toEqual([{ ...competency, levels: [] }])
    })
  })

  describe('levelChildCompetencyInfo', () => {
    it('holds only the child level, with no identifier', () => {
      expect(levelChildCompetencyInfo(competency, { level: 5, name: 'फ़ॉलोअप देखभाल' })).toEqual([
        { ...competency, levels: [{ level: 5, name: 'फ़ॉलोअप देखभाल' }] },
      ])
    })
  })

  describe('parseCompetencyInfo', () => {
    const value = [{ ...competency, levels: [{ level: 1, name: 'Understands', identifier: 'do_1' }] }]

    it('reads the stored array and a JSON string', () => {
      expect(parseCompetencyInfo(value)).toEqual(value)
      expect(parseCompetencyInfo(JSON.stringify(value))).toEqual(value)
    })

    it('reads a single object and numeric ids', () => {
      expect(parseCompetencyInfo({ id: 296, name: 'X', levels: [{ level: '2', name: 'Two' }] })).toEqual([
        { id: '296', name: 'X', levels: [{ level: 2, name: 'Two' }] },
      ])
    })

    it('drops malformed parts and sorts levels', () => {
      expect(
        parseCompetencyInfo([
          { name: 'No id', levels: [] },
          null,
          {
            id: '1',
            levels: [
              { level: 'x' },
              { level: '' },
              { level: null },
              { level: 1.5 },
              { level: true },
              { level: 3, identifier: '' },
              { level: 2, name: 7 },
            ],
          },
        ]),
      ).toEqual([
        {
          id: '1',
          name: '',
          levels: [
            { level: 2, name: '' },
            { level: 3, name: '' },
          ],
        },
      ])
    })

    it.each([[undefined], [null], [''], ['not json'], [[]]])('returns [] for %p', raw => {
      expect(parseCompetencyInfo(raw)).toEqual([])
    })
  })

  describe('storedLevelLinks', () => {
    const stored = [
      {
        id: '296',
        name: 'A',
        levels: [
          { level: 2, name: 'Two', identifier: 'do_2' },
          { level: 3, name: 'No child' },
        ],
      },
      { id: '9', name: 'B', levels: [{ level: 1, name: 'One', identifier: 'do_9' }] },
    ]

    it('returns the levels that name a child', () => {
      expect(storedLevelLinks(stored)).toEqual([
        { level: 2, name: 'Two', identifier: 'do_2' },
        { level: 1, name: 'One', identifier: 'do_9' },
      ])
    })

    it('keeps only one competency when asked', () => {
      expect(storedLevelLinks(stored, '296')).toEqual([{ level: 2, name: 'Two', identifier: 'do_2' }])
    })

    it('returns [] when nothing is stored', () => {
      expect(storedLevelLinks(undefined)).toEqual([])
    })
  })

  describe('officialLevelName', () => {
    const levels = [
      { levelNumber: 1, levelName: 'Basic \r\n care' },
      { level: '2', name: 'Advanced' },
    ]

    it('reads levelNumber/levelName and level/name, on one line', () => {
      expect(officialLevelName(levels, 1)).toBe('Basic care')
      expect(officialLevelName(levels, 2)).toBe('Advanced')
    })

    it('returns "" for an unknown level or no levels', () => {
      expect(officialLevelName(levels, 4)).toBe('')
      expect(officialLevelName(undefined, 1)).toBe('')
    })
  })

  describe('courseCompetencyInfo', () => {
    const names: Record<number, string> = { 1: 'Understands', 2: 'Organises', 5: 'Follow up' }

    it('names the competency from competencyName when it gives one, else from competencies_v1', () => {
      const entries = [
        { competencyId: '296', competencyName: 'English  name', level: 1 },
        { competencyId: '7', competencyName: 'Other', level: 1 },
      ]
      expect(
        courseCompetencyInfo(
          entries,
          () => 'x',
          [],
          id => (id === '296' ? ' हिंदी नाम ' : ''),
        ).map(info => info.name),
      ).toEqual(['हिंदी नाम', 'Other'])
      // without one, competencies_v1's name on one line
      expect(courseCompetencyInfo(entries, () => 'x')[0].name).toBe('English name')
    })

    it('groups the competencies_v1 entries into one competency with its levels, in order', () => {
      expect(
        courseCompetencyInfo(
          [
            { competencyId: '296', competencyName: competency.name, level: '5' },
            { competencyId: '296', competencyName: competency.name, level: '1' },
            { competencyId: '296', competencyName: competency.name, level: '2' },
            { competencyId: '296', competencyName: competency.name, level: '2' },
          ],
          (_id, level) => names[level] ?? '',
        ),
      ).toEqual([
        {
          ...competency,
          levels: [
            { level: 1, name: 'Understands' },
            { level: 2, name: 'Organises' },
            { level: 5, name: 'Follow up' },
          ],
        },
      ])
    })

    it('keeps a competency without levels, and the previous name for a level it cannot name', () => {
      expect(
        courseCompetencyInfo(
          JSON.stringify([
            { competencyId: 'A', competencyName: 'No levels' },
            { competencyId: 'B', competencyName: 'B', level: '4' },
            { competencyId: 'B', competencyName: 'B', level: 'x' },
          ]),
          () => '',
          [{ id: 'B', name: 'B', levels: [{ level: 4, name: 'Kept' }] }],
        ),
      ).toEqual([
        { id: 'A', name: 'No levels', levels: [] },
        { id: 'B', name: 'B', levels: [{ level: 4, name: 'Kept' }] },
      ])
    })

    it('returns [] for no competencies', () => {
      expect(courseCompetencyInfo([], () => 'x')).toEqual([])
      expect(courseCompetencyInfo(undefined, () => 'x')).toEqual([])
    })
  })

  describe('sameCompetencyInfo', () => {
    const a = {
      id: '1',
      name: 'A',
      levels: [
        { level: 1, name: 'One', identifier: 'do_1' },
        { level: 2, name: 'Two', identifier: 'do_2' },
      ],
    }

    it('is true for the same content in any order', () => {
      const reordered = { ...a, levels: [...a.levels].reverse() }
      expect(sameCompetencyInfo([a], [reordered])).toBe(true)
    })

    it.each([
      ['a different level name', [{ ...a, levels: [a.levels[0], { ...a.levels[1], name: 'Renamed' }] }]],
      ['a different child', [{ ...a, levels: [a.levels[0], { ...a.levels[1], identifier: 'do_9' }] }]],
      ['a missing level', [{ ...a, levels: [a.levels[0]] }]],
      ['a different competency name', [{ ...a, name: 'B' }]],
      ['nothing', []],
    ])('is false for %s', (_case, other) => {
      expect(sameCompetencyInfo([a], other)).toBe(false)
    })
  })

  describe('competencyLanguage', () => {
    it('keeps a language code', () => {
      expect(competencyLanguage('hi')).toBe('hi')
      expect(competencyLanguage(' en ')).toBe('en')
    })

    it('maps the full names older content stores to codes', () => {
      expect(competencyLanguage('English')).toBe('en')
      expect(competencyLanguage('HINDI')).toBe('hi')
      expect(competencyLanguage('Kannada')).toBe('kn')
      expect(competencyLanguage('Assamese')).toBe('as')
      expect(competencyLanguage('Odia')).toBe('or')
    })

    it('reads the first entry of a list', () => {
      expect(competencyLanguage(['Hindi', 'en'])).toBe('hi')
    })

    it('passes an unknown value through and gives "" for none', () => {
      expect(competencyLanguage('ta')).toBe('ta')
      expect(competencyLanguage(undefined)).toBe('')
      expect(competencyLanguage(null)).toBe('')
      expect(competencyLanguage(42)).toBe('')
      expect(competencyLanguage([])).toBe('')
    })
  })

  describe('relabelCompetencies', () => {
    const english = [
      { entityId: 'UP-C2', name: 'Pregnancy Identification' },
      { entityId: '101', name: '  Birth   Planning ' },
    ]
    const hindi = [
      { competencyId: 'UP-C2', competencyName: 'गर्भावस्था की पहचान', level: '1' },
      { competencyId: 'UP-C2', competencyName: 'गर्भावस्था की पहचान', level: '3' },
      { competencyId: 101, competencyName: 'जन्म योजना', level: 2 },
    ]

    it('names each competency from the other language list and keeps ids and levels', () => {
      const result = relabelCompetencies(hindi, english)
      expect(result.competencies).toEqual([
        { competencyId: 'UP-C2', competencyName: 'Pregnancy Identification', level: '1' },
        { competencyId: 'UP-C2', competencyName: 'Pregnancy Identification', level: '3' },
        { competencyId: 101, competencyName: 'Birth Planning', level: 2 },
      ])
      expect(result.changed).toBe(true)
      expect(result.missing).toEqual([])
    })

    it('reads a stringified competencies_v1 and leaves the input untouched', () => {
      const raw = JSON.stringify(hindi)
      expect(relabelCompetencies(raw, english).competencies[0].competencyName).toBe('Pregnancy Identification')
      expect(hindi[0].competencyName).toBe('गर्भावस्था की पहचान')
    })

    it('keeps the name of a competency the list lacks, and reports it once', () => {
      const result = relabelCompetencies(
        [
          { competencyId: 'UP-C14', competencyName: 'Normal delivery', level: 1 },
          { competencyId: 'UP-C14', competencyName: 'Normal delivery', level: 2 },
        ],
        english,
      )
      expect(result.competencies.map(entry => entry.competencyName)).toEqual(['Normal delivery', 'Normal delivery'])
      expect(result.missing).toEqual(['Normal delivery'])
      expect(result.changed).toBe(false)
    })

    it('says nothing changed when the names are already in that language', () => {
      const result = relabelCompetencies([{ competencyId: 'UP-C2', competencyName: 'Pregnancy Identification', level: 1 }], english)
      expect(result.changed).toBe(false)
    })

    it('skips malformed entries and survives a missing list', () => {
      expect(relabelCompetencies([null, 'x', { competencyName: 'No id' }], undefined)).toEqual({
        competencies: [{ competencyName: 'No id' }],
        missing: [],
        changed: false,
      })
    })
  })
})
