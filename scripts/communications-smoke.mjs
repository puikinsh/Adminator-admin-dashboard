import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkChat(page, base) {
  const chat = page.locator('[data-chat-page][data-ready="true"]');
  const list = chat.locator('[data-chat-list]');
  const back = chat.getByRole('link', { name: 'Back to conversations', exact: true });
  const conversation = name => list.getByRole('link', { name, exact: true });
  const composer = chat.getByRole('textbox', { name: 'Message', exact: true });
  const timeline = chat.locator('[data-chat-messages]');
  const review = 'The mobile layouts are ready for a review.';
  const deploy = 'I have a question about the Friday deployment.';

  async function openConversation(name) {
    if (await back.isVisible()) await back.click();
    await conversation(name).click();
    await composer.waitFor();
  }

  await chat.waitFor();
  const search = chat.getByRole('searchbox', { name: 'Search conversations' });
  await search.fill('Sara');
  await conversation('Sara Kim').waitFor();
  assert.equal(await conversation('Leo Reyes').isVisible(), false);
  await search.fill('');
  await openConversation('Sara Kim');
  const viewport = page.viewportSize();
  if (viewport.width > 720) {
    await page.setViewportSize({ width: 1024, height: 600 });
    await page.waitForFunction(() => {
      const timeline = document.querySelector('[data-chat-messages]');
      const latest = timeline.querySelector('article:last-child');
      return latest.getBoundingClientRect().bottom <= timeline.getBoundingClientRect().bottom + 1;
    });
    const send = await chat.getByRole('button', { name: 'Send', exact: true }).boundingBox();
    assert(send.y + send.height <= 600, 'The chat composer fits on shorter laptop screens');
    await page.setViewportSize(viewport);
  }
  await composer.fill(review);
  await openConversation('Leo Reyes');
  assert.equal(await composer.inputValue(), '', 'A conversation opens its own draft');
  await composer.fill(deploy);

  // Reopen the page from its navigation URL as a returning visitor.
  await page.goto(`${base}/chat.html`);
  await chat.waitFor();
  await openConversation('Sara Kim');
  assert.equal(await composer.inputValue(), review);
  await chat.getByRole('button', { name: 'Send', exact: true }).click();
  await timeline.getByText(review, { exact: true }).waitFor();
  await page.reload();
  await chat.waitFor();
  await timeline.getByText(review, { exact: true }).waitFor();
  assert.equal(await timeline.getByText(review, { exact: true }).count(), 1);
  assert.equal(await composer.inputValue(), '', 'Sending clears the draft');

  await openConversation('Leo Reyes');
  assert.equal(await composer.inputValue(), deploy, 'Sending in one conversation preserves the other draft');
  assert.equal(await timeline.getByText(review, { exact: true }).count(), 0);

  await page.goto(`${base}/blank.html`);
  await page.getByRole('button', { name: 'Messages', exact: true }).click();
  const recent = page.getByRole('navigation', { name: 'Recent chats', exact: true });
  const latest = recent.getByRole('link').filter({ hasText: 'Sara Kim' });
  await latest.getByText(review, { exact: true }).waitFor();
  await latest.click();
  await page.waitForURL(url => url.pathname.endsWith('/chat.html') && url.searchParams.get('thread') === 'sara');
  await timeline.getByText(review, { exact: true }).waitFor();
  await timeline.getByRole('link', { name: 'Open in calendar', exact: true }).click();
  await page.waitForURL(url => url.pathname.endsWith('/calendar.html') && url.searchParams.get('event') === 'pricing-sync');
  const meeting = page.getByRole('dialog', { name: 'Edit event' });
  assert.equal(await meeting.getByLabel('Title', { exact: true }).inputValue(), 'Pricing sync');
  assert.equal(await meeting.getByLabel('Start date', { exact: true }).inputValue(), '2026-04-25');
  assert.equal(await meeting.getByLabel('Start time', { exact: true }).inputValue(), '14:00');
  await meeting.getByRole('button', { name: 'Cancel', exact: true }).click();
}

