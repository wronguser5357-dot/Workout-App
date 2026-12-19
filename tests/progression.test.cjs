const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const api = {};
const source = fs.readFileSync(path.join(__dirname, '../src/scripts/data.js'), 'utf8');
vm.runInNewContext(source, { window: api });
const main = { sets: 3, isMain: true, repRange: '6-8' };
const accessory = { ...main, isMain: false };
const set = (reps, weight = 100) => ({ reps, weight, logged: true });
const base = [set(6), set(7), set(6)];

test('starred and accessory lifts default to different targets', () => {
  assert.equal(api.nextLoad(main, base).nextWeight, 105);
  assert.equal(api.nextLoad(accessory, base).nextWeight, 100);
  assert.equal(api.nextLoad(accessory, [set(8), set(9), set(8)]).nextWeight, 102.5);
  assert.equal(api.nextLoad(main, [set(8), set(5), set(8)]).nextWeight, 100);
});

test('incomplete, mixed and manual loads leave the working weight alone', () => {
  assert.equal(api.nextLoad(main, []), null);
  assert.equal(api.nextLoad(main, base.slice(1)).nextWeight, null);
  assert.equal(api.nextLoad(main, [set(6), { ...set(6), logged: false }, set(6)]).nextWeight, null);
  assert.equal(api.nextLoad(main, [set(6), set(6, 95), set(6)]).nextWeight, null);
  assert.equal(api.nextLoad(main, base, { main: { method: 'manual', step: 5 } }).nextWeight, null);
});

test('bodyweight, extra sets and custom progression settings', () => {
  assert.equal(api.nextLoad(main, Array(3).fill(set(8, 0))).increase, 0);
  const next = api.nextLoad(main, [...base, set(1, 150)], { main: { method: 'linear', step: 1 } });
  assert.equal(next.nextWeight, 101);
  assert.equal(next.topWeight, 150);
  assert.equal(api.nextLoad(main, base, { main: { method: 'double', step: 5 } }).nextWeight, 100);
  assert.equal(api.nextLoad({ ...accessory, repRange: '6' }, base).nextWeight, 102.5);
});

test('each exercise and program slot has a single primary muscle', () => {
  const library = Object.values(api.SWAP_CANDIDATES).flat();
  assert.equal(new Set(library.map(ex => ex.id)).size, library.length);
  for (const ex of [...library, ...api.PROGRAM_DAYS.flatMap(day => day.exercises)]) {
    assert.notEqual(api.primaryMuscle(ex), 'Other', ex.id);
  }
  const plan = api.trainingWeek(api.PROGRAM_DAYS, [], 1);
  assert.equal(plan.groups.reduce((sum, g) => sum + g.target, 0),
    api.PROGRAM_DAYS.flatMap(d => d.exercises).reduce((sum, ex) => sum + ex.sets, 0));
});

test('weekly totals separate cardio and preserve old logged muscle groups across swaps', () => {
  const history = [
    { week: 1, sets: 3, exerciseLog: [
      { id: 'rdl', category: 'posterior', sets: [set(8), set(9)] },
      { id: 'custom-raise', category: 'lateral', sets: [set(10)] },
    ] },
    { week: 1, type: 'cardio', activity: 'zone2', duration: 45, sets: 0 },
    { week: 2, type: 'cardio', activity: 'sprints', duration: 10, sets: 0 },
  ];
  const summary = api.trainingWeek([{ exercises: [{ id: 'hip-thrust', sets: 3 }] }], history, 1);
  const group = name => summary.groups.find(g => g.name === name);
  assert.equal(group('Hamstrings').done, 2);
  assert.equal(group('Shoulders').done, 1);
  assert.equal(group('Glutes').target, 3);
  assert.equal(group('Glutes').done, 0);
  assert.equal(summary.sets, 3);
  assert.equal(summary.volume, 2700);
  assert.equal(summary.cardioMinutes, 45);
  assert.equal(summary.sessions, 2);
});
