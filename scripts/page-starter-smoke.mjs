import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkPageStarter(page) {
  const builder = page.locator('[data-page-starter][data-ready="true"]');
  const title = builder.getByLabel('Page title', { exact: true });
  const canvas = builder.locator('[data-starter-sections]');
  const section = name => canvas.getByRole('article', { name, exact: true });
  const button = name => builder.getByRole('button', { name, exact: true });
  const field = name => builder.getByLabel(name, { exact: true });
  const metric = 'Weekly signups';
  const note = 'Team update';
  const checklist = 'Release tasks';
  const pageName = 'Launch & review';

  await builder.waitFor();
  assert.equal(await title.inputValue(), 'Untitled dashboard');
  await title.fill(pageName);
  await button('Add note').click();
  await field('Section title').fill('Cancelled note');
  assert(await button('Download HTML').isDisabled());
  await button('Cancel').click();
  assert(await builder.locator('[data-starter-empty]').isVisible());

  await button('Add metric').click();
  await field('Section title').fill(metric);
  await field('Value').fill('128');
  await button('Save changes').click();
  await button('Add note').click();
  await field('Section title').fill(note);
  await field('Note text').fill('Ready for the weekly review.');
  await button('Save changes').click();
  await button('Add checklist').click();
  await field('Section title').fill(checklist);
  await builder.getByLabel(/^Checklist items/).fill('Review metrics\nPublish the update');
  await button('Save changes').click();

  await section(checklist).getByRole('button', { name: /move up/i }).click();
  await section(metric).getByRole('button', { name: /^edit/i }).click();
  await field('Value').fill('132');
  await button('Save changes').click();
  await page.reload();
  await builder.waitFor();
  assert.equal(await title.inputValue(), pageName);
  assert.deepEqual(await canvas.getByRole('heading').allTextContents(), [metric, checklist, note]);
  assert(await canvas.getByText('132', { exact: true }).isVisible());

  const [file] = await Promise.all([page.waitForEvent('download'), button('Download HTML').click()]);
  assert.equal(file.suggestedFilename(), 'page-launch-review.html');
  const html = await readFile(await file.path(), 'utf8');
  const exported = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source, 'text/html');
    return {
      title: doc.querySelector('h1')?.textContent,
      key: doc.body.dataset.active,
      headings: [...doc.querySelectorAll('main h2')].map(heading => heading.textContent),
      checkboxes: doc.querySelectorAll('main input[type="checkbox"]').length,
      shell: ['sidebar', 'topbar', 'footer'].every(part => doc.querySelector(`[data-shell-${part}]`)),
      builder: !!doc.querySelector('[data-page-starter]'),
    };
  }, html);
  assert.deepEqual(exported, {
    title: pageName, key: 'page-launch-review', headings: [metric, checklist, note],
    checkboxes: 2, shell: true, builder: false,
  });

  await section(note).getByRole('button', { name: 'Remove', exact: true }).click();
  await page.reload();
  await builder.waitFor();
  assert.deepEqual(await canvas.getByRole('heading').allTextContents(), [metric, checklist]);
}
