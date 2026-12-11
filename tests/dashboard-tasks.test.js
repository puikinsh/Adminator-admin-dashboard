import { afterEach, describe, expect, it } from 'vitest';
import dashboard from '../src/index.html?raw';
import { initDashboardTasks } from '../src/assets/scripts/2026/dashboard-tasks.js';
import { readTasks, saveTask } from '../src/assets/scripts/2026/task-store.js';

let dispose;
const list = () => document.querySelector('[data-task-list]');
const findRow = id => [...list().children].find(row => row.dataset.taskId === id);
const control = (id, name) => findRow(id).querySelector(`[data-task-control="${name}"]`);

function mount() {
  dispose?.();
  const page = new DOMParser().parseFromString(dashboard, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-dashboard-tasks]'));
  dispose = initDashboardTasks();
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
  return dialog.querySelector('form');
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('dashboard tasks', () => {
  it('creates an assigned task and exposes a stable Calendar link and civil date', () => {
    const form = mount();
    document.querySelector('[data-task-add]').click();
    form.elements.title.value = 'Review <mobile> layout';
    form.elements.assignee.value = 'USR-1042';
    form.elements.due.value = '2027-01-02';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const task = readTasks().find(item => item.title === 'Review <mobile> layout');
    expect(task).toBeTruthy();
    expect(findRow(task.id).textContent).toContain('Sara Kim');
    expect(findRow(task.id).querySelector('time').dateTime).toBe('2027-01-02');
    expect(control(task.id, 'calendar').getAttribute('href')).toBe(`calendar.html?task=${task.id}`);
    expect(control(task.id, 'edit').textContent).toBe(task.title);
    mount();
    expect(control(task.id, 'edit').textContent).toBe(task.title);
  });

  it('persists checkbox changes, keeps keyboard focus, and reopens a completed task', () => {
    mount();
    const id = readTasks().find(item => !item.completed).id;
    const checkbox = control(id, 'complete');
    checkbox.focus();
    checkbox.click();
    expect(findRow(id).classList.contains('is-done')).toBe(true);
    expect(document.activeElement).toBe(control(id, 'complete'));
    mount();
    expect(control(id, 'complete').checked).toBe(true);
    control(id, 'complete').click();
    expect(readTasks().find(item => item.id === id).completed).toBe(false);
  });

  it('orders open tasks by due date and then title, followed by completed tasks', () => {
    const shared = { assigneeId: '', dueDate: '2026-03-15', completed: false };
    const later = saveTask(null, { ...shared, title: 'Triage tickets', dueDate: '2026-03-16' });
    const first = saveTask(null, { ...shared, title: 'Confirm changes' });
    const second = saveTask(null, { ...shared, title: 'Prepare notes' });
    mount();
    const ids = () => [...list().children].map(row => row.dataset.taskId);
    expect(ids().slice(0, 3)).toEqual([first.id, second.id, later.id]);
    control(first.id, 'complete').focus();
    control(first.id, 'complete').click();
    expect(ids().slice(0, 2)).toEqual([second.id, later.id]);
    const completedStart = readTasks().filter(task => !task.completed).length;
    expect(ids()[completedStart]).toBe(first.id);
    expect(document.activeElement).toBe(control(first.id, 'complete'));
  });

  it('shows a rescheduled date and updated completion when returning from Calendar', () => {
    mount();
    const task = readTasks()[0];
    // Keep this test in one document while exercising the outgoing anchor click.
    document.addEventListener('click', event => event.preventDefault(), { once: true });
    control(task.id, 'calendar').click();
    expect(history.state.dashboardTaskReturn).toBe(task.id);
    saveTask(task, { ...task, dueDate: '2027-10-12', completed: true });
    const restore = new Event('pageshow');
    Object.defineProperty(restore, 'persisted', { value: true });
    window.dispatchEvent(restore);
    expect(findRow(task.id).querySelector('time').dateTime).toBe('2027-10-12');
    expect(document.activeElement).toBe(control(task.id, 'calendar'));
    expect(history.state.dashboardTaskReturn).toBeUndefined();
    expect(control(task.id, 'complete').checked).toBe(true);
  });

  it('keeps a concurrently edited task when a stale checkbox is toggled', () => {
    mount();
    const task = readTasks().find(item => !item.completed);
    saveTask(task, { ...task, title: 'Revised title' });
    control(task.id, 'complete').click();
    expect(document.querySelector('[data-task-notice]').textContent).toMatch(/changed/i);
    expect(control(task.id, 'edit').textContent).toBe('Revised title');
    expect(control(task.id, 'complete').checked).toBe(false);
  });
});
