import { describe, expect, it } from 'vitest';
import { calendarEntry, moveCalendarEntry, readSchedule } from '../src/assets/scripts/2026/calendar-schedule.js';
import { CALENDAR_KEY, readEvents, writeEvent } from '../src/assets/scripts/2026/calendar-store.js';
import { readTasks, saveTask } from '../src/assets/scripts/2026/task-store.js';

describe('calendar tasks', () => {
  function drag(task, day) {
    return {
      oldEvent: { extendedProps: { task } },
      event: { start: new Date(`${day  }T09:30`), end: new Date(`${day  }T10:30`), allDay: false },
    };
  }

  it('displays a deadline as a single all-day item with an independent calendar ID', () => {
    const task = readTasks().find(item => item.completed);
    const event = { id: task.id, title: task.title, start: `${task.dueDate  }T09:00`,
      end: `${task.dueDate  }T09:30`, allDay: false, category: 'work' };
    writeEvent(null, event);
    const matches = readSchedule().filter(item => item.title === task.title);
    expect(matches).toHaveLength(2);
    const deadline = matches.find(item => item.task);
    expect(calendarEntry(deadline)).toMatchObject({
      start: task.dueDate, end: '2026-04-25', allDay: true,
      title: `✓ ${task.title}`, durationEditable: false,
    });
    expect(deadline.id).not.toBe(event.id);
    expect(matches.find(item => !item.task)).toMatchObject(event);
  });

  it('reschedules just the task date, even after dropping in a timed view', () => {
    const [deadline] = readSchedule().filter(item => item.task);
    const before = readEvents();
    moveCalendarEntry(deadline, drag(deadline.task, '2026-05-10'));
    expect(readTasks().find(item => item.id === deadline.task.id)).toEqual({ ...deadline.task, dueDate: '2026-05-10' });
    expect(readEvents()).toEqual(before);
    expect(localStorage.getItem(CALENDAR_KEY + deadline.id)).toBeNull();
  });

  it('shifts the whole project range across a year boundary and preserves single-day milestones', () => {
    const schedule = readSchedule();
    const card = schedule.find(entry => entry.task?.id === 'task-navigation');
    moveCalendarEntry(card, drag(card.task, '2027-01-03'));
    expect(readTasks().find(task => task.id === card.task.id)).toMatchObject({
      startDate: '2026-12-30', dueDate: '2027-01-03', stage: 'todo', assigneeId: 'USR-1042',
    });
    const checkpoint = schedule.find(entry => entry.task?.milestone);
    moveCalendarEntry(checkpoint, drag(checkpoint.task, '2026-11-28'));
    expect(readTasks().find(task => task.id === checkpoint.task.id))
      .toMatchObject({ startDate: '2026-11-28', dueDate: '2026-11-28', milestone: true });
  });

  it('refuses a stale drag when the dashboard changed the task mid-gesture', () => {
    const [previous] = readTasks();
    const latest = saveTask(previous, { ...previous, completed: !previous.completed });
    const updatedEntry = readSchedule().find(item => item.task?.id === latest.id);
    expect(() => moveCalendarEntry(updatedEntry, drag(previous, '2026-06-01'))).toThrow(/changed/);
    expect(readTasks().find(item => item.id === latest.id)).toEqual(latest);
  });
});
