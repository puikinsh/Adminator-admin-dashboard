import markup from '../src/calendar.html?raw';
import { describe, expect, it, vi } from 'vitest';
import { CALENDAR_KEY, overlaps, readEvents, validDay, writeEvent } from '../src/assets/scripts/2026/calendar-store.js';
import { calendarEventFile } from '../src/assets/scripts/2026/calendar-export.js';
import { initEventEditor } from '../src/assets/scripts/2026/calendar-editor.js';

const meeting = { id: 'my-meeting', title: 'Review', category: 'work', allDay: false, start: '2026-04-15T09:00', end: '2026-04-15T10:00' };

describe('local calendar events', () => {
  it('creates, reschedules and deletes a meeting while preserving unrelated edits', () => {
    writeEvent(null, meeting);
    const invite = readEvents().find(event => event.id === 'pricing-sync');
    expect(invite.start).toBe('2026-04-25T14:00');
    const rescheduled = { ...invite, start: '2026-05-01T14:00', end: '2026-05-01T14:15' };
    writeEvent(invite, rescheduled);
    expect(readEvents()).toContainEqual(rescheduled);
    expect(() => writeEvent(invite, null)).toThrow(/changed in another tab/);
    writeEvent(rescheduled, null);
    expect(readEvents().some(event => event.id === invite.id)).toBe(false);
    expect(readEvents()).toContainEqual(meeting);
    writeEvent(meeting, null);
    expect(localStorage.getItem(CALENDAR_KEY + meeting.id)).toBeNull();
  });

  it('includes multi-day events in overlapping periods and respects exclusive end dates', () => {
    const trip = readEvents().find(event => event.category === 'travel');
    expect(overlaps(trip, '2026-04-12', '2026-04-13')).toBe(true);
    expect(overlaps(trip, '2026-04-13', '2026-04-14')).toBe(false);
    expect(overlaps({ ...meeting, end: '2026-04-16T00:00' }, '2026-04-16', '2026-04-17')).toBe(false);
  });

  it('validates dates, categories, titles and time ranges before writing', () => {
    expect(validDay('2026-02-29')).toBe(false);
    expect(validDay('2028-02-29')).toBe(true);
    for (const change of [{ end: meeting.start }, { title: ' ' }, { end: '2026-02-32T15:00' }, { category: 'else' }]) {
      expect(() => writeEvent(null, { ...meeting, ...change })).toThrow();
    }
    expect(localStorage.length).toBe(0);
  });

  it('recovers sample records independently of malformed stored events', () => {
    localStorage.setItem(`${CALENDAR_KEY}pricing-sync`, '{broken');
    localStorage.setItem(`${CALENDAR_KEY}bad`, JSON.stringify({ ...meeting, end: 'bad' }));
    expect(readEvents().find(event => event.id === 'pricing-sync').title).toBe('Pricing sync');
    expect(readEvents().some(event => event.id === 'bad')).toBe(false);
  });
});

function mountEditor() {
  document.body.innerHTML = new DOMParser().parseFromString(markup, 'text/html').body.innerHTML;
  const dialog = document.querySelector('[data-calendar-editor]');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
  const saved = vi.fn();
  const open = initEventEditor(dialog, saved, vi.fn());
  const form = dialog.querySelector('form');
  return { dialog, open, saved, field: name => form.elements.namedItem(name),
    find: name => dialog.querySelector(`[data-calendar-${name}]`),
    submit: () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) };
}

