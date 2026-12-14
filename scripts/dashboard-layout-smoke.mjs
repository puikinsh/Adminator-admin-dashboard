import assert from 'node:assert/strict';

export async function checkDashboardLayouts(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  const chunks = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/dashboard-(extras|editor).*\.js$/.test(request.url())) chunks.push(request.url());
  });
  const edit = page.getByRole('button', { name: 'Customize', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Customize dashboard' });
  const widget = id => page.locator(`[data-widget="${id}"]`);
  const order = () => page.locator('[data-widget]:visible').evaluateAll(nodes => nodes.map(node => node.dataset.widget));
  const select = page.getByRole('combobox', { name: 'Dashboard layout' });
  const save = dialog.getByRole('button', { name: 'Save layout' });
  const name = dialog.getByLabel('Layout name');
  const first = dialog.locator('[data-layout-row]').first();
  const compact = { width: 320, height: 480 };
  try {
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    await page.goto(`${base}/index.html`);
    await page.locator('[data-widget-grid][data-ready="true"]').waitFor();
    assert.deepEqual(chunks, [], 'Editor and optional widgets stay lazy');
    const original = await order();
    assert.equal(original.length, 7);
    await edit.click();
    await dialog.waitFor();
    assert.equal(await dialog.getByRole('button', { name: 'Delete layout' }).count(), 0);
    const grip = first.locator('.layout-grip');
    await grip.dragTo(dialog.locator('[data-layout-row="monthly"]'));
    assert.equal(await first.getAttribute('data-layout-row'), 'visits');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert(await edit.evaluate(el => document.activeElement === el));
    assert.deepEqual(await order(), original);

    await edit.click();
    await dialog.waitFor();
    await dialog.getByLabel('Save as new layout').check();
    const longName = 'W'.repeat(40);
    await name.fill(longName);
    await dialog.getByLabel('Width of Key metrics').selectOption('half');
    await dialog.getByLabel('Width of Site visits').selectOption('half');
    await dialog.getByRole('button', { name: 'Move Site visits up' }).press('Enter');
    await dialog.getByRole('button', { name: 'Remove Weather' }).click();
    for (const id of ['budget', 'inbox']) await dialog.locator(`[data-add="${id}"]`).click();
    await save.click();
    await page.locator('[data-unread-list] a').first().waitFor();
    await page.locator('[data-budget-summary] progress').waitFor();
    const custom = await order();
    assert.deepEqual(custom, ['visits', 'metrics', 'monthly', 'tasks', 'sales', 'chat', 'budget', 'inbox']);
    const visits = await widget('visits').boundingBox();
    const metrics = await widget('metrics').boundingBox();
    assert.equal(metrics.y, visits.y);
    assert(metrics.x > visits.x);
    await page.setViewportSize(compact);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await select.waitFor();
    assert.equal(await select.inputValue(), longName);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Long layout names must fit a small phone');
    assert.deepEqual(await order(), custom);
    assert((await widget('metrics').boundingBox()).y > (await widget('visits').boundingBox()).y);
    await select.selectOption('Overview');
    assert.deepEqual(await order(), original);
    await select.selectOption(longName);
    await edit.click();
    await dialog.waitFor();
    assert.equal(await dialog.getByRole('button', { name: 'Delete layout' }).count(), 1);
    assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.querySelector('.layout-scroll').scrollWidth <= el.clientWidth));
    assert((await save.boundingBox()).y < compact.height);
    await dialog.getByRole('button', { name: 'Restore defaults' }).click();
    await save.click();
    assert.deepEqual(await order(), original);
    await edit.click();
    await dialog.waitFor();
    await dialog.getByRole('button', { name: 'Delete layout' }).click();
    await dialog.getByRole('button', { name: 'Keep' }).click();
    await dialog.getByRole('button', { name: 'Delete layout' }).click();
    await dialog.locator('[data-confirm]').click();
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    await page.locator('[data-widget-grid][data-ready="true"]').waitFor();
    assert(await select.isHidden());
    assert.deepEqual(await order(), original);

    await page.goto(`${base}/forms.html`);
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await page.getByRole('combobox', { name: 'Search workspace' }).fill('Customize dashboard');
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    assert.equal(new URL(page.url()).hash, '');
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('[data-widget-grid][data-ready="true"]').waitFor();
    assert(await dialog.isHidden(), 'Opening the editor through search does not replay after reload');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
