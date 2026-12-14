import { t } from './i18n.js';
import { getLocale, formatNumber } from './locale-format.mjs';
import '../../styles/2026/_calendar-page.scss';
import { CALENDAR_KEY, CATEGORIES, SAMPLE_DATE, localDate, overlaps, validDay } from './calendar-store.js';
import { initEventEditor, selectionDefaults } from './calendar-editor.js';
import { initTaskEditor } from './task-editor.js';
import { PROJECT_KEY, readProjects } from './project-records.js';
import { TASK_KEY } from './task-store.js';
import { subscribeWorkspace } from './workspace-store.js';
import { calendarEntry, moveCalendarEntry, readSchedule } from './calendar-schedule.js';

const calendarFilters = { ...CATEGORIES, tasks: 'Tasks' };

function entryLabel(entry) {
  return t(entry.task ? 'Edit task: {title}' : 'Edit {title}', { title: entry.title });
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderMini(container, day, visible, firstDay) {
  const current = new Date(`${day}T12:00`);
  const date = new Date(current.getFullYear(), current.getMonth(), 1, 12);
  const weekday = new Intl.DateTimeFormat(getLocale(), { weekday: 'narrow', timeZone: 'UTC' });
  // 4 January 2026 is a Sunday. Use the same week boundary as FullCalendar.
  const children = Array.from({ length: 7 }, (_, index) =>
    node('span', 'mini-cal-wd', weekday.format(Date.UTC(2026, 0, 4 + firstDay + index))));
  const offset = (date.getDay() + 7 - firstDay) % 7;
  for (let i = 0; i < offset; i++) children.push(node('span', ''));
  while (date.getMonth() === current.getMonth()) {
    const value = localDate(date);
    const button = node('button', 'mini-cal-day', formatNumber(date.getDate()));
    button.type = 'button';
    button.dataset.day = value;
    button.classList.toggle('is-today', value === day);
    if (value === day) button.setAttribute('aria-current', 'date');
    button.setAttribute('aria-label', date.toLocaleDateString(getLocale(), { dateStyle: 'full' }));
    date.setDate(date.getDate() + 1);
    button.classList.toggle('has-event', visible.some(event => overlaps(event, value, localDate(date))));
    children.push(button);
  }
  container.replaceChildren(...children);
}

function agendaRow(event) {
  const date = new Date(event.start.length === 10 ? `${event.start}T12:00` : event.start);
  const row = node('button', 'upc-item');
  row.type = 'button';
  row.dataset.event = event.id;
  row.setAttribute('aria-label', entryLabel(event));
  if (event.task) row.dataset.taskId = event.task.id;
  const stamp = node('span', 'upc-date');
  stamp.append(node('span', 'day', formatNumber(date.getDate())), node('span', 'mo', date.toLocaleString(getLocale(), { month: 'short' })));
  const meta = node('span', 'upc-meta');
  const details = node('span', 'upc-time');
  const dot = node('span', `dot cal-color-${event.category}`);
  const time = event.allDay ? t('All day') : date.toLocaleTimeString(getLocale(), { hour: 'numeric', minute: '2-digit' });
  if (event.task) {
    const status = t(event.task.completed ? 'Completed' : event.task.milestone ? 'Milestone' : 'Task due');
    row.classList.toggle('cal-task-done', event.task.completed);
    row.setAttribute('aria-description', [status, event.assignee].join(' · '));
    details.append(dot, node('span', '', status), node('span', '', event.assignee));
  } else {
    details.append(dot, node('span', 'mono', time), node('span', '', t(CATEGORIES[event.category])));
  }
  meta.append(node('span', 'upc-title', event.title), details);
  row.append(stamp, meta);
  return row;
}

function createFilters(container) {
  const filters = new Map();
  for (const [category, name] of Object.entries(calendarFilters)) {
    const label = node('label', 'cal-list-item');
    const checkbox = node('input', `cal-color-${category}`);
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.setAttribute('aria-label', t(name));
    const count = node('span', 'cal-list-count');
    label.append(checkbox, node('span', 'cal-list-name', t(name)), count);
    container.append(label);
    filters.set(category, { checkbox, count });
  }
  return filters;
}

export async function initCalendarPage() {
  const root = document.querySelector('[data-calendar-page]');
  if (!root || root.dataset.ready) return;
  const { Calendar, plugins, locales } = await import(/* webpackChunkName: "vendor-fullcalendar" */ './vendor-fullcalendar.js');
  const locale = getLocale();
  const firstDay = locales.find(entry => entry.code === locale.split('-')[0])?.week.dow ?? 0;
  const find = name => root.querySelector(`[data-calendar-${name}]`);
  const filters = createFilters(find('filters'));
  const buttons = [...root.querySelectorAll('[data-view]')];
  const newButton = find('new');
  const notice = find('notice');
  const params = new URLSearchParams(location.search);
  const search = find('search');
  search.value = params.get('q') || '';
  const taskButton = find('add-task');
  let events = readSchedule();
  const project = find('project');
  const board = find('board');

  function projectOptions(id) {
    project.replaceChildren(new Option(t('All events & tasks'), ''));
    for (const item of readProjects()) project.add(new Option(item.name, item.id));
    project.value = id || '';
    if (project.selectedIndex < 0) project.selectedIndex = 0;
  }

  const linkedTask = params.get('task');
  const linkedId = params.get('event');
  const linked = linkedTask ? events.find(entry => entry.task?.id === linkedTask)
    : events.find(entry => !entry.task && entry.id === linkedId);
  projectOptions(linked ? linked.task?.projectId : params.get('project'));
  function matchesSearch(event) {
    if (project.value && event.task?.projectId !== project.value) return false;
    const query = search.value.trim().toLowerCase();
    return [event.title, t(calendarFilters[event.category]), event.assignee]
      .some(value => value && value.toLowerCase().includes(query));
  }

  const isSelected = event => filters.get(event.category).checkbox.checked && matchesSearch(event);
  const visibleEvents = () => events.filter(isSelected);

  function syncView() {
    const { view } = calendar;
    const day = localDate(calendar.getDate());
    const from = localDate(view.currentStart);
    const until = localDate(view.currentEnd);
    const range = events.filter(event => overlaps(event, from, until) && matchesSearch(event));
    const visible = range.filter(event => filters.get(event.category).checkbox.checked);
    find('title').textContent = view.title;
    find('jump').value = day;
    for (const button of buttons) {
      const active = view.type === button.dataset.view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const [category, filter] of filters) filter.count.textContent = formatNumber(range.filter(event => event.category === category).length);
    const taskCount = visible.filter(entry => entry.task).length;
    const eventCount = visible.length - taskCount;
    const count = [t(eventCount === 1 ? '{count} event' : '{count} events', { count: formatNumber(eventCount) })];
    if (taskCount) count.push(t(taskCount === 1 ? '{count} task' : '{count} tasks', { count: formatNumber(taskCount) }));
    find('summary').textContent = t('{items} in view · Saved in this browser', { items: count.join(' · ') });
    find('count').textContent = formatNumber(visible.length);
    const rows = visible.map(agendaRow);
    const empty = search.value.trim() ? 'No matching events or tasks in this view.' : 'No events or tasks in this view.';
    find('agenda').replaceChildren(...(rows.length ? rows : [node('p', 'cal-empty', t(empty))]));
    renderMini(find('mini'), day, visibleEvents(), firstDay);
    const url = new URL(location.href);
    url.searchParams.set('date', day);
    url.searchParams.set('view', view.type);
    board.hidden = !project.value;
    if (project.value) {
      url.searchParams.set('project', project.value);
      board.href = `projects.html?project=${project.value}`;
    } else url.searchParams.delete('project');
    if (search.value.trim()) url.searchParams.set('q', search.value.trim());
    else url.searchParams.delete('q');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  function refresh() {
    events = readSchedule();
    calendar.refetchEvents();
    syncView();
  }

  function returnToCalendar(trigger, parameter, fallback) {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    else fallback.focus({ preventScroll: true });
    const url = new URL(location.href);
    if (url.searchParams.has(parameter)) {
      url.searchParams.delete(parameter);
      history.replaceState(history.state, '', url);
    }
  }

  const open = initEventEditor(find('editor'), saved => {
    if (saved) {
      project.value = '';
      filters.get(saved.category).checkbox.checked = true;
      calendar.gotoDate(saved.start.slice(0, 10));
    }
    refresh();
    notice.textContent = t(saved ? 'Event saved.' : 'Event deleted.');
  }, trigger => returnToCalendar(trigger, 'event', newButton));

  const openTask = initTaskEditor(root, saved => {
    if (saved) {
      if (project.value) projectOptions(saved.projectId);
      filters.get('tasks').checkbox.checked = true;
      calendar.gotoDate(saved.dueDate);
    }
    refresh();
    notice.textContent = t(saved ? 'Task saved.' : 'Task deleted.');
  }, trigger => returnToCalendar(trigger, 'task', taskButton));

  function openNew(start, end, allDay, source) {
    const category = [...filters].find(([key, filter]) => key !== 'tasks' && filter.checkbox.checked)?.[0] || 'work';
    open(null, selectionDefaults(start, end, allDay, category), source);
  }

  function edit(id, source) {
    const event = events.find(item => item.id === id);
    if (!event) return;
    if (event.task) openTask(event.task, source);
    else open(event, null, source);
  }

  function move(info) {
    const api = info.event;
    const original = events.find(event => event.id === api.id);
    try {
      notice.textContent = t(moveCalendarEntry(original, info));
    } catch (reason) {
      info.revert();
      notice.textContent = t(reason.message);
    }
    refresh();
  }

  const requested = params.get('date');
  const firstDeadline = project.value && events.find(event => event.task?.projectId === project.value);
  const fallback = firstDeadline?.start || SAMPLE_DATE;
  const initialDate = linked?.start.slice(0, 10) || (validDay(requested) ? requested : fallback);
  const narrow = window.matchMedia('(max-width: 600px)');
  const defaultView = () => narrow.matches ? 'listWeek' : 'dayGridMonth';
  const requestedView = params.get('view');
  let automatic = !buttons.some(button => button.dataset.view === requestedView);
  const initialView = automatic ? defaultView() : requestedView;
  const calendar = new Calendar(root.querySelector('[data-fc]'), {
    plugins, initialDate, initialView,
    headerToolbar: false, height: 'auto', expandRows: true, dayMaxEvents: 3, fixedWeekCount: false,
    locales, locale, direction: document.documentElement.dir || 'ltr',
    firstDay, nowIndicator: true, selectable: true, editable: true, forceEventDuration: true,
    eventInteractive: true, eventDisplay: 'block', dayHeaderFormat: { weekday: 'short' },
    listItemEventTimeClass: 'cal-agenda-time', listItemEventTitleClass: 'cal-agenda-title',
    dayHeaderContent: info => ({ domNodes: [node('span', 'fc-dow', info.text)] }),
    events: (_range, done) => done(visibleEvents().map(calendarEntry)),
    datesSet: syncView,
    select: info => {
      calendar.unselect();
      openNew(info.start, info.end, info.allDay, newButton);
    },
    eventClick: info => edit(info.event.id, info.el),
    eventDidMount: ({ event, el }) => {
      const { task, assignee } = event.extendedProps;
      if (task) {
        el.dataset.taskId = task.id;
        el.setAttribute('aria-description', [t(task.completed ? 'Completed' : task.milestone ? 'Milestone' : 'Task due'), assignee].join(' · '));
      }
      el.setAttribute('aria-label', entryLabel(task ? { task, title: task.title } : event));
    },
    eventDrop: move, eventResize: move,
  });
  calendar.render();

  project.addEventListener('change', () => {
    if (project.value) {
      const tasks = events.filter(entry => entry.task?.projectId === project.value);
      const first = tasks.find(entry => !entry.task.completed) || tasks[0];
      filters.get('tasks').checkbox.checked = true;
      if (first) calendar.gotoDate(first.start);
    }
    refresh();
  });
  taskButton.addEventListener('click', () => openTask(null, taskButton, localDate(calendar.getDate()), { projectId: project.value }));
  newButton.addEventListener('click', () => {
    const start = calendar.getDate();
    start.setHours(9, 0, 0, 0);
    openNew(start, new Date(start.getTime() + 3600000), false, newButton);
  });
  // Follow the same breakpoint as first load until a link or the user picks a view.
  narrow.addEventListener('change', () => {
    if (automatic) calendar.changeView(defaultView());
  });
  for (const button of buttons) button.addEventListener('click', () => {
    automatic = false;
    calendar.changeView(button.dataset.view);
  });
  for (const button of root.querySelectorAll('[data-calendar-action]')) {
    button.addEventListener('click', () => calendar[button.dataset.calendarAction]());
  }
  find('jump').addEventListener('change', event => {
    if (validDay(event.target.value)) { calendar.gotoDate(event.target.value); syncView(); }
  });
  find('mini').addEventListener('click', event => {
    const button = event.target.closest('[data-day]');
    if (button) {
      automatic = false;
      calendar.changeView('timeGridDay', button.dataset.day);
    }
  });
  search.addEventListener('input', () => { calendar.refetchEvents(); syncView(); });
  find('filters').addEventListener('change', refresh);
  find('agenda').addEventListener('click', event => {
    const button = event.target.closest('[data-event]');
    if (button) edit(button.dataset.event, button);
  });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(PROJECT_KEY)) {
      projectOptions(project.value);
      refresh();
    } else if (event.key.startsWith(CALENDAR_KEY) || event.key.startsWith(TASK_KEY)) refresh();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      projectOptions(project.value);
      refresh();
    }
  });
  subscribeWorkspace(refresh);
  newButton.disabled = false;
  taskButton.disabled = false;
  search.disabled = false;
  root.dataset.ready = 'true';
  if (linked) edit(linked.id, linked.task ? taskButton : newButton);
  else if (linkedTask) notice.textContent = t('This task is no longer available.');
  else if (linkedId) notice.textContent = t('This event is no longer available.');
}
