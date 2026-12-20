import { takeFrame, playFrame, revealDialog, installFeedback, installDrag, installSwipe, dismissToast, animate } from './motion.js';
import { DAYS, setGoal, uid, copyOptions, moveTask, dateKey, asDate, shiftDay, shiftMonth, weekStart, weekday, tasksIn, draft, demo, fresh, cleanState,
  saveRule, endRule, changeTask, finishTask, mergeBackup, timerRemaining, reminderAt, THEMES } from './model.js';
import { taskDetails, goalDialog, copyDialog, moveDialog, shell, installIcons, planPage, calendarPage, statsPage, focusPage, welcome, clockText, esc, icon,
  editorDialog, completeDialog, actionsDialog, repeatsDialog, searchDialog, searchRows, jumpDialog,
  profileDialog, createProfileDialog, confirmDialog, templateDialog, TEMPLATES } from './view.js';

const REAL = 'my-planner-web-v1';
const DEMO = 'my-planner-web-demo-v1';
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const notice = document.querySelector('#notice');
const systemMode = matchMedia('(prefers-color-scheme: dark)');
const today = () => dateKey();
const navIndex = ['plan', 'calendar', 'stats', 'focus'];
const views = { plan: planPage, calendar: calendarPage, stats: statsPage, focus: focusPage };
const ui = { focusMode: false, sort: 'time', expanded: '', miniDate: '', metric: 'minutes', chartDate: '', quick: '', page: 'plan', planDate: today(), calendarDate: today(), statsDate: today(), overview: false, filter: 'all' };
let storageProblem = false;
let real = load(REAL);
let demoMode = !real?.prefs.name;
let state = demoMode ? load(DEMO) ?? demo() : real;
let currentDialog = {};
let returnFocus = null;
let nextScan = 0;
let lastScan = Date.now() - 120000;
let registration = null;
let offlineStatus = 'Offline setup is pending.';
let todayAtRender = today();

function load(key) {
  try {
    const value = localStorage.getItem(key);
    if (!value) return null;
    const raw = JSON.parse(value);
    const loaded = cleanState(raw);
    if (key === DEMO && !raw.goals) loaded.goals = demo().goals;
    return loaded;
  } catch {
    storageProblem = true;
    return null;
  }
}

function save() {
  dismissToast(notice.querySelector('.undo-toast:not([inert])'));
  try {
    localStorage.setItem(demoMode ? DEMO : REAL, JSON.stringify(state));
  } catch {
    if (!storageProblem) toast('Your browser could not save changes. Export a backup to keep them.');
    storageProblem = true;
    paintStatus();
  }
}

function toast(message, undo) {
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  if (undo) {
    item.classList.add('undo-toast');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Undo';
    button.addEventListener('click', undo, { once: true });
    item.append(button);
  }
  notice.append(item);
  let expiry;
  function countdown() {
    clearTimeout(expiry);
    if (!item.isConnected) return;
    if (undo && (item.matches(':hover, :focus-within') || dialog.open)) {
      expiry = setTimeout(countdown, 500);
    } else dismissToast(item);
  }
  expiry = setTimeout(countdown, undo ? 10000 : 4400);
}

function colors(hex) {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255);
}

function mix(first, second, amount) {
  return first.map((component, index) => component + (second[index] - component) * amount);
}

function luminance(rgb) {
  const linear = rgb.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}

function cssColor(rgb) { return 'rgb(' + rgb.map(value => Math.round(value * 255)).join(' ') + ')'; }

function applyPalette() {
  const root = document.documentElement;
  const prefs = state.prefs;
  const dark = prefs.appearance === 'dark' || (prefs.appearance === 'system' && systemMode.matches);
  const theme = prefs.theme === 'Custom' ? prefs.custom : THEMES[prefs.theme];
  const accent = colors(theme ?? THEMES.Forest);
  let strong = mix(accent, [0, 0, 0], .13);
  while (luminance(strong) > .17) strong = mix(strong, [0, 0, 0], .08);
  root.dataset.mode = dark ? 'dark' : 'light';
  root.style.setProperty('--accent', cssColor(strong));
  root.style.setProperty('--theme', cssColor(dark ? mix(accent, [1, 1, 1], .32) : strong));
  root.style.setProperty('--accent-text', cssColor(dark ? mix(accent, [1, 1, 1], .57) : strong));
  root.style.setProperty('--soft', cssColor(mix(colors(dark ? '#25332b' : '#ffffff'), accent, dark ? .29 : .13)));
  root.style.setProperty('--rail', cssColor(mix(colors(dark ? '#151d17' : '#172b22'), accent, dark ? .08 : .14)));
  document.querySelector('meta[name="theme-color"]').content = dark ? '#151c18' : '#f6f7f1';
  return root.dataset.mode;
}

