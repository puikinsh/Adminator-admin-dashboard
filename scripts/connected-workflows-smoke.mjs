import assert from 'node:assert/strict';

export async function checkConnectedWorkflows(browser, base) {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      viewport: phone ? { width: 360, height: 640 } : { width: 1440, height: 900 },
      colorScheme: phone ? 'dark' : 'light', hasTouch: phone, reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      const activate = locator => phone ? locator.tap() : locator.click();
      await checkMessage(page, base, activate, 'email', 'dependencies', 'Looks great, Leo');
      await checkMessage(page, base, activate, 'chat', 'sara', 'Q2 launch deck');
      assert.deepEqual(errors, [], 'No page errors when navigating between messages and saved work');
    } finally {
      await page.close();
    }
  }
}

async function checkMessage(page, base, activate, kind, thread, excerpt) {
  const message = page.locator('article[data-message-id]').filter({ hasText: excerpt });
  const button = (parent, name) => parent.getByRole('button', { name, exact: true });
  const link = (parent, name) => parent.getByRole('link', { name, exact: true });
  const dialog = page.getByRole('dialog');
  const field = name => dialog.getByLabel(name, { exact: true });
  const project = dialog.getByRole('combobox', { name: 'Project', exact: true });
  const assignee = dialog.getByRole('combobox', { name: 'Assignee', exact: true });
  const composer = page.getByRole('textbox', { name: 'Message', exact: true });
  const task = `Review ${kind} feedback`;
  const event = `Discuss ${kind} feedback`;
  const draft = 'Checking the latest figures before replying.';

  await page.goto(`${base}/${kind}.html?thread=${thread}`);
  const messageId = await message.getAttribute('data-message-id');
  if (kind === 'chat') await composer.fill(draft);

  await activate(button(message, 'Create task'));
  assert((await field('Title').inputValue()).trim(), 'Task title starts with a suggestion');
  await field('Title').fill(task);
  await project.selectOption({ label: 'Website redesign' });
  await assignee.selectOption({ label: 'Sara Kim' });
  await activate(button(dialog, 'Save task'));
  await link(message, 'Open task').waitFor();

  await activate(button(message, 'Create event'));
  assert((await field('Title').inputValue()).trim(), 'Event title starts with a suggestion');
  await field('Title').fill(event);
  await field('All day').uncheck();
  await field('Start time').fill('13:30');
  await field('End time').fill('14:15');
  await activate(button(dialog, 'Save event'));
  await link(message, 'Open event').waitFor();

  // Both links belong only to the selected message, even after reloading the thread.
  await page.reload();
  for (const [type, target, title] of [['task', 'projects', task], ['event', 'calendar', event]]) {
    await link(message, `Open ${type}`).waitFor();
    assert.equal(await link(page, `Open ${type}`).count(), 1);
    await activate(link(message, `Open ${type}`));
    await page.waitForURL(url => url.pathname.endsWith(`/${target}.html`) && url.searchParams.has(type));
    assert.equal(await field('Title').inputValue(), title);
    await page.reload();
    assert.equal(await field('Title').inputValue(), title);
    if (type === 'task') {
      assert.equal(await project.locator('option:checked').textContent(), 'Website redesign');
      assert.equal(await assignee.locator('option:checked').textContent(), 'Sara Kim');
    } else {
      assert.equal(await field('Start time').inputValue(), '13:30');
      assert.equal(await field('End time').inputValue(), '14:15');
    }
    await activate(link(dialog, `View original ${kind}`));
    await page.waitForURL(url => url.pathname.endsWith(`/${kind}.html`) &&
      url.searchParams.get('thread') === thread && url.searchParams.get('message') === messageId);
    await message.and(page.locator('.is-source')).waitFor();
    if (kind === 'chat') assert.equal(await composer.inputValue(), draft);
    if (kind === 'email' && type === 'task') {
      // The next backlink must still reach this individual message after it moves to Archive.
      await activate(button(page, 'Archive thread'));
      await activate(link(page.getByRole('navigation', { name: 'Mail folders' }), 'Archive'));
      await activate(page.locator(`[data-mail-results] [data-thread="${thread}"]`));
    }
    if (kind === 'email' && type === 'event') await button(page, 'Move to inbox').waitFor();
  }

  // Removing the task releases its message action while retaining the event.
  await activate(link(message, 'Open task'));
  await activate(link(dialog, 'View in calendar'));
  await activate(button(dialog, 'Delete task'));
  await activate(button(dialog, 'Confirm delete'));
  await dialog.waitFor({ state: 'hidden' });
  await page.goto(`${base}/${kind}.html?thread=${thread}&message=${messageId}`);
  await button(message, 'Create task').waitFor();
  await link(message, 'Open event').waitFor();
}
