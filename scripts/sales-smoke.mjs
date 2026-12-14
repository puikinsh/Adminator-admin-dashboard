import assert from 'node:assert/strict';
import { text } from 'node:stream/consumers';

const readyReport = '[data-sales-report][data-ready="true"]';

function assertContext(url, expected) {
  assert.deepEqual(Object.fromEntries(new URL(url).searchParams), expected, 'Keep the selected report context');
}

async function assertFitsViewport(page) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    'The workspace should fit the viewport without horizontal page scrolling');
}

export async function checkDashboardSalesLinks(page) {
  const revenue = await page.locator('.sales-summary-total').textContent();
  await page.locator('[data-analyst-open]').click();
  const dialog = page.locator('[data-analyst-dialog]');
  await dialog.waitFor();
  assert((await dialog.locator('[data-analyst-answer]').first().textContent()).includes(revenue));
  await dialog.locator('[data-analyst-close]').click();
  await page.getByRole('link', { name: 'Check all sales' }).click();
  await page.locator(readyReport).waitFor();
  assert.equal(new URL(page.url()).hash, '#orders');
  assert.equal(await page.locator('[data-sales-revenue]').textContent(), revenue);
}

export async function checkSalesWorkflow(page) {
  const filters = { period: 'prior', channel: 'retail', day: '2026-11-25' };
  await page.locator(readyReport).waitFor();
  await assertFitsViewport(page);
  await page.locator('[data-sales-period]').selectOption(filters.period);
  await page.locator('[data-sales-channel]').selectOption(filters.channel);
  const day = page.locator(`[data-sales-day="${filters.day}"]`);
  await day.focus();
  await page.keyboard.press('Enter');
  assert.equal(await day.getAttribute('aria-pressed'), 'true');
  assertContext(page.url(), filters);
  const orders = page.locator('[data-sales-order]');
  const ids = await orders.allTextContents();
  assert(ids.length > 0, 'Selected date and channel have orders to inspect');
  const revenue = await page.locator('[data-sales-revenue]').textContent();
  assert((await day.getAttribute('aria-label')).includes(revenue), 'Selected bar agrees with the revenue card');

  await orders.first().click();
  assert.equal(await orders.first().getAttribute('aria-expanded'), 'true');
  const detail = page.locator(`#${await orders.first().getAttribute('aria-controls')}`);
  assert(await detail.isVisible());
  assert((await detail.textContent()).includes(filters.day));

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-sales-export]').click(),
  ]);
  assert(download.suggestedFilename().endsWith('.csv'));
  const csv = await text(await download.createReadStream());
  const [, ...records] = csv.trimEnd().split(/\r?\n/);
  assert.deepEqual(records.map(line => line.split(',')[0].replaceAll('"', '')), ids, 'CSV contains exactly the displayed orders');
  assert(records.every(line => line.includes(filters.day) && line.includes('Retail')));

  await page.locator('[data-sales-save]').click();
  await page.goto(new URL('sales.html', page.url()).href);
  await page.locator(readyReport).waitFor();
  await page.locator('[data-sales-channel]').selectOption('partner');
  await page.locator('[data-sales-day="2026-12-06"]').click();
  assert.equal(await orders.count(), 0);
  assert.equal(await page.locator('[data-sales-revenue]').textContent(), '$0.00');
  assert.match(await page.locator('[data-sales-rows]').textContent(), /no orders/i);
  await page.locator('[data-sales-restore]').click();
  assertContext(page.url(), filters);
  assert.deepEqual(await orders.allTextContents(), ids);

  const explain = page.locator('[data-analyst-open]');
  await explain.click();
  const dialog = page.locator('[data-analyst-dialog]');
  await dialog.waitFor();
  assert((await dialog.locator('[data-analyst-answer]').textContent()).includes(revenue));
  const viewport = page.viewportSize();
  if (viewport.width === 390) {
    await page.setViewportSize({ width: 640, height: 375 });
    const send = await dialog.locator('[data-analyst-send]').boundingBox();
    assert(send.y + send.height <= 375, 'The analyst composer fits in landscape');
    await page.setViewportSize(viewport);
  }
  const fullPage = await dialog.locator('[data-analyst-expand]').getAttribute('href');
  assertContext(new URL(fullPage, page.url()), filters);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert(await explain.evaluate(node => node === document.activeElement), 'Return keyboard focus to Explain this chart');
  await explain.click();
  await dialog.locator('[data-analyst-orders]').click();
  await page.waitForURL(url => url.hash === '#orders');
  await dialog.waitFor({ state: 'detached' });
  assertContext(page.url(), filters);
  assert.deepEqual(await orders.allTextContents(), ids, 'Analyst evidence opens the same order set');

  await page.keyboard.press('Control+k');
  const palette = page.locator('.palette-input');
  await palette.fill('AI sales analyst');
  await palette.press('Enter');
  await page.waitForURL(url => url.pathname.endsWith('/analyst.html'));
  assertContext(page.url(), filters);
  await page.locator('[data-analyst-page] [data-analyst-answer]').waitFor();
  assert((await page.locator('[data-analyst-answer]').textContent()).includes(revenue));
}

