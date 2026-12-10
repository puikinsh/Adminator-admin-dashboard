import assert from 'node:assert/strict';

export async function checkWorkspace(page, base) {
  const button = name => page.getByRole('button', { name, exact: true });
  const sections = page.getByRole('navigation', { name: 'Workspace sections' });
  const profile = page.getByRole('dialog', { name: 'Member profile' });
  const search = page.getByRole('searchbox', { name: 'Search members' });

  await button('Account menu').click();
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await profile.getByText('john@adminator.app', { exact: true }).waitFor();
  assert.equal(await profile.getByRole('button', { name: 'Save role' }).count(), 0);
  await page.keyboard.press('Escape');
  await page.waitForURL('**/workspace.html#members');

  await sections.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Workspace name').fill('Studio West');
  await page.getByLabel('Default invitation role').selectOption('editor');
  await button('Save changes').click();
  await page.getByRole('heading', { name: 'Studio West workspace' }).waitFor();
  await sections.getByRole('link', { name: /Members/ }).click();
  await button('Invite member').click();
  const invite = page.getByRole('dialog', { name: 'Invite member' });
  assert.equal(await invite.getByRole('combobox').inputValue(), 'editor');
  await invite.getByLabel('Full name').fill('Alex Vale');
  await invite.getByLabel('Email address').fill('alex@example.com');
  await invite.getByRole('button', { name: 'Create invitation' }).click();
  await invite.waitFor({ state: 'hidden' });

  await page.goto(`${base}/datatable.html`);
  await search.fill('alex@example.com');
  await button('View profile for Alex Vale').click();
  await profile.getByText('Pending', { exact: true }).waitFor();
  assert.equal(await profile.getByRole('combobox').inputValue(), 'editor');
  await profile.getByRole('button', { name: 'Cancel invitation' }).click();
  await profile.locator('[data-confirm]').click();
  await page.getByText('No matching members', { exact: true }).waitFor();

  await search.fill('Mira Doe');
  await button('View profile for Mira Doe').click();
  await profile.getByRole('combobox').selectOption('viewer');
  await profile.getByRole('button', { name: 'Save role' }).click();
  await profile.getByRole('button', { name: 'Suspend member' }).click();
  await profile.locator('[data-confirm]').click();
  await profile.getByRole('button', { name: 'Reactivate member' }).click();
  await profile.getByText('Active', { exact: true }).waitFor();
  await profile.getByRole('button', { name: 'Close dialog' }).click();

  await button('Notifications').click();
  const menu = page.getByRole('region', { name: 'Recent workspace activity' });
  await menu.getByText(/restored access for Mira Doe/).waitFor();
  const bounds = await menu.boundingBox();
  const viewport = page.viewportSize();
  assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1 &&
    bounds.y + bounds.height <= viewport.height + 1, 'Notifications must fit inside the viewport');
  await menu.getByRole('link', { name: /View workspace activity/ }).click();
  await page.waitForURL('**/workspace.html#activity');

  const timeline = page.locator('[data-ws-timeline]');
  await timeline.getByText(/restored access for Mira Doe/).waitFor();
  assert.match(await timeline.locator('li').first().textContent(), /restored access for Mira Doe/);
  await timeline.getByText(/cancelled the invitation for Alex Vale/).waitFor();
  await timeline.getByText(/renamed the workspace/).waitFor();
  await page.reload();
  await timeline.getByText(/cancelled the invitation for Alex Vale/).waitFor();
  await sections.getByRole('link', { name: /Members/ }).click();
  await search.fill('Mira Doe');
  await button('View profile for Mira Doe').click();
  assert.equal(await profile.getByRole('combobox').inputValue(), 'viewer');
  await profile.getByText('Active', { exact: true }).waitFor();
  await profile.getByRole('button', { name: 'Close dialog' }).click();
}
