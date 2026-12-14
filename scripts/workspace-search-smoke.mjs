import assert from 'node:assert/strict';

export async function checkWorkspaceSearch(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  let loads = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/\/workspace-search(?:\.[\w-]+)?\.js$/.test(new URL(request.url()).pathname)) loads++;
  });
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  const input = palette.getByRole('combobox');
  const record = group => palette.locator(`[role="option"][data-group="${group}"]`);
  async function openRecord(query, group) {
    await page.getByRole('button', { name: 'Open command palette' }).tap();
    await input.fill(query);
    const option = record(group).first();
    await option.waitFor();
    assert(await palette.evaluate(dialog => {
      const rect = dialog.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight &&
        dialog.scrollWidth <= dialog.clientWidth + 1;
    }), 'The palette fits on a narrow phone');
    await option.tap();
  }

  try {
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    await page.goto(`${base}/blank.html`);
    await page.locator('[data-page-starter][data-ready="true"]').waitFor();
    await page.keyboard.press('Control+k');
    await input.waitFor();
    assert(await input.evaluate(field => field === document.activeElement));
    await input.fill('s');
    await palette.getByRole('option').first().waitFor();
    assert.equal(loads, 0, 'Opening search and filtering pages should not download workspace data');

    await input.fill('Sara Kim');
    await record('Members').filter({ hasText: 'Sara Kim' }).waitFor();
    await record('Chat').filter({ hasText: 'Sara Kim' }).waitFor();
    const active = palette.getByRole('option', { selected: true });
    const first = await active.getAttribute('id');
    await input.press('ArrowDown');
    assert.notEqual(await active.getAttribute('id'), first);
    assert.equal(await input.getAttribute('aria-activedescendant'), await active.getAttribute('id'));

    await input.fill('ORD-10522');
    await record('Orders').filter({ hasText: 'ORD-10522' }).waitFor();
    assert.equal(loads, 1, 'Search reuses the loaded module across queries');
    await input.press('Enter');
    const order = page.locator('[data-sales-order="ORD-10522"][aria-expanded="true"]');
    await order.waitFor();
    assert.equal(await page.locator('[data-sales-period]').inputValue(), 'prior');
    await page.locator('#details-ORD-10522').getByText('Felt desk mat').waitFor();

    // Follow the same order link after switching to a phone-sized dark viewport.
    await page.setViewportSize({ width: 320, height: 480 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await order.waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await openRecord('USR-1042', 'Members');
    const profile = page.getByRole('dialog', { name: 'Member profile' });
    await profile.getByText('sara.kim@northwind.com', { exact: true }).waitFor();
    await profile.getByRole('button', { name: 'Close dialog' }).tap();

    await openRecord('Q2 launch deck', 'Chat');
    await page.locator('[data-chat-messages]').getByText(/Q2 launch deck/).waitFor();
    const subject = 'Dependency bump merged';
    await openRecord(subject, 'Mail');
    await page.locator('[data-mail-reader]').getByRole('heading', { name: subject }).waitFor();

    await openRecord('Sprint planning', 'Events');
    const event = page.getByRole('dialog', { name: 'Edit event' });
    const title = event.getByLabel('Title', { exact: true });
    assert.equal(await title.inputValue(), 'Sprint planning');
    const renamed = 'Sprint <b>Nova</b>';
    await title.fill(renamed);
    await event.getByRole('button', { name: 'Save event' }).tap();
    await event.waitFor({ state: 'hidden' });
    await page.keyboard.press('Control+k');
    await input.fill('Nova');
    const edited = record('Events').filter({ hasText: 'Nova' });
    assert((await edited.textContent()).includes(renamed), 'Edited names are searchable as literal text');
    assert.equal(await edited.locator('b').count(), 0);
    await input.press('Escape');
    await palette.waitFor({ state: 'hidden' });

    await openRecord('Give purchase report', 'Tasks');
    const task = page.getByRole('dialog', { name: 'Edit task' });
    assert.equal(await task.getByLabel('Title', { exact: true }).inputValue(), 'Give purchase report');
    assert.deepEqual(errors, [], 'No page errors when navigating between search results');
  } finally {
    await page.close();
  }
}
