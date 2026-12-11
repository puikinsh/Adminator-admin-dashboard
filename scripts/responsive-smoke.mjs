import assert from 'node:assert/strict';

// Check the actual edges after a live resize, including the 1100px sidebar transition.
function layoutFits({ width }) {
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
  const left = drawer ? 0 : sidebar.getBoundingClientRect().right;
  const near = (a, b) => Math.abs(a - b) <= 1;
  for (const element of [content, topbar, document.querySelector('.d-footer')]) {
    const rect = element.getBoundingClientRect();
    if (!near(rect.left, left) || !near(rect.right, viewport)) return false;
  }

  const gutter = parseFloat(getComputedStyle(content).paddingInlineStart);
  const primary = content.querySelector('.hero, .starter-header, .ws-header, .au-heading, .mail-hero, .compose-header, .usage-page, .sales-report');
  if (!primary) return false;
  for (const element of [primary, ...content.querySelectorAll('.compose-editor, .analyst-layout, .mail-shell, .chat-shell, .cal-shell')]) {
    const rect = element.getBoundingClientRect();
    if (!near(rect.left, left + gutter) || !near(rect.right, viewport - gutter)) return false;
  }
  // Wide workspaces show related panels together. A phone keeps their reading order.
  if (width >= 1920 || width <= 390) {
    for (const [first, second] of [
      ['.analyst-thread', '.analyst-context'],
      ['.sales-trend', '.sales-orders'],
      ['.usage-trend', '.usage-budget'],
      ['.compose-addresses', '.compose-body'],
      ['.starter-library', '.starter-canvas'],
    ]) {
      const firstPanel = content.querySelector(first);
      if (!firstPanel) continue;
      const a = firstPanel.getBoundingClientRect();
      const b = content.querySelector(second).getBoundingClientRect();
      if (width >= 1920 ? b.left < a.right - 1 : b.top < a.bottom - 1) return false;
    }
  }
  return true;
}

export async function checkResponsiveLayouts(browser, base, pages) {
  const widths = [3440, 2560, 1920, 1280, 1100, 1101, 820, 390, 320, 1440];
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: widths[0], height: 900 } });
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  try {
    for (const file of pages) {
      const page = await context.newPage();
      await page.goto(`${base}/${file}`, { waitUntil: 'networkidle' });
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
      await page.close();
    }
  } finally {
    await context.close();
  }
  console.log(`Responsive layout checks passed: ${widths.length} widths across ${pages.length} pages.`);
}
