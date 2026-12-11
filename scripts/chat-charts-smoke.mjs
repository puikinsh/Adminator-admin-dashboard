import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkMemberChat(page, base) {
  const name = 'Carla Brun';
  const text = 'Could you review the forecast before the team meeting?';
  const chat = page.locator('[data-chat-page][data-ready="true"]');
  const composer = chat.getByRole('textbox', { name: 'Message', exact: true });
  const conversation = chat.locator('[data-chat-list]').getByRole('link', { name, exact: true });
  await page.goto(`${base}/chat.html`);
  await chat.waitFor();
  assert.equal(await conversation.count(), 0, 'Unmessaged members stay out of conversations');

  const newMessage = chat.getByRole('button', { name: 'New message', exact: true });
  await newMessage.click();
  const picker = page.getByRole('dialog', { name: 'New message', exact: true });
  const search = picker.getByRole('searchbox', { name: 'Search members' });
  await search.fill('No matching contact');
  await picker.getByText('No matching members.', { exact: true }).waitFor();
  await search.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  await newMessage.and(page.locator(':focus')).waitFor();
  await newMessage.click();
  const member = picker.getByRole('link', { name, exact: true });
  await member.waitFor();
  for (const unavailable of ['John Doe', 'Yuki Tanaka', 'Paolo Vega']) {
    assert.equal(await picker.getByRole('link', { name: unavailable, exact: true }).count(), 0);
  }
  await search.fill('Carla');
  await member.click();
  const threadPath = url => url.pathname.endsWith('/chat.html') && url.searchParams.get('thread') === 'USR-1033';
  await page.waitForURL(threadPath);
  await chat.getByRole('heading', { name, exact: true }).waitFor();
  await composer.fill(text);
  await page.reload();
  await composer.waitFor();
  assert.equal(await composer.inputValue(), text, 'A draft survives in a newly opened conversation');

  await page.goto(`${base}/datatable.html`);
  await page.getByRole('searchbox', { name: 'Search members' }).fill(name);
  await page.getByRole('button', { name: 'View profile for Carla Brun' }).click();
  const profile = page.getByRole('dialog', { name: 'Member profile' });
  await profile.getByRole('link', { name: 'Message Carla Brun' }).click();
  await page.waitForURL(threadPath);
  await composer.waitFor();
  assert.equal(await composer.inputValue(), text, 'The directory reopens the same draft');
  await chat.getByRole('button', { name: 'Send', exact: true }).click();
  const historyMessage = chat.locator('[data-chat-messages]').getByText(text, { exact: true });
  await historyMessage.waitFor();
  await page.reload();
  await historyMessage.waitFor();
  assert.equal(await historyMessage.count(), 1);
  assert.equal(await composer.inputValue(), '');

  await page.goto(`${base}/chat.html`);
  await conversation.waitFor();
  assert.equal(await conversation.count(), 1, 'The member has one conversation across entry points');
  await page.getByRole('button', { name: 'Messages', exact: true }).click();
  const recent = page.getByRole('navigation', { name: 'Recent chats' });
  const latest = recent.getByRole('link').filter({ hasText: name });
  await latest.getByText(text, { exact: true }).waitFor();
  await latest.click();
  await page.waitForURL(threadPath);
  await historyMessage.waitFor();
}