export async function checkCalendar(page) {
  const calendar = page.locator('[data-calendar-page][data-ready="true"]');
  const agenda = calendar.locator('[data-calendar-agenda]');
  const event = name => agenda.getByRole('button', { name: `Edit ${name}`, exact: true });
  const dialog = page.getByRole('dialog');
  const field = name => dialog.getByLabel(name, { exact: true });
  const button = name => dialog.getByRole('button', { name, exact: true });
  const title = 'Product walkthrough';
  const revised = 'Mobile product walkthrough';

  await calendar.getByRole('button', { name: 'New event', exact: true }).click();
  assert.equal(await button('Confirm delete').isVisible(), false, 'Deletion is available only after requesting it');
  await field('Title').fill(title);
  await dialog.getByRole('combobox', { name: 'Calendar', exact: true }).selectOption({ label: 'Work' });
  await field('All day').uncheck();
  const date = await field('Start date').inputValue();
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
  await field('End date').fill(date);
  await field('Start time').fill('13:30');
  await field('End time').fill('12:45');
  await button('Save event').click();
  assert.equal(await dialog.isVisible(), true, 'An event cannot end before its start');
  assert.equal(await event(title).count(), 0);
  await field('End time').fill('14:15');
  await button('Save event').click();
  await event(title).waitFor();
  const work = calendar.getByRole('checkbox', { name: 'Work', exact: true });
  await work.uncheck();
  await event(title).waitFor({ state: 'hidden' });
  await work.check();
  await event(title).waitFor();

  await checkCalendarTools(page, calendar, agenda, title);
  await page.reload();
  await event(title).click();
  assert.equal(await field('Start date').inputValue(), date);
  assert.equal(await field('Start time').inputValue(), '13:30');
  assert.equal(await field('End time').inputValue(), '14:15');
  await field('Title').fill(revised);
  await field('All day').check();
  await button('Save event').click();
  await event(revised).waitFor();
  assert.equal(await event(title).count(), 0);

  await page.reload();
  await event(revised).click();
  assert.equal(await field('All day').isChecked(), true);
  assert.equal(await button('Confirm delete').isVisible(), false);
  await button('Delete event').click();
  await button('Confirm delete').waitFor();
  assert.equal(await button('Save event').isVisible(), false, 'Only the confirmation actions are shown');
  await button('Keep event').click();
  assert.equal(await button('Confirm delete').isVisible(), false);
  await button('Delete event').click();
  await button('Confirm delete').click();
  await event(revised).waitFor({ state: 'detached' });
  await page.reload();
  await agenda.getByRole('button').first().waitFor();
  assert.equal(await event(revised).count(), 0, 'Deletion persists after reopening the calendar');
}

async function checkCalendarTools(page, calendar, agenda, title) {
  const match = name => agenda.getByRole('button', { name: `Edit ${name}`, exact: true });
  const dialog = calendar.getByRole('dialog');
  const field = name => dialog.getByLabel(name, { exact: true });
  const action = name => dialog.getByRole('button', { name, exact: true });
  const search = calendar.getByRole('searchbox', { name: 'Search events and tasks' });
  await search.fill('pRoDuCt walkthrough');
  await match(title).waitFor();
  assert.equal(await agenda.getByRole('button').count(), 1);
  const work = calendar.getByRole('checkbox', { name: 'Work', exact: true });
  const filterRow = work.locator('..');
  assert.equal(await filterRow.locator('.cal-list-count').textContent(), '1');
  await work.uncheck();
  await agenda.getByText('No matching events or tasks in this view.').waitFor();
  await work.check();
  await page.reload();
  await match(title).click();
  assert.equal(await search.inputValue(), 'pRoDuCt walkthrough');

  async function exportEvent() {
    const [download] = await Promise.all([page.waitForEvent('download'), action('Download saved .ics').click()]);
    assert.match(download.suggestedFilename(), /\.ics$/);
    return readFile(await download.path(), 'utf8');
  }
  await action('Duplicate event').click();
  await field('Title').fill('Cancelled event copy');
  await action('Cancel').click();
  await page.waitForFunction(() => document.activeElement?.matches('[data-calendar-agenda] [data-event]'));
  assert.equal(await match('Cancelled event copy').count(), 0);
  await match(title).click();
  const timed = await exportEvent();
  assert.match(timed, /\r\nDTSTART:\d{8}T\d{6}Z\r\n/);
  assert(timed.includes(`SUMMARY:${title}\r\n`));
  await action('Duplicate event').click();
  assert.equal(await field('Title').inputValue(), `Copy of ${title}`);
  const lastDay = await field('End date').inputValue();
  const copy = `${title} follow-up`;
  await field('Title').fill(copy);
  await field('All day').check();
  await action('Save event').click();
  await match(copy).click();
  const allDay = await exportEvent();
  const next = new Date(`${lastDay}T12:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const exclusiveEnd = next.toISOString().slice(0, 10).replaceAll('-', '');
  assert(allDay.includes(`DTSTART;VALUE=DATE:${lastDay.replaceAll('-', '')}\r\n`));
  assert(allDay.includes(`DTEND;VALUE=DATE:${exclusiveEnd}\r\n`));
  assert.notEqual(allDay.match(/UID:(.*)\r\n/)[1], timed.match(/UID:(.*)\r\n/)[1]);
  await action('Delete event').click();
  await action('Confirm delete').click();
  await match(copy).waitFor({ state: 'detached' });
  await match(title).waitFor();
  await search.fill('');
  await page.waitForURL(url => url.pathname.endsWith('/calendar.html') && !url.searchParams.has('q'));
}
