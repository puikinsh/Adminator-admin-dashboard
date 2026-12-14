import '../../styles/2026/_calendar-editor.scss';
import { t, localize } from './i18n.js';
import { sourceHref } from './message-source.js';
import { downloadCalendarEvent } from './calendar-export.js';
import { CATEGORIES, localDate, shiftDay, writeEvent } from './calendar-store.js';

function newEventId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-');
}

export function initEventEditor(dialog, onSaved, onReturn) {
  dialog.innerHTML = `
    <form>
      <h2 id="cal-editor-title">New event</h2>
      <div class="cal-event-tools" data-calendar-tools hidden>
        <a class="btn btn--ghost" data-calendar-source hidden></a>
        <button type="button" class="btn btn--ghost" data-calendar-duplicate>Duplicate event</button>
        <button type="button" class="btn btn--ghost" data-calendar-export>Download saved .ics</button>
      </div>
      <div class="cal-edit-fields">
        <label>Title<input class="input" name="title" maxlength="160" required autocomplete="off"></label>
        <label>Calendar<select class="input" name="category"></select></label>
        <label class="cal-check"><input type="checkbox" name="allDay">All day</label>
        <div class="cal-edit-pair">
          <label>Start date<input class="input" type="date" name="startDate" required></label>
          <label>End date<input class="input" type="date" name="endDate" required></label>
        </div>
        <div class="cal-edit-pair" data-calendar-times>
          <label>Start time<input class="input" type="time" name="startTime"></label>
          <label>End time<input class="input" type="time" name="endTime"></label>
        </div>
      </div>
      <p class="cal-form-error" role="alert" data-calendar-error></p>
      <div class="cal-editor-actions">
        <button type="button" class="btn btn--ghost cal-delete" data-calendar-delete hidden>Delete event</button>
        <button type="button" class="btn btn--ghost" data-calendar-cancel>Cancel</button>
        <button type="submit" class="btn btn--primary">Save event</button>
      </div>
      <div class="cal-confirm" data-calendar-confirm hidden>
        <p data-calendar-confirm-label></p>
        <button type="button" class="btn btn--ghost" data-calendar-keep>Keep event</button>
        <button type="button" class="btn btn--primary" data-calendar-remove>Confirm delete</button>
      </div>
    </form>`;
  localize(dialog);
  const form = dialog.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const find = name => dialog.querySelector(`[data-calendar-${name}]`);
  const heading = dialog.querySelector('h2');
  const error = find('error');
  const confirm = find('confirm');
  const backlink = find('source');
  let messageSource;
  let original;
  let id;
  let trigger;

  Object.entries(CATEGORIES).forEach(([value, name]) => field('category').add(new Option(t(name), value)));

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
    messageSource = data.source;
    backlink.hidden = !event || !messageSource;
    if (!backlink.hidden) {
      backlink.href = sourceHref(messageSource);
      backlink.textContent = t(messageSource.kind === 'mail' ? 'View original email' : 'View original chat');
    } else {
      backlink.removeAttribute('href');
    }
    field('title').value = data.title || '';
    field('category').value = data.category;
    field('allDay').checked = data.allDay;
    field('startDate').value = data.start.slice(0, 10);
    field('endDate').value = data.allDay ? shiftDay(data.end, -1) : data.end.slice(0, 10);
    field('startTime').value = data.start.slice(11, 16) || '09:00';
    field('endTime').value = data.end.slice(11, 16) || '10:00';
    heading.textContent = t(event ? 'Edit event' : 'New event');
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
      error.textContent = t(reason.message);
      return;
    }
    dialog.close();
    onSaved(replacement);
  }

  find('duplicate').addEventListener('click', () => {
    if (!original) return;
    original = null;
    messageSource = undefined;
    id = newEventId();
    heading.textContent = t('New event');
    const title = field('title');
    const copyTitle = t('Copy of {title}', { title: title.value });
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
    if (!dialog.open || !confirm.hidden) return;
    const allDay = field('allDay').checked;
    const start = field('startDate').value;
    const end = field('endDate').value;
    save({ id, ...(messageSource && { source: messageSource }), title: field('title').value.trim(), category: field('category').value, allDay,
      start: allDay ? start : `${start}T${field('startTime').value}`,
      end: allDay ? shiftDay(end, 1) : `${end}T${field('endTime').value}` });
  });
  find('delete').addEventListener('click', () => {
    confirming(true);
    find('confirm-label').textContent = t('Delete “{title}” from this calendar?', { title: original.title });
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
