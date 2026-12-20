import { sortTasks, dailyStats, weekGoals, activityKey, asDate, dateKey, shiftDay, monthStart, shiftMonth, weekStart, weekday, tasksIn, weeklyStats,
  weekLabel, MONTH, DATE, DATE_YEAR, DAYS, THEMES, CATEGORIES, REMINDERS, FREQUENCIES, repeatLabel, timerRemaining } from './model.js';

const paths = {
  target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 12h.01',
  copy: 'M9 9h12v12H9zM15 6V3H3v12h3',
  sort: 'M3 6h11M3 12h8M3 18h5M18 4v16m-4-4 4 4 4-4',
  grip: 'M9 5h.3M15 5h.3M9 12h.3M15 12h.3M9 19h.3M15 19h.3',
  edit: 'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',
  bin: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  plan: 'M8 6h12M8 12h12M8 18h12M3 6h1M3 12h1M3 18h1',
  calendar: 'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3 10h18M8 3v4m8-4v4',
  stats: 'M3 3v18h18M7 16v-4m5 4V8m5 8V5',
  focus: 'M7 3H3v4m14-4h4v4M3 17v4h4m14-4v4h-4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm5 11.5L21 21',
  plus: 'M12 5v14M5 12h14',
  left: 'm14 5-7 7 7 7', right: 'm10 5 7 7-7 7', down: 'm5 9 7 7 7-7',
  repeat: 'm17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3',
  more: 'M4 12h1m6.5 0h1m6.5 0h1',
  circle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  done: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-4 9 3 3 5-6',
  check: 'm5 12 5 5L19 7', close: 'm6 6 12 12M6 18 18 6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  bell: 'M6 9a6 6 0 1 1 12 0c0 5 2 7 2 8H4c0-1 2-3 2-8Zm4 11h4',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0-5v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 21v-2a7 7 0 0 1 14 0v2',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-7l1-8Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  play: 'm9 5 11 7-11 7Z', pause: 'M9 5v14m6-14v14',
  reset: 'M4 10a8 8 0 1 1 1 7m-1-7V5m0 5h5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4',
  flag: 'M5 22V4m0 0c5-4 8 4 14 0v10c-6 4-9-4-14 0',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Zm0 13h15M8 7h7',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
};

export function installIcons() {
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 72;
  const context = canvas.getContext('2d');
  context.scale(3, 3);
  context.strokeStyle = '#000';
  context.lineWidth = 1.8;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [key, path] of Object.entries(paths)) {
    context.clearRect(0, 0, 24, 24);
    context.stroke(new Path2D(path));
    document.documentElement.style.setProperty('--i-' + key, 'url(' + canvas.toDataURL('image/png') + ')');
  }
}

