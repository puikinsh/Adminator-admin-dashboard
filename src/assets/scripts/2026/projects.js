import { getLocale } from './locale-format.mjs';
import { localize, t } from './i18n.js';
import '../../styles/2026/_projects.scss';
import { deleteProject, isSampleProject, PROJECT_KEY, readProjects, saveProject, STAGES } from './project-store.js';
import { readTasks, saveTask, TASK_KEY, taskAssigneeName } from './task-store.js';
import { readWorkspace, subscribeWorkspace } from './workspace-store.js';
import { initTaskEditor } from './task-editor.js';
import { dateLabel, projectBoard, projectTimeline } from './project-views.js';
import { localDate } from './calendar-store.js';

function setupProjectEditor(root, onSave) {
  const dialog = root.querySelector('.project-editor');
  const form = dialog.querySelector('form');
  const input = form.elements.namedItem('name');
  const error = form.querySelector('[role="alert"]');
  const remove = form.querySelector('[data-project-remove]');
  const confirm = form.querySelector('[data-project-confirm]');
  const keep = form.querySelector('[data-project-keep]');
  let original;
  function confirming(active) {
    error.textContent = '';
    confirm.hidden = !active;
    form.querySelector('label').hidden = active;
    form.querySelector('footer').hidden = active;
    dialog.querySelector('h2').textContent = t(active ? 'Delete project?' : original ? 'Edit project' : 'New project');
  }
  remove.addEventListener('click', () => {
    if (readTasks().some(task => task.projectId === original.id)) {
      error.textContent = 'Move or delete all tasks before deleting this project.';
      return;
    }
    confirm.querySelector('p').textContent = `Remove “${original.name}” from this browser?`;
    confirming(true);
    keep.focus();
  });
  keep.addEventListener('click', () => {
    confirming(false);
    remove.focus();
  });
  form.querySelector('[data-project-delete]').addEventListener('click', () => {
    if (!dialog.open || confirm.hidden) return;
    try {
      deleteProject(original);
    } catch (reason) {
      error.textContent = reason.message;
      return;
    }
    dialog.close();
    onSave(null);
  });
  dialog.querySelector('[data-project-cancel]').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!confirm.hidden) return;
    let saved;
    try {
      saved = saveProject(original, { name: input.value });
    } catch (reason) {
      error.textContent = reason.message;
      return;
    }
    dialog.close();
    onSave(saved);
  });
  return project => {
    original = project;
    remove.hidden = !project || isSampleProject(project.id);
    confirming(false);
    form.querySelector('[type="submit"]').textContent = t(project ? 'Save changes' : 'Create project');
    input.value = project?.name || '';
    error.textContent = '';
    dialog.showModal();
    input.select();
  };
}

function setupDrag(board, move) {
  let dragged;
  function clearTarget() {
    board.querySelector('.is-target')?.classList.remove('is-target');
  }
  function finish() {
    clearTarget();
    dragged?.classList.remove('is-dragging');
    dragged = null;
  }
  board.addEventListener('dragstart', event => {
    const card = event.target.closest('.project-card');
    if (!card || event.target !== card) return;
    dragged = card;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.taskId);
    card.classList.add('is-dragging');
  });
  board.addEventListener('dragover', event => {
    if (!dragged) return;
    const column = event.target.closest('.project-column');
    if (column?.classList.contains('is-target')) {
      event.preventDefault();
      return;
    }
    clearTarget();
    if (!column || column.contains(dragged)) return;
    event.preventDefault();
    column.classList.add('is-target');
  });
  board.addEventListener('dragleave', event => {
    if (!board.contains(event.relatedTarget)) clearTarget();
  });
  board.addEventListener('dragend', finish);
  board.addEventListener('drop', event => {
    if (!dragged) return;
    event.preventDefault();
    const card = dragged;
    const column = event.target.closest('.project-column');
    finish();
    if (column && !column.contains(card)) move(card.dataset.taskId, column.dataset.stage);
  });
}

