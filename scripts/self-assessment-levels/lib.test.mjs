// node --test scripts/self-assessment-levels/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  assess,
  levelsByOfficialName,
  levelChildName,
  childRenameBody,
  competencyOf,
  officialLevelNames,
  planRenames,
  sameRenames,
  editTreeConflict,
  inferSingleLevel,
  levelFromName,
  levelsForTree,
  normaliseIds,
  parseStoredLevels,
  sameLevels,
  systemUpdateBody,
  toCsv,
  verifyAfterWrite,
} from './lib.mjs'

const child = (identifier, name, index, extra = {}) => ({ identifier, name, index, status: 'Draft', ...extra })
const root = (children, extra = {}) => ({
  identifier: 'do_sa',
  name: 'Pregnancy Identification',
  competency: true,
  competencies_v1: '[{"competencyName":"Pregnancy Identification","competencyId":"100"}]',
  mimeType: 'application/vnd.ekstep.content-collection',
  status: 'Draft',
  channel: 'ch1',
  children,
  ...extra,
})
const three = () => [child('do_1', 'Level 1 : Basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3 : Top', 3)]
const map3 = [
  { level: 1, name: 'Basic', identifier: 'do_1' },
  { level: 2, name: 'Mid', identifier: 'do_2' },
  { level: 3, name: 'Top', identifier: 'do_3' },
]

test('levelFromName matches the portal rules', () => {
  assert.deepEqual(levelFromName('Level 1 : Basic'), { level: 1, name: 'Basic' })
  assert.deepEqual(levelFromName('Level 5 : Administers TD\n-Maintains a line-list'), { level: 5, name: 'Administers TD\n-Maintains a line-list' })
  assert.deepEqual(levelFromName('level 2: x'), { level: 2, name: 'x' })
  assert.equal(levelFromName('Assessment'), null)
  assert.equal(levelFromName('My Level 1 : x'), null)
  assert.equal(levelFromName(undefined), null)
})

test('parseStoredLevels: absent is null, string and array are read, junk is dropped', () => {
  assert.equal(parseStoredLevels(undefined), null)
  assert.equal(parseStoredLevels(''), null)
  assert.equal(parseStoredLevels('[]'), null)
  assert.equal(parseStoredLevels([]), null)
  assert.deepEqual(parseStoredLevels('{"not":"a list"}'), [])
  assert.deepEqual(parseStoredLevels(JSON.stringify(map3)), map3)
  assert.deepEqual(parseStoredLevels([...map3].reverse()), map3)
  assert.deepEqual(parseStoredLevels('not json'), [])
  assert.deepEqual(parseStoredLevels([{ level: 'x', identifier: 'a' }, { level: 1 }, { level: null, identifier: 'b' }]), [])
})

test('levelsForTree builds the map from names, not positions, and reports gaps and position mismatches', () => {
  const result = levelsForTree(root([child('do_1', 'Level 1 : A', 1), child('do_3', 'Level 3 : C', 2)]))
  assert.equal(result.ok, true)
  assert.deepEqual(result.links.map(l => l.level), [1, 3])
  assert.deepEqual(result.gaps, [2])
  assert.deepEqual(result.positionMismatch, [{ identifier: 'do_3', index: 2, level: 3 }])
})

test('levelsForTree never guesses', () => {
  assert.equal(levelsForTree(root([])).reason, 'NO_CHILDREN')
  assert.equal(levelsForTree(root([child('do_1', 'Assessment', 1)])).reason, 'UNPARSEABLE_NAME')
  assert.equal(levelsForTree(root([child('do_1', 'Level 1 : A', 1), child('do_2', 'Level 1 : B', 2)])).reason, 'DUPLICATE_LEVEL')
  assert.equal(levelsForTree(root([child('do_1', 'Level 1 : A', 1, { children: [{ identifier: 'x' }] })])).reason, 'NESTED_CHILDREN')
  assert.equal(levelsForTree(root([{ name: 'Level 1 : A', index: 1 }])).reason, 'CHILD_WITHOUT_ID')
})

test('assess: a draft without a map is updated', () => {
  const decision = assess({ edit: root(three()), live: null })
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'MAP_MISSING')
  assert.deepEqual(decision.planned, map3)
  assert.deepEqual(decision.versions, ['draft'])
})

test('assess: a live self assessment with no separate draft is updated from the live tree', () => {
  const live = root(three(), { status: 'Live' })
  const decision = assess({ edit: live, live })
  assert.equal(decision.action, 'UPDATE')
  assert.deepEqual(decision.versions, ['live'])
})

