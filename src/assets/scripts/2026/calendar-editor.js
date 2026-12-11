import { downloadCalendarEvent } from './calendar-export.js';
import { CATEGORIES, localDate, shiftDay, writeEvent } from './calendar-store.js';

function newEventId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-');
}

export function initEventEditor(dialog, onSaved, onReturn) {
  const form = dialog.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const find = name => dialog.querySelector(`[data-calendar-${name}]`);
  const heading = dialog.querySelector('h2');
  const error = find('error');
  const confirm = find('confirm');
  let original;
  let id;
  let trigger;

  Object.entries(CATEGORIES).forEach(([value, name]) => field('category').add(new Option(name, value)));

  function times() {
    const allDay = field('allDay').checked;
    find('times').hidden = allDay;
    for (const name of ['startTime', 'endTime']) {
      field(name).disabled = allDay;
      field(name).required = !allDay;
    }
  }

  function confirming(active) {
    confirm.hidden = !active;
    find('tools').hidden = active || !original;
    dialog.querySelector('.cal-edit-fields').hidden = active;
    dialog.querySelector('.cal-editor-actions').hidden = active;
    error.textContent = '';
  }

  function open(event, defaults, source) {
    if (dialog.open) return;
    original = event;
    trigger = source;
    id = event?.id || newEventId();
    const data = event || defaults;
    field('title').value = event?.title || '';
    field('category').value = data.category;
    field('allDay').checked = data.allDay;
    field('startDate').value = data.start.slice(0, 10);
    field('endDate').value = data.allDay ? shiftDay(data.end, -1) : data.end.slice(0, 10);
    field('startTime').value = data.start.slice(11, 16) || '09:00';
    field('endTime').value = data.end.slice(11, 16) || '10:00';
    heading.textContent = event ? 'Edit event' : 'New event';
    find('delete').hidden = !event;
    confirming(false);
    times();
    dialog.showModal();
    field('title').focus();
  }

  function save(replacement) {
    try {
      writeEvent(original, replacement);
    } catch (reason) {
      error.textContent = reason.message;
      return;
    }
    dialog.close();
    onSaved(replacement);
  }

  find('duplicate').addEventListener('click', () => {
    if (!original) return;
    original = null;
    id = newEventId();
    heading.textContent = 'New event';
    const title = field('title');
    const copyTitle = `Copy of ${title.value}`;
    if (copyTitle.length <= title.maxLength) title.value = copyTitle;
    find('delete').hidden = true;
    confirming(false);
    title.focus();
    title.select();
  });
  find('export').addEventListener('click', () => {
    if (original) downloadCalendarEvent(original);
  });
  field('allDay').addEventListener('change', times);
  field('startDate').addEventListener('change', () => {
    if (field('endDate').value < field('startDate').value) field('endDate').value = field('startDate').value;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!confirm.hidden) return;
    const allDay = field('allDay').checked;
    const start = field('startDate').value;
    const end = field('endDate').value;
    save({ id, title: field('title').value.trim(), category: field('category').value, allDay,
      start: allDay ? start : `${start}T${field('startTime').value}`,
      end: allDay ? shiftDay(end, 1) : `${end}T${field('endTime').value}` });
  });
  find('delete').addEventListener('click', () => {
    confirming(true);
    find('confirm-label').textContent = `Delete “${original.title}” from this calendar?`;
    find('keep').focus();
  });
  find('keep').addEventListener('click', () => { confirming(false); find('delete').focus(); });
  find('remove').addEventListener('click', () => {
    if (original && !confirm.hidden) save(null);
  });
  find('cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => onReturn(trigger));
  return open;
}

export function selectionDefaults(start, end, allDay, category) {
  return { start: localDate(start, !allDay), end: localDate(end, !allDay), allDay, category };
}
