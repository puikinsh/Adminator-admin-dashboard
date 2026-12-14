import '../../styles/2026/_message-actions.scss';
import { initEventEditor, selectionDefaults } from './calendar-editor.js';
import { CALENDAR_KEY, readEvents } from './calendar-store.js';
import { validSource } from './message-source.js';
import { initTaskEditor } from './task-editor.js';
import { TASK_KEY, readTasks } from './task-store.js';

const icons = {
  task: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>',
  event: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18M9 16h6m-3-3v6"/>',
};

function recordHref(type, record) {
  if (type === 'task' && record.projectId) {
    return `projects.html?${new URLSearchParams({ project: record.projectId, task: record.id })}`;
  }
  return `calendar.html?${new URLSearchParams({ [type]: record.id })}`;
}

function control(type, record, compact) {
  const button = document.createElement(record ? 'a' : 'button');
  const label = `${record ? 'Open' : 'Create'} ${type}`;
  button.dataset.messageAction = type;
  button.setAttribute('aria-label', label);
  button.title = record ? `${label} · ${record.title}` : label;
  if (record) {
    button.href = recordHref(type, record);
  } else {
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
  }
  // Icons and labels here are static. User content is only assigned as text.
  const text = compact && !record ? type : label;
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[type]}</svg><span>${text}</span>`;
  return button;
}

function eventDefaults() {
  const start = new Date();
  start.setHours(start.getHours() + 1, 0, 0, 0);
  const end = new Date(start);
  end.setMinutes(30);
  return selectionDefaults(start, end, false, 'work');
}

export function initMessageActions(root, kind) {
  const notice = document.createElement('span');
  notice.className = 'message-announcement';
  notice.setAttribute('role', 'status');
  root.append(notice);

  let current;
  let openTask;
  let openEvent;
  let eventDialog;

  function articleFor(id) {
    return [...root.querySelectorAll('[data-message-id]')].find(item => item.dataset.messageId === id);
  }

  function links(records) {
    const linked = new Map();
    for (const record of records) {
      const source = record.source;
      if (source?.kind === kind && source.threadId === current.id) linked.set(source.messageId, record);
    }
    return linked;
  }

  // Refresh only the two actions, preserving drafts, selection and scroll in the reader.
  function sync() {
    if (!current?.messages.length) return;
    const tasks = links(readTasks());
    const events = links(readEvents());
    for (const article of root.querySelectorAll('[data-message-id]')) {
      const bar = article.querySelector('.message-actions');
      const id = article.dataset.messageId;
      for (const [type, record] of [['task', tasks.get(id)], ['event', events.get(id)]]) {
        const old = bar.querySelector(`[data-message-action="${type}"]`);
        if (old && !record && old.tagName === 'BUTTON') continue;
        const next = control(type, record, kind === 'chat');
        const focused = old && old === document.activeElement;
        if (old) old.replaceWith(next);
        else bar.append(next);
        if (focused) next.focus({ preventScroll: true });
      }
    }
  }

  function saved(record) {
    sync();
    notice.textContent = `Saved “${record.title}”.`;
  }

  function restore(trigger) {
    const article = articleFor(trigger.messageId);
    article?.querySelector(`[data-message-action="${trigger.type}"]`)?.focus({ preventScroll: true });
  }

  function create(event) {
    const button = event.target.closest('button[data-message-action]');
    if (!button) return;
    const messageId = button.closest('[data-message-id]').dataset.messageId;
    const message = current.messages.find(item => item.id === messageId);
    const source = { kind, threadId: current.id, messageId };
    if (!message || !validSource(source)) return;
    const text = message === current.messages[0] && current.subject ? current.subject : message.body;
    const title = text.trim().replace(/\s+/g, ' ').slice(0, 160).replace(/[\uD800-\uDBFF]$/, '');
    const trigger = { messageId, type: button.dataset.messageAction };
    if (trigger.type === 'task') {
      openTask ??= initTaskEditor(root, saved, restore);
      openTask(null, trigger, undefined, { title, source });
    } else {
      if (!openEvent) {
        eventDialog = document.createElement('dialog');
        eventDialog.className = 'cal-editor';
        eventDialog.setAttribute('aria-labelledby', 'cal-editor-title');
        root.append(eventDialog);
        openEvent = initEventEditor(eventDialog, saved, restore);
      }
      openEvent(null, { ...eventDefaults(), title, source }, trigger);
    }
  }

  function render(thread) {
    current = thread;
    sync();
    const params = new URLSearchParams(location.search);
    if (!thread || params.get('thread') !== thread.id || !params.has('message')) return;
    const article = articleFor(params.get('message'));
    if (!article) return;
    article.classList.add('is-source');
    article.tabIndex = -1;
  }

  function reveal() {
    const target = root.querySelector('[data-message-id].is-source');
    if (!target) return false;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'center' });
    return true;
  }

  function onStorage({ key }) {
    if (!key || key.startsWith(TASK_KEY) || key.startsWith(CALENDAR_KEY)) sync();
  }

  root.addEventListener('click', create);
  window.addEventListener('storage', onStorage);
  return {
    render, reveal,
    destroy() {
      root.removeEventListener('click', create);
      window.removeEventListener('storage', onStorage);
      root.querySelector('.task-editor')?.remove();
      eventDialog?.remove();
      notice.remove();
    },
  };
}