function expandTask(row, task, expanded) {
  const panel = row.querySelector('.task-fold');
  if (expanded) panel.firstElementChild.innerHTML = taskDetails(task);
  panel.inert = !expanded;
  row.classList.toggle('expanded', expanded);
  for (const button of row.querySelectorAll('[data-action="expand-task"]')) button.ariaExpanded = String(expanded);
}

function paintStatus() {
  const label = app.querySelector('[data-save-label]');
  if (!label) return;
  label.textContent = storageProblem ? 'Storage unavailable' : demoMode ? 'Demo workspace' : 'Saved in this browser';
  label.parentNode.classList.toggle('warning', storageProblem);
}

function render({ animate = false, direction = 1 } = {}) {
  stopDrag();
  const old = takeFrame(app);
  const focus = document.activeElement;
  const keep = !dialog.open && app.contains(focus) && focus.matches(':focus-visible') ? focus.dataset : null;
  const theme = applyPalette();
  todayAtRender = today();
  if (state.prefs.loggedOut) {
    ui.focusMode = false;
    app.innerHTML = welcome(state.prefs);
    return;
  }
  const page = `<div class="page">${views[ui.page](state, ui)}</div>`;
  app.innerHTML = shell(state, ui, demoMode, page, theme);
  paintStatus();
  if (ui.expanded) {
    const row = [...app.querySelectorAll('.task-row')].find(item => item.dataset.key === ui.expanded);
    if (row) expandTask(row, taskByKey(ui.expanded), true);
    else ui.expanded = '';
  }
  playFrame(app, old, animate, direction);
  if (keep && (keep.action || keep.input)) {
    const target = [...app.querySelectorAll('[data-action],[data-input]')].find(node =>
      node.getClientRects().length && Object.keys(keep).every(key => keep[key] === node.dataset[key]));
    target?.focus({ preventScroll:true });
  }
  const quick = app.querySelector('[data-form="quick"] input');
  if (quick) quick.value = ui.quick;
  updateTimerDisplay();
}

let trigger;
function open(html, context = {}) {
  const nested = dialog.open;
  if (!nested) returnFocus = trigger ?? document.activeElement;
  dialog.dataset.kind = context.type ?? 'default';
  currentDialog = context;
  dialog.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  const auto = dialog.querySelector('[autofocus], [data-input="search"]');
  if (auto) auto.focus({ preventScroll: true });
  else if (nested) dialog.querySelector('button')?.focus({ preventScroll:true });
  revealDialog(dialog, context.type === 'search' ? app.querySelector('.search-trigger') : returnFocus, nested);
}

function close() { if (dialog.open) dialog.close(); }

dialog.addEventListener('close', () => {
  if (!dialog.open) {
    currentDialog = {};
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  }
});

dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) close();
});

function formError(form, message) {
  const target = form.querySelector('.form-error');
  if (!target) {
    toast(message);
    return;
  }
  target.textContent = message;
  target.hidden = false;
  target.scrollIntoView({ block: 'nearest' });
}

function selectedDate() { return ui.page === 'calendar' ? ui.calendarDate : ui.planDate; }

function taskByKey(key) {
  if (!key) return null;
  const date = key.split('/').at(-1);
  return tasksIn(state, date, shiftDay(date, 1)).find(task => task.key === key) ?? null;
}

function route(page, { focus = false } = {}) {
  if (!navIndex.includes(page) || state.prefs.loggedOut) return;
  const index = navIndex.indexOf(page);
  const previous = navIndex.indexOf(ui.page);
  if (previous === index) return;
  ui.focusMode = false;
  ui.page = page;
  ui.miniDate = '';
  render({ animate: true, direction: Math.sign(index - previous) });
  scrollTo(0, 0);
  if (focus) document.querySelector('#main').focus({ preventScroll: true });
}

function showEditor(rule, mode = 'new') {
  open(editorDialog(rule, mode), { type: 'task', rule, mode });
  syncTaskForm(dialog.querySelector('form'));
}

function syncTaskForm(form, trigger = '') {
  const rule = currentDialog.rule;
  if (!rule) return;
  const schedule = form.elements.frequency?.value ?? rule.frequency;
  const kind = new FormData(form).get('kind') ?? rule.kind;
  const dated = schedule !== 'multiple' || currentDialog.mode === 'occurrence';
  if (trigger === 'kind') form.elements.timed.checked = kind === 'minutes';
  const timed = form.elements.timed.checked;
  const conditions = { days: schedule === 'weekly' || schedule === 'multiple', date: dated, time: timed,
    reminder: timed, minutes: kind === 'minutes' };
  for (const [name, visible] of Object.entries(conditions)) {
    const block = form.querySelector('[data-conditional="' + name + '"]');
    if (!block) continue;
    block.hidden = !visible;
    for (const input of block.querySelectorAll('input, select')) input.disabled = !visible;
  }
  const count = new FormData(form).getAll('days').length;
  const saveButton = form.querySelector('[type="submit"]');
  saveButton.textContent = currentDialog.mode !== 'new' ? 'Save' : schedule === 'multiple' && count > 1 ? 'Add ' + count + ' tasks' :
    ['weekly','monthly','yearly'].includes(schedule) ? 'Save repeating plan' : 'Save task';
}

