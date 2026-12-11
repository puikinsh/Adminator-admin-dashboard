import '../../styles/2026/_task-editor.scss';
import { localDate } from './calendar-store.js';
import { saveTask, taskAssigneeName } from './task-store.js';
import { readWorkspace } from './workspace-store.js';

export function initTaskEditor(host, onSaved, onReturn = trigger => trigger?.focus({ preventScroll: true })) {
  const dialog = document.createElement('dialog');
  dialog.className = 'task-editor';
  dialog.setAttribute('aria-labelledby', 'task-editor-title');
  dialog.innerHTML = [
    '<form>',
    '<h2 id="task-editor-title">Add task</h2>',
    '<label>Title<input class="input" name="title" maxlength="160" required></label>',
    '<label>Assignee<select class="input" name="assignee"></select></label>',
    '<label>Due date<input class="input" type="date" name="due" required></label>',
    '<label class="task-editor-check"><input type="checkbox" name="completed">Completed</label>',
    '<p class="task-editor-error" role="alert"></p>',
    '<footer><button type="button" class="btn btn--ghost">Cancel</button>',
    '<button type="submit" class="btn btn--primary">Save task</button></footer>',
    '</form>',
  ].join('');
  host.append(dialog);
  const form = dialog.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const assignee = field('assignee');
  const title = field('title');
  const error = form.querySelector('[role="alert"]');
  let original;
  let trigger;

  function open(task, source, defaultDueDate) {
    if (dialog.open) return;
    original = task;
    trigger = source;
    const members = readWorkspace().members;
    assignee.replaceChildren(new Option('Unassigned', ''));
    for (const member of members.filter(item => item.status === 'active')) {
      assignee.add(new Option(member.name, member.id));
    }
    const selected = task?.assigneeId || '';
    if (selected && ![...assignee.options].some(option => option.value === selected)) {
      assignee.add(new Option(`${taskAssigneeName(selected, members)} (inactive)`, selected));
    }
    assignee.value = selected;
    title.value = task?.title || '';
    title.setCustomValidity('');
    field('due').value = task?.dueDate || defaultDueDate || localDate(new Date());
    field('completed').checked = task?.completed ?? false;
    dialog.querySelector('h2').textContent = task ? 'Edit task' : 'Add task';
    error.textContent = '';
    dialog.showModal();
    title.focus();
  }

  title.addEventListener('input', () => title.setCustomValidity(''));
  form.querySelector('[type="button"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => onReturn(trigger));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!dialog.open) return;
    title.setCustomValidity(title.value.trim() ? '' : 'Enter a task title.');
    if (!form.reportValidity()) return;
    let saved;
    try {
      saved = saveTask(original, {
        title: title.value,
        assigneeId: assignee.value,
        dueDate: field('due').value,
        completed: field('completed').checked,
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