describe('calendar editor', () => {
  it('writes an inclusive all-day range and keeps invalid edits open for correction', () => {
    const { dialog, open, saved, field, find, submit } = mountEditor();
    open(null, meeting, null);
    field('title').value = 'Retreat';
    field('endTime').value = '08:00';
    submit();
    expect(find('error').textContent).toMatch(/after it starts/);
    expect(dialog.open).toBe(true);
    field('allDay').click();
    field('endDate').value = '2026-04-17';
    submit();
    expect(saved).toHaveBeenCalledOnce();
    const [event] = saved.mock.calls[0];
    expect(event).toMatchObject({ title: 'Retreat', allDay: true, start: '2026-04-15', end: '2026-04-18' });
    open(event, null, null);
    expect(field('endDate').value).toBe('2026-04-17');
    expect(field('startTime').disabled).toBe(true);
  });

  it('opens a prefilled copy of an event and writes it only when saved', () => {
    const { open, saved, field, find, submit } = mountEditor();
    const source = readEvents().find(event => event.category === 'travel');
    const initial = readEvents().length;
    open(source, null, null);
    find('duplicate').click();
    expect(field('title').value).toBe(`Copy of ${source.title}`);
    expect(find('tools').hidden).toBe(true);
    expect(find('delete').hidden).toBe(true);
    find('cancel').click();
    expect(readEvents()).toHaveLength(initial);
    open(source, null, null);
    find('duplicate').click();
    field('title').value = 'New trip';
    submit();
    const [copy] = saved.mock.calls[0];
    expect(copy).toEqual({ ...source, title: 'New trip', id: expect.any(String) });
    expect(copy.id).not.toBe(source.id);
    expect(readEvents()).toContainEqual(source);
    expect(readEvents()).toContainEqual(copy);
  });

  it('preserves the source message on edit, rejects duplicates and lets a separate copy stand alone', () => {
    const { open, saved, field, find, submit } = mountEditor();
    const source = { kind: 'mail', threadId: 'launch', messageId: 'sample-launch' };
    const event = { ...meeting, source };
    writeEvent(null, event);
    expect(() => writeEvent(null, { ...event, id: 'later' })).toThrow(/already exists/);
    open(event, null, null);
    expect(find('source').getAttribute('href')).toBe('email.html?thread=launch&message=sample-launch');
    field('title').value = 'Revised meeting';
    submit();
    const [revised] = saved.mock.calls[0];
    expect(revised).toMatchObject({ title: 'Revised meeting', source });
    open(revised, null, null);
    find('duplicate').click();
    submit();
    const [copy] = saved.mock.calls[1];
    expect(copy.source).toBeUndefined();
    open(copy, null, null);
    expect(find('source').hidden).toBe(true);
    expect(find('source').hasAttribute('href')).toBe(false);
    expect(readEvents().filter(item => item.source)).toEqual([revised]);
  });

  it('keeps an event when deletion is cancelled and persists an explicit confirmation', () => {
    const { open, saved, find } = mountEditor();
    const event = readEvents().find(item => item.id === 'pricing-sync');
    open(event, null, null);
    expect(find('confirm').hidden).toBe(true);
    find('remove').click();
    expect(saved).not.toHaveBeenCalled();
    find('delete').click();
    expect(find('confirm').hidden).toBe(false);
    find('keep').click();
    expect(find('confirm').hidden).toBe(true);
    expect(readEvents()).toContainEqual(event);
    expect(saved).not.toHaveBeenCalled();
    find('delete').click();
    find('remove').click();
    expect(saved).toHaveBeenCalledWith(null);
    expect(readEvents()).not.toContainEqual(event);
  });
});

describe('calendar downloads', () => {
  it('exports timed appointments at the local appointment instant with a stable UID', () => {
    const file = calendarEventFile(meeting, new Date('2026-03-20T08:30:15Z'));
    const lines = file.split('\r\n');
    const parseUtc = value => new Date(value.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, '$1-$2-$3T$4:$5:$6Z'));
    expect(parseUtc(lines.find(line => line.startsWith('DTSTART:')).slice(8)).getTime()).toBe(new Date(meeting.start).getTime());
    expect(parseUtc(lines.find(line => line.startsWith('DTEND:')).slice(6)).getTime()).toBe(new Date(meeting.end).getTime());
    expect(lines).toContain('UID:my-meeting@adminator.local');
    expect(lines).toContain('DTSTAMP:20260320T083015Z');
    expect(lines).toContain('CATEGORIES:Work');
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('retains the exclusive all-day end and folds escaped Unicode text at character boundaries', () => {
    const title = `Review, travel; Q4\\Q1\n${'🚀'.repeat(65)}`;
    const file = calendarEventFile({ ...meeting, title, allDay: true, start: '2026-04-15', end: '2026-04-18' });
    expect(file).toContain('DTSTART;VALUE=DATE:20260415\r\nDTEND;VALUE=DATE:20260418\r\n');
    expect(file).toContain('\r\n ');
    expect(file.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(file.replaceAll('\r\n ', '')).toContain(`SUMMARY:Review\\, travel\\; Q4\\\\Q1\\n${'🚀'.repeat(65)}`);
  });
});
