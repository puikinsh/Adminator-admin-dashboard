import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function download(page, selector, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  assert.equal(file.suggestedFilename(), name);
  return readFile(await file.path(), 'utf8');
}

export async function checkDeveloperTools(browser, base) {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 960 },
      hasTouch: phone, colorScheme: phone ? 'dark' : 'light', reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(7500);
    const dev = key => page.locator(`[data-dev-${key}]`);
    const state = name => page.locator(`[data-dev-view][data-load-state="${name}"]`).waitFor();
    const records = name => page.locator(`[data-resource-view="${name}"]`).waitFor();
    const count = page.locator('[data-resource-count]');
    try {
      await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      await page.goto(`${base}/templates.html`);
      await records('orders');
      await page.locator('[data-resource-next]').click();
      assert.match(await count.textContent(), /^6–10 of /);
      await page.locator('[data-resource-search]').fill('no-such-order');
      await page.locator('[data-resource-clear]').click();
      assert.match(await count.textContent(), /^1–5 of /);

      await page.locator('[name="resource"][value="members"]').check();
      await dev('source').selectOption('http');
      await records('members');
      assert.match(await count.textContent(), /of 7 members/);
      await page.locator('[data-resource-filter]').selectOption('active');
      await page.locator('[data-resource-search]').fill('Amara');
      const csv = await download(page, '[data-resource-export]', 'members.csv');
      assert.match(csv, /amara@example.org/);
      assert.doesNotMatch(csv, /noah@example.org/);
      await dev('role').selectOption('viewer');
      await page.reload();
      await records('members');
      assert.equal(await dev('source').inputValue(), 'http');
      assert.equal(await dev('role').inputValue(), 'viewer');
      assert.equal(await page.locator('[data-resource-export]').count(), 0);

      await dev('open').click();
      await dev('slug').fill('billing');
      assert.ok(await dev('download').isDisabled());
      assert.match(await dev('error').textContent(), /exists/);
      await dev('slug').fill('support-team');
      await dev('title').fill('Support & <sales>');
      assert.match(await dev('command').textContent(), /support-team --template members --source http --role viewer/);
      assert.deepEqual(JSON.parse(await dev('manifest').textContent()), {
        key: 'support-team', text: 'Support & <sales>', resource: 'members',
      });
      const html = await download(page, '[data-dev-download]', 'support-team.html');
      assert.match(html, /Support &amp; &lt;sales&gt;/);
      assert.match(html, /data-resource-page data-resource="members" data-source="http" data-base-url=".\/api\/" data-role="viewer"/);
      assert.doesNotMatch(html, /amara@example.org/);
      await dev('close').click();

      await dev('link').click();
      await page.waitForURL('**/api-adapters.html?*');
      await state('success');
      assert.equal(JSON.parse(await dev('code').textContent()).items.length, 7);
      await dev('tab="js"').click();
      assert.match(await dev('code').textContent(), /createHttpAdapter[\s\S]+list\('members'\)[\s\S]+canExport: false/);
      await dev('tab="json"').click();
      for (const scenario of ['loading', 'empty', 'error', 'denied']) {
        await dev('scenario').selectOption(scenario);
        await state(scenario);
        assert.match(await dev('status').textContent(), /Simulated/);
        assert.equal(await dev('copy').isDisabled(), scenario === 'loading');
      }
      await dev('view').getByRole('button', { name: 'Load live data' }).click();
      await state('success');
      assert.equal(await dev('scenario').inputValue(), 'live');

      await page.route('**/api/tasks.json', route => route.fulfill({ status: 403 }), { times: 1 });
      await dev('resource').selectOption('tasks');
      await state('denied');
      assert.match(await dev('status').textContent(), /403/);
      await dev('view').getByRole('button', { name: 'Try again' }).click();
      await records('tasks');
      await dev('source').selectOption('workspace');
      await state('success');
      assert.match(await dev('code').textContent(), /"stage"/);
      await dev('link').click();
      await page.waitForURL('**/templates.html?*');
      await records('tasks');
      assert.equal(await dev('source').inputValue(), 'workspace');
      assert.equal(await dev('role').inputValue(), 'viewer');
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
  console.log('Verified page templates, source switching, exports, response states and retries on desktop and mobile.');
}