test('assess: live plus a draft must agree', () => {
  const live = root(three(), { status: 'Live' })
  const draft = root(three(), { status: 'Draft' })
  assert.equal(assess({ edit: draft, live }).action, 'UPDATE')
  assert.deepEqual(assess({ edit: draft, live }).versions, ['draft', 'live'])

  const renamed = root([child('do_1', 'Level 2 : Moved', 1), child('do_2', 'Level 1 : Moved', 2), child('do_3', 'Level 3 : Top', 3)])
  const decision = assess({ edit: renamed, live })
  assert.equal(decision.action, 'SKIP')
  assert.equal(decision.reason, 'LIVE_DRAFT_DIFFER')
})

test('assess: draft and live may differ in level names only (a rename not yet published)', () => {
  const live = root(three().map(c => ({ ...c, name: c.name.replace('Basic', 'Old basic'), status: 'Live' })), { status: 'Live' })
  const draft = root(three(), { status: 'Draft' })
  const decision = assess({ edit: draft, live })
  assert.equal(decision.action, 'UPDATE')
  assert.deepEqual(decision.planned, map3)
})

test('assess: a correct existing map is left alone, a different one is not overwritten', () => {
  assert.equal(assess({ edit: root(three(), { competencyLevels: map3 }), live: null }).action, 'ALREADY_OK')
  assert.equal(assess({ edit: root(three(), { competencyLevels: JSON.stringify(map3) }), live: null }).action, 'ALREADY_OK')

  const wrong = [{ level: 9, name: 'Basic', identifier: 'do_1' }]
  const decision = assess({ edit: root(three(), { competencyLevels: wrong }), live: null })
  assert.equal(decision.action, 'SKIP')
  assert.equal(decision.reason, 'EXISTING_MAP_DIFFERS')

  const garbage = assess({ edit: root(three(), { competencyLevels: 'garbage' }), live: null })
  assert.equal(garbage.reason, 'EXISTING_MAP_DIFFERS')
})

test('assess: a map on the draft but not the live version is completed', () => {
  const live = root(three(), { status: 'Live' })
  const draft = root(three(), { competencyLevels: JSON.stringify(map3) })
  const decision = assess({ edit: draft, live })
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'MAP_PARTLY_MISSING')
})

test('assess: skips what is not a self assessment or not safe to touch', () => {
  assert.equal(assess({ edit: root(three(), { competency: false }), live: null }).reason, 'NOT_SELF_ASSESSMENT')
  assert.equal(assess({ edit: root(three(), { competency: 'true' }), live: null }).action, 'UPDATE')
  assert.equal(assess({ edit: root(three(), { mimeType: 'application/pdf' }), live: null }).reason, 'NOT_A_COLLECTION')
  assert.equal(assess({ edit: root(three(), { status: 'Processing' }), live: null }).reason, 'PUBLISH_IN_PROGRESS')
  assert.equal(assess({ edit: root(three(), { status: 'Failed' }), live: null }).reason, 'FAILED_STATUS')
  assert.equal(assess({ edit: root(three()), live: root(three(), { status: 'Retired' }) }).reason, 'RETIRED')
})

test('assess: read failures are errors, never updates', () => {
  assert.equal(assess({ edit: null, editError: 'NOT_FOUND' }).action, 'ERROR')
  assert.equal(assess({ edit: root(three()), live: null, liveError: 'timeout' }).reason, 'LIVE_READ_FAILED')
})

test('assess: a gap or position mismatch is reported but still mapped by name', () => {
  const decision = assess({ edit: root([child('do_1', 'Level 1 : A', 1), child('do_3', 'Level 3 : C', 2)]), live: null })
  assert.equal(decision.action, 'UPDATE')
  assert.deepEqual(decision.gaps, [2])
  assert.equal(decision.positionMismatch.length, 1)
})

test('systemUpdateBody sends only competencyLevels, as a JSON string, under "collection"', () => {
  assert.deepEqual(systemUpdateBody(map3), { request: { collection: { competencyLevels: JSON.stringify(map3) } } })
})

test('verifyAfterWrite passes when only competencyLevels changed', () => {
  const before = { edit: root(three()), live: null }
  const after = { edit: root(three(), { competencyLevels: JSON.stringify(map3), lastUpdatedOn: 'now' }), live: null }
  assert.deepEqual(verifyAfterWrite({ before, after, planned: map3 }), [])
})

