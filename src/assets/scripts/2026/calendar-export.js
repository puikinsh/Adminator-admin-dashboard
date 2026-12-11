import { CATEGORIES } from './calendar-store.js';

function timestamp(date) {
  return date.toISOString().replaceAll('-', '').replaceAll(':', '').replace(/\.\d{3}Z$/, 'Z');
}

function textValue(value) {
  return value.replaceAll('\\', '\\\\').replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(';', '\\;').replaceAll(',', '\\,');
}

// iCalendar folds long lines at 75 UTF-8 octets, including the continuation space.
function fold(line) {
  const encoder = new TextEncoder();
  const lines = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    if (char.charCodeAt(0) < 32 && char !== '\t') continue;
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      lines.push(current);
      current = ' ';
      bytes = 1;
    }
    current += char;
    bytes += length;
  }
  lines.push(current);
  return lines.join('\r\n');
}

export function calendarEventFile(event, now = new Date()) {
  const point = value => event.allDay ? `;VALUE=DATE:${value.replaceAll('-', '')}` : `:${timestamp(new Date(value))}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Adminator//Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@adminator.local`,
    `DTSTAMP:${timestamp(now)}`,
    `DTSTART${point(event.start)}`,
    `DTEND${point(event.end)}`,
    `SUMMARY:${textValue(event.title)}`,
    `CATEGORIES:${CATEGORIES[event.category]}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function downloadCalendarEvent(event) {
  const url = URL.createObjectURL(new Blob([calendarEventFile(event)], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `event-${event.id}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