export function initProjects() {
  const root = document.querySelector('[data-projects-page]');
  if (!root || root.dataset.ready) return;
  const find = name => root.querySelector(`[data-project-${name}]`);
  const picker = find('picker');
  const results = find('results');
  const add = find('add');
  const notice = find('notice');
  const milestones = find('milestones');
  const search = find('search');
  const assignee = find('assignee');
  const next = find('next');
  const params = new URLSearchParams(location.search);
  let projectId = params.get('project');
  let view = params.get('view') === 'timeline' ? 'timeline' : 'board';
  let project;
  let tasks = [];
  let members = [];
  let milestoneOnly = false;
  let editing = params.get('task');

  function updateUrl() {
    const url = new URL(location.href);
    url.searchParams.set('project', projectId);
    if (view === 'timeline') url.searchParams.set('view', view);
    else url.searchParams.delete('view');
    if (editing) url.searchParams.set('task', editing);
    else url.searchParams.delete('task');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  function matches(task) {
    if (milestoneOnly && !task.milestone) return false;
    if (assignee.value && assignee.value !== (task.assigneeId || 'unassigned')) return false;
    const query = search.value.toLowerCase().trim();
    if (!query) return true;
    return [task.title, task.notes, taskAssigneeName(task.assigneeId, members), task.priority, t(task.priority), STAGES[task.stage], t(STAGES[task.stage])]
      .some(value => value?.toLowerCase().includes(query));
  }

  function clearFilters() {
    milestoneOnly = false;
    search.value = '';
    assignee.value = '';
  }

  function render() {
    const visible = tasks.filter(matches).map(task => ({ ...task, person: taskAssigneeName(task.assigneeId, members) }));
    milestones.setAttribute('aria-pressed', String(milestoneOnly));
    for (const button of root.querySelectorAll('[data-project-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.projectView === view));
    }
    if (!visible.length) {
      const empty = document.createElement('section');
      empty.className = 'card project-empty';
      empty.innerHTML = tasks.length
        ? '<h2>No matching tasks</h2><button class="btn btn--ghost" data-clear>Clear filters</button>'
        : '<h2>No tasks yet</h2><button class="btn btn--primary" data-add="todo">Add your first task</button>';
      localize(empty);
      results.replaceChildren(empty);
    } else {
      results.replaceChildren(view === 'board' ? projectBoard(visible) : projectTimeline(visible));
    }
    updateUrl();
  }

  function refresh() {
    const projects = readProjects();
    project = projects.find(item => item.id === projectId) || projects[0];
    projectId = project.id;
    picker.replaceChildren(...projects.map(item => new Option(item.name, item.id)));
    picker.value = projectId;
    find('name').textContent = project.name;
    members = readWorkspace().members;
    tasks = readTasks().filter(task => task.projectId === projectId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
    const users = new Set(tasks.map(task => task.assigneeId).filter(Boolean));
    const selected = assignee.value;
    const options = [...users].map(id => new Option(taskAssigneeName(id, members), id));
    options.sort((a, b) => a.text.localeCompare(b.text));
    assignee.replaceChildren(new Option(t('All assignees'), ''), new Option(t('Unassigned'), 'unassigned'), ...options);
    if (users.has(selected) || selected === 'unassigned') assignee.value = selected;
    const done = tasks.filter(task => task.completed).length;
    find('count').textContent = t(tasks.length === 1 ? '{done} of {total} task done' : '{done} of {total} tasks done', {
      done: done.toLocaleString(getLocale()), total: tasks.length.toLocaleString(getLocale()),
    });
    find('progress').max = tasks.length || 1;
    find('progress').value = done;
    const upcoming = tasks.find(task => task.milestone && !task.completed);
    next.hidden = !upcoming;
    if (upcoming) {
      next.dataset.edit = upcoming.id;
      next.title = `Next milestone · ${upcoming.title} · ${dateLabel(upcoming.dueDate, true)}`;
      next.querySelector('span').textContent = `${upcoming.title} · ${dateLabel(upcoming.dueDate)}`;
    }
    const first = tasks.find(task => !task.completed) || tasks[0];
    const date = first?.dueDate || localDate(new Date());
    find('calendar').href = `calendar.html?${new URLSearchParams({ project: projectId, date })}`;
    render();
  }

  function chooseProject(id) {
    clearFilters();
    projectId = id;
    notice.textContent = '';
    refresh();
  }

  function move(id, stage) {
    const task = tasks.find(item => item.id === id);
    if (!task || task.stage === stage) return;
    if (search.value && !matches({ ...task, stage })) search.value = '';
    try {
      saveTask(task, { ...task, stage });
      notice.textContent = t('Moved “{title}” to {stage}.', { title: task.title, stage: t(STAGES[stage]) });
    } catch (error) {
      notice.textContent = error.message;
    }
    refresh();
    results.querySelector(`[data-move="${id}"]`)?.focus();
  }

  const editProject = setupProjectEditor(root, saved => {
    chooseProject(saved?.id);
    if (!saved) notice.textContent = t('Project deleted.');
    add.focus();
  });
  const editTask = initTaskEditor(root, saved => {
    if (saved?.projectId && saved.projectId !== projectId) chooseProject(saved.projectId);
    else {
      if (saved && !matches(saved)) clearFilters();
      refresh();
    }
    notice.textContent = !saved ? t('Task deleted.') :
      saved.projectId ? t('Saved “{title}”.', { title: saved.title }) : 'Moved to personal tasks on the Dashboard.';
  }, trigger => {
    const id = editing;
    editing = null;
    updateUrl();
    const button = trigger?.isConnected && !trigger.hidden ? trigger : results.querySelector(`[data-edit="${id}"]`);
    (button || add).focus({ preventScroll: Boolean(trigger) });
  });

  function openTask(id, trigger) {
    const task = tasks.find(item => item.id === id);
    if (!task) {
      editing = null;
      updateUrl();
      notice.textContent = 'This task is no longer in this project.';
      return;
    }
    editing = task.id;
    updateUrl();
    editTask(task, trigger);
  }

  picker.addEventListener('change', () => chooseProject(picker.value));
  find('new').addEventListener('click', () => editProject(null));
  find('rename').addEventListener('click', () => editProject(project));
  search.addEventListener('input', render);
  assignee.addEventListener('change', render);
  milestones.addEventListener('click', () => {
    milestoneOnly = !milestoneOnly;
    render();
  });
  root.addEventListener('click', event => {
    const trigger = event.target.closest('button');
    if (!trigger || trigger.closest('dialog')) return;
    if (trigger.dataset.projectView) {
      view = trigger.dataset.projectView;
      render();
    } else if (trigger === add || trigger.dataset.add) {
      const defaults = { projectId, stage: trigger.dataset.add || 'todo', milestone: milestoneOnly };
      if (members.some(person => person.id === assignee.value && person.status === 'active')) {
        defaults.assigneeId = assignee.value;
      }
      editTask(null, trigger, undefined, defaults);
    } else if (trigger.dataset.edit) openTask(trigger.dataset.edit, trigger);
    else if (trigger.hasAttribute('data-clear')) {
      clearFilters();
      render();
      search.focus();
    }
  });
  results.addEventListener('change', event => {
    if (event.target.dataset.move) move(event.target.dataset.move, event.target.value);
  });
  setupDrag(results, move);

  const unsubscribe = subscribeWorkspace(refresh);
  const controller = new AbortController();
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(PROJECT_KEY) || event.key?.startsWith(TASK_KEY)) refresh();
  }, { signal: controller.signal });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refresh();
  }, { signal: controller.signal });

  if (editing) projectId = readTasks().find(task => task.id === editing)?.projectId || projectId;
  refresh();
  if (editing) openTask(editing, null);
  root.dataset.ready = 'true';
  return () => {
    controller.abort();
    unsubscribe();
  };
}
