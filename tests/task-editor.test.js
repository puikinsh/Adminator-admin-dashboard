import { describe, expect, it, vi } from 'vitest';
import { initTaskEditor } from '../src/assets/scripts/2026/task-editor.js';
import { readTasks, saveTask } from '../src/assets/scripts/2026/task-store.js';
import { setMemberStatus } from '../src/assets/scripts/2026/workspace-store.js';

function setupEditor() {
  const trigger = document.createElement('button');
  document.body.append(trigger);
  const saved = vi.fn();
  const open = initTaskEditor(document.body, saved);
  const dialog = document.querySelector('.task-editor');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
  const form = dialog.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const submit = () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return { trigger, open, saved, dialog, field, submit };
}

describe('shared task editor', () => {
  it('creates a task and returns focus to the trigger', () => {
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    open(null, trigger, '2026-05-05');
    expect(document.activeElement).toBe(field('title'));
    expect(field('due').value).toBe('2026-05-05');
    expect(field('assignee').textContent).not.toContain('Yuki Tanaka');
    field('title').value = 'Review the mobile layout';
    field('assignee').value = 'USR-1042';
    submit();
    expect(saved).toHaveBeenCalledOnce();
    expect(readTasks()).toContainEqual(expect.objectContaining({ title: field('title').value, assigneeId: 'USR-1042' }));
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('persists completion with a suspended assignee and discards cancelled edits', () => {
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    const task = saveTask(null, { title: 'Pricing', assigneeId: 'USR-1041', dueDate: '2026-04-26', completed: false });
    setMemberStatus(task.assigneeId, 'suspended');
    open(task, trigger);
    expect(field('assignee').selectedOptions[0].textContent).toBe('Leo Reyes (inactive)');
    field('title').value = 'Ignored';
    dialog.querySelector('button[type="button"]').click();
    expect(saved).not.toHaveBeenCalled();
    open(task, trigger);
    expect(field('title').value).toBe(task.title);
    field('completed').checked = true;
    submit();
    expect(readTasks()).toContainEqual({ ...task, completed: true });
  });

  it('keeps unsaved input visible when validation or a stale write fails', () => {
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    const first = readTasks()[0];
    open(first, trigger);
    field('title').value = '   ';
    submit();
    expect(dialog.open).toBe(true);
    expect(field('title').validity.valid).toBe(false);
    field('title').value = 'Local change';
    field('title').dispatchEvent(new Event('input'));
    const other = saveTask(first, { ...first, title: 'Changed on calendar' });
    submit();
    expect(saved).not.toHaveBeenCalled();
    expect(dialog.querySelector('[role="alert"]').textContent).toMatch(/changed/);
    expect(field('title').value).toBe('Local change');
    expect(readTasks()).toContainEqual(other);
  });
});

describe('project task editor', () => {
  it('keeps an explicit start date visible for correction when the deadline moves earlier', () => {
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    open(null, trigger, '2026-12-20', { title: 'Release notes', projectId: 'project-mobile' });
    field('start').value = '2026-12-19';
    field('start').dispatchEvent(new Event('input'));
    field('due').value = '2026-12-18';
    field('due').dispatchEvent(new Event('change'));
    submit();
    expect(field('start').value).toBe('2026-12-19');
    expect(dialog.querySelector('[role="alert"]').textContent).toMatch(/start date/);
    expect(saved).not.toHaveBeenCalled();
  });

  it('turns a message into an assigned milestone and links back after reopening', () => {
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    const source = { kind: 'mail', threadId: 'pricing', messageId: 'request' };
    open(null, trigger, '2026-12-20', { title: 'Check pricing', source });
    expect(field('start').disabled).toBe(true);
    field('project').value = 'project-website';
    field('project').dispatchEvent(new Event('change'));
    expect(field('start').disabled).toBe(false);
    expect(field('completed').parentElement.hidden).toBe(true);
    field('stage').value = 'review';
    field('priority').value = 'high';
    field('assignee').value = 'USR-1042';
    field('milestone').click();
    expect(field('start').disabled).toBe(true);
    submit();
    const [task] = saved.mock.calls[0];
    expect(task).toMatchObject({
      source, title: 'Check pricing', projectId: 'project-website', stage: 'review', priority: 'high',
      assigneeId: 'USR-1042', startDate: '2026-12-20', dueDate: '2026-12-20', milestone: true,
    });
    open(task, trigger);
    expect([...dialog.querySelectorAll('a')].map(link => link.getAttribute('href'))).toEqual([
      'email.html?thread=pricing&message=request', `projects.html?project=project-website&task=${task.id}`,
    ]);
    field('cancel').click();
    open(null, trigger);
    expect(field('project').value).toBe('');
    expect(field('completed').parentElement.hidden).toBe(false);
    expect(dialog.querySelector('a')).toBeNull();
  });

  it('defaults to the selected column and member and requires confirmation before deleting', () => {
    document.body.dataset.active = 'projects';
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    open(null, trigger, '2026-12-22', { title: 'Release', projectId: 'project-mobile', stage: 'done',
      milestone: true, assigneeId: 'USR-1042' });
    submit();
    const [task] = saved.mock.calls[0];
    expect(task).toMatchObject({ projectId: 'project-mobile', stage: 'done', completed: true, milestone: true, assigneeId: 'USR-1042' });
    open(task, trigger);
    expect(dialog.querySelector('a').getAttribute('href')).toBe(`calendar.html?task=${task.id}`);
    field('remove').click();
    expect(document.activeElement).toBe(field('keep'));
    field('keep').click();
    expect(readTasks()).toContainEqual(task);
    field('remove').click();
    field('confirm').click();
    expect(saved).toHaveBeenLastCalledWith(null);
    expect(readTasks()).not.toContainEqual(task);
    expect(dialog.open).toBe(false);
  });
});

describe('moving tasks to the dashboard', () => {
  it('explains which project details are cleared and keeps completion, dates, notes and source', () => {
    document.body.dataset.active = 'projects';
    const { trigger, open, saved, dialog, field, submit } = setupEditor();
    const source = { kind: 'chat', threadId: 'sara', messageId: 'sample-1' };
    const task = saveTask(null, {
      title: 'Release notes', projectId: 'project-mobile', assigneeId: 'USR-1042', notes: 'Keep changelog link.',
      stage: 'done', milestone: true, source, dueDate: '2026-12-19', completed: true,
    });
    open(task, trigger);
    expect(dialog.querySelector('[role="status"]').textContent).toBe('');
    field('project').value = '';
    field('project').dispatchEvent(new Event('change'));
    expect(dialog.querySelector('[role="status"]').textContent).toMatch(/moves this task to the dashboard/i);
    submit();
    expect(saved).toHaveBeenLastCalledWith({
      id: task.id, title: task.title, assigneeId: task.assigneeId, notes: task.notes, dueDate: task.dueDate, completed: true, source,
    });
    open(null, trigger, undefined, { projectId: 'project-mobile' });
    expect(field('project').required).toBe(true);
    expect(dialog.querySelector('[role="status"]').textContent).toBe('');
  });
});
