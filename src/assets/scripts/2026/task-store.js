import { validDay } from './calendar-store.js';
import { readWorkspace } from './workspace-store.js';

export const TASK_KEY = 'adminator-tasks-v1:';

const examples = [
  ['dinner', 'Call John for dinner', 'USR-1036', '2026-04-25', false],
  ['flight', 'Book boss flight', 'USR-1043', '2026-04-27', false],
  ['gym', 'Hit the gym', 'USR-1043', '2026-04-25', false],
  ['report', 'Give purchase report', 'USR-1033', '2026-04-28', false],
  ['foundation', 'Watch Foundation S03E04', '', '2026-04-26', false],
  ['expenses', 'Submit travel expenses', 'USR-1040', '2026-04-24', true],
];
const seed = new Map(examples.map(([slug, title, assigneeId, dueDate, completed]) => {
  const id = `task-${slug}`;
  return [id, { id, title, assigneeId, dueDate, completed }];
}));

function validId(id) {
  return typeof id === 'string' && /^task-[a-z0-9-]{1,80}$/.test(id);
}

function checkFields(task) {
  if (!task || typeof task.title !== 'string' || !task.title.trim() || task.title.length > 160) {
    throw new Error('Enter a task title of 160 characters or fewer.');
  }
  if (!validDay(task.dueDate) || task.dueDate.startsWith('0000-')) throw new Error('Enter a valid due date.');
  if (typeof task.completed !== 'boolean') throw new Error('Choose a valid completion status.');
  if (typeof task.assigneeId !== 'string' || (task.assigneeId && !/^USR-\d+$/.test(task.assigneeId))) {
    throw new Error('Choose a workspace member or leave the task unassigned.');
  }
}

function storedTask(id, raw) {
  if (raw !== null) {
    try {
      const item = JSON.parse(raw);
      checkFields(item);
      if (validId(item.id) && item.id === id) return item;
    } catch { /* One damaged record does not affect the rest of the list. */ }
  }
  return seed.get(id) || null;
}

export function readTasks() {
  const tasks = new Map(seed);
  try {
    const storage = window.localStorage;
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(TASK_KEY)) continue;
      const id = key.slice(TASK_KEY.length);
      const item = storedTask(id, storage.getItem(key));
      if (item) tasks.set(id, item);
    }
  } catch { /* The examples remain available when storage is disabled. */ }
  return [...tasks.values()].map(item => ({ ...item }));
}

export function taskAssigneeName(id, members = readWorkspace().members) {
  if (!id) return 'Unassigned';
  return members.find(member => member.id === id)?.name || 'Former member';
}

export function saveTask(original, fields) {
  checkFields(fields);
  if (original && !validId(original.id)) throw new Error('This task is unavailable.');
  if (fields.assigneeId && fields.assigneeId !== original?.assigneeId &&
      !readWorkspace().members.some(member => member.id === fields.assigneeId && member.status === 'active')) {
    throw new Error('Choose an active workspace member.');
  }

  const id = original?.id || `task-${Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-')}`;
  const key = TASK_KEY + id;
  let latest;
  try { latest = storedTask(id, window.localStorage.getItem(key)); } catch {
    throw new Error('Unable to access task storage in this browser.');
  }
  const changed = ['id', 'title', 'assigneeId', 'dueDate', 'completed'].some(name => original?.[name] !== latest?.[name]);
  if (changed) {
    throw new Error('This task changed. Reopen it to use the latest version.');
  }
  const task = { id, title: fields.title.trim(), assigneeId: fields.assigneeId, dueDate: fields.dueDate, completed: fields.completed };
  try { window.localStorage.setItem(key, JSON.stringify(task)); } catch {
    throw new Error('Unable to save this task in browser storage.');
  }
  return task;
}
