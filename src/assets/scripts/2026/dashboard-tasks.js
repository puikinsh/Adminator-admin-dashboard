import { t } from './i18n.js';
import { getLocale } from './locale-format.mjs';
import '../../styles/2026/_dashboard-tasks.scss';
import { PROJECT_KEY, readProjects } from './project-records.js';
import { TASK_KEY, readTasks, saveTask, taskAssigneeName } from './task-store.js';
import { initTaskEditor } from './task-editor.js';
import { readWorkspace, subscribeWorkspace } from './workspace-store.js';

const dateFormat = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', year: 'numeric' });

function taskRow(task, members) {
  const row = document.createElement('li');
  row.className = 'todo-item';
  row.classList.toggle('is-done', task.completed);
  row.dataset.taskId = task.id;

  const hitArea = document.createElement('label');
  hitArea.className = 'dashboard-task-check';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'todo-check';
  check.dataset.taskControl = 'complete';
  check.setAttribute('aria-label', t('Completed: {title}', { title: task.title }));
  check.checked = task.completed;
  hitArea.append(check);

  const body = document.createElement('div');
  body.className = 'dashboard-task-body';
  const title = document.createElement('button');
  title.type = 'button';
  title.className = 'todo-text';
  title.dataset.taskControl = 'edit';
  title.id = `title-${task.id}`;
  title.textContent = task.title;
  title.setAttribute('aria-label', t('Edit {title}', { title: task.title }));
  const member = document.createElement('span');
  member.className = 'dashboard-task-member';
  member.textContent = task.assigneeId ? taskAssigneeName(task.assigneeId, members) : t('Unassigned');
  body.append(title, member);

  const calendar = document.createElement('a');
  calendar.className = 'dashboard-task-date';
  calendar.dataset.taskControl = 'calendar';
  calendar.href = `calendar.html?${new URLSearchParams({ task: task.id })}`;
  calendar.setAttribute('aria-label', t('View in calendar'));
  calendar.title = t('View in calendar');
  // This icon is static. Task titles, member names, and dates are set as text.
  calendar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/></svg>';
  const date = document.createElement('time');
  date.id = `due-${task.id}`;
  date.dateTime = task.dueDate;
  date.textContent = dateFormat.format(new Date(`${task.dueDate}T12:00`));
  calendar.setAttribute('aria-describedby', `${title.id} ${date.id}`);
  calendar.append(date);
  row.append(hitArea, body, calendar);
  return row;
}

export function initDashboardTasks() {
  const card = document.querySelector('[data-dashboard-tasks]');
  if (!card || card.dataset.ready) return;
  const list = card.querySelector('[data-task-list]');
  const add = card.querySelector('[data-task-add]');
  const status = card.querySelector('[data-task-notice]');
  const summary = card.querySelector('[data-task-summary]');
  const scope = card.querySelector('[data-task-project]');
  const board = card.querySelector('[data-task-board]');
  let projectId = history.state?.dashboardProject || '';
  let tasks = [];

  function restoreFocus(trigger) {
    if (!trigger) return;
    if (trigger.isConnected) {
      trigger.focus({ preventScroll: true });
      return;
    }
    const id = trigger.closest('[data-task-id]')?.dataset.taskId;
    const row = [...list.children].find(item => item.dataset.taskId === id);
    const control = row?.querySelector(`[data-task-control="${trigger.dataset.taskControl}"]`);
    (control || add).focus({ preventScroll: true });
  }

  function render() {
    const focused = list.contains(document.activeElement) ? document.activeElement : null;
    scope.replaceChildren(new Option(t('Personal tasks'), ''));
    for (const item of readProjects()) scope.add(new Option(item.name, item.id));
    scope.value = projectId;
    if (scope.selectedIndex < 0) scope.selectedIndex = 0;
    projectId = scope.value;
    board.textContent = t(projectId ? 'Open board' : 'Projects');
    board.href = projectId ? `projects.html?project=${projectId}` : 'projects.html';
    if (projectId !== (history.state?.dashboardProject || '')) {
      history.replaceState({ ...history.state, dashboardProject: projectId }, '');
    }
    tasks = readTasks().filter(task => (task.projectId || '') === projectId).sort((a, b) => Number(a.completed) - Number(b.completed) ||
      a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title, getLocale()) || a.id.localeCompare(b.id));
    const members = readWorkspace().members;
    list.replaceChildren(...tasks.map(task => taskRow(task, members)));
    const done = tasks.filter(task => task.completed).length;
    summary.textContent = t('{open} open · {done} completed', {
      open: (tasks.length - done).toLocaleString(getLocale()), done: done.toLocaleString(getLocale()),
    });
    restoreFocus(focused);
  }

  function returnToTask() {
    const id = history.state?.dashboardTaskReturn;
    if (!id) return;
    const state = { ...history.state };
    delete state.dashboardTaskReturn;
    history.replaceState(state, '');
    const row = [...list.children].find(item => item.dataset.taskId === id);
    (row?.querySelector('[data-task-control="calendar"]') || add).focus();
  }

  const open = initTaskEditor(card, task => {
    if (task) projectId = task.projectId || '';
    render();
    status.textContent = task ? t('Saved “{title}”.', { title: task.title }) : t('Task deleted.');
  }, restoreFocus);
  const controller = new AbortController();
  const options = { signal: controller.signal };
  scope.addEventListener('change', () => {
    projectId = scope.value;
    status.textContent = '';
    render();
  }, options);
  add.addEventListener('click', () => open(null, add, undefined, { projectId }), options);

  list.addEventListener('click', event => {
    const link = event.target.closest('[data-task-control="calendar"]');
    if (link && !event.defaultPrevented && event.button === 0 &&
        !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      history.replaceState({ ...history.state, dashboardTaskReturn: link.closest('li').dataset.taskId }, '');
    }
    const button = event.target.closest('[data-task-control="edit"]');
    if (!button) return;
    const task = tasks.find(item => item.id === button.closest('li').dataset.taskId);
    if (task) open(task, button);
  }, options);

  list.addEventListener('change', event => {
    const check = event.target;
    if (check.dataset.taskControl !== 'complete') return;
    const task = tasks.find(item => item.id === check.closest('li').dataset.taskId);
    if (!task) return;
    try {
      saveTask(task, { ...task, completed: check.checked });
      status.textContent = check.checked ? t('Completed “{title}”.', { title: task.title }) : t('Reopened “{title}”.', { title: task.title });
    } catch (error) {
      status.textContent = error.message;
    }
    render();
  }, options);

  const unsubscribe = subscribeWorkspace(render);
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(TASK_KEY) || event.key?.startsWith(PROJECT_KEY)) render();
    // subscribeWorkspace also refreshes this list when storage is cleared.
  }, options);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    render();
    returnToTask();
  }, options);
  render();
  add.disabled = false;
  returnToTask();
  card.dataset.ready = 'true';
  return () => {
    controller.abort();
    unsubscribe();
    card.querySelector('.task-editor')?.remove();
    add.disabled = true;
    delete card.dataset.ready;
  };
}