async function checkPng(page, root, canvas) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    root.getByRole('button', { name: 'Export PNG', exact: true }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'revenue-by-quarter.png');
  const png = await readFile(await download.path());
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const dimensions = await canvas.evaluate(el => ({ width: el.width, height: el.height }));
  assert.equal(png.readUInt32BE(16), dimensions.width);
  assert(png.readUInt32BE(20) > dimensions.height, 'The PNG includes both its title and the chart');

  const { corner, background, hasPlot } = await root.evaluate(async (el, { bytes, height }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${bytes}`;
    await img.decode();
    const context = document.createElement('canvas').getContext('2d');
    context.drawImage(img, 0, 0);
    const pixel = () => [...context.getImageData(0, 0, 1, 1).data];
    const first = pixel();
    context.fillStyle = getComputedStyle(el).getPropertyValue('--bg-card').trim();
    context.fillRect(0, 0, 1, 1);
    const fill = pixel();
    context.drawImage(img, 0, img.height - height, img.width, height, 0, 0, 100, 100);
    const plot = context.getImageData(0, 0, 100, 100).data;
    const hasPlot = plot.some((channel, index) => channel !== fill[index % 4]);
    return { corner: first, background: fill, hasPlot };
  }, { bytes: png.toString('base64'), height: dimensions.height });
  assert.deepEqual(corner, background, 'The PNG has the current theme background');
  assert(hasPlot, 'The exported plot contains chart data below the title');
}

async function checkAnnualBarColors(canvas) {
  const colors = await canvas.evaluate(el => {
    const styles = getComputedStyle(el);
    // Inspect a horizontal slice through both bars, away from the axes and legend.
    const pixels = el.getContext('2d').getImageData(0, Math.floor(el.height * 0.55), el.width, 1).data;
    const swatch = document.createElement('canvas').getContext('2d');
    return ['--primary', '--t-muted'].map(token => {
      swatch.fillStyle = styles.getPropertyValue(token).trim();
      swatch.fillRect(0, 0, 1, 1);
      const [r, g, b] = swatch.getImageData(0, 0, 1, 1).data;
      let run = 0;
      let longest = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const match = pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b && pixels[i + 3] === 255;
        run = match ? run + 1 : 0;
        longest = Math.max(run, longest);
      }
      return { token, longest };
    });
  });
  for (const { token, longest } of colors) {
    assert(longest >= 12, `Expected a solid annual revenue bar in ${token}, found ${longest} consecutive pixels`);
  }
}

export async function checkChartExplorer(page) {
  const root = page.locator('[data-chart-explorer][data-ready="true"]');
  const button = name => root.getByRole('button', { name, exact: true });
  const canvas = root.locator('canvas[data-chart-key="revenue-line"]');
  const table = group => root.getByRole('table', { name: `Revenue by ${group}`, exact: true });
  async function checkTable(group, count, label, current, previous) {
    const data = table(group);
    if (!await data.isVisible()) await button('View data').click();
    const row = data.getByRole('row').filter({ has: page.getByText(label, { exact: true }) });
    await row.getByText(current, { exact: true }).waitFor();
    await row.getByText(previous, { exact: true }).waitFor();
    assert.equal(await data.locator('tbody tr').count(), count);
  }

  await root.waitFor();
  assert.equal(await button('Month').getAttribute('aria-pressed'), 'true');
  await checkTable('month', 12, 'Jan', '$42,000', '$38,000');
  await button('Year').click();
  await checkTable('year', 1, 'Full year', '$1,246,000', '$926,000');
  const toggleTheme = page.getByRole('button', { name: 'Toggle theme' });
  await checkAnnualBarColors(canvas);
  await toggleTheme.click();
  await checkAnnualBarColors(canvas);
  await toggleTheme.click();
  await button('Quarter').click();
  await page.waitForURL(url => url.searchParams.get('group') === 'quarter');
  await page.goBack();
  await table('year').waitFor();
  assert.equal(await button('Year').getAttribute('aria-pressed'), 'true');
  await page.goForward();
  await table('quarter').waitFor();
  await page.reload();
  await root.waitFor();
  assert.equal(await button('Quarter').getAttribute('aria-pressed'), 'true');
  await checkTable('quarter', 4, 'Q1', '$148,000', '$128,000');
  const theme = await page.locator('html').getAttribute('data-theme');
  await toggleTheme.click();
  assert.notEqual(await page.locator('html').getAttribute('data-theme'), theme);
  assert.equal(await button('Quarter').getAttribute('aria-pressed'), 'true');
  await checkPng(page, root, canvas);
  await toggleTheme.click();
}
