import assert from 'node:assert/strict';

export async function checkErrorRecovery(page, base, code) {
  const title = code === 404 ? 'Page not found' : 'Server error';
  await page.getByRole('heading', { level: 1, name: title }).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Recovery actions should fit the viewport');

  const dashboard = page.getByRole('link', { name: 'Back to dashboard', exact: true });
  assert(await dashboard.evaluate(link => link.getBoundingClientRect().height >= 44), 'The dashboard link should be easy to tap');

  if (code === 404) {
    for (const [name, file] of [['Inbox', 'email.html'], ['Calendar', 'calendar.html']]) {
      const shortcut = page.getByRole('link', { name, exact: true });
      assert.equal(await shortcut.evaluate(link => link.href), `${base}/${file}`);
    }
  } else {
    const current = page.url();
    const [response] = await Promise.all([
      page.waitForResponse(response => response.request().isNavigationRequest() && response.url() === current),
      page.getByRole('link', { name: 'Try again', exact: true }).click(),
    ]);
    assert.equal(response.status(), 200);
    await page.getByRole('heading', { level: 1, name: title }).waitFor();
  }

  await dashboard.click();
  await page.waitForURL(`${base}/index.html`);
  assert.match(await page.title(), /dashboard/i);
}

export async function checkRecoveryWithoutJavaScript(browser, base) {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
  try {
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === base) return route.continue();
      return route.abort();
    });
    const assetErrors = [];
    page.on('response', response => {
      if (!response.request().isNavigationRequest() && response.status() >= 400) assetErrors.push(response.url());
    });
    const missing = await page.goto(`${base}/workspace/archive/missing.html?month=12`);
    assert.equal(missing.status(), 404);
    await checkErrorRecovery(page, base, 404);
    await page.goto(`${base}/500.html?report=sales%26costs`);
    await checkErrorRecovery(page, base, 500);
    assert.deepEqual(assetErrors, [], 'Nested error pages should load their assets from the dashboard root');
  } finally {
    await page.close();
  }
}