function writeTask(form) {
  const { rule, mode } = currentDialog;
  if (!rule) return;
  const values = new FormData(form);
  const title = values.get('title').trim();
  const frequency = values.get('frequency') ?? rule.frequency;
  const days = values.getAll('days').map(Number);
  const kind = values.get('kind') ?? rule.kind;
  const date = values.get('date') ?? rule.start;
  const isTimed = values.has('timed');
  if (!title) return formError(form, 'Enter a task name.');
  if (mode !== 'occurrence' && (frequency === 'weekly' || frequency === 'multiple') && !days.length) {
    return formError(form, 'Choose at least one day.');
  }
  if (isTimed && !values.get('time')) return formError(form, 'Choose a time or turn off Set a time.');
  const steps = values.get('steps').split(/\r?\n/).map(text => text.trim()).filter(Boolean);
  if (steps.length > 30 || steps.some(step => step.length > 150)) return formError(form, 'Use up to 30 steps, each up to 150 characters.');
  const checked = steps.flatMap((step, i) => rule.checked?.some(index => rule.steps[index] === step) ? [i] : []);
  const updated = { ...rule, title, steps, checked, category: values.get('category'), priority: values.get('priority'), kind,
    notes: values.get('notes').trim(), frequency, days: mode === 'occurrence' ? rule.days : days,
    time: isTimed ? values.get('time') : null, reminder: isTimed ? Number(values.get('reminder')) : -1,
    minutes: kind === 'minutes' ? Number(values.get('minutes') || 0) : 0,
  };
  if (mode === 'occurrence') {
    const conflict = date !== rule.date && tasksIn(state, date, shiftDay(date, 1)).some(task => task.id === rule.id);
    if (conflict) return formError(form, 'A task from this plan already exists on that date.');
    changeTask(state, rule, { ...updated, date });
  } else {
    saveRule(state, { ...updated, start: date }, { series: mode === 'series' });
  }
  if (mode !== 'series') {
    let next = date;
    if (mode === 'new' && frequency === 'multiple') next = shiftDay(weekStart(date), Math.min(...days));
    if (mode === 'new' && frequency === 'weekly') {
      while (!days.includes(weekday(next))) next = shiftDay(next, 1);
    }
    if (ui.page === 'calendar') ui.calendarDate = next;
    else {
      ui.planDate = next;
      ui.overview = ui.overview || (mode === 'new' && frequency === 'multiple');
      ui.filter = 'all';
    }
  }
  if (currentDialog.quick) ui.quick = '';
  ui.miniDate = '';
  save();
  close();
  render();
  toast(mode === 'new' ? (frequency === 'multiple' ? days.length + ' tasks added.' : 'Task saved.') : 'Changes saved.');
}

function buildSearchIndex() {
  const anchor = today();
  const from = shiftDay(anchor, -56), until = shiftDay(anchor, 57);
  const candidates = new Map(tasksIn(state, from, until).map(task => [task.key, task]));
  for (const rule of state.rules) {
    if (rule.frequency !== 'once' || (rule.start >= from && rule.start < until)) continue;
    const key = rule.id + '/' + rule.start;
    if (!state.records[key]) candidates.set(key, { ...rule, key, date: rule.start, status: 'open' });
  }
  for (const task of Object.values(state.records)) {
    if (task.status !== 'deleted') candidates.set(task.key, task);
    else candidates.delete(task.key);
  }
  const origin = +asDate(anchor);
  return [...candidates.values()].map(task => ({
    task, distance: Math.abs(+asDate(task.date) - origin),
    text: [task.title, task.notes, task.category].join(' ').toLocaleLowerCase('en'),
  })).sort((a, b) => a.distance - b.distance || a.task.title.localeCompare(b.task.title));
}

function searchTasks(index, query = '') {
  const term = query.trim().toLocaleLowerCase('en');
  const results = [];
  for (const item of index) {
    if (!item.text.includes(term)) continue;
    results.push(item.task);
    if (results.length === 20) break;
  }
  return results;
}

function showSearch() {
  if (state.prefs.loggedOut) return;
  const index = buildSearchIndex();
  open(searchDialog(searchTasks(index)), { type: 'search', index });
}

