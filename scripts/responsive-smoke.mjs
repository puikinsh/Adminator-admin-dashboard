import assert from 'node:assert/strict';

// Check the actual edges after a live resize, including the 1100px sidebar transition.
export function layoutFits({ width }) {
  const viewport = document.documentElement.clientWidth;
  if (window.innerWidth !== width || document.documentElement.scrollWidth > viewport + 1) return false;

  const content = document.querySelector('.content');
  if (!content) {
    const artwork = document.querySelector('.auth-preview-image');
    return !artwork || artwork.getBoundingClientRect().height <= window.innerHeight;
  }
  const sidebar = document.querySelector('.d-sidebar');
  const topbar = document.querySelector('.d-topbar');
  if (!sidebar || !topbar) return false;

  const drawer = getComputedStyle(sidebar).position === 'fixed';
  const rtl = document.documentElement.dir === 'rtl';
  const left = drawer || rtl ? 0 : sidebar.getBoundingClientRect().right;
  const right = drawer || !rtl ? viewport : sidebar.getBoundingClientRect().left;
  const near = (a, b) => Math.abs(a - b) <= 1;
  for (const element of [content, topbar, document.querySelector('.d-footer')]) {
    const rect = element.getBoundingClientRect();
    if (!near(rect.left, left) || !near(rect.right, right)) return false;
  }

  const gutter = parseFloat(getComputedStyle(content).paddingInlineStart);
  const primary = content.querySelector('.hero, .starter-header, .ws-header, .au-heading, .mail-hero, .compose-header, .usage-page, .sales-report');
  if (!primary) return false;
  for (const element of [primary, ...content.querySelectorAll('.compose-editor, .analyst-layout, .mail-shell, .chat-shell, .cal-shell')]) {
    const rect = element.getBoundingClientRect();
    if (!near(rect.left, left + gutter) || !near(rect.right, right - gutter)) return false;
  }
  for (const label of content.querySelectorAll('.kpi-label')) {
    if (label.scrollWidth > label.clientWidth + 1) return false;
  }
  const metrics = content.querySelectorAll('.monthly-footer .stat-cell');
  if (metrics.length === 4 && metrics[2].offsetTop !== metrics[3].offsetTop) return false;

  // Wide workspaces show related panels together. A phone keeps their reading order.
  if (width >= 1920 || width <= 390) {
    for (const [first, second] of [
      ['.analyst-thread', '.analyst-context'],
      ['.sales-trend', '.sales-orders'],
      ['.dev-config', '.dev-inspector'],
      ['.theme-controls', '.theme-preview'],
      ['.usage-trend', '.usage-budget'],
      ['.compose-addresses', '.compose-body'],
      ['.starter-library', '.starter-canvas'],
    ]) {
      const firstPanel = content.querySelector(first);
      if (!firstPanel) continue;
      const a = firstPanel.getBoundingClientRect();
      const b = content.querySelector(second).getBoundingClientRect();
      const overlaps = rtl ? a.left < b.right - 1 : b.left < a.right - 1;
      if (width >= 1920 ? overlaps : b.top < a.bottom - 1) return false;
    }
  }
  return true;
}

async function checkSidebar(page) {
  const sidebar = page.locator('.d-sidebar');
  const opener = page.locator('[data-drawer-open]');
  const group = page.getByRole('button', { name: 'Pages', exact: true });

  await page.setViewportSize({ width: 390, height: 700 });
  await page.locator('.d-sidebar[inert]').waitFor({ state: 'attached' });
  await opener.click();
  assert(await sidebar.locator('[data-drawer-close]').evaluate(button => document.activeElement === button));
  await page.keyboard.press('Escape');
  assert(await opener.evaluate(button => document.activeElement === button));

  // Switching to the rail should dismiss the drawer without opening the active page's flyout.
  await opener.click();
  await page.setViewportSize({ width: 900, height: 300 });
  await page.locator('.main:not([inert])').waitFor();
  await group.waitFor();
  assert.equal(await group.getAttribute('aria-expanded'), 'false');
  await group.press('Space');
  const current = sidebar.locator('[aria-current="page"]');
  await current.waitFor();
  const menu = await sidebar.locator('.nav-item-group.is-open .nav-submenu').boundingBox();
  assert(menu.y >= 0 && menu.y + menu.height <= 300, 'The flyout should fit a short screen');
  await current.press('Escape');
  assert(await group.evaluate(button => document.activeElement === button));
  assert.equal(await group.getAttribute('aria-expanded'), 'false');
}

export async function checkResponsiveLayouts(browser, base, pages) {
  const widths = [3440, 2560, 1920, 1280, 1100, 1101, 820, 390, 320, 1440];
  const context = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce', viewport: { width: widths[0], height: 900 } });
  await context.addInitScript(() => localStorage.setItem('dash26-theme', 'invalid'));
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  try {
    for (const file of pages) {
      const page = await context.newPage();
      await page.goto(`${base}/${file}`, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark', `${file} should fall back to the system preference`);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        try {
          await page.waitForFunction(layoutFits, { width }, { timeout: 3000 });
        } catch {
          const edges = await page.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            document: document.documentElement.scrollWidth,
            content: document.querySelector('.content')?.getBoundingClientRect().toJSON(),
          }));
          assert.fail(`${file} at ${width}px has overflow or misaligned page edges: ${JSON.stringify(edges)}`);
        }
      }
      if (file === 'blank.html') await checkSidebar(page);
      await page.close();
    }
  } finally {
    await context.close();
  }
  console.log(`Responsive layout checks passed: ${widths.length} widths across ${pages.length} pages.`);
}