test('verifyAfterWrite catches a wrong map, changed children, changed or lost root fields', () => {
  const before = { edit: root(three(), { reviewer: '[]' }), live: root(three(), { status: 'Live' }) }
  const after = {
    edit: root(three().slice(0, 2), { name: 'Changed', competencyLevels: map3 }),
    live: root(three(), { status: 'Live', competencyLevels: '[]' }),
  }
  const problems = verifyAfterWrite({ before, after, planned: map3 })
  assert.ok(problems.some(p => p.startsWith('edit: the children are not as planned')))
  assert.ok(problems.some(p => p === 'edit: root field name changed'))
  assert.ok(problems.some(p => p.startsWith('edit: root fields disappeared: reviewer')))
  assert.ok(problems.some(p => p.startsWith('live: competencyLevels is')))
})

test('verifyAfterWrite reports a version that cannot be read back', () => {
  const before = { edit: root(three()), live: root(three(), { status: 'Live' }) }
  const problems = verifyAfterWrite({ before, after: { edit: root(three(), { competencyLevels: map3 }), live: null }, planned: map3 })
  assert.deepEqual(problems, ['live: could not be read back'])
})

test('normaliseIds strips .img and repeats', () => {
  assert.deepEqual(normaliseIds(['do_1.img', 'do_1', ' do_2 ', '', null, 'do_2']), ['do_1', 'do_2'])
})

test('sameLevels ignores order and compares every field', () => {
  assert.equal(sameLevels(map3, [...map3].reverse()), true)
  assert.equal(sameLevels(map3, map3.slice(1)), false)
  assert.equal(sameLevels(null, map3), false)
})

test('toCsv quotes commas, quotes and newlines', () => {
  const csv = toCsv([{ identifier: 'do_1', name: 'A, "B"\nC', plannedMap: map3 }])
  assert.match(csv, /^identifier,name,/)
  assert.match(csv, /"A, ""B""\nC"/)
})

test('levelFromName reads the hand-typed forms found on stage, never a topic name', () => {
  assert.deepEqual(levelFromName('level 1-Knows the guidelines of PPIUCD/IUCD'), { level: 1, name: 'Knows the guidelines of PPIUCD/IUCD' })
  assert.deepEqual(levelFromName('Level 2 -Understands eligibility'), { level: 2, name: 'Understands eligibility' })
  assert.deepEqual(levelFromName('LEVEL 5- Performs asceptic insertion'), { level: 5, name: 'Performs asceptic insertion' })
  assert.deepEqual(levelFromName('Level 5 : - Interprets results'), { level: 5, name: 'Interprets results' })
  assert.deepEqual(levelFromName('Level 1-मातृ पोषण'), { level: 1, name: 'मातृ पोषण' })
  assert.deepEqual(levelFromName('L1 समुदाय आधारित गतिविधियों का आयोजन '), { level: 1, name: 'समुदाय आधारित गतिविधियों का आयोजन' })
  assert.deepEqual(levelFromName('Level 12 : x'), { level: 12, name: 'x' })
  for (const topic of ['LAM', 'IUCD/PPIUCD', 'Kangaroo Mother Care', 'Level : x', 'Lvl', 'My Level 1 : x']) {
    assert.equal(levelFromName(topic), null, topic)
  }
})

test('inferSingleLevel only fills the one missing level when the position agrees', () => {
  const kids = [child('do_1', 'Level 1 : A', 1), child('do_2', 'Diagnostic Testing', 2), child('do_3', 'Level 3 : C', 3)]
  assert.deepEqual(inferSingleLevel(kids, kids[1]), { level: 2, name: 'Diagnostic Testing' })
  const wrongSpot = [child('do_2', 'Diagnostic Testing', 1), child('do_1', 'Level 1 : A', 2), child('do_3', 'Level 3 : C', 3)]
  assert.equal(inferSingleLevel(wrongSpot, wrongSpot[0]), null)
  const indexDisagrees = [child('do_1', 'Level 1 : A', 1), child('do_2', 'Diagnostic Testing', 5), child('do_3', 'Level 3 : C', 3)]
  assert.equal(inferSingleLevel(indexDisagrees, indexDisagrees[1]), null)
  const outOfRange = [child('do_1', 'Level 1 : A', 1), child('do_2', 'X', 2), child('do_3', 'Level 7 : C', 3)]
  assert.equal(inferSingleLevel(outOfRange, outOfRange[1]), null)
  const twoUnnamed = [child('do_1', 'X', 1), child('do_2', 'Y', 2), child('do_3', 'Level 3 : C', 3)]
  assert.equal(inferSingleLevel(twoUnnamed, twoUnnamed[0]), null)
})

