export const HOURS = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
export const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
export const DATE_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const FREQUENCIES = { once: 'One time', multiple: 'Multiple days this week', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };
export const THEMES = { Forest: '#36765b', Ocean: '#3977c4', Lavender: '#7855bf', Ember: '#b45b33', Rose: '#ba507b' };
export const CATEGORIES = ['Personal', 'Reading', 'Study', 'Work', 'Health'];
export const REMINDERS = { '-1': 'No reminder', 0: 'At task time', 5: '5 minutes before', 15: '15 minutes before', 30: '30 minutes before', 60: '1 hour before', 1440: '1 day before' };

export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function asDate(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function shiftDay(key, days) {
  const date = asDate(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function weekday(key) { return (asDate(key).getDay() + 6) % 7; }
export function weekStart(key) { return shiftDay(key, -weekday(key)); }
export function monthStart(key) { return key.slice(0, 7) + '-01'; }

export function shiftMonth(key, step) {
  const current = asDate(key);
  const target = new Date(current.getFullYear(), current.getMonth() + step, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate();
  target.setDate(Math.min(current.getDate(), last));
  return dateKey(target);
}

export function weekLabel(start) {
  const end = shiftDay(start, 6);
  if (start.slice(0, 4) !== end.slice(0, 4)) return DATE_YEAR.format(asDate(start)) + ' – ' + DATE_YEAR.format(asDate(end));
  if (start.slice(0, 7) !== end.slice(0, 7)) return DATE.format(asDate(start)) + ' – ' + DATE.format(asDate(end)) + ' ' + end.slice(0, 4);
  return Number(start.slice(8)) + '–' + DATE.format(asDate(end)) + ' ' + end.slice(0, 4);
}

export function fresh(name = '') {
  return {
    rules: [], records: {}, goals: [],
    prefs: { name, avatar: '', theme: 'Forest', custom: '#6859c8', appearance: 'system', loggedOut: false },
    timer: { minutes: 25, remaining: 1500, until: null, taskKey: '', finished: false },
    notified: [],
  };
}

export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

export function draft(day = dateKey()) {
  const hour = new Date().getHours();
  return {
    id: uid(), title: '', notes: '', steps: [], category: 'Personal', priority: 'normal', kind: 'minutes',
    minutes: 20, time: day === dateKey() ? String(Math.min(hour + 1, 23)).padStart(2, '0') + ':00' : '09:00',
    reminder: -1, frequency: 'once', start: day, days: [weekday(day)], effective: day,
  };
}

function occurs(rule, key) {
  if (key < rule.start || key < rule.effective || (rule.end && key >= rule.end)) return false;
  if (rule.frequency === 'once') return key === rule.start;
  if (rule.frequency === 'weekly') return rule.days.includes(weekday(key));
  const date = asDate(key);
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0, 12).getDate();
  const target = Math.min(Number(rule.start.slice(8)), days);
  return date.getDate() === target &&
    (rule.frequency === 'monthly' || (rule.frequency === 'yearly' && rule.start.slice(5, 7) === key.slice(5, 7)));
}

export function tasksIn(state, from, until) {
  const out = new Map();
  for (let day = from; day < until; day = shiftDay(day, 1)) {
    for (const rule of state.rules) {
      if (!occurs(rule, day)) continue;
      const key = rule.id + '/' + day;
      out.set(key, { ...rule, date: day, key, status: 'open' });
    }
  }
  for (const task of Object.values(state.records)) {
    if (task.status === 'deleted') out.delete(task.key);
    else if (task.date >= from && task.date < until) out.set(task.key, task);
  }
  return [...out.values()].sort((left, right) =>
    left.date.localeCompare(right.date) || Number(left.status === 'done') - Number(right.status === 'done') ||
    (left.time ?? '').localeCompare(right.time ?? '') || left.title.localeCompare(right.title));
}

export function saveRule(state, rule, { series = false, today = dateKey() } = {}) {
  if (rule.frequency === 'multiple') {
    const first = weekStart(rule.start);
    for (const day of rule.days) {
      const date = shiftDay(first, day);
      state.rules.push({ ...rule, id: uid(), frequency: 'once', start: date, effective: date });
    }
    return;
  }
  if (series) {
    const index = state.rules.findIndex(item => item.id === rule.id && !item.end);
    if (index < 0) return;
    const active = state.rules[index];
    if (active.effective === today) state.rules.splice(index, 1);
    else active.end = today;
    state.rules.push({ ...rule, effective: today, end: null });
    return;
  }
  state.rules.push({ ...rule, effective: rule.start });
}

export function endRule(state, id, today = dateKey()) {
  const rule = state.rules.find(item => item.id === id && !item.end);
  if (rule) rule.end = today;
  for (const task of Object.values(state.records)) {
    if (task.id === id && task.status === 'open' && task.date >= today) delete state.records[task.key];
  }
}

export function changeTask(state, task, change) {
  const updated = { ...task, ...change };
  if (updated.date !== task.date) {
    state.records[task.key] = { ...task, status: 'deleted' };
    updated.key = task.id + '/' + updated.date;
    if (state.timer.taskKey === task.key) state.timer.taskKey = updated.key;
  }
  if (updated.status !== 'open' && state.timer.taskKey === updated.key) state.timer.taskKey = '';
  state.records[updated.key] = updated;
}

export function finishTask(state, task, minutes, at = dateKey()) {
  if (state.records[task.key]?.status === 'done' || state.records[task.key]?.status === 'deleted') return;
  changeTask(state, task, { status: 'done', actual: task.kind === 'minutes' ? minutes : null, completed: at });
}

export function weeklyStats(state, day) {
  const start = weekStart(day);
  const prev = shiftDay(start, -7);
  const end = shiftDay(start, 7);
  const totals = ['current', 'previous'].map(() => ({ minutes: 0, counted: 0, tasks: 0, days: new Set() }));
  const activities = new Map();
  for (const task of Object.values(state.records)) {
    if (task.status !== 'done' || task.completed < prev || task.completed >= end) continue;
    const index = task.completed >= start ? 0 : 1;
    const total = totals[index];
    total.tasks++;
    total.days.add(task.completed);
    const amount = task.kind === 'count' ? 1 : (task.actual ?? task.minutes);
    total[task.kind === 'count' ? 'counted' : 'minutes'] += amount;
    const key = activityKey(task);
    const row = activities.get(key) ?? { title: task.title, category: task.category, kind: task.kind, values: [0, 0] };
    row.values[index] += amount;
    activities.set(key, row);
  }
  return {
    current: totals[0], previous: totals[1],
    activities: [...activities.values()].sort((a, b) => a.kind.localeCompare(b.kind) ||
      b.values[0] + b.values[1] - a.values[0] - a.values[1] || a.title.localeCompare(b.title)),
  };
}

export function repeatLabel(rule) {
  if (rule.frequency === 'weekly') return rule.days.map(i => DAYS[i].slice(0, 3)).join(', ');
  if (rule.frequency === 'monthly') return 'Day ' + Number(rule.start.slice(8));
  return DATE.format(asDate(rule.start));
}

export function reminderAt(task) {
  if (task.status !== 'open' || task.reminder < 0 || !task.time) return null;
  const at = new Date(task.date + 'T' + task.time);
  if (task.reminder === 1440) at.setDate(at.getDate() - 1);
  else at.setMinutes(at.getMinutes() - task.reminder);
  return +at;
}

export function timerRemaining(timer, now = Date.now()) {
  return timer.until === null ? timer.remaining : Math.max(0, Math.ceil((timer.until - now) / 1000));
}

export function demo(day = dateKey()) {
  const state = fresh('Alex Morgan');
  const week = weekStart(day);
  const previous = shiftDay(week, -7);
  function rule(title, category, start, options = {}) {
    const entry = { ...draft(start), title, category, ...options };
    saveRule(state, entry);
    return entry;
  }
  function complete(entry, day, minutes) {
    finishTask(state, { ...entry, date: day, key: entry.id + '/' + day, status: 'open' }, minutes, day);
  }
  const reading = rule('Read a book', 'Reading', previous, {
    frequency: 'weekly', days: DAYS.map((_, i) => i), time: '08:30', notes: 'Read 20 minutes and save one idea.', minutes: 20,
  });
  const university = rule('University', 'Study', previous, {
    frequency: 'weekly', days: [0, 1, 2, 3, 4, weekday(day)].filter((v, i, values) => i === values.indexOf(v)),
    time: null, kind: 'count', notes: 'Daily attendance',
  });
  const coding = rule('Coding practice', 'Work', previous, {
    frequency: 'weekly', days: [1, 3, 5, weekday(day)].filter((v, i, values) => i === values.indexOf(v)), time: '14:00',
    minutes: 60, notes: 'Build one small feature', priority: 'high', steps: ['Sketch the flow', 'Write the code', 'Test on mobile'],
  });
  rule('Evening walk', 'Health', day, { time: '18:30', kind: 'count' });
  rule('Plan next week', 'Personal', day, { time: '20:00', minutes: 15 });
  rule('Driving school', 'Study', week, { time: '16:30', kind: 'count', frequency: 'weekly', days: [0, 2, 4] });
  complete(reading, day, 20);
  complete(university, day, null);
  for (let i = 0; i < 4; i++) complete(reading, shiftDay(previous, i), 20);
  for (let i = 0; i < 3; i++) complete(university, shiftDay(previous, i), null);
  complete(coding, shiftDay(previous, 1), 50);
  for (const [task, target] of [[reading, 100], [university, 5], [coding, 180]]) {
    state.goals.push({ id: uid(), week, title: task.title, kind: task.kind, target });
  }
  return state;
}

const validDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && dateKey(asDate(value)) === value;
const int = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const limited = (value, limit) => typeof value === 'string' && value.length <= limit;

function parseRule(value) {
  if (!value || !limited(value.id, 150) || !value.id || value.id.includes('/') ||
      !limited(value.title, 120) || !value.title.trim() || !limited(value.notes, 1500) ||
      !CATEGORIES.includes(value.category) || !['normal', 'high', 'low'].includes(value.priority) ||
      !['minutes', 'count'].includes(value.kind) || !int(value.minutes, 0, 1440) ||
      (value.time !== null && (typeof value.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time))) ||
      !Number.isInteger(value.reminder) || !Object.hasOwn(REMINDERS, value.reminder) ||
      !['once', 'weekly', 'monthly', 'yearly'].includes(value.frequency) ||
      !validDate(value.start) || !validDate(value.effective) || (value.end != null && !validDate(value.end)) ||
      !Array.isArray(value.days) || value.days.length > 7 || !value.days.every(day => int(day, 0, 6))) throw new Error('Invalid task.');
  const { id, title, notes, category, priority, kind, minutes, time, reminder, frequency, start, days, effective, end } = value;
  const steps = value.steps ?? [];
  if (!Array.isArray(steps) || steps.length > 30 || steps.some(text => !limited(text, 150) || !text.trim()))
    throw new Error('Invalid checklist.');
  return { id, title: title.trim(), notes, steps, category, priority, kind, minutes, time, reminder, frequency, start, days: [...new Set(days)], effective, end };
}

export function cleanState(data) {
  if (!data || !Array.isArray(data.rules) || data.rules.length > 5000 ||
      !data.records || typeof data.records !== 'object' || Object.keys(data.records).length > 20000)
    throw new Error('Invalid backup.');
  const state = fresh();
  state.rules = data.rules.map(parseRule);
  const goals = data.goals ?? [];
  if (!Array.isArray(goals) || goals.length > 5000) throw new Error('Invalid goals.');
  for (const goal of goals) {
    const { id, title, week, kind, target } = goal;
    if (!limited(id, 150) || !id || !limited(title, 120) || !title.trim() || !validDate(week) ||
        weekStart(week) !== week || !['minutes', 'count'].includes(kind) || !int(target, 1, 10080))
      throw new Error('Invalid goal.');
    state.goals.push({ id, title, week, kind, target });
  }
  for (const task of Object.values(data.records)) {
    const rule = parseRule(task);
    if (!validDate(task.date) || task.key !== rule.id + '/' + task.date ||
        !['open', 'done', 'deleted'].includes(task.status) ||
        (task.status === 'done' && (!validDate(task.completed) || (rule.kind === 'minutes' && !int(task.actual, 0, 1440)))))
      throw new Error('Invalid task history.');
    const checked = Array.isArray(task.checked) ? [...new Set(task.checked.filter(i => int(i, 0, rule.steps.length - 1)))] : [];
    state.records[task.key] = { ...rule, checked, key: task.key, date: task.date, status: task.status,
      actual: int(task.actual, 0, 1440) ? task.actual : null, completed: validDate(task.completed) ? task.completed : null };
  }
  const p = data.prefs;
  if (p && typeof p === 'object') {
    state.prefs.name = limited(p.name, 50) ? p.name.trim() : '';
    state.prefs.avatar = limited(p.avatar, 350000) && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.avatar) ? p.avatar : '';
    state.prefs.theme = Object.hasOwn(THEMES, p.theme) || p.theme === 'Custom' ? p.theme : 'Forest';
    state.prefs.custom = typeof p.custom === 'string' && /^#[\da-f]{6}$/i.test(p.custom) ? p.custom : state.prefs.custom;
    state.prefs.appearance = ['system', 'light', 'dark'].includes(p.appearance) ? p.appearance : 'system';
    state.prefs.loggedOut = p.loggedOut === true && Boolean(state.prefs.name);
  }
  const t = data.timer;
  if (t && int(t.minutes, 1, 180) && int(t.remaining, 0, 10800)) {
    state.timer = { minutes: t.minutes, remaining: t.remaining,
      until: Number.isSafeInteger(t.until) && t.until > 0 ? t.until : null,
      taskKey: limited(t.taskKey, 170) && validDate(t.taskKey.split('/')[1]) ? t.taskKey : '', finished: t.finished === true };
  }
  if (Array.isArray(data.notified)) state.notified = data.notified.filter(v => limited(v, 200)).slice(-500);
  return state;
}

export function mergeBackup(state, backup) {
  const versions = new Map(backup.rules.map(rule => [rule.id + '/' + rule.effective, rule]));
  for (const existing of state.rules) versions.set(existing.id + '/' + existing.effective, existing);
  state.rules = [...versions.values()];
  state.records = { ...backup.records, ...state.records };
  for (const goal of backup.goals) {
    if (!state.goals.some(item => item.id === goal.id)) setGoal(state, goal);
  }
}

export function activityKey(task) {
  return task.kind + '/' + task.title.trim().toLocaleLowerCase('en');
}

export function weekGoals(state, day) {
  const start = weekStart(day);
  const totals = new Map(weeklyStats(state, start).activities.map(row => [activityKey(row), row.values[0]]));
  return state.goals.filter(goal => goal.week === start)
    .map(goal => ({ ...goal, value: totals.get(activityKey(goal)) ?? 0 }));
}

export function setGoal(state, goal) {
  const conflict = state.goals.some(item => item.week === goal.week && item.id !== goal.id &&
    activityKey(item) === activityKey(goal));
  if (conflict) return false;
  const index = state.goals.findIndex(item => item.id === goal.id);
  if (index < 0) state.goals.push(goal);
  else state.goals[index] = goal;
  return true;
}

// Recurring tasks are already present. Only offer one-offs that are missing in the target week.
export function copyOptions(state, day) {
  const start = weekStart(day);
  const current = tasksIn(state, start, shiftDay(start, 7));
  const previous = shiftDay(start, -7);
  const match = task => JSON.stringify([weekday(task.date), activityKey(task), task.time]);
  const existing = new Set(current.map(match));
  const items = [];
  for (const task of tasksIn(state, previous, start)) {
    if (task.frequency !== 'once' || existing.has(match(task))) continue;
    existing.add(match(task));
    const date = shiftDay(task.date, 7);
    const { title, category, priority, time, kind, minutes, notes, reminder, steps } = task;
    items.push({ ...draft(date), title, category, priority, time, kind, minutes, notes, reminder, steps });
  }
  const goals = state.goals.filter(goal => goal.week === previous &&
    !state.goals.some(other => other.week === start && activityKey(other) === activityKey(goal)))
    .map(goal => ({ ...goal, id: uid(), week: start }));
  return [...goals, ...items];
}

export function dailyStats(state, day) {
  const start = weekStart(day);
  const previous = shiftDay(start, -7);
  const days = Array.from({ length: 14 }, (_, i) =>
    ({ date: shiftDay(previous, i), minutes: 0, counted: 0, tasks: 0, entries: [] }));
  const lookup = new Map(days.map(item => [item.date, item]));
  for (const task of Object.values(state.records)) {
    const row = lookup.get(task.completed);
    if (task.status !== 'done' || !row) continue;
    row.entries.push(task);
    row.tasks++;
    if (task.kind === 'count') row.counted++;
    else row.minutes += task.actual ?? task.minutes;
  }
  return days.slice(7).map((current, i) => ({ current, previous: days[i] }));
}

export function moveTask(state, task, date) {
  if (task.status !== 'open' || date === task.date || !validDate(date)) return false;
  if (tasksIn(state, date, shiftDay(date, 1)).some(other => other.id === task.id)) return false;
  changeTask(state, task, { date });
  return true;
}

const priorityRank = { high: 0, normal: 1, low: 2 };
export function sortTasks(tasks, sort) {
  const duration = task => task.kind === 'count' ? 0 : (task.actual ?? task.minutes);
  const order = {
    priority: (a, b) => priorityRank[a.priority] - priorityRank[b.priority],
    duration: (a, b) => duration(b) - duration(a),
    name: (a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }),
  };
  if (!Object.hasOwn(order, sort)) return tasks;
  // Input is already in time order. Preserve that order for ties within a day.
  return tasks.sort((a, b) => a.date.localeCompare(b.date) ||
    Number(a.status === 'done') - Number(b.status === 'done') || order[sort](a, b));
}
