import { describe, expect, it, vi } from 'vitest';
import { readTasks, saveTask, TASK_KEY, taskAssigneeName } from '../src/assets/scripts/2026/task-store.js';
import { setMemberStatus } from '../src/assets/scripts/2026/workspace-store.js';

const fields = { title: 'Review pricing', assigneeId: 'USR-1042', dueDate: '2026-04-25', completed: false };

describe('task storage', () => {
  it('creates a task, reschedules and completes it, and reloads the same record', async () => {
    const first = saveTask(null, { ...fields, title: '  Review pricing  ' });
    expect(first.id).toMatch(/^task-/);
    expect(first.title).toBe(fields.title);
    const revised = saveTask(first, { ...first, dueDate: '2026-05-01', completed: true });
    vi.resetModules();
    const store = await import('../src/assets/scripts/2026/task-store.js');
    expect(store.readTasks().filter(task => task.id === first.id)).toEqual([revised]);
  });

  it('prevents stale edits to the same task while allowing independent updates', () => {
    const [a, b] = readTasks();
    const changed = saveTask(a, { ...a, title: 'Updated elsewhere' });
    saveTask(b, { ...b, completed: true });
    expect(() => saveTask(a, { ...a, completed: true })).toThrow(/changed/);
    expect(readTasks()).toContainEqual(changed);
  });

  it('retains a suspended assignee on existing tasks and requires active members for new assignments', () => {
    const first = saveTask(null, fields);
    setMemberStatus(first.assigneeId, 'suspended');
    expect(taskAssigneeName(first.assigneeId)).toBe('Sara Kim');
    expect(saveTask(first, { ...first, completed: true }).assigneeId).toBe(first.assigneeId);
    expect(() => saveTask(null, fields)).toThrow(/active workspace member/);
    expect(taskAssigneeName('')).toBe('Unassigned');
    expect(taskAssigneeName('USR-999999')).toBe('Former member');
  });

  it('validates title, member, dates and status before persisting a task', () => {
    for (const change of [{ title: ' ' }, { title: 'a'.repeat(161) }, { dueDate: '2026-02-29' },
      { dueDate: '' }, { assigneeId: 'USR-0' }, { completed: 'false' }]) {
      expect(() => saveTask(null, { ...fields, ...change })).toThrow();
    }
    expect(localStorage.length).toBe(0);
  });

  it('reads seeds and unrelated tasks even if another record is corrupt or storage fails', () => {
    const first = saveTask(null, fields);
    const sample = readTasks()[0];
    localStorage.setItem(TASK_KEY + sample.id, '{damaged');
    localStorage.setItem(`${TASK_KEY  }task-invalid`, 'null');
    expect(readTasks()).toContainEqual(sample);
    expect(readTasks()).toContainEqual(first);
    const storage = window.localStorage;
    const owner = Object.hasOwn(storage, 'setItem') ? storage : Object.getPrototypeOf(storage);
    vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    expect(() => saveTask(first, { ...first, completed: true })).toThrow(/Unable to save/);
    expect(readTasks()).toContainEqual(first);
  });
});
