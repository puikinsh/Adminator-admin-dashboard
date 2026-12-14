import { t } from './i18n.js';
import { getLocale } from './locale-format.mjs';
import { STAGES } from './project-store.js';
import { shiftDay } from './calendar-store.js';

const icons = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  milestone: '<path d="M12 3 21 12 12 21 3 12z"/>',
  move: '<path d="M3 8h17l-4-4M21 16H4l4 4"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  high: '<path d="M5 19v-5m7 5V9m7 10V4" stroke-width="3"/>',
  medium: '<path d="M5 19v-5m7 5V9" stroke-width="3"/>',
  low: '<path d="M5 19v-5" stroke-width="3"/>',
};

function icon(name) {
  const box = element('span', 'project-symbol');
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg viewBox="0 0 24 24">${icons[name]}</svg>`;
  return box;
}

function element(tag, style, text) {
  const node = document.createElement(tag);
  node.className = style;
  if (text !== undefined) node.textContent = text;
  return node;
}

const shortDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', year: 'numeric' });
export function dateLabel(day, year = false) {
  return (year ? longDate : shortDate).format(new Date(`${day}T12:00`));
}

function editButton(task, style) {
  const button = element('button', style);
  button.type = 'button';
  button.dataset.edit = task.id;
  button.setAttribute('aria-label', t('Edit {title}', { title: task.title }));
  return button;
}

function taskCard(task) {
  const card = element('article', 'project-card');
  card.dataset.taskId = task.id;
  card.draggable = true;
  const header = element('div', 'project-meta');
  const priority = element('span', `project-priority is-${task.priority}`);
  priority.append(icon(task.priority), t(task.priority));
  header.append(priority);
  if (task.milestone) {
    const marker = element('span', 'project-marker');
    marker.append(icon('milestone'), t('Milestone'));
    header.append(marker);
  }
  const action = element('div', 'project-move project-icon');
  action.title = t('Move task');
  const move = element('select', '');
  move.setAttribute('aria-label', t('Move {title}', { title: task.title }));
  move.dataset.move = task.id;
  for (const [value, name] of Object.entries(STAGES)) move.add(new Option(t(name), value));
  move.value = task.stage;
  action.append(icon('move'), move);
  header.append(action);

  const edit = editButton(task, 'project-edit');
  edit.append(element('strong', '', task.title));
  if (task.notes) edit.append(element('span', 'project-excerpt', task.notes));
  const footer = element('div', 'project-footer');
  const person = element('span', 'project-assignee');
  if (task.assigneeId) {
    const initials = task.person.split(/\s+/).slice(0, 2).map(s => Array.from(s)[0]).join('');
    const avatar = element('span', `project-avatar ma-${1 + Number(task.assigneeId.slice(4)) % 6}`, initials);
    avatar.setAttribute('aria-hidden', 'true');
    person.append(avatar);
  }
  person.title = task.person;
  person.append(element('span', 'project-person', task.person));
  const due = element('a', 'project-due');
  due.href = `calendar.html?task=${task.id}`;
  due.title = `View in calendar · ${dateLabel(task.dueDate, true)}`;
  due.setAttribute('aria-label', `${task.title} · ${due.title}`);
  due.draggable = false;
  const date = element('time', '', dateLabel(task.dueDate));
  date.dateTime = task.dueDate;
  due.append(icon('calendar'), date);
  footer.append(person, due);
  card.append(header, edit, footer);
  return card;
}

export function projectBoard(tasks) {
  const board = element('div', 'project-board');
  for (const [stage, name] of Object.entries(STAGES)) {
    const column = element('section', 'project-column');
    column.dataset.stage = stage;
    column.setAttribute('aria-label', t(name));
    const list = tasks.filter(task => task.stage === stage);
    const heading = element('div', 'project-stage');
    const add = element('button', 'project-icon');
    add.dataset.add = stage;
    add.title = t('Add task to {name}', { name: t(name) });
    add.setAttribute('aria-label', add.title);
    add.append(icon('add'));
    heading.append(element('h2', '', t(name)), element('span', '', list.length.toLocaleString(getLocale())), add);
    column.append(heading, ...list.map(taskCard));
    if (!list.length) {
      const empty = element('button', 'project-slot', t('+ Add task'));
      empty.dataset.add = stage;
      empty.setAttribute('aria-label', `Create task in ${name}`);
      column.append(empty);
    }
    board.append(column);
  }
  return board;
}

// Use civil days for the axis so daylight-saving changes don't distort task lengths.
// At most seven labels and one bar per task, even for projects spanning years.
export function projectTimeline(tasks) {
  const sorted = [...tasks].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const start = sorted[0].startDate;
  const end = sorted.reduce((last, task) => task.dueDate > last ? task.dueDate : last, start);
  const offset = day => (Date.parse(day) - Date.parse(start)) / 86400000;
  const span = offset(end) + 1;
  const multiYear = start.slice(0, 4) !== end.slice(0, 4);
  const labels = !multiYear && span >= 7 ? 7 : Math.min(span, 3);
  const timeline = element('section', 'project-timeline');
  timeline.setAttribute('aria-label', 'Project timeline');
  const head = element('div', 'project-line project-axis');
  const dates = element('div', 'project-track');
  for (let i = 0; i < labels; i++) {
    const index = labels === 1 ? 0 : Math.round(i * (span - 1) / (labels - 1));
    const tick = element('span', '', dateLabel(shiftDay(start, index), multiYear));
    if (i > 0 && i < labels - 1) {
      tick.className = i === (labels - 1) / 2 ? 'midpoint' : 'intermediate';
      tick.style.left = `${(index + 0.5) * 100 / span}%`;
    }
    dates.append(tick);
  }
  head.append(element('span', '', t('Task and assignee')), dates);
  timeline.append(head);
  for (const task of sorted) {
    const row = editButton(task, 'project-line');
    row.dataset.stage = task.stage;
    row.dataset.taskId = task.id;
    const label = element('span', 'project-line-label');
    const name = element('strong', '', task.title);
    if (task.milestone) name.prepend(icon('milestone'));
    const range = task.startDate === task.dueDate ? dateLabel(task.dueDate, multiYear)
      : `${dateLabel(task.startDate, multiYear)} – ${dateLabel(task.dueDate, multiYear)}`;
    const detail = `${task.person} · ${range}`;
    label.append(name, element('span', '', detail));
    const status = task.milestone ? `Milestone · ${t(STAGES[task.stage])}` : t(STAGES[task.stage]);
    row.setAttribute('aria-label', `Edit ${task.title}, ${status}, ${detail}`);
    const track = element('span', 'project-track');
    const bar = element('span', task.milestone ? 'project-diamond' : 'project-bar');
    bar.style.left = `${(offset(task.startDate) + (task.milestone ? 0.5 : 0)) * 100 / span}%`;
    if (!task.milestone) bar.style.width = `${(offset(task.dueDate) - offset(task.startDate) + 1) * 100 / span}%`;
    track.append(bar);
    row.append(label, track, element('span', 'project-status', t(STAGES[task.stage])));
    timeline.append(row);
  }
  return timeline;
}
