// Run: node --test scripts/competency-info/lib.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  assess,
  checkSearchMapping,
  childRestoreBody,
  childUpdateBody,
  cleanName,
  competencyOf,
  courseCompetencies,
  editTreeConflict,
  entityLanguage,
  inferSingleLevel,
  levelChildInfo,
  levelChildName,
  levelFromName,
  levelsByOfficialName,
  levelsForTree,
  normaliseIds,
  officialLevelNames,
  parseCompetencyInfo,
  planRenames,
  rootUpdateBody,
  sameChildWrites,
  sameInfo,
  sameInfoStructure,
  selfAssessmentInfo,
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
const COMPETENCY = { id: '100', name: 'Pregnancy Identification' }
const rootInfo3 = [{ ...COMPETENCY, levels: map3 }]
const childInfo = (level, name) => [{ ...COMPETENCY, levels: [{ level, name }] }]
/** A read as the runner builds it: each child of the edit tree also read on its own. */
const readOf = (edit, live = null, nodeExtra = {}) => ({
  edit,
  live,
  childNodes: Object.fromEntries((edit.children || []).map(c => [c.identifier, { identifier: c.identifier, name: c.name, status: c.status, ...(nodeExtra[c.identifier] || {}) }])),
  childErrors: {},
})

test('levelFromName matches the portal rules', () => {
  assert.deepEqual(levelFromName('Level 1 : Basic'), { level: 1, name: 'Basic' })
  assert.deepEqual(levelFromName('Level 5 : Administers TD\n-Maintains a line-list'), { level: 5, name: 'Administers TD\n-Maintains a line-list' })
  assert.deepEqual(levelFromName('level 2: x'), { level: 2, name: 'x' })
  assert.equal(levelFromName('Assessment'), null)
  assert.equal(levelFromName('My Level 1 : x'), null)
  assert.equal(levelFromName(undefined), null)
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

test('normaliseIds strips .img and repeats', () => {
  assert.deepEqual(normaliseIds(['do_1.img', 'do_1', ' do_2 ', '', null, 'do_2']), ['do_1', 'do_2'])
})

test('toCsv quotes commas, quotes and newlines', () => {
  const csv = toCsv([{ identifier: 'do_1', kind: 'COURSE', name: 'A, "B"\nC', plannedInfo: rootInfo3 }])
  assert.match(csv, /^identifier,kind,primaryCategory,name,/)
  assert.match(csv, /"A, ""B""\nC"/)
  assert.match(csv, /"\[\{""id"":""100""/)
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

test('parseCompetencyInfo: absent is null, array and string are read, unreadable is flagged, junk levels dropped', () => {
  assert.equal(parseCompetencyInfo(undefined), null)
  assert.equal(parseCompetencyInfo(''), null)
  assert.equal(parseCompetencyInfo([]), null)
  assert.equal(parseCompetencyInfo('[]'), null)
  assert.deepEqual(parseCompetencyInfo(rootInfo3), rootInfo3)
  assert.deepEqual(parseCompetencyInfo(JSON.stringify(rootInfo3)), rootInfo3)
  assert.deepEqual(parseCompetencyInfo({ id: 100, name: 'X', levels: [{ level: '2', name: 'Two' }, { level: 'x' }, { level: true }] }), [
    { id: '100', name: 'X', levels: [{ level: 2, name: 'Two' }] },
  ])
  assert.equal(parseCompetencyInfo('not json'), 'UNREADABLE')
  assert.equal(parseCompetencyInfo(7), 'UNREADABLE')
  assert.equal(parseCompetencyInfo([{ name: 'no id' }]), 'UNREADABLE')
})

test('sameInfo compares everything in any order; sameInfoStructure ignores names', () => {
  const reordered = [{ ...COMPETENCY, levels: [...map3].reverse() }]
  assert.equal(sameInfo(rootInfo3, reordered), true)
  const renamed = [{ ...COMPETENCY, levels: map3.map(l => ({ ...l, name: `${l.name}!` })) }]
  assert.equal(sameInfo(rootInfo3, renamed), false)
  assert.equal(sameInfoStructure(rootInfo3, renamed), true)
  const otherChild = [{ ...COMPETENCY, levels: [map3[0], map3[1], { ...map3[2], identifier: 'do_9' }] }]
  assert.equal(sameInfoStructure(rootInfo3, otherChild), false)
  assert.equal(sameInfoStructure(rootInfo3, [{ ...COMPETENCY, id: '101', levels: map3 }]), false)
  assert.equal(sameInfo(rootInfo3, null), false)
})

test('selfAssessmentInfo and levelChildInfo build the portal shape: an array, id a string, names on one line', () => {
  assert.deepEqual(selfAssessmentInfo(COMPETENCY, [map3[2], { ...map3[0], name: ' Basic \r\n care ' }]), [
    { ...COMPETENCY, levels: [{ level: 1, name: 'Basic care', identifier: 'do_1' }, map3[2]] },
  ])
  assert.deepEqual(levelChildInfo(COMPETENCY, map3[1]), childInfo(2, 'Mid'))
  assert.equal(cleanName(' a \n b '), 'a b')
})

test('assess (self assessment): root and every child get competencyInfo; competencies_v1 is not part of any write', () => {
  const decision = assess(readOf(root(three())))
  assert.equal(decision.kind, 'SELF_ASSESSMENT')
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'INFO_MISSING+CHILD_INFO')
  assert.deepEqual(decision.rootInfo, rootInfo3)
  assert.equal(decision.writeRoot, true)
  assert.deepEqual(decision.childWrites, [
    { identifier: 'do_1', level: 1, info: childInfo(1, 'Basic') },
    { identifier: 'do_2', level: 2, info: childInfo(2, 'Mid') },
    { identifier: 'do_3', level: 3, info: childInfo(3, 'Top') },
  ])
  assert.deepEqual(rootUpdateBody(decision.rootInfo), { request: { collection: { competencyInfo: rootInfo3 } } })
  assert.equal(Array.isArray(rootUpdateBody(decision.rootInfo).request.collection.competencyInfo), true)
})

test('assess (self assessment): done is ALREADY_OK; only what is missing is written', () => {
  const nodes = Object.fromEntries(map3.map(l => [l.identifier, { competencyInfo: childInfo(l.level, l.name) }]))
  const done = root(three(), { competencyInfo: rootInfo3 })
  assert.equal(assess(readOf(done, null, nodes)).action, 'ALREADY_OK')
  const rootOnly = assess(readOf(root(three()), null, nodes))
  assert.equal(rootOnly.reason, 'INFO_MISSING')
  assert.deepEqual(rootOnly.childWrites, [])
  const oneChild = assess(readOf(done, null, { ...nodes, do_2: {} }))
  assert.equal(oneChild.reason, 'CHILD_INFO')
  assert.equal(oneChild.writeRoot, false)
  assert.deepEqual(oneChild.childWrites.map(w => w.identifier), ['do_2'])
})

test('assess (self assessment): never overwrites a value naming another competency, level or child', () => {
  const otherChild = [{ ...COMPETENCY, levels: [map3[0], map3[1], { ...map3[2], identifier: 'do_9' }] }]
  assert.equal(assess(readOf(root(three(), { competencyInfo: otherChild }))).reason, 'EXISTING_INFO_DIFFERS')
  assert.equal(assess(readOf(root(three(), { competencyInfo: 'garbage' }))).reason, 'EXISTING_INFO_UNREADABLE')
  assert.equal(assess(readOf(root(three()), null, { do_2: { competencyInfo: childInfo(5, 'Mid') } })).reason, 'EXISTING_CHILD_INFO_DIFFERS')
  assert.equal(
    assess(readOf(root(three()), null, { do_2: { competencyInfo: [{ id: '7', name: 'X', levels: [{ level: 2, name: 'Mid' }] }] } })).reason,
    'EXISTING_CHILD_INFO_DIFFERS',
  )
  // the same levels and children with older names are brought up to date
  const oldNames = [{ ...COMPETENCY, levels: map3.map(l => ({ ...l, name: 'old' })) }]
  assert.equal(assess(readOf(root(three(), { competencyInfo: oldNames }))).reason, 'INFO_NAMES_UPDATED+CHILD_INFO')
})

test('assess (self assessment): live and draft must name the same competency and levels; a missing live value is completed', () => {
  const live = root(three().map(c => ({ ...c, status: 'Live' })), { status: 'Live' })
  assert.equal(assess(readOf(root(three()), live)).action, 'UPDATE')
  const otherCompetency = { ...live, competencies_v1: [{ competencyId: '101', competencyName: 'Other' }] }
  assert.equal(assess(readOf(root(three()), otherCompetency)).reason, 'LIVE_DRAFT_DIFFER')
  // the same competency named in another language (a language switch not yet published): the draft's name is used
  const english = { ...live, competencies_v1: [{ competencyId: '100', competencyName: 'Pregnancy Identification' }] }
  const hindiDraft = root(three(), { competencies_v1: [{ competencyId: '100', competencyName: 'गर्भावस्था की पहचान' }] })
  assert.equal(assess(readOf(hindiDraft, english)).rootInfo[0].name, 'गर्भावस्था की पहचान')
  const swapped = root([child('do_1', 'Level 2 : Mid', 1), child('do_2', 'Level 1 : Basic', 2), child('do_3', 'Level 3 : Top', 3)])
  assert.equal(assess(readOf(swapped, live)).reason, 'LIVE_DRAFT_DIFFER')
  const nodes = Object.fromEntries(map3.map(l => [l.identifier, { competencyInfo: childInfo(l.level, l.name) }]))
  const partly = assess(readOf(root(three(), { competencyInfo: rootInfo3 }), live, nodes))
  assert.equal(partly.reason, 'INFO_PARTLY_MISSING')
})

test('assess (self assessment): no competency, unreadable children and failed child reads are never written', () => {
  assert.equal(assess(readOf(root(three(), { competencies_v1: undefined }))).reason, 'NO_COMPETENCY_ON_ROOT')
  assert.equal(assess(readOf(root([child('do_1', 'Assessment', 1)]))).reason, 'UNPARSEABLE_NAME')
  const read = readOf(root(three()))
  delete read.childNodes.do_2
  read.childErrors.do_2 = 'HTTP 500'
  const decision = assess(read)
  assert.equal(decision.action, 'ERROR')
  assert.equal(decision.reason, 'CHILD_READ_FAILED')
})

test('assess: skips what is not safe or not in scope; read failures are errors', () => {
  assert.equal(assess({ edit: root(three(), { status: 'Retired' }) }).reason, 'RETIRED')
  assert.equal(assess({ edit: root(three(), { status: 'Processing' }) }).reason, 'PUBLISH_IN_PROGRESS')
  assert.equal(assess({ edit: root(three(), { mimeType: 'application/pdf' }) }).reason, 'NOT_A_COLLECTION')
  assert.equal(assess({ edit: root(three(), { visibility: 'Parent', competency: false }) }).reason, 'NOT_A_ROOT')
  assert.equal(assess({ edit: root(three(), { competency: false, primaryCategory: 'Program' }) }).reason, 'NOT_A_COURSE')
  assert.equal(assess({ edit: null, editError: 'NOT_FOUND' }).action, 'ERROR')
  assert.equal(assess({ edit: root(three()), liveError: 'boom' }).reason, 'LIVE_READ_FAILED')
})

test('assess infers one level only with inferOne, and reports it', () => {
  const tree = root([child('do_1', 'Level 1 : A', 1), child('do_2', 'Diagnostic Testing', 2), child('do_3', 'Level 3 : C', 3)])
  assert.equal(assess(readOf(tree)).reason, 'UNPARSEABLE_NAME')
  const decision = assess(readOf(tree), { inferOne: true })
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'INFO_MISSING_INFERRED+CHILD_INFO')
  assert.deepEqual(decision.rootInfo[0].levels[1], { level: 2, name: 'Diagnostic Testing', identifier: 'do_2' })
  assert.deepEqual(decision.inferred, [{ version: 'draft', identifier: 'do_2', level: 2, childName: 'Diagnostic Testing' }])
})

test('assess: unpublished child edits on a live root must not contradict the published levels', () => {
  const live = root(three().map(c => ({ ...c, status: 'Live' })), { status: 'Live' })
  const renamed = root(three().map(c => ({ ...c, name: 'IUCD/PPIUCD' })), { status: 'Live' })
  assert.equal(assess(readOf(renamed, live)).action, 'UPDATE')
  const swapped = root([child('do_1', 'Level 2 : Mid', 1), child('do_2', 'Level 1 : Basic', 2), child('do_3', 'Level 3 : Top', 3)], { status: 'Live' })
  assert.equal(assess(readOf(swapped, live)).reason, 'LIVE_DRAFT_DIFFER')
  const extra = root([...three(), child('do_4', 'Level 4 : More', 4)], { status: 'Live' })
  assert.equal(assess(readOf(extra, live)).reason, 'LIVE_DRAFT_DIFFER')
  assert.equal(editTreeConflict(renamed, map3), null)
})

test('assess with rename: the rename and competencyInfo go in one child write; names follow the new child names', () => {
  const official = officialLevelNames(entities, COMPETENCY).official
  const edit = root([child('do_1', 'L1 basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3-top', 3)])
  const decision = assess(readOf(edit), { rename: true, official })
  assert.equal(decision.reason, 'INFO_MISSING+CHILD_INFO+RENAME')
  assert.deepEqual(decision.rootInfo, rootInfo3)
  assert.deepEqual(decision.childWrites[0], { identifier: 'do_1', level: 1, info: childInfo(1, 'Basic'), from: 'L1 basic', to: 'Level 1 : Basic' })
  assert.deepEqual(childUpdateBody(decision.childWrites[0]), { request: { content: { competencyInfo: childInfo(1, 'Basic'), name: 'Level 1 : Basic' } } })
  assert.deepEqual(childUpdateBody(decision.childWrites[1]), { request: { content: { competencyInfo: childInfo(2, 'Mid') } } })
  assert.deepEqual(childRestoreBody(decision.childWrites[0], null), { request: { content: { competencyInfo: [], name: 'L1 basic' } } })
  assert.deepEqual(childRestoreBody(decision.childWrites[1], childInfo(2, 'Old')), { request: { content: { competencyInfo: childInfo(2, 'Old') } } })
  assert.equal(assess(readOf(edit), { rename: true, entityError: 'down' }).reason, 'ENTITY_READ_FAILED')
})

test('assess with matchOfficial maps and renames bare official names, reported as _BY_NAME', () => {
  const official = officialLevelNames(entities, COMPETENCY).official
  const bare = root([child('do_1', 'Basic', 1), child('do_2', 'Mid ', 2), child('do_3', 'Top', 3)])
  assert.equal(assess(readOf(bare), { rename: true, official }).reason, 'UNPARSEABLE_NAME')
  const decision = assess(readOf(bare), { rename: true, official, matchOfficial: true })
  assert.equal(decision.reason, 'INFO_MISSING_BY_NAME+CHILD_INFO+RENAME')
  assert.deepEqual(decision.rootInfo, rootInfo3)
  assert.deepEqual(decision.renames.map(r => r.to), ['Level 1 : Basic', 'Level 2 : Mid', 'Level 3 : Top'])
})

const course = (extra = {}) => ({
  identifier: 'do_course',
  name: 'A course',
  primaryCategory: 'Course',
  mimeType: 'application/vnd.ekstep.content-collection',
  status: 'Draft',
  channel: 'ch1',
  competencies_v1: JSON.stringify([
    { competencyName: 'Pregnancy Identification', competencyId: '100', level: '3' },
    { competencyName: 'Pregnancy Identification', competencyId: '100', level: '1' },
  ]),
  children: [{ identifier: 'do_unit', name: 'Module 1' }],
  ...extra,
})
const courseOfficial = { 100: { official: new Map([[1, 'Basic'], [2, 'Mid'], [3, 'Top \r\n level']]) } }
const courseInfo = [{ ...COMPETENCY, levels: [{ level: 1, name: 'Basic' }, { level: 3, name: 'Top level' }] }]

test('courseCompetencies groups competencies_v1 by competency, levels in order', () => {
  assert.deepEqual(courseCompetencies(course()), { refs: [{ ...COMPETENCY, levels: [1, 3] }] })
  assert.deepEqual(courseCompetencies({ competencies_v1: { competencyId: 5, competencyName: 'Old' } }), { refs: [{ id: '5', name: 'Old', levels: [] }] })
  assert.equal(courseCompetencies({ competencies_v1: [{ competencyId: '5', level: 'x' }] }).reason, 'BAD_LEVEL')
  assert.equal(courseCompetencies({ competencies_v1: 'nope' }).reason, 'UNREADABLE_COMPETENCIES')
})

test('assess (course): competencyInfo with the official level names, root only', () => {
  const decision = assess({ edit: course(), live: null }, { courseOfficial })
  assert.equal(decision.kind, 'COURSE')
  assert.equal(decision.action, 'UPDATE')
  assert.equal(decision.reason, 'INFO_MISSING')
  assert.deepEqual(decision.rootInfo, courseInfo)
  assert.deepEqual(decision.childWrites, [])
  assert.equal(assess({ edit: course({ competencyInfo: courseInfo }), live: null }, { courseOfficial }).action, 'ALREADY_OK')
  // a competency without levels is recorded with none
  const noLevels = course({ competencies_v1: [{ competencyName: 'Pregnancy Identification', competencyId: '100' }] })
  assert.deepEqual(assess({ edit: noLevels, live: null }, { courseOfficial: {} }).rootInfo, [{ ...COMPETENCY, levels: [] }])
})

test('assess (course): never guesses a level name and never overwrites a different value', () => {
  assert.equal(assess({ edit: course(), live: null }).reason, 'NO_ENTITY_SERVICE')
  assert.equal(assess({ edit: course(), live: null }, { courseOfficial: { 100: { reason: 'COMPETENCY_NAME_MISMATCH' } } }).reason, 'COMPETENCY_NAME_MISMATCH')
  assert.equal(assess({ edit: course(), live: null }, { courseOfficial: {} }).reason, 'COMPETENCY_NOT_FOUND')
  const missingName = { 100: { official: new Map([[1, 'Basic']]) } }
  assert.equal(assess({ edit: course(), live: null }, { courseOfficial: missingName }).reason, 'NO_OFFICIAL_LEVEL_NAME')
  assert.equal(assess({ edit: course({ competencyInfo: [{ ...COMPETENCY, levels: [{ level: 2, name: 'Mid' }] }] }), live: null }, { courseOfficial }).reason, 'EXISTING_INFO_DIFFERS')
  assert.equal(assess({ edit: course({ competencies_v1: [] }), live: null }, { courseOfficial }).reason, 'NO_COMPETENCY')
  assert.equal(assess({ edit: course(), live: null }, { courseOfficial, entityError: 'down' }).reason, 'ENTITY_READ_FAILED')
})

test('assess (course): the draft and the published competencies must match', () => {
  const live = course({ status: 'Live' })
  assert.equal(assess({ edit: course(), live }, { courseOfficial }).action, 'UPDATE')
  const changed = course({ status: 'Live', competencies_v1: [{ competencyName: 'Pregnancy Identification', competencyId: '100', level: '1' }] })
  assert.equal(assess({ edit: course(), live: changed }, { courseOfficial }).reason, 'LIVE_DRAFT_DIFFER')
  const otherLanguage = course({
    status: 'Live',
    competencies_v1: [
      { competencyName: 'गर्भावस्था की पहचान', competencyId: '100', level: '1' },
      { competencyName: 'गर्भावस्था की पहचान', competencyId: '100', level: '3' },
    ],
  })
  assert.equal(assess({ edit: course(), live: otherLanguage }, { courseOfficial }).rootInfo[0].name, 'Pregnancy Identification')
})

test('sameChildWrites ignores order and compares names and values', () => {
  const a = [{ identifier: 'do_1', level: 1, info: childInfo(1, 'Basic') }, { identifier: 'do_2', level: 2, info: childInfo(2, 'Mid'), from: 'x', to: 'Level 2 : Mid' }]
  assert.equal(sameChildWrites(a, [...a].reverse()), true)
  assert.equal(sameChildWrites(a, [a[0], { ...a[1], to: 'Level 2 : Other' }]), false)
  assert.equal(sameChildWrites(a, [a[0], { ...a[1], info: childInfo(2, 'Other') }]), false)
  assert.equal(sameChildWrites(a, [a[0]]), false)
})

const childPair = (name, info, extra = {}) => ({ edit: { name, status: 'Draft', competencyInfo: info, ...extra }, live: { name, status: 'Draft', competencyInfo: info, ...extra } })

test('verifyAfterWrite passes when only competencyInfo (and planned names) changed', () => {
  const edit = root(three())
  const writes = [
    { identifier: 'do_1', level: 1, info: childInfo(1, 'Basic'), from: 'L1 basic', to: 'Level 1 : Basic' },
    { identifier: 'do_2', level: 2, info: childInfo(2, 'Mid') },
  ]
  const before = { edit, live: null, children: { do_1: childPair('L1 basic', undefined), do_2: childPair('Level 2 : Mid', undefined) } }
  const after = {
    edit: { ...edit, competencyInfo: rootInfo3 },
    live: null,
    children: { do_1: childPair('Level 1 : Basic', childInfo(1, 'Basic')), do_2: childPair('Level 2 : Mid', childInfo(2, 'Mid')) },
  }
  assert.deepEqual(verifyAfterWrite({ before, after, rootInfo: rootInfo3, childWrites: writes }), [])
})

test('verifyAfterWrite catches a wrong value, a wrong name, changed children or fields, lost fields, and unreadable reads', () => {
  const edit = root(three())
  const writes = [{ identifier: 'do_2', level: 2, info: childInfo(2, 'Mid') }]
  const before = { edit, live: edit, children: { do_2: childPair('Level 2 : Mid', undefined) } }
  const good = { edit: { ...edit, competencyInfo: rootInfo3 }, live: { ...edit, competencyInfo: rootInfo3 }, children: { do_2: childPair('Level 2 : Mid', childInfo(2, 'Mid')) } }
  assert.deepEqual(verifyAfterWrite({ before, after: good, rootInfo: rootInfo3, childWrites: writes }), [])
  const check = after => verifyAfterWrite({ before, after: { ...good, ...after }, rootInfo: rootInfo3, childWrites: writes }).join(' | ')
  assert.match(check({ live: { ...edit, competencyInfo: JSON.stringify([{ id: '1', levels: [] }]) } }), /live: competencyInfo/)
  assert.match(check({ edit: { ...edit, competencyInfo: rootInfo3, children: three().slice(0, 2) } }), /edit: the children changed/)
  assert.match(check({ edit: { ...edit, competencyInfo: rootInfo3, competencies_v1: '[]' } }), /root field competencies_v1 changed/)
  const { channel, ...noChannel } = edit
  assert.match(check({ edit: { ...noChannel, competencyInfo: rootInfo3 } }), /disappeared: channel|root field channel changed/)
  assert.match(check({ live: null }), /live: could not be read back/)
  assert.match(check({ children: { do_2: childPair('Renamed', childInfo(2, 'Mid')) } }), /name is "Renamed"/)
  assert.match(check({ children: { do_2: childPair('Level 2 : Mid', undefined) } }), /child do_2 \(edit\): competencyInfo/)
  assert.match(check({ children: { do_2: childPair('Level 2 : Mid', childInfo(2, 'Mid'), { status: 'Live' }) } }), /field status changed/)
  assert.match(check({ children: {} }), /child do_2 \(edit\): could not be read back/)
})

test('checkSearchMapping: unmapped or nested is fine, a text mapping or a full nested budget is not', () => {
  const index = properties => ({ compositesearch_v1: { mappings: { properties } } })
  assert.equal(checkSearchMapping(index({ name: { type: 'text' } })).ok, true)
  const nested = { type: 'nested', properties: { id: { type: 'text' }, name: { type: 'text' }, levels: { type: 'nested', properties: { level: { type: 'long' }, identifier: { type: 'text' } } } } }
  assert.equal(checkSearchMapping(index({ competencyInfo: nested })).ok, true)
  assert.match(checkSearchMapping(index({ competencyInfo: { type: 'text' } })).problems.join(), /mapped as text/)
  assert.match(checkSearchMapping(index({ competencyInfo: { ...nested, properties: { ...nested.properties, id: { type: 'long' } } } })).problems.join(), /competencyInfo.id is mapped as long/)
  const many = Object.fromEntries(Array.from({ length: 49 }, (_, i) => [`f${i}`, { type: 'nested' }]))
  assert.equal(checkSearchMapping(index(many)).ok, false)
  assert.equal(checkSearchMapping(index(many), 100).ok, true)
  assert.equal(checkSearchMapping({}).ok, false)
})


test('entityLanguage: full language names map to the codes the competency service knows', () => {
  assert.equal(entityLanguage('English'), 'en')
  assert.equal(entityLanguage(' hindi '), 'hi')
  assert.equal(entityLanguage('en'), 'en')
  assert.equal(entityLanguage('hi'), 'hi')
  assert.equal(entityLanguage('kn'), 'kn')
  assert.equal(entityLanguage(undefined), 'en')
  assert.equal(entityLanguage(''), 'en')
})

test('officialLevelNames also gives the competency name in the list language, on one line', () => {
  const hiList = [{ entityId: '296', name: ' समुदाय   आधारित\n कार्यक्रम ', levels: [{ levelNumber: 1, levelName: 'गोदभराई' }] }]
  const enList = [{ entityId: '296', name: 'Conducts Community based events', levels: [] }]
  assert.equal(officialLevelNames(hiList, { id: '296', name: 'Conducts Community based events' }, [enList]).officialName, 'समुदाय आधारित कार्यक्रम')
})

test('assess (self assessment): competencyInfo names the competency in the content language, not the stored other-language name', () => {
  const official = officialLevelNames(entities, COMPETENCY).official
  const edit = root([child('do_1', 'Level 1 : Basic', 1), child('do_2', 'Level 2 : Mid', 2), child('do_3', 'Level 3 : Top', 3)])
  const decision = assess(readOf(edit), { rename: true, official, officialName: 'गर्भावस्था की पहचान' })
  assert.equal(decision.rootInfo[0].name, 'गर्भावस्था की पहचान')
  assert.equal(decision.rootInfo[0].id, COMPETENCY.id)
  assert.ok(decision.childWrites.every(write => write.info[0].name === 'गर्भावस्था की पहचान'))
  // with no official name the stored one is kept
  assert.equal(assess(readOf(edit), { rename: true, official }).rootInfo[0].name, COMPETENCY.name)
})

test('assess (course): competencyInfo names the competency in the course language when the list has it', () => {
  const hindiOfficial = { 100: { official: new Map([[1, 'मूल'], [3, 'शीर्ष']]), name: 'गर्भावस्था की पहचान' } }
  const decision = assess({ edit: course(), live: null }, { courseOfficial: hindiOfficial })
  assert.deepEqual(decision.rootInfo, [
    { id: '100', name: 'गर्भावस्था की पहचान', levels: [{ level: 1, name: 'मूल' }, { level: 3, name: 'शीर्ष' }] },
  ])
  // competencies_v1 itself is never part of the write
  assert.deepEqual(rootUpdateBody(decision.rootInfo), { request: { collection: { competencyInfo: decision.rootInfo } } })
  // no official name: competencies_v1's is used
  assert.equal(assess({ edit: course(), live: null }, { courseOfficial }).rootInfo[0].name, COMPETENCY.name)
})
