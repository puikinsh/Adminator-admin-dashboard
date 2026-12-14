import assert from 'node:assert/strict';

export async function checkMail(page, base) {
  const subject = 'Dependency bump merged';
  const reply = 'Thanks for the update. I checked the dashboard on my phone.';
  const results = page.locator('[data-mail-results]');
  const row = results.getByRole('link').filter({ hasText: subject });
  const reader = page.locator('[data-mail-reader]');
  const folders = page.getByRole('navigation', { name: 'Mail folders' });
  const editor = page.locator('[data-compose-page][data-ready="true"]');
  const message = editor.getByRole('textbox', { name: 'Message', exact: true });
  const inboxReady = page.locator('[data-inbox-page][data-ready="true"]');

  const search = page.getByRole('searchbox', { name: 'Search mail' });
  await search.fill(subject);
  await row.click();
  await reader.getByRole('link', { name: 'Reply', exact: true }).click();
  await message.fill(reply);
  // Leaving through browser Back exercises autosave without relying on Save & close.
  await page.goBack();
  await inboxReady.waitFor();
  await reader.getByRole('link', { name: 'Resume draft' }).click();
  assert.equal(await message.inputValue(), reply);
  await page.reload();
  await editor.waitFor();
  assert.equal(await message.inputValue(), reply);
  await page.getByRole('button', { name: 'Save & close' }).click();
  await inboxReady.waitFor();

  const back = reader.getByRole('link', { name: 'Back to list' });
  if (await back.isVisible()) await back.click();
  await search.waitFor();
  assert.equal(await search.inputValue(), subject);
  await folders.getByRole('link', { name: 'Drafts', exact: true }).click();
  await row.click();
  assert.equal(await message.inputValue(), reply);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.waitForURL(url => url.pathname.endsWith('/email.html') && url.searchParams.get('folder') === 'sent');
  await reader.getByText(reply, { exact: true }).waitFor();

  // Reopen the Sent folder from its own URL, as a returning visitor would.
  await page.goto(`${base}/email.html?folder=sent`);
  await page.reload();
  await row.click();
  await reader.getByText(reply, { exact: true }).waitFor();
  assert.equal(await reader.getByText(reply, { exact: true }).count(), 1);
  if (await back.isVisible()) await back.click();
  await folders.getByRole('link', { name: 'Drafts', exact: true }).click();
  await page.waitForURL(url => url.searchParams.get('folder') === 'drafts');
  assert.equal(await row.count(), 0, 'Sending removes the reply draft');

  await folders.getByRole('link', { name: 'Inbox', exact: true }).click();
  await search.fill('no matching conversation test');
  assert.equal(await results.getByRole('link').count(), 0);
  await search.fill(subject);
  await row.click();
  await reader.getByRole('button', { name: 'Archive thread' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.goto(`${base}/email.html`);
  await row.waitFor();
  await checkNewMessage(page);
  await checkInboxTriage(page, base);
}

async function checkNewMessage(page) {
  const subject = 'Notes for the design review';
  const text = 'Can we review the new layouts on Thursday?';
  const address = 'design@example.com';
  const editor = page.locator('[data-compose-page][data-ready="true"]');
  const results = page.locator('[data-mail-results]');
  const row = results.getByRole('link').filter({ hasText: subject });
  const reader = page.locator('[data-mail-reader]');
  const folders = page.getByRole('navigation', { name: 'Mail folders' });
  await page.locator('[data-inbox-page]').getByRole('link', { name: 'Compose', exact: true }).click();
  await editor.getByRole('textbox', { name: 'Subject', exact: true }).fill(subject);
  await editor.getByRole('button', { name: 'Save & close' }).click();
  await page.waitForURL(url => url.searchParams.get('folder') === 'drafts');
  await page.reload();
  await row.click();
  const to = editor.getByRole('textbox', { name: 'To', exact: true });
  assert.equal(await to.inputValue(), '');
  assert.equal(await editor.getByRole('textbox', { name: 'Subject', exact: true }).inputValue(), subject);
  await to.fill(address);
  await editor.getByRole('textbox', { name: 'Message', exact: true }).fill(text);
  await editor.getByRole('button', { name: 'Send', exact: true }).click();
  await page.waitForURL(url => url.searchParams.get('folder') === 'sent');
  await page.reload();
  await reader.getByText(text, { exact: true }).waitFor();
  await reader.getByText(`To ${address}`, { exact: true }).waitFor();
  const back = reader.getByRole('link', { name: 'Back to list' });
  if (await back.isVisible()) await back.click();
  await row.waitFor();
  assert.equal(await row.count(), 1);
  await folders.getByRole('link', { name: 'Drafts', exact: true }).click();
  assert.equal(await row.count(), 0, 'Sending a new message also removes its standalone draft');
}

async function checkInboxTriage(page, base) {
  const inbox = page.locator('[data-inbox-page][data-ready="true"]');
  const results = inbox.locator('[data-mail-results]');
  const folders = inbox.getByRole('navigation', { name: 'Mail folders' });
  await page.goto(`${base}/email.html?folder=inbox&q=Finance`);
  await results.locator('[data-mail-star="statement"]').click();
  await folders.getByRole('link', { name: 'Starred', exact: true }).click();
  await page.reload();
  await results.locator('[data-thread="statement"]').click();
  await inbox.getByRole('button', { name: 'Mark as unread' }).click();
  await page.goto(`${base}/email.html?folder=inbox&q=Finance&unread=1`);
  await inbox.waitFor();
  assert.equal(await results.locator('[data-thread="statement"].is-unread').count(), 1);
  await inbox.getByRole('button', { name: 'Unread only' }).click();
  await inbox.getByRole('button', { name: 'Select', exact: true }).click();
  await inbox.getByRole('checkbox', { name: 'Select all matches' }).check();
  await inbox.getByRole('button', { name: 'Archive selected (2)' }).click();
  assert.equal(await results.getByRole('link').count(), 0);
  await inbox.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await results.getByRole('link').count(), 2);
  await folders.getByRole('link', { name: 'Starred', exact: true }).click();
  await results.locator('[data-mail-star="statement"]').click();
  await results.getByText('No mail in Starred').waitFor();
}
