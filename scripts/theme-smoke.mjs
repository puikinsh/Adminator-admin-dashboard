import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkThemeCustomizer(browser, base) {
  for (const phone of [false, true]) {
    const context = await browser.newContext({
      viewport: phone ? { width: 360, height: 720 } : { width: 1536, height: 960 },
      colorScheme: phone ? 'dark' : 'light', hasTouch: phone, reducedMotion: 'reduce',
    });
    const errors = [];
    context.on('weberror', error => errors.push(error.error().message));
    context.setDefaultTimeout(7500);
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      const page = await context.newPage();
      const billing = await context.newPage();
      await billing.goto(`${base}/billing.html`);
      await billing.locator('[data-billing-page][data-ready="true"]').waitFor();
      await page.goto(`${base}/theme.html`);
      const root = page.locator('[data-theme-page][data-ready="true"]');
      await root.waitFor();
      const activate = locator => phone ? locator.tap() : locator.click();
      const mode = phone ? 'light' : 'dark';
      const radio = (name, value) => root.locator(`input[name="${name}"][value="${value}"]`);
      await activate(root.getByRole('button', { name: 'Violet' }));
      for (const [name, value] of [['mode', mode], ['sidebar', 'ink'], ['font', 'serif'], ['density', 'compact']]) {
        await activate(radio(name, value));
        assert(await radio(name, value).isChecked());
      }
      const custom = `html[data-theme="${mode}"][data-font="serif"][data-sidebar="ink"][data-density="compact"][data-accent="#7C3AED"]`;
      await billing.locator(custom).waitFor();
      assert.match(await billing.locator('h1').evaluate(el => getComputedStyle(el).fontFamily), /Georgia/);
      const primary = tab => tab.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--primary').trim());
      const chosen = await primary(billing);
      assert.match(chosen, /^#[a-f0-9]{6}$/i);
      assert.equal(chosen, await primary(page));
      await activate(billing.locator('#themeToggle'));
      await page.locator(`input[name="mode"][value="${phone ? 'dark' : 'light'}"]:checked`).waitFor({ state: 'attached' });
      assert.notEqual(await primary(page), chosen);
      await activate(radio('mode', mode));
      const [download] = await Promise.all([page.waitForEvent('download'), activate(root.locator('[data-theme-export]'))]);
      const buffer = await readFile(await download.path());
      assert.equal(download.suggestedFilename(), 'adminator-theme.json');
      assert.deepEqual(JSON.parse(buffer), { version: 1, mode, accent: '#7C3AED', font: 'serif', sidebar: 'ink', density: 'compact' });
      await activate(root.locator('[data-theme-reset]'));
      await billing.locator('html[data-mode="system"][data-sidebar="classic"]:not([data-accent])').waitFor();
      const upload = content => root.locator('[data-theme-file]').setInputFiles({
        name: 'theme.json', mimeType: 'application/json', buffer: content,
      });
      await upload(Buffer.from('{"version":1,"accent":"blue"}'));
      await root.locator('[data-theme-notice]', { hasText: 'Could not import' }).waitFor();
      assert.equal(await page.locator('html').getAttribute('data-font'), 'inter');
      await upload(buffer);
      await page.locator(custom).waitFor();
      await page.reload();
      await root.waitFor();
      assert(await radio('font', 'serif').isChecked());
      assert.equal(await primary(page), chosen);
      await root.locator('[data-theme-period]').selectOption('prior');
      await activate(root.locator('[data-theme-report]'));
      await page.waitForURL(`${base}/sales.html?period=prior`);
      await page.locator(custom).waitFor();
      assert.equal(await primary(page), chosen);

      // Prove standalone pages restore the brand even before the runtime loads.
      await page.route('**/*.js', route => route.abort());
      await page.goto(`${base}/signin.html`);
      await page.locator(custom).waitFor();
      assert.equal(await primary(page), chosen);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log('Verified theme controls, cross-tab updates, import/export and first paint.');
}
