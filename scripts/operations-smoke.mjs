import assert from 'node:assert/strict';

export async function checkOperations(page, base) {
  const usage = page.locator('[data-usage-page]');
  const cost = usage.locator('[data-usage-cost]');
  const spend = usage.locator('[data-usage-spend]');
  const period = usage.locator('[data-usage-period]');
  const model = usage.locator('[data-usage-model]');
  const budget = usage.getByLabel('Monthly budget (USD)', { exact: true });
  const button = name => page.getByRole('button', { name, exact: true });

  await period.selectOption('month');
  assert.equal(await cost.textContent(), '$203.55');
  assert.equal(await spend.textContent(), '$203.55');
  await model.selectOption('aster-mini');
  assert.notEqual(await cost.textContent(), '$203.55');
  assert.equal(await spend.textContent(), '$203.55', 'The budget covers all models');
  await usage.getByText('Daily amounts', { exact: true }).click();
  assert.equal(await usage.locator('[data-usage-days] tr').count(), 10);
  await period.selectOption('previous-month');
  assert.equal(await usage.locator('[data-usage-days] tr').count(), 30);

  await button('Edit budget').click();
  await budget.fill('100');
  await button('Save budget').click();
  await budget.waitFor({ state: 'hidden' });
  assert.match(await usage.locator('[data-usage-limit]').textContent(), /100/);
  await usage.getByRole('link', { name: 'View automations' }).click();
  await page.waitForURL('**/automations.html');
  await page.locator('[data-automations-page][data-ready="true"]').waitFor();

  const name = 'Budget smoke test';
  await button('New rule').click();
  await page.getByLabel('Rule name', { exact: true }).fill(name);
  await page.getByRole('combobox', { name: 'Metric', exact: true }).selectOption('budget');
  await page.getByLabel('Threshold', { exact: true }).fill('150');
  await button('Save rule').click();
  const rule = page.locator('[data-rule-id]').filter({ hasText: name });
  await rule.waitFor();
  await button('Run rules').click();
  const queue = page.locator('[data-review-queue]');
  await queue.getByText(name, { exact: true }).waitFor();
  const history = page.locator('[data-run-history]');
  await history.getByText(name, { exact: true }).first().waitFor();
  assert.match(await history.textContent(), /203\.55/);
  const flag = queue.locator('.au-flag').filter({ hasText: name });
  await flag.getByRole('button', { name: 'Acknowledge' }).click();
  await flag.waitFor({ state: 'detached' });
  await rule.getByRole('button', { name: 'Pause' }).click();
  await rule.getByRole('button', { name: 'Enable' }).waitFor();
  await button('Run rules').click();
  const secondRun = history.locator('[data-run="2"]');
  await secondRun.waitFor();
  assert.equal(await secondRun.getByText(name, { exact: true }).count(), 0);
  await rule.getByRole('button', { name: 'Enable' }).click();
  await rule.getByRole('button', { name: 'Pause' }).waitFor();
  await button('Run rules').click();
  await history.locator('[data-run="3"]').getByText(name, { exact: true }).waitFor();
  assert.equal(await flag.count(), 0, 'Repeating an acknowledged result must not open another flag');
  await page.reload();
  await history.locator('[data-run="3"]').waitFor();
  assert.equal(await flag.count(), 0);
  await page.goto(`${base}/usage.html#budget`);
  await button('Edit budget').click();
  assert.equal(Number(await budget.inputValue()), 100, 'The monthly budget survives navigation');
}