test('assess infers one level only with inferOne, and reports it', () => {
  const tree = root([child('do_1', 'Level 1 : A', 1), child('do_2', 'Diagnostic Testing', 2), child('do_3', 'Level 3 : C', 3)])
  assert.equal(assess({ edit: tree, live: null }).reason, 'UNPARSEABLE_NAME')
  const decision = assess({ edit: tree, live: null }, { inferOne: true })
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'MAP_MISSING_INFERRED')
  assert.deepEqual(decision.planned[1], { level: 2, name: 'Diagnostic Testing', identifier: 'do_2' })
  assert.deepEqual(decision.inferred, [{ version: 'draft', identifier: 'do_2', level: 2, childName: 'Diagnostic Testing' }])
})

test('assess: unpublished child edits on a live root must not contradict the published levels', () => {
  const live = root(three().map(c => ({ ...c, status: 'Live' })), { status: 'Live' })
  const renamed = root(three().map(c => ({ ...c, name: 'IUCD/PPIUCD' })), { status: 'Live' })
  assert.equal(assess({ edit: renamed, live }).action, 'UPDATE')
  const swapped = root([child('do_1', 'Level 2 : Mid', 1), child('do_2', 'Level 1 : Basic', 2), child('do_3', 'Level 3 : Top', 3)], { status: 'Live' })
  assert.equal(assess({ edit: swapped, live }).reason, 'LIVE_DRAFT_DIFFER')
  const extra = root([...three(), child('do_4', 'Level 4 : More', 4)], { status: 'Live' })
  assert.equal(assess({ edit: extra, live }).reason, 'LIVE_DRAFT_DIFFER')
  assert.equal(editTreeConflict(renamed, map3), null)
})

const entities = [
  { entityId: '99', levels: [{ levelNumber: 1, levelName: 'Other' }] },
  {
    entityId: '100',
    name: 'Pregnancy Identification',
    levels: [
      { levelNumber: 1, levelName: 'Basic' },
      { levelNumber: 2, levelName: 'Mid' },
      { levelNumber: '3', levelName: 'Top' },
      { levelNumber: 3, levelName: 'Duplicate' },
      { levelNumber: 'x', levelName: 'Bad' },
      { levelNumber: 4, levelName: '  ' },
    ],
  },
]

test('competencyOf reads competencies_v1 as a one-entry list or a single object, string or not', () => {
  assert.deepEqual(competencyOf(root([])), { id: '100', name: 'Pregnancy Identification' })
  assert.deepEqual(competencyOf({ competencies_v1: [{ competencyId: 296, competencyName: 'X' }] }), { id: '296', name: 'X' })
  assert.deepEqual(competencyOf({ competencies_v1: '{"competencyName":"Old","competencyId":37}' }), { id: '37', name: 'Old' })
  assert.equal(competencyOf({ competencies_v1: '[{"competencyId":"1"},{"competencyId":"2"}]' }), null)
  assert.equal(competencyOf({ competencies_v1: 'nope' }), null)
  assert.equal(competencyOf({}), null)
})

test('officialLevelNames picks the competency, checks its name, keeps the first of a repeated level, drops bad levels', () => {
  const competency = { id: '100', name: '  pregnancy   identification ' }
  assert.deepEqual([...officialLevelNames(entities, competency).official], [[1, 'Basic'], [2, 'Mid'], [3, 'Top']])
  assert.deepEqual(officialLevelNames(entities, { id: '5', name: 'x' }), { reason: 'COMPETENCY_NOT_FOUND' })
  // a re-keyed id that now names another competency
  assert.deepEqual(officialLevelNames(entities, { id: '100', name: 'Conducts Community based events' }), { reason: 'COMPETENCY_NAME_MISMATCH' })
  // the name may match any name field, e.g. the Hindi one
  const hindi = [{ entityId: '7', name: 'Counselling', 'lang-hi-name': 'परामर्श', levels: [{ levelNumber: 1, levelName: 'स्तर' }] }]
  assert.deepEqual([...officialLevelNames(hindi, { id: '7', name: 'परामर्श' }).official], [[1, 'स्तर']])
  assert.deepEqual(officialLevelNames(undefined, competency), { reason: 'COMPETENCY_NOT_FOUND' })
  // a Hindi self assessment stores the English name: matched through the English list, names from the Hindi one
  const hiList = [{ entityId: '296', name: 'समुदाय आधारित कार्यक्रम आयोजित करती है', levels: [{ levelNumber: 1, levelName: 'गोदभराई' }] }]
  const enList = [{ entityId: '296', name: 'Conducts Community based events', levels: [{ levelNumber: 1, levelName: 'Godbharai' }] }]
  const hiRoot = { id: '296', name: 'Conducts Community based events' }
  assert.deepEqual(officialLevelNames(hiList, hiRoot), { reason: 'COMPETENCY_NAME_MISMATCH' })
  assert.deepEqual([...officialLevelNames(hiList, hiRoot, [enList]).official], [[1, 'गोदभराई']])
})

