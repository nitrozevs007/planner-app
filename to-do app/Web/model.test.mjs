import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fresh, draft, sortTasks, cleanState, saveRule, endRule, changeTask, finishTask, weekStart, shiftDay,
  tasksIn, weeklyStats, dailyStats, weekGoals, setGoal, mergeBackup, copyOptions, moveTask,
} from './model.js';

const start = '2026-12-28';
const next = '2027-01-04';
const week = (state, day = start) => tasksIn(state, day, shiftDay(day, 7));
const task = (overrides = {}) => ({ ...draft(start), title: 'Reading', ...overrides });
const goal = (overrides = {}) => ({ id: 'goal', week: start, title: 'Reading', target: 100, kind: 'minutes', ...overrides });
const reload = state => cleanState(JSON.parse(JSON.stringify(state)));

test('minute and count goals are separate and follow the actual completion date', () => {
  const state = fresh();
  saveRule(state, task({ frequency: 'weekly', days: [0,1,2,3,4] }));
  saveRule(state, task({ kind: 'count', time: null }));
  setGoal(state, goal());
  setGoal(state, goal({ id: 'visits', kind: 'count', target: 3 }));
  assert.equal(setGoal(state, goal({ id: 'another', title: ' READING ' })), false);
  const tasks = week(state);
  for (const item of tasks) {
    finishTask(state, item, 20, item.date);
    finishTask(state, item, 300, item.date);
  }
  assert.deepEqual(weekGoals(reload(state), start).map(row => row.value), [100, 1]);
  const monday = dailyStats(state, start)[0].current;
  assert.deepEqual([monday.counted, monday.tasks, monday.minutes], [1, 2, 20]);
  changeTask(state, tasks.at(-1), { status: 'open', completed: null, actual: null });
  finishTask(state, tasks.at(-1), 37, next);
  const totals = weeklyStats(state, next);
  assert.equal(totals.previous.minutes, 80);
  assert.equal(totals.current.minutes, 37);
  assert.equal(dailyStats(state, next)[0].current.minutes, 37);
  assert.equal(weekStart('2027-01-03'), start);
});

test('weekly copying skips recurring tasks and copies checklists without their status', () => {
  const state = fresh();
  saveRule(state, task({ frequency: 'weekly', title: 'University', days: [0, 2, 4] }));
  saveRule(state, task({ steps: ['Choose a book', 'Read'], time: '10:30', reminder: 15 }));
  setGoal(state, goal());
  const original = week(state).find(item => item.frequency === 'once');
  finishTask(state, { ...original, checked: [0] }, 40, start);
  const options = copyOptions(state, next);
  assert.equal(options.length, 2);
  for (const item of options) item.week ? setGoal(state, item) : saveRule(state, item);
  const copy = week(reload(state), next).find(item => item.frequency === 'once');
  assert.equal(copy.status, 'open');
  assert.deepEqual(copy.steps, original.steps);
  assert.equal(copy.checked?.length ?? 0, 0);
  assert.equal(copy.reminder, 15);
  assert.notEqual(copy.id, original.id);
  assert.equal(weekGoals(state, next)[0].value, 0);
  assert.deepEqual(copyOptions(state, next), []);
});

test('rescheduling one occurrence keeps its checklist and focus link without overwriting another', () => {
  const state = fresh();
  saveRule(state, task({ frequency: 'weekly', days: [0, 2], steps: ['Open book'] }));
  const [first, second] = week(state);
  state.timer.taskKey = first.key;
  assert.equal(moveTask(state, first, second.date), false);
  assert.equal(moveTask(state, { ...first, checked: [0] }, shiftDay(start, 1)), true);
  const [moved, other] = week(reload(state));
  assert.equal(moved.key, state.timer.taskKey);
  assert.deepEqual(moved.checked, [0]);
  assert.equal(other.key, second.key);
  finishTask(state, moved, 21, start);
  assert.equal(state.timer.taskKey, '');
  endRule(state, first.id, start);
  assert.equal(week(reload(state)).length, 1);
  assert.equal(week(state, next).length, 0);
});

test('old backups open and repeated imports keep existing goals', () => {
  const state = fresh();
  const legacy = task();
  delete legacy.steps;
  delete state.goals;
  saveRule(state, legacy);
  const loaded = reload(state);
  assert.deepEqual(loaded.goals, []);
  assert.deepEqual(loaded.rules[0].steps, []);
  const copy = reload(loaded);
  setGoal(copy, goal());
  mergeBackup(loaded, copy);
  loaded.goals[0] = goal({ target: 200 });
  mergeBackup(loaded, copy);
  assert.deepEqual(loaded.goals, [goal({ target: 200 })]);
  assert.equal(week(loaded).length, 1);
  assert.throws(() => cleanState({ ...loaded, goals: [goal({ target: -1 })] }));
  assert.throws(() => cleanState({ ...loaded, rules: [task({ steps: [false] })] }));
});

test('monthly plans clamp short months and keep the original date afterwards', () => {
  const state = fresh();
  saveRule(state, task({ start: '2028-01-31', frequency: 'monthly' }));
  assert.deepEqual(tasksIn(state, '2028-01-01', '2028-04-01').map(task => task.date),
    ['2028-01-31', '2028-02-29', '2028-03-31']);
});

test('sorting keeps days together and completed items below open ones', () => {
  const monday = '2026-12-28';
  const tuesday = '2026-12-29';
  const rows = [
    {date:monday, title:'Check in', status:'open', priority:'low', kind:'count', minutes:60},
    {date:monday, title:'Walk', status:'open', priority:'high', kind:'minutes', minutes:20},
    {date:monday, title:'Build', status:'open', priority:'normal', kind:'minutes', minutes:45},
    {date:monday, title:'Read', status:'done', priority:'high', kind:'minutes', minutes:90, actual:80},
    {date:tuesday, title:'Attend', status:'open', priority:'high', kind:'count', minutes:0},
  ];
  const sorted = by => sortTasks([...rows], by).map(task => task.title);
  assert.deepEqual(sorted('duration'), ['Build','Walk','Check in','Read','Attend']);
  assert.deepEqual(sorted('name'), ['Build','Check in','Walk','Read','Attend']);
  assert.deepEqual(sorted('priority'), ['Walk','Build','Check in','Read','Attend']);
  assert.deepEqual(sorted('time'), rows.map(task => task.title));
});