function showProfile() {
  const canNotify = typeof Notification !== 'undefined' && Notification.permission !== 'granted';
  open(profileDialog(state.prefs, demoMode, canNotify, offlineStatus), { type: 'profile' });
}

function ask(title, message, action, execute) {
  open(confirmDialog(title, message, action), { type: 'confirm', execute });
}

function timerCommand(action, minutes) {
  const timer = state.timer;
  if (action === 'timer-toggle') {
    if (timer.finished) return;
    if (timer.until !== null) {
      timer.remaining = timerRemaining(timer);
      timer.until = null;
      if (timer.remaining === 0) timer.finished = true;
    } else timer.until = Date.now() + timer.remaining * 1000;
  } else {
    if (action === 'timer-duration' && timer.until !== null) return;
    state.timer = { minutes, remaining: minutes * 60, until: null, taskKey: timer.taskKey, finished: false };
  }
  save();
  render();
}

function updateTimerDisplay() {
  const remaining = timerRemaining(state.timer);
  for (const value of app.querySelectorAll('[data-timer-value]')) {
    const text = clockText(remaining);
    if (value.textContent !== text) value.textContent = text;
  }
  app.querySelector('[data-timer-ring]')?.style.setProperty('--progress', (1 - remaining / (state.timer.minutes * 60)) * 100 + '%');
}

async function browserAlert(title, body, task) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    if (registration?.active) {
      await registration.showNotification(title, { body, icon: './assets/icon-192.png',
        tag: task?.key ?? 'planner-focus', data: task ? { date: task.date } : {} });
    } else new Notification(title, { body, icon: './assets/icon-192.png' });
  } catch {
    // The in-page reminder remains visible even if the OS does not show one.
  }
}

function onTick() {
  const now = Date.now();
  if (!state.prefs.loggedOut && state.timer.until !== null && now >= state.timer.until) {
    state.timer.until = null;
    state.timer.remaining = 0;
    state.timer.finished = true;
    save();
    render();
    toast('Focus session complete.');
    browserAlert('Focus session complete', 'Your My Planner timer has ended.');
  }
  if (today() !== todayAtRender && !dialog.open) {
    if (ui.planDate === todayAtRender && !ui.quick) ui.planDate = today();
    if (ui.calendarDate === todayAtRender) ui.calendarDate = today();
    if (ui.statsDate === todayAtRender) ui.statsDate = today();
    render();
  }
  updateTimerDisplay();
  if (now < nextScan || state.prefs.loggedOut) return;
  const from = Math.max(lastScan, now - 600000);
  lastScan = now;
  nextScan = now + 10000;
  let changed = false;
  for (const task of tasksIn(state, shiftDay(today(), -1), shiftDay(today(), 3))) {
    const scheduled = reminderAt(task);
    const key = task.key + '@' + scheduled;
    if (!scheduled || scheduled <= from || scheduled > now || state.notified.includes(key)) continue;
    state.notified.push(key);
    changed = true;
    toast('Reminder · ' + task.title);
    browserAlert(task.title, 'Scheduled for ' + task.time, task);
  }
  if (changed) {
    state.notified = state.notified.slice(-500);
    save();
  }
}