test('planRenames renames to "Level N : <official name>" and keeps what it must not touch', () => {
  const official = officialLevelNames(entities, { id: '100', name: 'Pregnancy Identification' }).official
  const edit = root([child('do_1', 'L1 basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3-top', 3)])
  const planned = [
    { level: 1, name: 'basic', identifier: 'do_1' },
    { level: 2, name: 'Mid', identifier: 'do_2' },
    { level: 3, name: 'top', identifier: 'do_3' },
  ]
  assert.deepEqual(planRenames({ edit, live: null, planned, official }), {
    renames: [
      { identifier: 'do_1', level: 1, from: 'L1 basic', to: 'Level 1 : Basic' },
      { identifier: 'do_3', level: 3, from: 'Level 3-top', to: 'Level 3 : Top' },
    ],
    kept: [],
  })
  // an unpublished draft name differing from the published one is never overwritten
  const live = root([child('do_1', 'level 1-basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3-top', 3)], { status: 'Live' })
  const pending = planRenames({ edit, live, planned, official })
  assert.deepEqual(pending.kept, [{ identifier: 'do_1', level: 1, name: 'L1 basic', reason: 'CHILD_DRAFT_PENDING' }])
  // no official name for the level, or no competency at all
  const level4 = [{ level: 4, name: 'x', identifier: 'do_1' }]
  assert.equal(planRenames({ edit, live: null, planned: level4, official }).kept[0].reason, 'NO_OFFICIAL_LEVEL_NAME')
  assert.equal(planRenames({ edit, live: null, planned, official: null }).kept.length, 3)
  assert.equal(planRenames({ edit, live: null, planned, official: null }).kept[0].reason, 'COMPETENCY_NOT_FOUND')
  assert.equal(planRenames({ edit, live: null, planned, official: null, officialReason: 'COMPETENCY_NAME_MISMATCH' }).kept[0].reason, 'COMPETENCY_NAME_MISMATCH')
})

test('assess with rename: renames, map names follow the new child names, and re-runs are ALREADY_OK', () => {
  const official = officialLevelNames(entities, { id: '100', name: 'Pregnancy Identification' }).official
  const edit = root([child('do_1', 'L1 basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3-top', 3)])
  const decision = assess({ edit, live: null }, { rename: true, official })
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'MAP_MISSING+RENAME')
  assert.equal(decision.writeMap, true)
  assert.deepEqual(decision.planned, map3)
  assert.equal(decision.renames.length, 2)

  const done = root(three(), { competencyLevels: JSON.stringify(map3) })
  assert.equal(assess({ edit: done, live: null }, { rename: true, official }).action, 'ALREADY_OK')

  // the map is already right and only a child name is off: rename, no map write
  const namesOnly = root([child('do_1', 'L1 Basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3 : Top', 3)], { competencyLevels: map3 })
  const fix = assess({ edit: namesOnly, live: null }, { rename: true, official })
  assert.equal(fix.reason, 'RENAME')
  assert.equal(fix.writeMap, false)

  // a stored map with other level names is refreshed, a stored map with other levels is still not overwritten
  const oldNames = map3.map(link => ({ ...link, name: 'old' }))
  assert.equal(assess({ edit: root(three(), { competencyLevels: oldNames }), live: null }).reason, 'MAP_NAMES_UPDATED')

  assert.equal(assess({ edit, live: null }, { rename: true, entityError: 'HTTP 500' }).reason, 'ENTITY_READ_FAILED')
  assert.equal(assess({ edit, live: null }).renames.length, 0)
})

