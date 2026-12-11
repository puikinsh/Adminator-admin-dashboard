import { localDate, readEvents, shiftDay, writeEvent } from './calendar-store.js';
import { readTasks, saveTask, taskAssigneeName } from './task-store.js';
import { readWorkspace } from './workspace-store.js';

export function readSchedule() {
  const members = readWorkspace().members;
  const deadlines = readTasks().map(task => ({
    // Namespace task IDs in the combined calendar, even when a stored event has the same ID.
    id: `task:${task.id}`, title: task.title, allDay: true,
    start: task.dueDate, end: shiftDay(task.dueDate, 1),
    category: 'tasks', task, assignee: taskAssigneeName(task.assigneeId, members),
  }));
  return [...readEvents(), ...deadlines].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}

export function calendarEntry(entry) {
  if (!entry.task) return { ...entry, className: `fc-cat-${entry.category}` };
  const { task } = entry;
  return { ...entry, title: (task.completed ? '✓ ' : '☐ ') + task.title,
    className: 'fc-cat-tasks', durationEditable: false };
}

export function moveCalendarEntry(original, info) {
  const { event } = info;
  if (!original || !event.start || !event.end) throw new Error('Reopen the item to change its date.');
  if (original.task) {
    const previous = info.oldEvent.extendedProps.task;
    saveTask(previous, { ...previous, dueDate: localDate(event.start) });
    return 'Task rescheduled.';
  }
  writeEvent(original, { ...original, allDay: event.allDay,
    start: localDate(event.start, !event.allDay), end: localDate(event.end, !event.allDay) });
  return 'Event moved.';
}
