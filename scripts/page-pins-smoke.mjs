import assert from 'node:assert/strict';

export async function checkPagePins(page, base) {
  const trigger = page.getByRole('button', { name: 'Open command palette' });
  const dialog = page.getByRole('dialog', { name: 'Command palette' });
  const pin = dialog.getByRole('button', { name: 'Pin this page', exact: true });
  const unpin = dialog.getByRole('button', { name: 'Unpin this page', exact: true });
  const first = dialog.getByRole('option').first();

  await trigger.click();
  await pin.click();
  assert.match(await first.textContent(), /Blank page starter\s*Pinned/);
  await unpin.press('Escape');
  assert(await trigger.evaluate(button => button === document.activeElement));

  // Return through the palette from another page after a fresh load.
  await page.goto(`${base}/buttons.html`);
  await page.locator('[data-button-playground][data-ready="true"]').waitFor();
  await trigger.click();
  await first.click();
  await page.waitForURL(`${base}/blank.html`);
  await page.locator('[data-page-starter][data-ready="true"]').waitFor();
  await trigger.click();
  await unpin.click();
  assert(!/Pinned/.test(await first.textContent()));
  await dialog.getByRole('button', { name: 'Close search' }).click();
}