export const esc = (value = '') => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
export const icon = (name, size = '') => `<span aria-hidden="true" class="icon ${size}" style="--glyph:var(--i-${name})"></span>`;
export const choices = (items, selected) => Object.entries(items).map(([value, label]) =>
  `<option value="${esc(value)}" ${String(selected) === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
const valueChoices = (items, selected) => choices(Object.fromEntries(items.map(item => [item, item])), selected);
export const clockText = seconds => String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
const button = (action, label, extra = '', symbol = '', attrs = '') => `<button type="button" class="btn ${extra}" data-action="${action}" ${attrs}>${symbol ? icon(symbol, 'sm') : ''}${esc(label)}</button>`;
const iconButton = (action, symbol, label, attrs = '') => `<button type="button" class="iconbtn quiet" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(symbol)}</button>`;
const category = name => `<span class="pill" data-category="${esc(name)}">${esc(name)}</span>`;
const mark = (label, action, attrs = '') => button(action, label, '', '', attrs);

export function avatar(prefs, size = '') {
  const initials = prefs.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] ?? '').join('').toUpperCase();
  return `<span class="avatar ${size}" aria-hidden="true">${prefs.avatar ? '<img src="' + esc(prefs.avatar) + '" alt="">' :
    initials ? esc(initials) : icon('user', 'sm')}</span>`;
}

const pages = [['plan', 'Plan'], ['calendar', 'Calendar'], ['stats', 'Stats'], ['focus', 'Focus']];
const dateToday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function miniMonth(ui) {
  const day = ui.page === 'calendar' ? ui.calendarDate : ui.page === 'stats' ? ui.statsDate : ui.planDate;
  const first = monthStart(ui.miniDate || day);
  const left = weekStart(first);
  const end = shiftMonth(first, 1);
  const cells = [];
  for (let date = left; date < end; date = shiftDay(date, 1)) {
    cells.push(date < first ? '<span></span>' :
      `<button type="button" data-action="mini-day" data-date="${date}" aria-pressed="${date === day}"
        aria-label="Plan for ${DATE_YEAR.format(asDate(date))}" ${date === dateKey() ? 'aria-current="date"' : ''}>${Number(date.slice(8))}</button>`);
  }
  return `<section class="mini-month" aria-label="Jump to a day">
    <div><strong class="grow">${MONTH.format(asDate(first))}</strong>
      ${iconButton('mini-month', 'left', 'Earlier month', 'data-date="' + shiftMonth(first,-1) + '"')}
      ${iconButton('mini-month', 'right', 'Later month', 'data-date="' + end + '"')}</div>
    <div class="mini-grid">${DAYS.map(name => '<span>' + name[0] + '</span>').join('')}${cells.join('')}</div>
  </section>`;
}

export function shell(state, ui, demoMode, pageHtml, theme) {
  const nav = type => pages.map(([page, label]) =>
    `<button type="button" class="${type}-link" data-page="${page}" ${page === ui.page ? 'aria-current="page"' : ''}>${icon(page)}<span>${label}</span></button>`).join('');
  const brand = `<img src="./assets/icon-192.png" width="37" height="37" alt=""><span>My Planner</span>`;
  return `<div class="shell${ui.focusMode ? ' immersed' : ''}" data-view="${ui.page}">
    <aside class="rail">
      <div class="brand">${brand}</div>
      <nav class="rail-nav" aria-label="Main navigation">${nav('rail')}</nav>
      ${miniMonth(ui)}
      <footer class="rail-foot">${demoMode ? '<div class="rail-demo"><p>Demo workspace</p><button data-action="create-profile">Create profile ' + icon('arrow', 'sm') + '</button></div>' : ''}
        <button type="button" class="rail-person" data-action="profile" aria-label="Profile and settings">
          ${avatar(state.prefs)}<span class="grow">${esc(state.prefs.name || 'My profile')}</span>${icon('down', 'sm')}
        </button>
      </footer>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <button type="button" class="top-date" data-action="go-today" title="Go to today">${icon('calendar', 'sm')}${dateToday.format(new Date())}</button>
        <div class="mobile-brand">${brand}</div>
        ${demoMode ? '<button type="button" class="demo-mobile btn quiet slim" data-action="create-profile" aria-label="Demo workspace, create your profile">Demo</button>' : ''}
        <div class="grow"></div>
        <button type="button" class="search-trigger" data-action="search" aria-label="Search tasks">${icon('search', 'sm')}<span>Search tasks</span><kbd>⌘ K</kbd></button>
        <span class="mode-button">${iconButton('theme-toggle', theme === 'dark' ? 'sun' : 'moon', 'Toggle light and dark mode')}</span>
        <button type="button" class="top-avatar" data-action="profile" aria-label="Profile and settings">${avatar(state.prefs)}</button>
      </header>
      <main class="main" id="main" tabindex="-1">${pageHtml}
        <footer class="page-foot">
          <button type="button" data-action="profile"><span class="status-light"></span><span data-save-label></span></button>
          <button type="button" data-action="export">${icon('download','sm')} Export backup</button>
        </footer>
      </main>
    </div>
    <nav class="mobile-nav" aria-label="Main navigation">${nav('mobile')}</nav>
  </div>`;
}

export function welcome(prefs) {
  return `<main class="welcome" id="main"><div class="card welcome-card">
    <img src="./assets/icon-192.png" alt=""><h1>Welcome back</h1>
    <p class="muted">Your planner is saved on this device.</p>
    ${button('resume', 'Continue as ' + prefs.name, 'primary', 'arrow')}
  </div></main>`;
}

function empty(symbol, title, detail, cta = '') {
  return `<div class="card empty">
    <div class="icon-badge">${icon(symbol, 'lg')}</div>
    <h3>${esc(title)}</h3><p class="muted small">${esc(detail)}</p>${cta}
  </div>`;
}

function pageHead(title, actions = '') {
  return `<div class="page-head"><h1>${title}</h1><div class="actions">${actions}</div></div>`;
}

function weekStepper(start, context) {
  return `<div class="week-step">
    ${iconButton(context + '-week', 'left', 'Previous week', 'data-step="-1"')}
    <strong>${weekLabel(start)}</strong>
    ${iconButton(context + '-week', 'right', 'Next week', 'data-step="1"')}
  </div>`;
}

function taskRow(task) {
  const key = 'data-key="' + esc(task.key) + '"';
  const done = task.status === 'done';
  const amount = task.kind === 'count' ? 'Count' :
    ((done ? (task.actual ?? task.minutes) : task.minutes) + ' min');
  const steps = task.steps?.length ?? 0;
  return `<article class="task-row ${done ? 'done' : ''}" ${key} draggable="${!done}">
    <div class="task-summary">
    ${!done ? iconButton('move', 'grip', 'Move ' + task.title, key) : '<span class="grip-blank"></span>'}
    <button class="task-check" type="button" data-action="${done ? 'reopen' : 'complete'}" ${key}
      aria-label="${esc((done ? 'Reopen ' : 'Complete ') + task.title)}" title="${done ? 'Mark incomplete' : 'Complete task'}">${icon(done ? 'done' : 'circle')}</button>
    <div class="grow">
      <button class="task-name" type="button" data-action="expand-task" aria-expanded="false" ${key}>${esc(task.title)}</button><div class="task-meta">
        <span>${esc(task.time ?? 'Anytime')} · ${amount}</span>
        ${task.frequency !== 'once' ? icon('repeat') : ''}
        ${task.reminder >= 0 && task.time && !done ? icon('bell') : ''}
        ${steps ? '<button type="button" class="step-count" data-action="expand-task" aria-expanded="false" ' + key + '>' + icon('plan', 'sm') + ' ' + (task.checked?.length ?? 0) + '/' + steps + '</button>' : ''}
        ${task.notes ? '<span class="task-notes">· ' + esc(task.notes) + '</span>' : ''}
      </div>
    </div>
    <div class="task-tail">${task.priority === 'high' ? '<span class="priority" title="High priority" aria-label="High priority">' + icon('flag','sm') + '</span>' : ''}
      ${category(task.category)}${iconButton('task-menu', 'more', 'Actions for ' + task.title, key)}
    </div></div>
    <div class="task-fold" inert><div></div></div>
  </article>`;
}

export function taskDetails(task) {
  const key = 'data-key="' + esc(task.key) + '"';
  return `<div class="task-detail">
    <div class="detail-meta">${category(task.category)}<span>${FREQUENCIES[task.frequency]}</span>
    ${task.reminder >= 0 && task.time ? '<span>' + REMINDERS[task.reminder] + '</span>' : ''}</div>
    ${task.notes ? '<p class="detail-notes">' + esc(task.notes) + '</p>' : ''}
    ${task.steps?.length ? `<fieldset><legend>Checklist</legend>${task.steps.map((step, i) =>
      `<label class="copy-row"><input type="checkbox" data-input="step" ${key} value="${i}" ${task.checked?.includes(i) ? 'checked' : ''}><span class="grow">${esc(step)}</span></label>`).join('')}</fieldset>` : ''}
    <div class="actions">
      ${task.status === 'open' ? button('focus-task','Focus on this','slim primary','focus',key) + button('move','Move','slim','calendar',key) : ''}
      ${button('edit','Edit','slim','edit',key)}
    </div>
  </div>`;
}

function taskList(tasks) {
  return `<div class="card task-list">${tasks.map(taskRow).join('')}</div>`;
}

function timerControls(timer, small = false) {
  if (timer.finished) return button('timer-focus', 'Review', 'primary slim', 'arrow');
  const running = timer.until !== null;
  return `<button type="button" class="btn primary ${small ? 'slim' : ''}" data-action="timer-toggle">
    <span aria-hidden="true" class="play-shape" data-playing="${running}"><i></i><i></i></span>${running ? 'Pause' : timer.remaining === timer.minutes * 60 ? 'Start' : 'Resume'}
  </button>`;
}

function focusCard(state) {
  return `<section class="card aside-card focus-card">
    <div class="aside-title">${icon('clock')}<h3>Focus timer</h3></div>
    <div class="inline-timer"><div class="timer-digits" data-timer-value>${clockText(timerRemaining(state.timer))}</div>
    ${timerControls(state.timer, true)}</div>
    <div class="small muted">${state.timer.finished ? 'Session complete' : state.timer.minutes + '-minute session'}
      <button type="button" class="btn quiet slim" data-page="focus">Open timer ${icon('right','sm')}</button>
    </div>
  </section>`;
}

function sortControl(value) {
  return `<label class="sort-control" title="Sort tasks">${icon('sort')}
    <select aria-label="Sort tasks" data-input="sort">${choices({time:'Time',priority:'Priority',duration:'Duration',name:'Name'}, value)}</select>
    <span>${esc({time:'Time',priority:'Priority',duration:'Duration',name:'Name'}[value])}</span>
  </label>`;
}

function progressCard(tasks) {
  const completed = tasks.filter(task => task.status === 'done').length;
  const ratio = tasks.length ? Math.round(completed * 100 / tasks.length) : 0;
  const minutes = tasks.reduce((sum, task) => sum + (task.status === 'open' && task.kind === 'minutes' ? task.minutes : 0), 0);
  return `<div class="week-scene">
    ${landscape()}
    <div class="progress-detail">
      <div class="progress-ring" style="--progress:${ratio}%" aria-label="${ratio}% complete"><span><b data-counter="ratio">${ratio}</b>%</span></div>
      <div class="progress-copy"><h3>Weekly progress</h3><span><b data-counter="completed">${completed}</b> of ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} done</span>
        <small>${!tasks.length ? 'Plan your first task' : completed === tasks.length ? 'All done this week!' : minutes ? minutes + ' min left on timed tasks' : (tasks.length - completed) + ' remaining'}</small>
      </div>
    </div>
  </div>`;
}

export function planPage(state, ui) {
  const today = dateKey();
  const start = weekStart(ui.planDate);
  const tasks = tasksIn(state, start, shiftDay(start, 7));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDay(start, index);
    const daily = tasks.filter(task => task.date === date);
    const done = daily.filter(task => task.status === 'done').length;
    const active = !ui.overview && date === ui.planDate;
    return `<button class="day-tile ${date === today ? 'today' : ''}" type="button" data-action="plan-day" data-date="${date}"
       aria-pressed="${active}" aria-label="${DAYS[index]}, ${DATE.format(asDate(date))}, ${daily.length} ${daily.length === 1 ? 'task' : 'tasks'}">
      <span class="day-name">${DAYS[index].slice(0,3)}</span><span class="day-number">${Number(date.slice(8))}</span>
      <span class="day-detail">${daily.length ? done === daily.length ? icon('check', 'sm') : daily.length + '<span class="task-unit">' + (daily.length === 1 ? 'task' : 'tasks') + '</span>'
        : date === today ? '<span class="dot"></span>' : ''}</span>
    </button>`;
  }).join('');
  const selected = ui.overview ? tasks : tasks.filter(task => task.date === ui.planDate);
  const filtered = selected.filter(task => ui.filter === 'all' || task.status === ui.filter);
  sortTasks(filtered, ui.sort);
  const list = !filtered.length ? empty('calendar',
    selected.length ? 'No tasks match this filter' : ui.overview ? 'Your week is open' : 'Nothing planned for this day',
    selected.length ? 'Choose a different view to see the rest.' : 'Add a task to get started.',
    selected.length ? '' : button('add', 'Add task', '', 'plus')) :
    ui.overview ? [...new Set(filtered.map(task => task.date))].map(date =>
      `<section><h3 class="group-label">${DAYS[weekday(date)]} · ${DATE.format(asDate(date))}</h3>${taskList(filtered.filter(task => task.date === date))}</section>`).join('')
      : taskList(filtered);
  return `${pageHead('Weekly plan', button('repeats', 'Repeating plans', 'repeat-action', 'repeat', 'title="Repeating plans"') + button('add', 'Add task', 'primary', 'plus'))}
    <section class="card week-card plan-week" aria-label="Week picker">
      ${progressCard(tasks)}
      <div class="week-top">${weekStepper(start, 'plan')}<div class="actions">
        ${button('plan-today', 'Today', 'slim')}${start === shiftDay(weekStart(today), 7) ? button('copy-week','Copy from last week','slim','copy') : button('plan-next', 'Plan next week', 'slim', 'calendar')}
      </div></div>
      <div class="week-days">${days}</div>
    </section>
    <div class="columns">
      <section class="column agenda">
        <div class="agenda-top"><div class="agenda-title"><h2>${ui.overview ? 'All week' : DAYS[weekday(ui.planDate)]}</h2>
          ${ui.overview ? '' : '<span class="small muted">' + DATE.format(asDate(ui.planDate)) + '</span>'}</div>
          <div class="filter-tools">
            <div class="segment" aria-label="Filter tasks">${[['all','All'],['open','To do'],['done','Done']].map(([id,label]) =>
              `<button type="button" data-action="filter" data-value="${id}" aria-pressed="${ui.filter === id}">${label}</button>`).join('')}</div>
            ${sortControl(ui.sort)}
            ${button('overview', ui.overview ? 'Day view' : 'All week', 'slim')}
          </div>
        </div>
        ${ui.overview ? (start === shiftDay(weekStart(today), 7) ? '' : '<div>' + button('copy-week','Copy from last week','slim','copy') + '</div>') :
          `<form class="quick-entry" data-form="quick">${icon('plus')}<input aria-label="Quick add task" placeholder="Add a task for ${DAYS[weekday(ui.planDate)]}…" name="title" maxlength="120" required autocomplete="off">
            <button type="button" data-action="quick-details" title="Add time and details" aria-label="Add time and details">${icon('clock')}</button>
            <button type="submit" title="Add anytime task" aria-label="Add anytime task">${icon('arrow')}</button></form>`}
        ${list}
      </section>
      <aside class="column plan-side">${goalCard(state, start)}${focusCard(state)}</aside>
    </div>`;
}

export function calendarPage(state, ui) {
  const first = monthStart(ui.calendarDate);
  const last = shiftMonth(first, 1);
  const left = weekStart(first);
  const gridEnd = shiftDay(weekStart(shiftDay(last, -1)), 7);
  const tasks = tasksIn(state, left, gridEnd);
  let cells = '';
  for (let date = left; date < gridEnd; date = shiftDay(date, 1)) {
    const entries = tasks.filter(task => task.date === date);
    const count = entries.length;
    cells += `<button type="button" class="month-cell ${date < first || date >= last ? 'outside' : ''} ${date === dateKey() ? 'today' : ''}"
      data-action="calendar-day" data-date="${date}" aria-pressed="${date === ui.calendarDate}"
      aria-label="${DATE_YEAR.format(asDate(date))}, ${count} ${count === 1 ? 'task' : 'tasks'}">
      ${Number(date.slice(8))}<span class="month-mark">${entries.slice(0,3).map(task => '<span class="dot" data-category="' + task.category + '"></span>').join('')}</span>
    </button>`;
  }
  const day = tasks.filter(task => task.date === ui.calendarDate);
  return `${pageHead('Calendar', button('repeats', 'Repeating plans', '', 'repeat', 'title="Repeating plans"') + button('add', 'Add task', 'primary', 'plus'))}
    <div class="columns calendar-layout">
      <div class="card month-card">
        <div class="month-top"><div class="week-step">
          ${iconButton('calendar-month','left','Previous month','data-step="-1"')}
          <button type="button" class="month-jump" data-action="jump">${MONTH.format(asDate(first))} ${icon('down','sm')}</button>
          ${iconButton('calendar-month','right','Next month','data-step="1"')}</div>
          ${button('calendar-today','Today','slim')}
        </div>
        <div class="month-grid">${DAYS.map(day => '<span aria-hidden="true">' + day.slice(0,3) + '</span>').join('')}${cells}</div>
      </div>
      <section class="column">
        <div class="agenda-title"><h2>${DAYS[weekday(ui.calendarDate)]}</h2><span class="small muted">${DATE.format(asDate(ui.calendarDate))}</span></div>
        ${day.length ? taskList(day) : empty('calendar', 'Nothing planned for this day', 'Choose another date or add a task.',
          button('add','Add task','','plus'))}
      </section>
    </div>`;
}

function statsBar(label, amount, maximum, unit, previous = false) {
  return `<div><div class="bar-label"><span class="muted">${label}</span><strong>${amount} ${unit === 'count' ? amount === 1 ? 'time' : 'times' : 'min'}</strong></div>
      <div class="meter ${previous ? 'previous' : ''}" aria-hidden="true"><i style="--fill:${(amount / maximum) * 100}%"></i></div></div>`;
}

export function statsPage(state, ui) {
  const start = weekStart(ui.statsDate);
  const isCurrent = start === weekStart(dateKey());
  const values = weeklyStats(state, start);
  const labels = isCurrent ? ['This week','Last week'] : ['Selected week','Previous week'];
  const cards = [values.current, values.previous].map((value, index) => `<section class="card stats-summary ${index === 0 ? 'current' : ''}">
    <h3>${labels[index]}</h3><div class="stats-number"><b data-counter="stats-${index}">${value.minutes}</b> min</div>
    <div class="count-details small"><span>${value.tasks} ${value.tasks === 1 ? 'task' : 'tasks'} completed</span><span class="muted">${value.counted} tracked by count</span></div>
  </section>`).join('');
  const rows = values.activities.map(activity => {
    const scale = Math.max(1, ...activity.values);
    return `<section class="activity"><div class="activity-heading"><h3>${esc(activity.title)}</h3>${category(activity.category)}</div>
       ${statsBar(labels[0], activity.values[0], scale, activity.kind)}
       ${statsBar(labels[1], activity.values[1], scale, activity.kind, true)}</section>`;
  }).join('');
  return `${pageHead('Weekly stats', isCurrent ? '' : button('stats-now','This week','', 'calendar'))}
    <div class="card week-card"><div class="week-top" style="margin-bottom:0">${weekStepper(start, 'stats')}</div></div>
    <div class="stats-summaries">${cards}</div>
    ${dailyChart(state, ui)}
    <div class="columns">
      <section class="column"><h2>By activity</h2>${rows ? '<div class="card activity-list">' + rows + '</div>' :
        empty('stats', 'No completed tasks yet', 'Confirm a task to see its minutes or completion count here.')}</section>
      <div class="column">${goalCard(state, start)}<aside class="card aside-card"><div class="aside-title">${icon('calendar')}<h3>Active days</h3></div>
        <p><strong>${values.current.days.size} of 7</strong> <span class="muted">days with a completed task</span></p>
        <div class="meter" aria-hidden="true"><i style="--fill:${values.current.days.size * 100 / 7}%"></i></div>
        <p class="small muted">${labels[1]} · ${values.previous.days.size} active ${values.previous.days.size === 1 ? 'day' : 'days'}</p>
      </aside>
    </div></div>`;
}

export function focusPage(state, ui) {
  const time = state.timer;
  const date = ui.planDate;
  const tasks = tasksIn(state, date, shiftDay(date, 1)).filter(task => task.status === 'open');
  const linkedDate = time.taskKey?.split('/')[1];
  if (linkedDate && linkedDate !== date) {
    const extra = tasksIn(state, linkedDate, shiftDay(linkedDate, 1)).find(task => task.key === time.taskKey && task.status === 'open');
    if (extra) tasks.unshift(extra);
  }
  const linked = tasks.find(task => task.key === time.taskKey);
  return `${pageHead('Focus timer', button('focus-mode', ui.focusMode ? 'Exit focus' : 'Focus mode', '', ui.focusMode ? 'close' : 'focus'))}
    <div class="focus-layout">
      <div class="card focus-main">
        <div class="segment" aria-label="Session duration">${[15,25,50].map(min =>
          `<button type="button" data-action="timer-duration" data-minutes="${min}" aria-pressed="${min === time.minutes}" ${time.until !== null ? 'disabled' : ''}>${min} min</button>`).join('')}</div>
        ${ui.focusMode ? `<h2 class="focus-title">${esc(linked?.title || (time.finished ? 'Session complete' : time.minutes + '-minute session'))}</h2>` : ''}
        <div class="timer-orbit" data-timer-ring style="--progress:${(1 - timerRemaining(time) / (time.minutes * 60)) * 100}%">
          <div class="timer-digits" data-timer-value aria-label="Time remaining">${clockText(timerRemaining(time))}</div>
        </div>
        <div class="actions">
          ${time.finished && time.taskKey ? button('timer-log','Log completion','primary','check') : time.finished ?
            button('timer-reset','New session','primary','reset') : timerControls(time)}
          ${time.finished && !time.taskKey ? '' : button('timer-reset','Reset','','reset')}
        </div>
        <label class="focus-select"><strong class="small">Link to a task</strong>
          <select data-input="timer-task" ${time.until !== null ? 'disabled' : ''}>
            <option value="">No linked task</option>
            ${time.taskKey && !linked ? '<option selected value="' + esc(time.taskKey) + '">Selected task</option>' : ''}
            ${choices(Object.fromEntries(tasks.map(task => [task.key, task.title])), time.taskKey)}
          </select>
        </label>
      </div>
      <aside class="card aside-card"><div class="aside-title">${icon('focus')}<h3>Focus session</h3></div>
        <p class="small muted">Choose a duration and link a task if you want to log your focus time in weekly stats.</p>
        ${time.finished ? '<p role="status"><strong>Session complete.</strong></p>' : ''}
      </aside>
    </div>`;
}

export function dialogFrame(title, body, footer = '', form = '', subtitle = '') {
  return `<div class="dialog-head"><div><h2 id="dialog-title">${esc(title)}</h2>${subtitle ? '<p class="small muted">' + esc(subtitle) + '</p>' : ''}</div>
    ${iconButton('close','close','Close dialog')}</div>
    ${form ? '<form class="form-shell" data-form="' + form + '">' : ''}
    <div class="dialog-body">${body}</div>
    ${footer ? '<div class="dialog-foot">' + footer + '</div>' : ''}
    ${form ? '</form>' : ''}`;
}

const cancel = () => button('close','Cancel');
const submit = label => `<button type="submit" class="btn primary">${esc(label)}</button>`;
const field = (label, control, extra = '') => `<label class="fields" ${extra}><span>${label}</span>${control}</label>`;

export const TEMPLATES = [
  { title: 'Read a book', category: 'Reading', kind: 'minutes', minutes: 20, frequency: 'weekly', days: [0,1,2,3,4], time: '20:00', icon: 'book', summary: '20 minutes · Mon–Fri' },
  { title: 'University', category: 'Study', kind: 'count', minutes: 0, frequency: 'weekly', days: [0,1,2,3,4], time: null, icon: 'calendar', summary: 'One completion · Mon–Fri' },
  { title: 'Coding practice', category: 'Work', kind: 'minutes', minutes: 60, frequency: 'weekly', days: [0,1,2,3,4,5,6], time: '17:00', icon: 'code', summary: '60 minutes · Every day' },
];

export function templateDialog() {
  return dialogFrame('Task templates', `<div class="template-list">${TEMPLATES.map((task, index) => `<button type="button" class="result" data-action="use-template" data-index="${index}">
    <span class="icon-badge">${icon(task.icon)}</span><span class="grow"><strong>${task.title}</strong><small class="muted">${task.summary}</small></span>${icon('right','sm')}</button>`).join('')}</div>`, cancel());
}

export function editorDialog(rule, mode) {
  const tracked = value => rule.kind === value ? 'checked' : '';
  const recurring = mode === 'series' ? { weekly: FREQUENCIES.weekly, monthly: FREQUENCIES.monthly, yearly: FREQUENCIES.yearly } : FREQUENCIES;
  const schedule = mode === 'occurrence' ? '' : field('Schedule', `<select name="frequency">${choices(recurring, rule.frequency)}</select>`);
  const days = `<fieldset data-conditional="days"><legend>Days</legend><div class="weekday-options">${DAYS.map((day,i) =>
    `<label><input type="checkbox" name="days" value="${i}" ${rule.days.includes(i) ? 'checked' : ''} aria-label="${day}">${day.slice(0,3)}</label>`).join('')}</div></fieldset>`;
  const body = (mode === 'new' ? '<div class="actions">' + button('templates','Use a template','slim','bolt') + '</div>' : '')
    + field('Task name', `<input name="title" placeholder="e.g. Read a book" maxlength="120" value="${esc(rule.title)}" required autofocus>`)
    + schedule + (mode === 'occurrence' ? '' : days)
    + `<div class="field-row">${field('Category', `<select name="category">${valueChoices(CATEGORIES, rule.category)}</select>`)}
       ${field('Priority', `<select name="priority">${choices({ normal:'Normal', high:'High', low:'Low' }, rule.priority)}</select>`)}</div>
      <fieldset><legend>Track by</legend><div class="radio-pair">
       <label><input type="radio" name="kind" value="minutes" ${tracked('minutes')} ${rule.status === 'done' ? 'disabled' : ''}>Minutes</label>
       <label><input type="radio" name="kind" value="count" ${tracked('count')} ${rule.status === 'done' ? 'disabled' : ''}>Count</label>
      </div></fieldset>`
    + field('Planned minutes', `<input name="minutes" type="number" min="0" max="1440" value="${rule.minutes}">`, 'data-conditional="minutes"')
    + `<label class="toggle-label"><input name="timed" type="checkbox" ${rule.time ? 'checked' : ''}> Set a time</label>
       <div class="field-row">
         ${field(mode === 'series' ? 'Start date' : 'Date', `<input name="date" type="date" min="2000-01-01" max="2099-12-31" value="${rule.date ?? rule.start}" required>`, 'data-conditional="date"')}
         ${field('Time', `<input name="time" type="time" value="${esc(rule.time ?? '09:00')}">`, 'data-conditional="time"')}
       </div>`
    + field('Reminder', `<select name="reminder">${choices({ '-1': REMINDERS[-1] }, rule.reminder)}${choices(Object.fromEntries(Object.entries(REMINDERS).filter(([value]) => value !== '-1')), rule.reminder)}</select>`, 'data-conditional="reminder"')
    + field('Checklist (optional)', `<textarea name="steps" placeholder="One step per line">${esc(rule.steps?.join('\n'))}</textarea>`)
    + field('Notes (optional)', `<textarea name="notes" maxlength="1500" placeholder="Details">${esc(rule.notes)}</textarea>`)
    + '<p class="form-error" hidden></p>';
  return dialogFrame(mode === 'new' ? 'New task' : mode === 'series' ? 'Edit repeating plan' : 'Edit task',
    body, cancel() + submit('Save'), 'task');
}

export function completeDialog(task, minutes) {
  return dialogFrame('Complete task?', `<h3>${esc(task.title)}</h3>${task.kind === 'minutes'
    ? field('Actual minutes', `<input name="minutes" type="number" min="0" max="1440" value="${minutes ?? task.minutes}" required autofocus>`)
    : ''}${field('Completed on', `<input type="date" name="completed" required max="${dateKey()}" value="${dateKey()}">`)}
    ${task.steps?.length > (task.checked?.length ?? 0) ? '<p class="small muted">You still have unchecked steps. You can complete the task anyway.</p>' : ''}
    <p class="small muted">${task.kind === 'count' ? 'Adds one completion to your weekly stats.' : 'These minutes will be added to your weekly stats.'}</p>`,
  cancel() + submit('Confirm completion'), 'complete');
}

export function actionsDialog(task) {
  const key = 'data-key="' + esc(task.key) + '"';
  return dialogFrame(task.title, `<div class="action-menu">
    ${task.status === 'open' ? button('complete','Complete','','done',key) + button('focus-task','Focus on this','','focus',key) +
      button('move','Move to another day','','calendar',key) : button('reopen','Mark incomplete','','circle',key)}
    ${button('edit', task.frequency === 'once' ? 'Edit task' : 'Edit this occurrence', '', 'edit', key)}
    ${button('duplicate', 'Duplicate', '', 'copy', key)}
    ${button('delete','Delete task','danger','bin',key)}
    </div>`);
}

export function repeatsDialog(state) {
  const rules = state.rules.filter(rule => rule.frequency !== 'once' && !rule.end);
  const content = rules.map(rule => `<div class="repeating-row">
    <span class="grow"><strong>${esc(rule.title)}</strong><br><small class="muted">${FREQUENCIES[rule.frequency]} · ${repeatLabel(rule)}</small></span>
    ${button('edit-series','Edit','slim','','data-key="' + esc(rule.id) + '"')}
    ${button('end-series','End','slim danger','','data-key="' + esc(rule.id) + '"')}
  </div>`).join('');
  return dialogFrame('Repeating plans', rules.length ? content :
    '<p class="muted">Choose Every week, Every month or Every year when adding a task.</p>',
    cancel() + button('new-series','Add repeating plan','primary','plus'));
}

export function searchDialog(results) {
  return dialogFrame('Search tasks',
    `<label class="fields"><span>Search by name, category or note</span><input data-input="search" placeholder="Find a task…" autofocus></label>
      <div class="results" id="search-results">${searchRows(results)}</div>`);
}

export function searchRows(tasks) {
  return tasks.length ? tasks.map(task => `<button class="result" type="button" data-action="search-goto" data-key="${esc(task.key)}" data-date="${task.date}">
      ${icon(task.status === 'done' ? 'done' : 'search','sm')}<span class="grow"><strong>${esc(task.title)}</strong>
      <small class="muted">${DATE_YEAR.format(asDate(task.date))} · ${esc(task.category)}</small></span>${icon('right','sm')}
    </button>`).join('') : '<p class="small muted">No matching tasks in the search window.</p>';
}

export function jumpDialog(date) {
  return dialogFrame('Jump to date', field('Date', `<input name="date" type="date" min="2000-01-01" max="2099-12-31" value="${date}" required autofocus>`), cancel() + submit('Go to date'), 'jump');
}

export function profileDialog(prefs, demoMode, allowNotifications, offlineStatus) {
  return dialogFrame('Profile & settings', `
    ${demoMode ? '<div class="settings-section"><p class="small muted">You’re exploring a demo workspace. Create a profile for your own plans.</p><div class="actions">' + button('create-profile','Create profile','primary') + '</div></div>' : ''}
    <div class="settings-section">
      <h3>Profile</h3><div class="profile-top">${avatar(prefs, 'large')}${button('photo','Change photo','','user')}
      ${prefs.avatar ? button('remove-photo','Remove','quiet') : ''}</div><input type="file" data-input="photo" accept="image/*" hidden>
      ${field('Name or nickname', `<input name="name" value="${esc(prefs.name)}" maxlength="50" required>`)}
    </div>
    <div class="settings-section"><h3>Appearance</h3>
      ${field('Display mode', `<select name="appearance">${choices({ system:'System', light:'Light', dark:'Dark' }, prefs.appearance)}</select>`)}
      <div class="swatches">${Object.entries(THEMES).map(([name, color]) =>
        `<button type="button" class="swatch" data-action="accent" data-theme="${name}" aria-pressed="${name === prefs.theme}">
         <span style="--swatch:${color}">${name === prefs.theme ? icon('check','sm') : ''}</span>${name}</button>`).join('')}</div>
      ${field('Custom color', `<input name="custom" type="color" value="${esc(prefs.custom)}">`)}
    </div>
    <div class="settings-section"><h3>Reminders</h3><p class="settings-note">Web reminders are checked while My Planner is open. Keep the page open for scheduled alerts.</p>
      ${allowNotifications ? '<div class="actions">' + button('notifications','Enable browser notifications','','bell') + '</div>' : ''}
    </div>
    <div class="settings-section"><h3>Backup</h3><p class="settings-note">Plans are saved in this browser. Export a copy to move them to another browser.</p>
      <p class="settings-note" data-offline-status>${esc(offlineStatus)}</p>
      <div class="actions">${button('export','Export','','download')}${button('import','Import','','upload')}</div>
      <input type="file" data-input="import" accept=".json,application/json" hidden>
    </div>
    ${demoMode ? '' : '<div class="actions">' + button('logout','Log Out','danger') + '</div>'}
    <p class="form-error" hidden></p>`, cancel() + submit('Done'), 'profile');
}

export function createProfileDialog() {
  return dialogFrame('Create your profile', `<p class="muted small">Start a planner for your own tasks.</p>
    ${field('Name or nickname','<input name="name" placeholder="Your name" maxlength="50" required autofocus>')}
    <p class="form-error" hidden></p>`, cancel() + submit('Create profile'), 'create-profile');
}

export function confirmDialog(title, message, action) {
  return dialogFrame(title, `<p class="muted">${esc(message)}</p>`, cancel() + submit(action), 'confirm');
}


// Shared silhouettes keep the landscape light even on a small phone.
function landscape() {
  const pines = (trees, color) => trees.map(([x, y, size]) =>
    `<use href="#pine" transform="translate(${x} ${y}) scale(${size})" fill="${color}"/>`).join('');
  return `<svg class="valley" viewBox="0 0 760 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#bcdcd4"/><stop offset=".72" stop-color="#fff0c9"/></linearGradient>
      <linearGradient id="lake" x2="0" y2="1"><stop stop-color="#dfebcf"/><stop offset="1" stop-color="#76b3a4"/></linearGradient>
      <path id="pine" d="M0 -100L-3 -82 -2 -83 -7 -73 -4 -75 -11 -63 -6 -66 -14 -52 -7 -55 -16 -42 -9 -44 -19 -30 -12 -33 -22 -16 -12 -19 -23 -6 -2 -9 -2 0H2L2 -9 23 -6 14 -18 20 -17 10 -33 17 -30 8 -46 16 -41 7 -57 13 -53 6 -66 10 -64 3 -78 6 -77 2 -86 3 -86Z"/>
    </defs>
    <path fill="url(#sky)" d="M0 0h760v160H0z"/>
    <circle cx="502" cy="76" r="52" fill="#ffe3a2" opacity=".5"/>
    <circle cx="502" cy="76" r="37" fill="#fff4ce"/>
    <path fill="#fff9dc" opacity=".66" d="M278 51h159q-21 -5 -40 -4 -20 -15 -49 -3 -35 -1 -70 7M548 31h108q-41 -6 -42 -5 -12 -11 -30 0 -20 0 -36 5"/>
    <path fill="#a9c5af" d="M80 140 241 87 280 89 335 62 351 67 380 51 432 79 449 76 502 94 567 56 598 64 631 42 710 78 760 64V160H80Z"/>
    <path fill="#7ea99a" d="M120 134 292 91 334 80 382 89 405 85 469 103 539 87 558 89 632 61 657 70 721 49 760 55V160H120Z"/>
    <path fill="#588e82" d="M0 92Q202 53 380 103L443 114 563 101 660 82 760 90V160H0Z"/>
    <path fill="url(#lake)" d="M0 111H760V160H0z"/>
    <path stroke="#fff2cf" stroke-width="2" stroke-linecap="round" opacity=".8" d="M470 114h50m-29 4h43m-65 4h40m-6 5h14m-28 5h13m-35 7h25m21 -1h38m-156 -17h26m116 -6h33m-138 15h32m105 16h41"/>
    <path fill="#386f62" d="M70 70Q256 75 400 112L453 120H271V160H70Z M535 115Q646 95 760 54V160H658L625 138 681 129Z"/>
    ${pines([[553,114,.16],[564,113,.21],[574,111,.16],[580,110,.27],[591,110,.23],[602,106,.35],[612,106,.41],[621,103,.33],[633,100,.46],[642,96,.29],[655,95,.39],[666,90,.46],[678,89,.63],[694,88,.44],[713,85,.59],[726,78,.43],[742,77,.67],[753,74,.51]], '#386f62')}
    <path fill="#26584f" d="M132 96Q264 101 399 131L466 145 410 151 437 160H130Z M555 160Q616 137 677 112L760 93V160Z"/>
    ${pines([[284,118,.75],[304,120,.43],[316,123,.76],[330,125,.59],[344,126,.44],[354,126,.34],[364,130,.48],[374,131,.3],[386,133,.26],[400,136,.21],[413,139,.15],[618,143,.36],[630,139,.52],[648,132,.35],[660,128,.67],[680,121,.58],[703,115,.92],[728,114,.76],[751,109,.87]], '#26584f')}
    <g transform="translate(581 132)">
      <path fill="#cf8354" d="M0 0V-14L12 -26 25 -14V0Z"/><path fill="#894e36" d="M25 0V-14H52V0Z"/>
      <path fill="#213f39" d="M-5 -13 12 -30H42L57 -13H23L12 -24 1 -13ZM34 -27V-36H39V-26Z"/>
      <path fill="#ffdd87" d="M5 -12h5v6H5zM15 -12h5v6h-5zM33 -10h4v5h-4zM41 -10h4v5h-4z"/>
    </g>
    <path fill="#143e38" d="M510 160Q563 126 608 129T712 111L760 86V160H510Z"/>
    ${pines([[555,143,.25],[564,139,.38],[572,135,.25],[651,137,.45],[665,136,.31],[684,134,.88],[698,132,.53],[718,132,1.22],[742,128,.88],[760,128,1.32]], '#143e38')}
    <path stroke="#355e55" fill="none" stroke-width="1.8" stroke-linecap="round" d="M408 24q7 -1 11 5 4 -7 12 -8M442 41q4 0 7 4 4 -6 9 -6M391 38q3 0 6 3 2 -4 7 -5"/>
  </svg>`;
}

function goalCard(state, day) {
  const goals = weekGoals(state, day);
  return `<section class="card aside-card goal-card">
    <div class="aside-title">${icon('target')}<h3 class="grow">Weekly goals</h3>${iconButton('goal-new', 'plus', 'Add weekly goal')}</div>
    ${goals.length ? goals.map(goal => {
      const reached = goal.value >= goal.target;
      return `<button type="button" class="goal-line" data-action="goal-edit" data-key="${esc(goal.id)}" aria-label="Edit goal for ${esc(goal.title)}">
        <span class="bar-label"><strong>${esc(goal.title)}</strong><span>${reached ? icon('check','sm') : ''}<b data-counter="goal-${esc(goal.id)}">${goal.value}</b> / ${goal.target} ${goal.kind === 'count' ? goal.target === 1 ? 'time' : 'times' : 'min'}</span></span>
        <span class="meter"><i style="--fill:${Math.min(100, goal.value * 100 / goal.target)}%"></i></span>
      </button>`;
    }).join('') : '<p class="small muted">Set a target for an activity and track your progress as you finish tasks.</p>' + button('goal-new','Set a goal','slim','plus')}
  </section>`;
}

export function goalDialog(state, week, goal) {
  const items = tasksIn(state, week, shiftDay(week, 7));
  const options = [...new Map(items.map(item => [activityKey(item), item])).values()];
  const body = (goal ? '' : field('Choose an activity', `<select name="activity">
    <option value="">Custom activity</option>${options.map(item => `<option data-kind="${item.kind}" value="${esc(item.title)}">${esc(item.title)} · ${item.kind === 'count' ? 'Count' : 'Minutes'}</option>`).join('')}</select>`))
    + field('Task name', `<input required name="title" maxlength="120" value="${esc(goal?.title)}" placeholder="e.g. Read a book">`)
    + `<div class="field-row">${field('Track by', `<select name="kind">${choices({ minutes: 'Minutes', count: 'Count' }, goal?.kind)}</select>`)}
      ${field('Weekly target', `<input name="target" type="number" inputmode="numeric" min="1" max="10080" value="${goal?.target ?? 100}" required>`)}</div>
      <p class="small muted">Completed tasks with this name and tracking type count toward your goal for ${weekLabel(week)}.</p>
      <p class="form-error" hidden></p>`;
  return dialogFrame(goal ? 'Edit weekly goal' : 'New weekly goal', body,
    (goal ? button('goal-remove','Remove','danger') : '') + cancel() + submit('Save goal'), 'goal');
}

export function copyDialog(items, week) {
  const content = items.length ? items.map((item, index) => `<label class="copy-row">
    <input type="checkbox" name="copy" value="${index}" checked>
    <span class="grow"><strong>${esc(item.title)}</strong><small class="muted">${item.week ?
      'Weekly goal · ' + item.target + (item.kind === 'count' ? item.target === 1 ? ' time' : ' times' : ' min') :
      DAYS[weekday(item.start)] + ' · ' + DATE.format(asDate(item.start)) + ' · ' + (item.time ?? 'Anytime')}</small></span>
    ${item.category ? category(item.category) : icon('target')}</label>`).join('') :
    '<p class="muted">There are no new one-time tasks or goals to copy from the previous week.</p>';
  return dialogFrame('Copy from last week', `<p class="small muted">For ${weekLabel(week)}. Repeating plans and matching entries are already taken care of.</p>
    <div>${content}</div><p class="form-error" hidden></p>`, cancel() + (items.length ? submit('Copy selected') : ''), 'copy');
}

export function moveDialog(task) {
  return dialogFrame('Move task', `<h3>${esc(task.title)}</h3>
    <div class="actions">${button('move-preset', 'Today', 'slim', '', 'data-date="' + dateKey() + '"')}
    ${button('move-preset', 'Tomorrow', 'slim', '', 'data-date="' + shiftDay(dateKey(), 1) + '"')}
    ${button('move-preset', 'Next week', 'slim', '', 'data-date="' + shiftDay(task.date, 7) + '"')}</div>`
    + field('Move to', `<input type="date" name="date" min="2000-01-01" max="2099-12-31" required value="${task.date}">`) +
    '<p class="form-error" hidden></p>', cancel() + submit('Move task'), 'move');
}

function dailyChart(state, ui) {
  const days = dailyStats(state, ui.statsDate);
  const unit = ui.metric;
  const max = Math.max(1, ...days.flatMap(pair => [pair.current[unit], pair.previous[unit]]));
  const selected = days.find(pair => pair.current.date === ui.chartDate)?.current;
  const labels = { minutes:'Minutes', tasks:'Tasks', counted:'Count' };
  return `<section class="card daily-chart">
    <div class="agenda-top"><h2>Daily activity</h2><div class="segment">${Object.entries(labels).map(([key,label]) =>
      `<button type="button" data-action="chart-unit" data-value="${key}" aria-pressed="${key === unit}">${label}</button>`).join('')}</div></div>
    <div class="bars">${days.map(({ current, previous }, i) =>
      `<button type="button" data-action="chart-day" data-date="${current.date}" aria-pressed="${selected === current}" aria-label="${DAYS[i]}, ${labels[unit]} ${current[unit]}, previous week ${previous[unit]}">
        <strong>${current[unit]}</strong><span class="bar-set">
        <i style="--height:${100 * previous[unit] / max}%"></i><i style="--height:${100 * current[unit] / max}%"></i></span>${DAYS[i].slice(0,3)}
      </button>`).join('')}</div>
    <div class="chart-key"><span>Selected week</span><span>Previous week</span></div>
    ${selected ? `<div class="day-breakdown"><h3>${DAYS[weekday(selected.date)]} · ${DATE.format(asDate(selected.date))}</h3>
      ${selected.entries.filter(task => unit === 'tasks' || task.kind === (unit === 'counted' ? 'count' : 'minutes')).map(task =>
      `<div class="bar-label"><span>${esc(task.title)}</span><strong>${task.kind === 'count' ? '1 time' : task.actual + ' min'}</strong></div>`).join('') || '<p class="small muted">No completions for this metric.</p>'}</div>` : ''}
  </section>`;
}
