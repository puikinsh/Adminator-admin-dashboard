import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkBilling(browser, base) {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      viewport: phone ? { width: 360, height: 680 } : { width: 1440, height: 900 },
      colorScheme: phone ? 'dark' : 'light', hasTouch: phone, reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(7500);
    try {
      await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      const root = page.locator('[data-billing-page][data-ready="true"]');
      const dialog = page.getByRole('dialog');
      const activate = locator => phone ? locator.tap() : locator.click();
      const plan = root.locator('[data-billing-plan]');
      const invoices = root.locator('[data-billing-invoice]');
      const invoice = id => root.locator(`[data-billing-invoice="${id}"]`);
      const confirm = async () => {
        await activate(dialog.locator('[data-billing-confirm]'));
        await dialog.waitFor({ state: 'hidden' });
      };

      await page.goto(`${base}/billing.html`);
      await root.waitFor();
      assert.match(await plan.textContent(), /Team/);
      const december = invoice('INV-2026-012');
      await december.waitFor();
      await activate(root.locator('[data-billing-next]'));
      await december.waitFor({ state: 'hidden' });
      await activate(root.locator('[data-billing-prev]'));
      await december.waitFor();
      await root.locator('[data-billing-year]').selectOption('2025');
      assert.equal(await invoices.count(), 2);
      await root.locator('[data-billing-search]').fill('INV-2026-012');
      assert.equal(await invoices.count(), 0);
      await root.locator('[data-billing-year]').selectOption('2026');
      await december.waitFor();
      assert.equal(await invoices.count(), 1);

      await activate(root.locator('[data-billing-change]'));
      const starter = dialog.locator('[data-billing-choose="starter"]');
      await starter.waitFor();
      assert(await starter.isDisabled(), 'Starter cannot accommodate all active members');
      assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Plans fit inside the dialog');
      await activate(dialog.locator('[data-billing-cycle="annual"]'));
      assert(await starter.isDisabled(), 'Annual billing must respect the same seat limit');
      await activate(dialog.locator('[data-billing-choose="business"]'));
      await confirm();
      await invoice('INV-2026-013').waitFor();
      await page.reload();
      assert.match(await plan.textContent(), /Business/);
      assert.match(await root.locator('[data-billing-period]').textContent(), /year/);
      await activate(invoice('INV-2026-013'));
      await page.waitForURL(url => url.searchParams.get('invoice') === 'INV-2026-013');
      await page.reload();
      await dialog.waitFor();
      assert.match(await dialog.textContent(), /INV-2026-013/);
      assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Invoice fits inside the dialog');
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        activate(dialog.locator('[data-billing-save]')),
      ]);
      assert.equal(download.suggestedFilename(), 'INV-2026-013.html');
      const receipt = await readFile(await download.path(), 'utf8');
      assert.match(receipt, /INV-2026-013/);
      assert.match(receipt, /Business/);
      assert.match(receipt, /Annual/);
      assert.match(receipt, /\$955\.23/, 'First year includes a credit for unused Team time');
      await activate(dialog.locator('[data-billing-close]').first());
      await page.waitForURL(url => !url.searchParams.has('invoice'));

      await activate(root.locator('[data-billing-cancel]'));
      await confirm();
      await page.reload();
      const status = root.locator('[data-billing-status]');
      assert.match(await status.textContent(), /Ending/);
      assert(await root.locator('[data-billing-change]').isHidden());
      await activate(root.locator('[data-billing-resume]'));
      await confirm();
      await page.reload();
      assert.match(await status.textContent(), /Active/);
      await root.locator('[data-billing-change]').waitFor();

      await activate(root.locator('[data-billing-requests] a'));
      await page.locator('[data-usage-page][data-ready="true"]').waitFor();
      assert.match(await page.locator('[data-usage-plan]').textContent(), /Business plan · 34,892 of 200,000 requests/);
      await activate(page.locator('a[href="billing.html"]:has([data-usage-plan])'));
      await activate(root.locator('[data-billing-seats] a'));
      await page.locator('[data-ws-plan]', { hasText: 'Business' }).waitFor();
      assert.match(await page.locator('[data-ws-plan]').textContent(), /13 of 50 seats/);
      await activate(page.getByRole('button', { name: 'Open command palette' }));
      await page.locator('.palette-input').fill('INV-2026-013');
      await activate(page.locator('.palette-result[data-group="Invoices"]').first());
      await page.waitForURL(`${base}/billing.html?invoice=INV-2026-013`);
      await page.getByRole('dialog', { name: 'INV-2026-013' }).waitFor();
      assert.deepEqual(errors, [], 'No billing workflow page errors');
    } finally {
      await page.close();
    }
  }
}
