import { localize, t } from './i18n.js';
import '../../styles/2026/_task-editor.scss';
import { localDate } from './calendar-store.js';
import { sourceHref } from './message-source.js';
import { readProjects, STAGES } from './project-records.js';
import { deleteTask, saveTask, taskAssigneeName } from './task-store.js';
import { readWorkspace } from './workspace-store.js';

export function initTaskEditor(host, onSaved, onReturn = trigger => trigger?.focus({ preventScroll: true })) {
  const dialog = document.createElement('dialog');
  dialog.className = 'task-editor';
  dialog.setAttribute('aria-labelledby', 'task-editor-title');
  dialog.innerHTML = `
    <form>
      <h2 id="task-editor-title">Add task</h2>
      <div class="task-editor-fields">
        <div class="task-editor-links"></div>
        <label>Title<input class="input" name="title" maxlength="160" required autocomplete="off"></label>
        <div class="task-editor-pair task-editor-assignment">
          <label>Project<select class="input" name="project" aria-describedby="task-move-hint"></select></label>
          <label>Assignee<select class="input" name="assignee"></select></label>
        </div>
        <p id="task-move-hint" role="status"></p>
        <div class="task-editor-pair" data-project-only>
          <label>Status<select class="input" name="stage"></select></label>
          <label>Priority<select class="input" name="priority">
            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
          </select></label>
        </div>
        <div class="task-editor-pair task-editor-dates">
          <label>Start date<input class="input" type="date" name="start" required></label>
          <label>Due date<input class="input" type="date" name="due" required></label>
          <label class="task-editor-check"><input type="checkbox" name="completed">Completed</label>
        </div>
        <label class="task-editor-check" data-project-only><input type="checkbox" name="milestone">Milestone</label>
        <label>Notes<textarea class="input" name="notes" rows="2" maxlength="2000" placeholder="Add details (optional)"></textarea></label>
      </div>
      <p class="task-editor-error" role="alert"></p>
      <footer>
        <button type="button" class="btn btn--ghost" name="cancel">Cancel</button>
        <button type="submit" class="btn btn--primary">Save task</button>
        <button type="button" class="btn btn--ghost task-editor-delete" name="remove">Delete task</button>
      </footer>
      <div class="task-editor-confirm" hidden>
        <p></p>
        <button type="button" class="btn btn--ghost" name="keep">Keep task</button>
        <button type="button" class="btn btn--primary" name="confirm">Confirm delete</button>
      </div>
    </form>`;
  localize(dialog);
  host.append(dialog);
  const form = dialog.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const assignee = field('assignee');
  const project = field('project');
  const title = field('title');
  const due = field('due');
  const start = field('start');
  const stage = field('stage');
  const milestone = field('milestone');
  const completed = field('completed');
  const links = form.querySelector('.task-editor-links');
  const moveHint = form.querySelector('#task-move-hint');
  const error = form.querySelector('[role="alert"]');
  const confirm = form.querySelector('.task-editor-confirm');
  const onProjects = document.body.dataset.active === 'projects';
  let original;
  let trigger;
  let messageSource;
  let suggestedStart;

  for (const [value, label] of Object.entries(STAGES)) stage.add(new Option(t(label), value));

  function addLink(text, href) {
    const link = document.createElement('a');
    link.textContent = text;
    link.href = href;
    links.append(link);
  }

  function showProjectFields() {
    for (const item of form.querySelectorAll('[data-project-only]')) item.hidden = !project.value;
    moveHint.textContent = original?.projectId && !project.value
      ? 'Saving moves this task to the dashboard and clears its project status, priority, start date and milestone.'
      : '';
    completed.parentElement.hidden = Boolean(project.value);
    start.disabled = !project.value || milestone.checked;
    start.parentElement.hidden = start.disabled;
  }

  function confirming(active) {
    confirm.hidden = !active;
    form.querySelector('.task-editor-fields').hidden = active;
    form.querySelector('footer').hidden = active;
    dialog.querySelector('h2').textContent = t(active ? 'Delete task?' : original ? 'Edit task' : 'Add task');
    error.textContent = '';
  }

  function open(task, source, defaultDueDate, defaults = {}) {
    if (dialog.open) return;
    original = task;
    trigger = source;
    const data = task || defaults;
    messageSource = data.source;
    links.replaceChildren();
    if (task?.source) addLink(task.source.kind === 'mail' ? 'View original email' : 'View original chat', sourceHref(task.source));
    if (task && onProjects) addLink('View in calendar', `calendar.html?task=${task.id}`);
    if (task?.projectId && !onProjects) addLink('View in projects', `projects.html?project=${task.projectId}&task=${task.id}`);

    const members = readWorkspace().members;
    assignee.replaceChildren(new Option(t('Unassigned'), ''));
    for (const member of members.filter(item => item.status === 'active')) {
      assignee.add(new Option(member.name, member.id));
    }
    const selected = data.assigneeId || '';
    if (selected && ![...assignee.options].some(option => option.value === selected)) {
      assignee.add(new Option(`${taskAssigneeName(selected, members)} (inactive)`, selected));
    }
    assignee.value = selected;
    project.replaceChildren();
    project.required = onProjects && !task;
    if (!project.required) project.add(new Option(t('No project'), ''));
    for (const item of readProjects()) project.add(new Option(item.name, item.id));
    if (data.projectId) project.value = data.projectId;
    title.value = data.title || '';
    title.setCustomValidity('');
    field('notes').value = data.notes || '';
    const today = localDate(new Date());
    due.value = data.dueDate || defaultDueDate || today;
    start.value = data.startDate || (due.value < today ? due.value : today);
    suggestedStart = !data.startDate || data.milestone;
    stage.value = data.stage || (data.completed ? 'done' : 'todo');
    completed.checked = stage.value === 'done';
    field('priority').value = data.priority || 'medium';
    milestone.checked = data.milestone ?? false;
    field('remove').hidden = !task;
    confirming(false);
    showProjectFields();
    dialog.showModal();
    title.focus();
  }

  title.addEventListener('input', () => title.setCustomValidity(''));
  project.addEventListener('change', showProjectFields);
  milestone.addEventListener('change', showProjectFields);
  stage.addEventListener('change', () => { completed.checked = stage.value === 'done'; });
  completed.addEventListener('change', () => { stage.value = completed.checked ? 'done' : 'todo'; });
  start.addEventListener('input', () => { suggestedStart = false; });
  due.addEventListener('change', () => {
    if (suggestedStart && due.value && due.value < start.value) start.value = due.value;
  });
  field('cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => onReturn(trigger));
  field('remove').addEventListener('click', () => {
    if (!original) return;
    confirm.querySelector('p').textContent = `“${original.title}” will be removed from ${original.projectId ? 'the project' : 'personal tasks'} and Calendar.`;
    confirming(true);
    field('keep').focus();
  });
  field('keep').addEventListener('click', () => {
    confirming(false);
    field('remove').focus();
  });
  field('confirm').addEventListener('click', () => {
    if (!dialog.open || confirm.hidden || !original) return;
    try {
      deleteTask(original);
    } catch (reason) {
      error.textContent = reason.message;
      return;
    }
    dialog.close();
    onSaved(null);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!dialog.open || !confirm.hidden) return;
    title.setCustomValidity(title.value.trim() ? '' : 'Enter a task title.');
    if (!form.reportValidity()) return;
    let saved;
    try {
      saved = saveTask(original, {
        title: title.value,
        assigneeId: assignee.value,
        projectId: project.value,
        stage: stage.value,
        startDate: start.value,
        dueDate: due.value,
        completed: project.value ? stage.value === 'done' : completed.checked,
        priority: field('priority').value,
        milestone: milestone.checked,
        notes: field('notes').value,
        source: messageSource,
      });
    } catch (reason) {
      error.textContent = reason.message;
      return;
    }
    dialog.close();
    onSaved(saved);
  });
  return open;
}