export async function checkAnalystConversation(page) {
  const host = page.locator('[data-analyst-page]');
  const answers = host.locator('[data-analyst-answer]');
  await answers.first().waitFor();
  await assertFitsViewport(page);
  const suggestion = host.locator('[data-analyst-suggestion]').filter({ hasText: 'average order' });
  // Cancel in the same event turn so CI speed cannot race the demo response.
  await suggestion.evaluate(button => {
    button.click();
    const stop = button.closest('form').querySelector('[data-analyst-stop]');
    if (stop.hidden) throw new Error('Pending response must be stoppable');
    stop.click();
  });
  await host.locator('[data-analyst-retry]').click();
  await answers.nth(1).waitFor();
  assert.match(await answers.nth(1).textContent(), /average order/i);
  assert(await answers.nth(1).locator('[data-analyst-orders]').isVisible());
  const question = host.locator('[data-analyst-question]');
  await question.fill('How much snow will fall tomorrow?');
  await question.press('Enter');
  await answers.nth(2).waitFor();
  assert.match(await answers.nth(2).textContent(), /insufficient data/i);
  assert.equal(await answers.nth(2).locator('[data-analyst-orders]').count(), 0);
}

export async function checkAnalystWorkspace(browser, base) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const btn = name => page.getByRole('button', { name, exact: true });
  const input = page.locator('[data-analyst-question]');
  const answers = page.locator('[data-analyst-answer]');
  const selectChat = async name => {
    if (await btn('Chats').isVisible()) await btn('Chats').tap();
    await page.locator('[data-chat-id]').filter({ hasText: name }).tap();
  };

  try {
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    await page.goto(`${base}/sales.html?period=prior&channel=partner`);
    await page.getByRole('link', { name: 'Explain this chart' }).tap();
    await input.fill('ORD-10522');
    await btn('Close sales analyst').tap();
    await page.locator('[data-analyst-dialog]').waitFor({ state: 'detached' });
    await page.reload();
    await page.getByRole('link', { name: 'Explain this chart' }).tap();
    assert.equal(await input.inputValue(), 'ORD-10522');
    await page.locator('[data-analyst-expand]').tap();
    await page.locator('[data-analyst-page] textarea').waitFor();
    assert.equal(await input.inputValue(), 'ORD-10522');
    await btn('Send').tap();
    await answers.nth(1).waitFor();
    assert.match(await answers.nth(1).textContent(), /Felt desk mat/);
    const orderChat = page.url();
    await answers.nth(1).getByRole('link').tap();
    await page.locator('[data-sales-order="ORD-10522"][aria-expanded="true"]').waitFor();
    await page.goto(orderChat);

    await btn('New chat').tap();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Chat name').fill('Revenue review');
    await dialog.getByLabel('Report week').selectOption('week');
    await dialog.getByLabel('Channel').selectOption('all');
    await btn('Start chat').tap();
    await page.getByRole('heading', { name: 'Revenue review' }).waitFor();
    assert.equal(await answers.count(), 1);
    await input.fill('How many orders?');
    await btn('Send').tap();
    await answers.nth(1).waitFor();
    assert.match(await answers.nth(1).textContent(), /47 orders/);
    await input.fill('What about Retail?');
    await selectChat('Online store');
    assert.equal(await input.inputValue(), '');
    await page.reload();
    await selectChat('Revenue review');
    assert.equal(await input.inputValue(), 'What about Retail?');
    await input.press('Enter');
    await answers.nth(2).waitFor();
    assert.match(await answers.nth(2).textContent(), /19 orders/);
    await page.reload();
    await btn('And last week?').tap();
    await answers.nth(3).waitFor();
    assert.match(await answers.nth(3).textContent(), /17 orders/);
    assert.equal(await answers.nth(3).getByRole('link').getAttribute('href'), 'sales.html?period=prior&channel=retail#orders');
    assert.equal(await input.inputValue(), '');

    const history = page.locator('.analyst-history');
    const atBottom = () => page.waitForFunction(() => {
      const feed = document.querySelector('.analyst-history');
      return feed.scrollHeight - feed.clientHeight - feed.scrollTop < 2;
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await atBottom();
    await page.setViewportSize({ width: 320, height: 620 });
    await atBottom();
    await history.evaluate(feed => new Promise(resolve => {
      feed.addEventListener('scroll', () => resolve(), { once: true });
      feed.scrollTop = 0;
    }));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForFunction(() => document.querySelector('.analyst-history').clientWidth > 500);
    assert.equal(await history.evaluate(feed => feed.scrollTop), 0, 'Reading older replies survives a resize');
    await btn('Edit chat').click();
    await dialog.getByLabel('Chat name').fill('Quarterly review');
    await btn('Save changes').click();
    await page.goto(`${base}/blank.html`);
    await btn('Open command palette').click();
    await page.getByRole('combobox', { name: 'Search workspace' }).fill('Quarterly review');
    await page.locator('[data-group="Analyst"]').click();
    await answers.nth(3).waitFor();
    await btn('Edit chat').click();
    await btn('Delete chat').click();
    await btn('Keep chat').click();
    await btn('Delete chat').click();
    await btn('Delete chat').click();
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    await answers.first().waitFor();
    assert.equal(await page.locator('[data-chat-id]').filter({ hasText: 'Quarterly review' }).count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
