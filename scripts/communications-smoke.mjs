import assert from 'node:assert/strict';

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
