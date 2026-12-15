import assert from 'node:assert/strict';
import { layoutFits } from './responsive-smoke.mjs';

export async function checkLanguages(browser, base, pages) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const packs = new Set();
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const match = url.pathname.match(/\/locale-(es|ar)[.]/);
    if (match) packs.add(match[1]);
    return url.origin === base ? route.continue() : route.abort();
  });
  const ready = lang => page.locator(`html[lang="${lang}"][dir="${lang === 'ar' ? 'rtl' : 'ltr'}"][data-language-ready]`).waitFor();
  const picker = page.locator('.locale-picker');
  async function pick(lang) {
    await page.locator('[data-language]').click();
    await picker.locator(`input[value="${lang}"]`).check();
    assert.equal(await picker.locator('.locale-example bdi').first().getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
    await picker.locator('[type="submit"]').click();
    await ready(lang);
  }
  try {
    await page.goto(`${base}/index.html`);
    await ready('en');
    assert.equal(packs.size, 0);
    await page.locator('[data-language]').click();
    await picker.locator('input[value="ar"]').check();
    await page.keyboard.press('Escape');
    await picker.waitFor({ state: 'detached' });
    await ready('en');
    await pick('es');
    assert.deepEqual([...packs], ['es']);
    assert.match(await page.title(), /Panel/);
    await page.locator('[data-palette-open]').click();
    await page.locator('.palette-input').fill('Informe de ventas');
    await page.getByRole('option', { name: /Informe de ventas/ }).first().waitFor();
    await page.keyboard.press('Escape');
    await page.goto(`${base}/basic-table.html?test=language#orders-table`);
    await ready('es');
    await pick('ar');
    assert.deepEqual([...packs], ['es', 'ar']);
    assert.equal(page.url(), `${base}/basic-table.html?test=language#orders-table`);
    await page.locator('[data-orders-status]').selectOption('Active');
    assert.equal(await page.locator('#orders-table tbody [data-value="Active"]').count(), await page.locator('#orders-table tbody tr').count());
    assert.ok(await page.locator('#orders-table tbody tr').count());
    await page.locator('[data-services-attention]').click();
    assert.equal(await page.locator('#services-table tbody tr:visible').count(), 2);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/index.html`);
    await ready('ar');
    await page.locator('[data-drawer-open]').click();
    const sidebar = page.locator('.d-sidebar');
    await page.waitForFunction(() => Math.abs(document.querySelector('.d-sidebar').getBoundingClientRect().right - innerWidth) < 1);
    await sidebar.locator('a[href="templates.html"]').click();
    await page.waitForURL('**/templates.html*');
    await ready('ar');
    await page.locator('[data-resource-view="orders"]').waitFor();
    assert.equal(await page.locator('h1').innerText(), 'قوالب الصفحات');
    await page.reload();
    await ready('ar');
    await pick('en');
    assert.equal(await page.locator('h1').innerText(), 'Page templates');

    for (const lang of ['es', 'ar']) {
      await page.emulateMedia({ colorScheme: lang === 'es' ? 'light' : 'dark' });
      for (const file of pages) {
        await page.goto(`${base}/${file}?lang=${lang}`, { waitUntil: 'networkidle' });
        await ready(lang);
        if (file === 'sales.html') {
          const retail = page.locator('[data-sales-channel] option[value="retail"]');
          assert.equal(await retail.textContent(), lang === 'es' ? 'Venta minorista' : 'البيع بالتجزئة');
          const label = await page.locator('[data-sales-day]').first().getAttribute('aria-label');
          assert.match(label, lang === 'es' ? /semana anterior/ : /الأسبوع السابق/);
        }
        for (const width of [320, 900, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          if (file === 'calendar.html') {
            const expected = width === 320 ? 'listWeek' : 'dayGridMonth';
            await page.locator(`[data-view="${expected}"][aria-pressed="true"]`).waitFor();
          }
          if (width === 320 && (file === 'signin.html' || file === 'signup.html')) {
            const warning = page.locator('#demo-password-help');
            assert.match(await warning.innerText(), lang === 'es' ? /contraseña/ : /كلمة مرور/);
            const box = await warning.boundingBox();
            const first = await page.locator('.auth-form input').first().boundingBox();
            assert(box && first && box.y >= 0 && box.y + box.height <= Math.min(first.y, 900),
              `${lang}: show the demo warning before the first field on ${file}`);
          }
          if (file === 'projects.html' && width === 320) {
            const options = page.locator('[data-project-assignee] option');
            assert.equal(await options.first().textContent(), lang === 'es' ? 'Todos' : 'الجميع');
            assert.equal(await options.nth(1).textContent(), lang === 'es' ? 'Sin asignar' : 'غير معيّنة');
            // Wider fallback fonts can push the last translated view outside the toolbar.
            const style = await page.addStyleTag({ content: '.project-views > * { letter-spacing: 1px; }' });
            const fits = await page.locator('.project-views').evaluate(views =>
              views.scrollWidth <= views.clientWidth + 1
              && Array.from(views.children).every(view => view.scrollWidth <= view.clientWidth + 1));
            await style.evaluate(node => node.remove());
            assert(fits, `${lang}: project views must fit at ${width}px with wider text`);
          }
          try {
            await page.waitForFunction(layoutFits, { width }, { timeout: 3000 });
          } catch {
            assert.fail(`${lang}: unexpected layout at ${width}px on ${file}`);
          }
        }
        if (file === 'calendar.html') {
          await page.locator('[data-view="listWeek"]').click();
          const date = new URL(page.url()).searchParams.get('date');
          for (const width of [390, 1440]) {
            await page.setViewportSize({ width, height: 900 });
            await page.waitForFunction(layoutFits, { width });
            assert.equal(await page.locator('[data-view="listWeek"]').getAttribute('aria-pressed'), 'true');
            assert.equal(new URL(page.url()).searchParams.get('date'), date);
          }
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
  console.log(`Language, direction, navigation and responsive checks passed for ${pages.length} pages in Spanish and Arabic.`);
}