function downloadBackup() {
  const blob = new Blob([JSON.stringify({ format: 'my-planner-web', version: 1, data: state }, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'my-planner-' + today() + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast('Backup exported.');
}

async function importBackup(file) {
  if (!file) return;
  try {
    if (file.size > 5_000_000) throw new Error();
    const parsed = JSON.parse(await file.text());
    if (parsed.format !== 'my-planner-web' || parsed.version !== 1) throw new Error();
    const backup = cleanState(parsed.data);
    ask('Import backup?', 'Tasks and history will be added to this planner. Existing entries will be kept.', 'Merge backup', () => {
      const merged = { ...state, goals: [...state.goals] };
      mergeBackup(merged, backup);
      try { state = cleanState(merged); }
      catch { return toast('This backup would exceed the planner limit. No changes were made.'); }
      save();
      render();
      toast('Backup imported.');
    });
  } catch {
    toast('Choose a valid My Planner backup file under 5 MB.');
  }
}

async function changePhoto(file) {
  if (!file) return;
  if (!file.type.startsWith('image/') || file.size > 20_000_000) return toast('Choose an image under 20 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 300;
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, 300, 300);
    state.prefs.avatar = canvas.toDataURL('image/jpeg', .86);
    save();
    render();
    if (currentDialog.type === 'profile') showProfile();
  } catch {
    toast('Could not open that image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function goalWeek() { return weekStart(ui.page === 'stats' ? ui.statsDate : ui.planDate); }

function showGoal(goal) {
  const week = goalWeek();
  open(goalDialog(state, week, goal), { type: 'goal', goal, week });
}

// Restore only the affected occurrences. A later save dismisses the undo action.
function taskUndo(task, date = task.date) {
  const keys = new Set([task.key, task.id + '/' + date]);
  const records = [...keys].map(key => [key, state.records[key]]);
  const linked = state.timer.taskKey;
  return () => {
    for (const [key, original] of records) {
      if (original) state.records[key] = original;
      else delete state.records[key];
    }
    state.timer.taskKey = linked;
    if (ui.page === 'calendar') ui.calendarDate = task.date;
    else ui.planDate = task.date;
    save(); render(); toast('Task restored.');
  };
}

function reschedule(task, date, form) {
  const undo = taskUndo(task, date);
  if (!moveTask(state, task, date)) {
    const message = date === task.date ? 'Choose a different day.' : 'This plan already has a task on that date.';
    if (form) formError(form, message);
    else toast(message);
    return;
  }
  ui.miniDate = '';
  if (ui.page === 'calendar') ui.calendarDate = date;
  else ui.planDate = date;
  close(); save(); render();
  toast('Task moved to ' + asDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '.', undo);
}

const commands = {
  'mini-month'({ date }) { ui.miniDate = date; render(); },
  'mini-day'({ date }) { ui.miniDate = ''; commands['search-goto']({ date }); scrollTo(0, 0); },
  'go-today'() { commands['mini-day']({ date:today() }); },
  'expand-task'({ key }) {
    const task = taskByKey(key);
    if (!task) return;
    ui.expanded = ui.expanded === key ? '' : key;
    for (const row of app.querySelectorAll('.task-row')) {
      if (row.dataset.key === key || row.classList.contains('expanded')) expandTask(row, task, row.dataset.key === ui.expanded);
    }
  },
  'quick-details'() {
    showEditor({ ...draft(ui.planDate), title: ui.quick.trim() });
    currentDialog.quick = true;
  },
  'goal-new'() { showGoal(); },
  'goal-edit'({ key }) { showGoal(state.goals.find(goal => goal.id === key)); },
  'goal-remove'() {
    const id = currentDialog.goal.id;
    ask('Remove goal?', 'Your tasks and completion history will stay the same.', 'Remove', () => {
      state.goals = state.goals.filter(goal => goal.id !== id);
      save(); render(); toast('Goal removed.');
    });
  },
  'copy-week'() {
    const week = weekStart(ui.planDate);
    const items = copyOptions(state, week);
    open(copyDialog(items, week), { type: 'copy', items });
  },
  'chart-day'({ date }) { ui.chartDate = ui.chartDate === date ? '' : date; render(); },
  'chart-unit'({ value }) { ui.metric = value; render(); },
  move({ key }) {
    const task = taskByKey(key);
    if (task) open(moveDialog(task), { type: 'move', task });
  },
  'move-preset'({ date }) { dialog.querySelector('[name="date"]').value = date; },
  add() {
    const rule = draft(selectedDate());
    if (ui.page === 'plan' && ui.overview) rule.frequency = 'multiple';
    showEditor(rule);
  },
  'new-series'() { showEditor({ ...draft(selectedDate()), frequency: 'weekly' }); },
  templates() { open(templateDialog()); },
  'use-template'({ index }) {
    const { icon: symbol, summary, ...template } = TEMPLATES[Number(index)];
    showEditor({ ...draft(selectedDate()), ...template });
  },
  'plan-day'({ date }) {
    const direction = date > ui.planDate ? 1 : -1;
    ui.planDate = date; ui.overview = false; render({ animate: true, direction });
  },
  'plan-today'() { ui.planDate = today(); ui.overview = false; render(); },
  'plan-next'() { ui.planDate = shiftDay(weekStart(today()), 7); ui.filter = 'all'; ui.overview = true; render({ animate: true }); },
  'plan-week'({ step }) { ui.planDate = shiftDay(ui.planDate, Number(step) * 7); render({ animate: true, direction: Number(step) }); },
  overview() { ui.overview = !ui.overview; ui.filter = 'all'; render(); },
  filter({ value }) { ui.filter = value; render(); document.querySelector('[data-action="filter"][aria-pressed="true"]')?.focus(); },
  'calendar-month'({ step }) { ui.calendarDate = shiftMonth(ui.calendarDate, Number(step)); render({ animate: true, direction: Number(step) }); },
  'calendar-day'({ date }) { ui.calendarDate = date; render(); },
  'calendar-today'() { ui.calendarDate = today(); render(); },
  'stats-week'({ step }) { ui.statsDate = shiftDay(ui.statsDate, Number(step) * 7); render({ animate: true, direction: Number(step) }); },
  'stats-now'() { ui.statsDate = today(); render(); },
  jump() { open(jumpDialog(ui.calendarDate), { type: 'jump' }); },
  search: showSearch,
  'search-goto'({ date, key }) {
    close(); ui.planDate = date; ui.overview = false; ui.filter = 'all'; ui.expanded = key ?? '';
    if (ui.page === 'plan') render(); else route('plan');
    app.querySelector('.task-row.expanded')?.scrollIntoView({ block:'center' });
  },
  repeats() { open(repeatsDialog(state)); },
  'edit-series'({ key }) {
    const rule = state.rules.find(item => item.id === key && !item.end);
    if (rule) showEditor(rule, 'series');
  },
  'end-series'({ key }) {
    ask('End repeating plan?', 'Future occurrences will be removed. Completed tasks will stay in your history.',
      'End plan', () => { endRule(state, key); save(); render(); toast('Repeating plan ended.'); });
  },
  'task-menu'({ key }) { const task = taskByKey(key); if (task) open(actionsDialog(task), { type:'menu' }); },
  complete({ key }) { const task = taskByKey(key); if (task) open(completeDialog(task), { type: 'complete', task }); },
  reopen({ key }) {
    const task = taskByKey(key);
    if (!task) return;
    changeTask(state, task, { status: 'open', actual: null, completed: null });
    save(); close(); render(); toast('Task reopened.');
  },
  edit({ key }) { const task = taskByKey(key); if (task) showEditor(task, 'occurrence'); },
  duplicate({ key }) {
    const task = taskByKey(key);
    if (task) {
      const { title, notes, steps, category, priority, kind, minutes, time, reminder } = task;
      showEditor({ ...draft(task.date), title, notes, steps, category, priority, kind, minutes, time, reminder });
    }
  },
  delete({ key }) {
    const task = taskByKey(key);
    if (task) ask('Delete task?', task.frequency === 'once' ? task.title : 'Remove this occurrence of ' + task.title + '. The repeating plan will continue.',
      'Delete task', () => {
        const undo = taskUndo(task);
        changeTask(state, task, { status: 'deleted' });
        save(); render(); toast('Task deleted.', undo);
      });
  },
  'focus-task'({ key }) {
    if (state.timer.until !== null) {
      toast('Pause or finish your current focus session to link another task.');
      close(); route('focus');
      return;
    }
    state.timer.taskKey = key; save(); close(); route('focus');
  },
  'focus-mode'() {
    const before = app.querySelector('.timer-orbit').getBoundingClientRect();
    ui.focusMode = !ui.focusMode;
    render();
    scrollTo(0,0);
    const ring = app.querySelector('.timer-orbit');
    const after = ring.getBoundingClientRect();
    const x = before.left - after.left + (before.width - after.width) / 2;
    const y = before.top - after.top + (before.height - after.height) / 2;
    animate(ring, [{ transform:`translate(${x}px,${y}px) scale(${before.width / after.width})` }, { transform:'none' }], 340);
  },
  'timer-toggle'() { timerCommand('timer-toggle'); },
  'timer-duration'({ minutes }) { timerCommand('timer-duration', Number(minutes)); },
  'timer-reset'() { timerCommand('timer-reset', state.timer.minutes); },
  'timer-focus'() { route('focus'); },
  'timer-log'() {
    const task = taskByKey(state.timer.taskKey);
    if (task && task.status !== 'done') open(completeDialog(task, state.timer.minutes), { type: 'complete', task, timer: true });
    else toast('The linked task is no longer open.');
  },
  profile: showProfile,
  'create-profile'() { open(createProfileDialog(), { type: 'create-profile' }); },
  'theme-toggle'() {
    state.prefs.appearance = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'; save(); render();
  },
  accent({ theme }) {
    if (!Object.hasOwn(THEMES, theme)) return;
    state.prefs.theme = theme; save(); render();
    for (const swatch of dialog.querySelectorAll('[data-action="accent"]')) {
      const active = swatch.dataset.theme === theme;
      swatch.setAttribute('aria-pressed', String(active));
      swatch.firstElementChild.innerHTML = active ? icon('check','sm') : '';
    }
  },
  photo() { dialog.querySelector('[data-input="photo"]').click(); },
  'remove-photo'() {
    state.prefs.avatar = '';
    const draftName = dialog.querySelector('[name="name"]').value;
    save(); render(); showProfile(); dialog.querySelector('[name="name"]').value = draftName;
  },
  async notifications() {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    toast(result === 'granted' ? 'Browser notifications enabled.' : 'In-page reminders are still available.');
  },
  export: downloadBackup,
  import() { dialog.querySelector('[data-input="import"]').click(); },
  logout() {
    ask('Log out of this profile?', 'Your plans and statistics stay in this browser.', 'Log out',
      () => { state.prefs.loggedOut = true; save(); render(); });
  },
  resume() { state.prefs.loggedOut = false; save(); render(); },
  close,
};

document.addEventListener('click', event => {
  const element = event.target.closest('button');
  if (!element || element.disabled) return;
  const { page, action } = element.dataset;
  trigger = element;
  if (action && /^(plan-|calendar-|stats-|search-goto)/.test(action)) ui.miniDate = '';
  if (page) route(page, { focus: event.detail === 0 });
  else if (action && Object.hasOwn(commands, action)) commands[action](element.dataset);
  trigger = null;
});

document.addEventListener('input', event => {
  const { target } = event;
  if (target.form?.dataset.form === 'quick') ui.quick = target.value;
  if (target.dataset.input === 'search') {
    const list = dialog.querySelector('#search-results');
    list.innerHTML = searchRows(searchTasks(currentDialog.index, target.value));
    list.parentElement.scrollTop = 0;
  }
});

document.addEventListener('change', event => {
  const { target } = event;
  const form = target.form;
  if (target.dataset.input === 'sort') {
    ui.sort = target.value; render();
  }
  if (target.dataset.input === 'step') {
    const task = taskByKey(target.dataset.key);
    if (!task) return;
    const checked = new Set(task.checked);
    if (target.checked) checked.add(Number(target.value));
    else checked.delete(Number(target.value));
    changeTask(state, task, { checked: [...checked] });
    const count = target.closest('.task-row').querySelector('.step-count');
    count.lastChild.textContent = ' ' + checked.size + '/' + task.steps.length;
    animate(target, [{scale:'.8'}, {scale:'1.2'}, {scale:'1'}], 200);
    save();
  }
  if (form?.dataset.form === 'goal' && ['activity', 'kind'].includes(target.name)) {
    if (target.name === 'activity') {
      form.elements.title.value = target.value;
      form.elements.kind.value = target.selectedOptions[0].dataset.kind ?? 'minutes';
    }
    form.elements.target.value = form.elements.kind.value === 'count' ? 5 : 100;
  }
  if (form?.dataset.form === 'task') syncTaskForm(form, target.name);
  if (form?.dataset.form === 'profile' && target.name === 'appearance') {
    state.prefs.appearance = target.value; save(); render();
  }
  if (form?.dataset.form === 'profile' && target.name === 'custom') {
    state.prefs.theme = 'Custom'; state.prefs.custom = target.value; save(); render();
    for (const swatch of dialog.querySelectorAll('.swatch')) {
      swatch.setAttribute('aria-pressed', 'false');
      swatch.firstElementChild.innerHTML = '';
    }
  }
  if (target.dataset.input === 'timer-task') { state.timer.taskKey = target.value; save(); }
  if (target.dataset.input === 'import') importBackup(target.files[0]);
  if (target.dataset.input === 'photo') changePhoto(target.files[0]);
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  const data = new FormData(form);
  switch (form.dataset.form) {
    case 'quick': {
      const title = data.get('title').trim();
      if (!title) return form.elements.title.focus();
      saveRule(state, { ...draft(ui.planDate), title, kind: 'count', time: null, minutes: 0 });
      ui.quick = ''; ui.filter = 'all';
      save(); render();
      app.querySelector('[data-form="quick"] input')?.focus({ preventScroll: true });
      toast('Anytime task added.');
      break;
    }
    case 'goal': {
      const { week, goal } = currentDialog;
      const title = data.get('title').trim();
      if (!title) return formError(form, 'Enter a task name.');
      if (!setGoal(state, { week, title, kind: data.get('kind'), target: Number(data.get('target')), id: goal?.id ?? uid() }))
        return formError(form, 'A goal for this activity already exists this week.');
      save(); close(); render(); toast('Weekly goal saved.'); break;
    }
    case 'copy': {
      const items = data.getAll('copy').map(index => currentDialog.items[Number(index)]);
      if (!items.length) return formError(form, 'Select at least one task or goal.');
      for (const item of items) {
        if (item.week) setGoal(state, item);
        else saveRule(state, item);
      }
      ui.overview = true; ui.filter = 'all';
      save(); close(); render(); toast(items.length === 1 ? '1 item copied.' : items.length + ' items copied.'); break;
    }
    case 'move': reschedule(currentDialog.task, data.get('date'), form); break;
    case 'task': writeTask(form); break;
    case 'complete': {
      const { task, timer } = currentDialog;
      if (!task) return;
      finishTask(state, task, Number(data.get('minutes') ?? 0), data.get('completed'));
      if (timer) state.timer = { ...fresh().timer, minutes: state.timer.minutes, remaining: state.timer.minutes * 60 };
      save(); close(); render(); toast('Completion recorded.'); break;
    }
    case 'profile': {
      const name = data.get('name').trim();
      if (!name) return formError(form, 'Enter a name or nickname.');
      state.prefs.name = name; save(); close(); render(); break;
    }
    case 'create-profile': {
      const name = data.get('name').trim();
      if (!name) return formError(form, 'Enter a name or nickname.');
      ui.expanded = ''; ui.miniDate = ''; ui.quick = ''; ui.calendarDate = today(); ui.statsDate = today();
      state = fresh(name); real = state; demoMode = false;
      ui.page = 'plan'; ui.planDate = today(); ui.overview = false; ui.filter = 'all';
      save(); close(); render(); toast('Your planner is ready.'); break;
    }
    case 'jump': ui.calendarDate = data.get('date'); close(); render(); break;
    case 'confirm': {
      const execute = currentDialog.execute;
      close(); execute?.(); break;
    }
  }
});

installFeedback(app);
installSwipe(app, step => commands['plan-week']({ step }));
const stopDrag = installDrag(app, key => {
  const start = weekStart(key.split('/').at(-1));
  return DAYS.map((name, i) => {
    const date = shiftDay(start, i);
    return `<span data-date="${date}">${name.slice(0,3)}<strong>${Number(date.slice(8))}</strong></span>`;
  }).join('');
}, (key,date) => {
  const task = taskByKey(key);
  if (task && date !== task.date) reschedule(task, date);
});

let dragging = '';
const dropTarget = event => event.target.closest('.day-tile, .month-cell');
app.addEventListener('dragstart', event => {
  const row = event.target.closest('.task-row[draggable="true"]');
  if (!row || event.defaultPrevented) return;
  dragging = row.dataset.key;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', row.querySelector('.task-name').textContent);
});
app.addEventListener('dragover', event => {
  const target = dropTarget(event);
  if (!dragging || !target) return;
  event.preventDefault();
  target.classList.add('drop-target');
});
app.addEventListener('dragleave', event => {
  const target = dropTarget(event);
  if (target && !target.contains(event.relatedTarget)) target.classList.remove('drop-target');
});
app.addEventListener('dragend', () => {
  dragging = '';
  app.querySelectorAll('.drop-target').forEach(target => target.classList.remove('drop-target'));
});
app.addEventListener('drop', event => {
  const target = dropTarget(event);
  const task = taskByKey(dragging);
  dragging = '';
  if (!task || !target) return;
  event.preventDefault();
  target.classList.remove('drop-target');
  if (task.date !== target.dataset.date) reschedule(task, target.dataset.date);
});

document.addEventListener('keydown', event => {
  if (state.prefs.loggedOut) return;
  if (dialog.open) {
    if (currentDialog.type !== 'search') return;
    const results = [...dialog.querySelectorAll('.result')];
    const index = results.indexOf(document.activeElement);
    if (event.key === 'Enter' && event.target.dataset.input === 'search' && results.length && !event.isComposing) {
      event.preventDefault(); results[0].click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = index + (event.key === 'ArrowDown' ? 1 : -1);
      (results[next] ?? dialog.querySelector('[data-input="search"]')).focus();
    }
    return;
  }
  if (ui.focusMode && event.key === 'Escape') commands['focus-mode']();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault(); showSearch();
  }
});

window.addEventListener('storage', event => {
  if (event.key !== (demoMode ? DEMO : REAL) && !(demoMode && event.key === REAL)) return;
  const updated = load(event.key);
  if (!updated) return;
  if (event.key === REAL) { real = updated; demoMode = false; }
  notice.replaceChildren();
  state = updated;
  if (dialog.open) {
    close();
    toast('Planner updated in another tab. Review changes before editing.');
  }
  render();
});

systemMode.addEventListener('change', () => { if (state.prefs.appearance === 'system') render(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') onTick(); });

const jump = new URL(location.href).searchParams.get('date');
if (jump && /^\d{4}-\d\d-\d\d$/.test(jump) && dateKey(asDate(jump)) === jump) ui.planDate = jump;

installIcons();
render();
if (storageProblem) toast('Saved data could not be read in this browser.');
onTick();
setInterval(onTick, 1000);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(value => {
    registration = value;
    setOfflineStatus('Available offline in this browser.');
  }).catch(() => setOfflineStatus('Offline setup could not finish in this browser.'));
} else {
  setOfflineStatus('Offline setup is unavailable in this browser.');
}

function setOfflineStatus(message) {
  offlineStatus = message;
  const status = dialog.querySelector('[data-offline-status]');
  if (status) status.textContent = message;
}