test('verifyAfterWrite expects the renamed names in edit mode and an unchanged published copy', () => {
  const was = root(three(), { status: 'Live' })
  const renames = [{ identifier: 'do_1', level: 1, from: 'Level 1 : Basic', to: 'Level 1 : Basics' }]
  const renamedEdit = { ...was, competencyLevels: JSON.stringify(map3), children: was.children.map(c => (c.identifier === 'do_1' ? { ...c, name: 'Level 1 : Basics' } : c)) }
  const liveAfter = { ...was, competencyLevels: JSON.stringify(map3) }
  assert.deepEqual(verifyAfterWrite({ before: { edit: was, live: was }, after: { edit: renamedEdit, live: liveAfter }, planned: map3, renames }), [])
  const notRenamed = verifyAfterWrite({ before: { edit: was, live: was }, after: { edit: liveAfter, live: liveAfter }, planned: map3, renames })
  assert.deepEqual(notRenamed, ['edit: the children are not as planned'])
})

test('childRenameBody sends only the name under "content"; sameRenames ignores order', () => {
  assert.deepEqual(childRenameBody('Level 1 : Basic'), { request: { content: { name: 'Level 1 : Basic' } } })
  const a = { identifier: 'do_1', level: 1, from: 'x', to: 'y' }
  const b = { identifier: 'do_2', level: 2, from: 'p', to: 'q' }
  assert.ok(sameRenames([a, b], [b, a]))
  assert.ok(!sameRenames([a], [{ ...a, to: 'z' }]))
})

test('levelChildName matches the portal: one line, whitespace collapsed', () => {
  assert.equal(levelChildName(3, 'Advanced'), 'Level 3 : Advanced')
  assert.equal(levelChildName(5, 'Administers TD/booster as per protocol \n-Maintains a line-list'), 'Level 5 : Administers TD/booster as per protocol -Maintains a line-list')
  assert.equal(levelChildName(2, 'कचरे की पहचान\r\n\r\nवर्गीकरण  '), 'Level 2 : कचरे की पहचान वर्गीकरण')
  assert.equal(levelChildName(1, ' \r\n '), 'Level 1 : Resource')
})

test('levelsByOfficialName: only when every bare-named child is a different official level at its own position', () => {
  const official = new Map([[1, 'Understands health'], [2, 'Identifies pregnancy'], [3, 'Conducts assessment']])
  const kids = [child('do_1', 'Understands health ', 1), child('do_2', 'identifies  pregnancy', 2), child('do_3', 'Conducts assessment', 3)]
  assert.deepEqual([...levelsByOfficialName(kids, kids, official).values()].map(e => e.level), [1, 2, 3])
  const swapped = [kids[1], kids[0], kids[2]].map((c, i) => ({ ...c, index: i + 1 }))
  assert.equal(levelsByOfficialName(swapped, swapped, official).size, 0)
  const topic = [...kids.slice(0, 2), child('do_3', 'LAM', 3)]
  assert.equal(levelsByOfficialName(topic, topic, official).size, 0)
  const twice = new Map([[1, 'Same'], [2, 'Same']])
  const same = [child('do_1', 'Same', 1), child('do_2', 'Same', 2)]
  assert.equal(levelsByOfficialName(same, same, twice).size, 0)
})

test('assess with matchOfficial maps and renames bare official names, reported as _BY_NAME', () => {
  const official = officialLevelNames(entities, { id: '100', name: 'Pregnancy Identification' }).official
  const bare = root([child('do_1', 'Basic', 1), child('do_2', 'Mid ', 2), child('do_3', 'Top', 3)])
  assert.equal(assess({ edit: bare, live: null }, { rename: true, official }).reason, 'UNPARSEABLE_NAME')
  const decision = assess({ edit: bare, live: null }, { rename: true, official, matchOfficial: true })
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'MAP_MISSING_BY_NAME+RENAME')
  assert.deepEqual(decision.planned, map3)
  assert.deepEqual(decision.renames.map(r => r.to), ['Level 1 : Basic', 'Level 2 : Mid', 'Level 3 : Top'])
  // without official names (competency not verified) it stays skipped
  assert.equal(assess({ edit: bare, live: null }, { rename: true, official: null, matchOfficial: true }).reason, 'UNPARSEABLE_NAME')
  // after the apply the children carry "Level N : ..." and the course is ALREADY_OK
  const done = root(three(), { competencyLevels: map3 })
  assert.equal(assess({ edit: done, live: null }, { rename: true, official, matchOfficial: true }).action, 'ALREADY_OK')
})
