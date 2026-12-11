import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkButtonPlayground(page) {
  const builder = page.locator('[data-button-playground][data-ready="true"]');
  const label = builder.getByLabel('Button label', { exact: true });
  const icon = builder.getByRole('combobox', { name: /^Icon\b/ });
  const disabled = builder.getByRole('checkbox', { name: 'Disabled', exact: true });
  const preview = builder.locator('[data-button-preview] button');
  const output = builder.getByRole('textbox', { name: 'Button HTML' });
  const copy = builder.getByRole('button', { name: 'Copy HTML' });
  const copyStatus = builder.locator('[data-button-copy-status]');
  const customLabel = 'Save <draft> & review';
  const original = await output.inputValue();
  await label.fill(customLabel);
  await builder.locator('[name="variant"][value="soft-success"]').press('Space');
  await builder.locator('[name="size"][value="lg"]').press('Space');
  await icon.selectOption('trailing');
  assert.equal((await preview.textContent()).trim(), customLabel);
  assert(await preview.evaluate(button => button.matches('.btn--soft-success.btn--lg') && button.lastElementChild?.matches('svg')));
  const generated = await output.evaluate(field => {
    const button = new DOMParser().parseFromString(field.value, 'text/html').body.firstElementChild;
    return {
      button: button.matches('button[type="button"].btn--soft-success.btn--lg'),
      label: button.textContent.trim(),
      icon: button.lastElementChild?.matches('svg'),
    };
  });
  assert.deepEqual(generated, { button: true, label: customLabel, icon: true });

  if (page.context().browser().browserType().name() === 'chromium') {
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'], { origin: new URL(page.url()).origin });
    await copy.click();
    await copyStatus.filter({ hasText: 'HTML copied.' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await output.inputValue());
  }
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async () => { throw new DOMException('Clipboard denied', 'NotAllowedError'); } },
  }));
  await copy.click();
  await copyStatus.filter({ hasText: 'HTML selected.' }).waitFor();
  await output.and(page.locator(':focus')).waitFor();
  assert(await output.evaluate(field => field.selectionStart === 0 && field.selectionEnd === field.value.length));
  await page.evaluate(() => { delete navigator.clipboard; });

  await icon.selectOption('only');
  assert.equal(await preview.getAttribute('aria-label'), customLabel);
  await disabled.check();
  assert(await preview.isDisabled());
  assert(await output.evaluate(field => new DOMParser().parseFromString(field.value, 'text/html').querySelector('button').disabled));
  await disabled.uncheck();
  await preview.click();
  await preview.and(page.locator('[aria-busy="true"]')).waitFor();
  await preview.and(page.locator(':enabled:not([aria-busy="true"])')).waitFor();
  await builder.getByRole('button', { name: 'Reset', exact: true }).click();
  assert.equal(await output.inputValue(), original);
  assert.equal(await label.inputValue(), 'Save changes');
}

async function downloadOrders(page, button) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  assert(download.suggestedFilename().endsWith('.csv'));
  const csv = await readFile(await download.path(), 'utf8');
  return csv.trim().split(/\r?\n/).map(line => line.split(',').map(value => value.replace(/^"|"$/g, '')));
}

export async function checkBasicTable(page) {
  const host = page.locator('[data-basic-table][data-ready="true"]');
  const orders = host.getByRole('table', { name: 'Monthly orders' });
  const ids = host.locator('#orders-table tbody tr:not([hidden]) td:first-child');
  const activeServices = host.locator('#services-table tbody tr:not([hidden]) td:first-child');
  const search = host.getByRole('searchbox', { name: 'Search orders' });
  const status = host.getByLabel('Order status');
  const attention = host.getByRole('button', { name: 'Needs attention' });
  const exportButton = host.getByRole('button', { name: 'Export CSV' });
  await orders.waitFor();
  await host.getByRole('table', { name: 'Server status' }).waitFor();
  assert.equal(await ids.count(), 8);
  const [header, ...allRecords] = await downloadOrders(page, exportButton);
  assert.deepEqual(header, ['Order', 'Customer', 'Plan', 'Status', 'Date', 'Amount (USD)']);
  await host.getByRole('button', { name: 'Show all orders' }).click();
  assert.equal(await ids.count(), 14);
  assert.deepEqual(allRecords.map(row => row[0]), await ids.allTextContents(), 'Export includes orders beyond the visible eight');
  await host.getByRole('button', { name: 'Show fewer orders' }).click();
  assert.equal(await ids.count(), 8);

  await attention.click();
  assert.equal(await attention.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await activeServices.allTextContents(), ['postgres-replica', 'worker-pool']);
  await status.selectOption('Cancelled');
  await orders.getByRole('button', { name: 'Amount' }).click();
  const amountHeader = orders.getByRole('columnheader', { name: 'Amount' });
  assert.equal(await amountHeader.getAttribute('aria-sort'), 'ascending');
  const [, ...cancelled] = await downloadOrders(page, exportButton);
  assert.deepEqual(cancelled.map(row => row[0]), await ids.allTextContents());
  assert.deepEqual(cancelled.map(row => row[0]), ['#1032', '#1037']);
  assert(cancelled.every(row => row[3] === 'Cancelled'));
  assert.deepEqual(cancelled.find(row => row[0] === '#1037'), ['#1037', 'Jess Choi', 'Pro · monthly', 'Cancelled', '2026-04-17', '-19']);
  await search.fill('jess');
  assert.deepEqual(await ids.allTextContents(), ['#1037']);
  await status.selectOption('Active');
  await host.getByText(/no orders match/i).waitFor();
  assert(await exportButton.isDisabled());
  assert.equal(await activeServices.count(), 2);

  await host.getByRole('button', { name: 'Reset table' }).click();
  assert.equal(await search.inputValue(), '');
  assert.equal(await status.inputValue(), '');
  assert.equal(await ids.count(), 8);
  assert.equal(await orders.getByRole('columnheader', { name: 'Order', exact: true }).getAttribute('aria-sort'), 'descending');
  assert.equal(await attention.getAttribute('aria-pressed'), 'true');
  await attention.click();
  assert.equal(await activeServices.count(), 5);
}
