import assert from 'node:assert/strict';

export async function checkWorkspace(page, base) {
  const button = name => page.getByRole('button', { name, exact: true });
  const sections = page.getByRole('navigation', { name: 'Workspace sections' });
  const profile = page.getByRole('dialog', { name: 'Member profile' });
  const search = page.getByRole('searchbox', { name: 'Search members' });

  await button('Account menu').click();
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await profile.getByText('john@adminator.app', { exact: true }).waitFor();
  assert.equal(await profile.getByRole('button', { name: 'Save role' }).count(), 0);
  await page.keyboard.press('Escape');
  await page.waitForURL('**/workspace.html#members');

  await sections.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Workspace name').fill('Studio West');
  await page.getByLabel('Default invitation role').selectOption('editor');
  await button('Save changes').click();
  await page.getByRole('heading', { name: 'Studio West workspace' }).waitFor();
  await sections.getByRole('link', { name: /Members/ }).click();
  await button('Invite member').click();
  const invite = page.getByRole('dialog', { name: 'Invite member' });
  assert.equal(await invite.getByRole('combobox').inputValue(), 'editor');
  await invite.getByLabel('Full name').fill('Alex Vale');
  await invite.getByLabel('Email address').fill('alex@example.com');
  await invite.getByRole('button', { name: 'Create invitation' }).click();
  await invite.waitFor({ state: 'hidden' });

  await page.goto(`${base}/datatable.html`);
  await search.fill('alex@example.com');
  await button('View profile for Alex Vale').click();
  await profile.getByText('Pending', { exact: true }).waitFor();
  assert.equal(await profile.getByRole('combobox').inputValue(), 'editor');
  await profile.getByRole('button', { name: 'Cancel invitation' }).click();
  await profile.locator('[data-confirm]').click();
  await page.getByText('No matching members', { exact: true }).waitFor();

  await search.fill('Mira Doe');
  await button('View profile for Mira Doe').click();
  await profile.getByRole('combobox').selectOption('viewer');
  await profile.getByRole('button', { name: 'Save role' }).click();
  await profile.getByRole('button', { name: 'Suspend member' }).click();
  await profile.locator('[data-confirm]').click();
  await profile.getByRole('button', { name: 'Reactivate member' }).click();
  await profile.getByText('Active', { exact: true }).waitFor();
  await profile.getByRole('button', { name: 'Close dialog' }).click();

  await button('Notifications').click();
  const menu = page.getByRole('region', { name: 'Recent workspace activity' });
  await menu.getByText(/restored access for Mira Doe/).waitFor();
  const bounds = await menu.boundingBox();
  const viewport = page.viewportSize();
  assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1 &&
    bounds.y + bounds.height <= viewport.height + 1, 'Notifications must fit inside the viewport');
  await menu.getByRole('link', { name: /View workspace activity/ }).click();
  await page.waitForURL('**/workspace.html#activity');

  const timeline = page.locator('[data-ws-timeline]');
  await timeline.getByText(/restored access for Mira Doe/).waitFor();
  assert.match(await timeline.locator('li').first().textContent(), /restored access for Mira Doe/);
  await timeline.getByText(/cancelled the invitation for Alex Vale/).waitFor();
  await timeline.getByText(/renamed the workspace/).waitFor();
  await page.reload();
  await timeline.getByText(/cancelled the invitation for Alex Vale/).waitFor();
  await sections.getByRole('link', { name: /Members/ }).click();
  await search.fill('Mira Doe');
  await button('View profile for Mira Doe').click();
  assert.equal(await profile.getByRole('combobox').inputValue(), 'viewer');
  await profile.getByText('Active', { exact: true }).waitFor();
  await profile.getByRole('button', { name: 'Close dialog' }).click();
}

export async function checkTableViews(browser, base) {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Open the shared URL without the creator's saved views or member selection.
  const phone = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, colorScheme: 'dark' });
  const errors = [];
  const view = desktop.getByRole('combobox', { name: 'Table view' });
  const dialog = name => desktop.getByRole('dialog', { name });
  const table = page => page.getByRole('table', { name: 'Workspace members' });
  const selectPage = page => table(page).getByLabel('Select all members on this page');
  const saved = 'Northwind editors';
  try {
    for (const page of [desktop, phone]) {
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    }
    await desktop.goto(`${base}/datatable.html`);
    await desktop.getByLabel('Search members').fill('northwind.com');
    await desktop.getByLabel('Filter by role').selectOption('editor');
    await desktop.getByLabel('Filter by status').selectOption('active');
    await table(desktop).getByRole('button', { name: 'Member', exact: true }).click();
    await desktop.getByRole('button', { name: 'Columns', exact: true }).click();
    await dialog('Columns').getByLabel('Department').uncheck();
    await dialog('Columns').getByRole('button', { name: 'Apply columns' }).click();
    await desktop.getByRole('button', { name: 'Save view' }).click();
    await dialog('Save view').getByLabel('View name').fill(saved);
    await dialog('Save view').getByRole('button', { name: 'Save view' }).click();
    await dialog('Save view').waitFor({ state: 'hidden' });
    await desktop.reload();
    assert.equal(await view.locator('option:checked').textContent(), saved);
    await view.selectOption({ label: 'All members' });
    await table(desktop).getByRole('columnheader', { name: 'Department' }).waitFor();
    await view.selectOption({ label: saved });
    assert(await table(desktop).getByRole('columnheader', { name: 'Department' }).isHidden());
    await selectPage(desktop).check();
    await desktop.getByRole('button', { name: 'Share view' }).click();
    const url = new URL(await dialog('Share view').getByLabel('View link').inputValue());
    assert.equal(url.origin, base);
    await phone.goto(url.href);
    await table(phone).waitFor();
    assert.equal(await phone.getByLabel('Search members').inputValue(), 'northwind.com');
    assert.equal(await phone.getByLabel('Filter by role').inputValue(), 'editor');
    assert.equal(await phone.getByLabel('Filter by status').inputValue(), 'active');
    assert.deepEqual(await table(phone).locator('tbody .md-identity strong').allTextContents(), ['Mira Doe', 'Iris Larsen']);
    assert(await table(phone).getByRole('columnheader', { name: 'Department' }).isHidden());
    assert.equal(await table(phone).locator('tbody input:checked').count(), 0);

    await selectPage(phone).check();
    await phone.getByRole('button', { name: 'Change role' }).tap();
    const bulk = phone.getByRole('dialog', { name: 'Change role' });
    await bulk.getByLabel('New role').selectOption('viewer');
    assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert(await bulk.evaluate(el => el.scrollWidth <= el.clientWidth));
    await bulk.getByRole('button', { name: 'Apply role' }).tap();
    await phone.getByText('No matching members', { exact: true }).waitFor();
    await phone.goto(`${base}/workspace.html#members`);
    await phone.getByLabel('Filter by role').selectOption('viewer');
    for (const name of ['Mira Doe', 'Iris Larsen']) {
      await table(phone).getByRole('button', { name: `View profile for ${name}` }).waitFor();
    }
    assert.deepEqual(errors, []);
  } finally {
    await Promise.all([desktop.close(), phone.close()]);
  }
}
