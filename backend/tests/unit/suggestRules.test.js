'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { chooseResources, MAX_RESOURCES } = require('../../src/logic/suggestRules');

const row = (title, type, tags = [], extra = {}) => ({
  id: title, title, type, tags, faculty: null, is_primary_crisis: false, sort_order: 5, ...extra,
});

const primary = row('MHERL', 'crisis', [], { is_primary_crisis: true, sort_order: 9 });
const counselling = row('Counselling', 'counselling', ['exams', 'motivation'], { sort_order: 1 });
const clinic = row('Clinic', 'counselling', ['sleep'], { sort_order: 2 });
const examTips = row('Exam tips', 'self_help', ['exams'], { sort_order: 0 });
const studyDrive = row('Study drive', 'self_help', ['motivation', 'exams'], { sort_order: 0 });
const taskDrive = row('Task drive', 'self_help', ['motivation', 'workload'], { sort_order: 0 });
const sleepTips = row('Sleep tips', 'self_help', ['sleep'], { sort_order: 3 });
const walking = row('Walking', 'self_help', ['health'], { sort_order: 4 });
const money = row('Money', 'self_help', ['finance'], { sort_order: 1 });
const facultyOnly = row('Faculty service', 'counselling', ['exams', 'sleep'], { faculty: 'engineering', sort_order: 0 });
const ALL = [walking, sleepTips, studyDrive, taskDrive, examTips, money, clinic, counselling, facultyOnly, primary];

const base = { recentCrisis: false, needsSupport: false, trend: 'stable', negativeNotes: 0, themes: [], rows: ALL };
const pick = (input) => chooseResources({ ...base, ...input }).map((r) => r.title);

describe('CRISIS', () => {
  test('overrides every other state: contacts only, primary first, never self-help', () => {
    const got = pick({ recentCrisis: true, needsSupport: true, trend: 'declining', negativeNotes: 9, themes: ['exams', 'sleep'] });
    assert.deepEqual(got, ['MHERL', 'Counselling', 'Clinic']);
  });

  test('with only self-help data available it returns nothing rather than self-help', () => {
    assert.deepEqual(pick({ recentCrisis: true, themes: ['sleep'], rows: [sleepTips, examTips] }), []);
  });
});

describe('LOW', () => {
  const low = ['MHERL', 'Counselling', 'Sleep tips'];

  test('needsSupport alone', () => assert.deepEqual(pick({ needsSupport: true, themes: ['sleep'] }), low));
  test('declining alone, with needsSupport false', () => assert.deepEqual(pick({ trend: 'declining', themes: ['sleep'] }), low));
  test('3 negative notes trigger it, 2 do not', () => {
    assert.deepEqual(pick({ negativeNotes: 3, themes: ['sleep'] }), low);
    assert.deepEqual(pick({ negativeNotes: 2, themes: ['sleep'] }), ['Sleep tips', 'Clinic']);
  });

  test('never an exams or workload link, even when it is also tagged motivation', () => {
    const got = pick({ needsSupport: true, themes: ['motivation', 'exams', 'workload'] });
    assert.deepEqual(got, ['MHERL', 'Counselling', 'Sleep tips']);
    assert.deepEqual(pick({ needsSupport: true, themes: ['exams'], rows: [primary, examTips, studyDrive, taskDrive] }), ['MHERL']);
  });

  test('prefers a gentle resource matching a found theme, else any gentle one', () => {
    assert.equal(pick({ needsSupport: true, themes: ['health'] }).at(-1), 'Walking');
    assert.equal(pick({ needsSupport: true, themes: ['finance'] }).at(-1), 'Sleep tips');
  });

  test('no theme found: contacts only, at most 2', () => {
    assert.deepEqual(pick({ needsSupport: true }), ['MHERL', 'Counselling']);
  });

  test('no gentle resource: contacts only, at most 2', () => {
    assert.deepEqual(pick({ needsSupport: true, themes: ['exams'], rows: [primary, counselling, clinic, examTips] }), ['MHERL', 'Counselling']);
  });
});

