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
