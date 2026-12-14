import assert from 'node:assert/strict';

export async function checkDashboardInsights(page) {
  const root = page.locator('[data-dashboard-insights][data-ready="true"]');
  await root.waitFor();

  const month = root.getByRole('combobox', { name: 'Reporting month' });
  await month.selectOption({ label: 'February 2026' });
  assert.equal(await root.locator('[data-month-revenue]').textContent(), '$56,000');
  assert.equal(await root.locator('[data-month-ytd]').textContent(), '$98,000');
  await root.getByRole('img', { name: /Monthly revenue through February/ }).waitFor();

  const weather = root.getByRole('combobox', { name: 'Temperature unit' });
  await weather.selectOption('C');
  assert.equal(await root.locator('.wx-temp').textContent(), '0°C');
  await page.reload();
  await root.waitFor();
  assert.equal(await weather.inputValue(), 'C');
  assert.deepEqual(await root.locator('.wx-day-temp').allTextContents(), ['0°', '-1°', '-2°', '0°', '-4°', '-2°', '0°']);
  await weather.selectOption('F');
  assert.equal(await root.locator('.wx-temp').textContent(), '32°F');

  await root.getByRole('link', { name: /^Asia-Pacific/ }).click();
  const map = page.locator('[data-vector-explorer][data-ready="true"]');
  await map.waitFor();
  assert.equal(await map.getByRole('combobox', { name: 'Region' }).inputValue(), 'asia-pacific');
  assert.equal(await map.locator('[data-map-total]').textContent(), '328 sessions');
  await page.goBack();
  await root.waitFor();
}