describe('OKAY', () => {
  test('self-help follows the order of the student themes', () => {
    assert.deepEqual(pick({ themes: ['finance', 'health', 'sleep'] }), ['Money', 'Walking', 'Sleep tips']);
    assert.deepEqual(pick({ themes: ['sleep', 'finance'] }), ['Sleep tips', 'Money', 'Clinic']);
  });

  test('matching contacts fill free slots after self-help', () => {
    assert.deepEqual(pick({ themes: ['finance', 'exams'], rows: [primary, counselling, money] }), ['Money', 'Counselling']);
    assert.deepEqual(pick({ themes: ['sleep'], rows: [primary, clinic] }), ['Clinic']);
  });

  test('no themes: empty list', () => assert.deepEqual(pick({}), []));
});

describe('every state', () => {
  const states = { crisis: { recentCrisis: true }, low: { needsSupport: true }, okay: {} };
  const themes = ['exams', 'sleep', 'motivation'];

  test('at most 3, no duplicates, never a faculty-only service', () => {
    for (const [name, state] of Object.entries(states)) {
      const got = pick({ ...state, themes, rows: [...ALL, ...ALL] });
      assert.ok(got.length <= MAX_RESOURCES, name);
      assert.equal(new Set(got).size, got.length, name);
      assert.equal(got.includes('Faculty service'), false, name);
    }
  });

  test('ties break by sort_order then title, whatever order the rows arrive in', () => {
    const rows = [row('Beta', 'counselling', ['sleep']), row('Alpha', 'counselling', ['sleep']), row('Gamma', 'counselling', ['sleep'], { sort_order: 4 })];
    for (const state of Object.values(states)) {
      const expected = state.needsSupport ? ['Gamma', 'Alpha'] : ['Gamma', 'Alpha', 'Beta'];
      assert.deepEqual(pick({ ...state, themes: ['sleep'], rows }), expected);
      assert.deepEqual(pick({ ...state, themes: ['sleep'], rows: [...rows].reverse() }), expected);
    }
  });

  test('the primary crisis contact comes first among the contacts shown', () => {
    const tagged = { ...primary, tags: ['sleep'] };
    assert.deepEqual(pick({ themes: ['sleep'], rows: [clinic, tagged, sleepTips] }), ['Sleep tips', 'MHERL', 'Clinic']);
  });
});

describe('the approved links in data/resources.json (FR-10)', () => {
  const { validateResources } = require('../../scripts/lib/safetyData');
  const themes = ['sleep', 'workload', 'exams', 'isolation', 'relationships', 'finance', 'health', 'motivation'];
  const rows = validateResources(require('../../data/resources.json'), themes).resources.map((r) => ({ ...r, id: r.title }));
  const run = (input) => chooseResources({ ...base, rows, ...input });

  test('CRISIS never shows a link', () => {
    assert.ok(run({ recentCrisis: true, themes }).every((r) => r.type !== 'self_help'));
  });

  test('LOW only ever shows a gentle link, and the WHO guide is the default', () => {
    for (const theme of themes) {
      const link = run({ needsSupport: true, themes: [theme] }).find((r) => r.type === 'self_help');
      assert.ok(link.tags.every((tag) => tag !== 'exams' && tag !== 'workload'), `${theme}: ${link.title}`);
    }
    assert.equal(run({ needsSupport: true, themes: ['exams'] }).at(-1).title, 'Doing What Matters in Times of Stress');
  });

  test('OKAY has a link for exams, workload, sleep, motivation and finance', () => {
    for (const theme of ['exams', 'workload', 'sleep', 'motivation', 'finance']) {
      const [first] = run({ themes: [theme] });
      assert.equal(first.type, 'self_help', theme);
      assert.ok(first.tags.includes(theme), theme);
    }
  });
});
