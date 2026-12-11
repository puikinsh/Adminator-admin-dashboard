import assert from 'node:assert/strict';

export async function checkProfileForm(page) {
  const form = page.locator('[data-profile-form][data-ready="true"]');
  const first = form.getByRole('textbox', { name: /^First name\b/ });
  const email = form.getByRole('textbox', { name: /^Work email\b/ });
  const updates = form.getByRole('checkbox', { name: 'Weekly product updates' });
  const updatesLabel = form.getByText('Weekly product updates', { exact: true });
  const save = form.getByRole('button', { name: 'Save profile' });
  const status = form.locator('[data-profile-status]');
  const receiveUpdates = !(await updates.isChecked());

  await first.fill('Avery');
  await updatesLabel.click();
  await email.fill('invalid');
  await save.click();
  assert.equal(await email.getAttribute('aria-invalid'), 'true');
  await email.and(page.locator(':focus')).waitFor();
  await form.getByText('Enter a valid email address.', { exact: true }).waitFor();

  await page.reload();
  await status.filter({ hasText: 'Draft restored.' }).waitFor();
  assert.equal(await first.inputValue(), 'Avery');
  assert.equal(await email.inputValue(), 'invalid');
  assert.equal(await updates.isChecked(), receiveUpdates);
  await email.fill('avery@example.test');
  await save.click();
  await status.filter({ hasText: 'Profile saved.' }).waitFor();
  await page.reload();
  await form.waitFor();
  assert.equal(await email.inputValue(), 'avery@example.test');
  assert.equal(await updates.isChecked(), receiveUpdates);

  await first.fill('Temporary');
  await updatesLabel.click();
  await form.getByRole('button', { name: 'Discard draft' }).click();
  await status.filter({ hasText: 'Draft discarded.' }).waitFor();
  assert.equal(await first.inputValue(), 'Avery');
  assert.equal(await updates.isChecked(), receiveUpdates);
  await page.reload();
  await form.waitFor();
  assert.equal(await first.inputValue(), 'Avery');
}

export async function checkUiElements(page) {
  const ui = page.locator('[data-ui-elements][data-ready="true"]');
  const projectTabs = ui.getByRole('tablist', { name: 'Project details' });
  const periods = ui.getByRole('tablist', { name: 'Task activity period' });
  const overview = projectTabs.getByRole('tab', { name: 'Overview' });
  const billing = projectTabs.getByRole('tab', { name: 'Billing' });
  const week = periods.getByRole('tab', { name: 'Week' });
  const month = periods.getByRole('tab', { name: 'Month' });

  await overview.press('End');
  await ui.getByRole('tabpanel', { name: 'Billing' }).waitFor();
  assert.equal(await billing.getAttribute('aria-selected'), 'true');
  await billing.and(page.locator(':focus')).waitFor();
  assert.equal(await week.getAttribute('aria-selected'), 'true');
  await week.press('ArrowRight');
  await ui.getByRole('tabpanel', { name: 'Month' }).waitFor();
  assert.equal(await month.getAttribute('aria-selected'), 'true');
  assert.equal(await billing.getAttribute('aria-selected'), 'true');
  await billing.press('ArrowRight');
  await ui.getByRole('tabpanel', { name: 'Overview' }).waitFor();
  assert.equal(await ui.getByRole('tabpanel', { name: 'Billing' }).count(), 0);

  const project = ui.locator('[data-sample-project]');
  const launch = ui.getByRole('button', { name: 'Delete sample project' });
  const dialog = ui.getByRole('dialog', { name: 'Delete Northwind dashboard?' });
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  const undo = ui.getByRole('button', { name: 'Undo', exact: true });
  await launch.click();
  await cancel.waitFor();
  await cancel.and(page.locator(':focus')).waitFor();
  await cancel.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await launch.and(page.locator(':focus')).waitFor();
  await launch.click();
  await dialog.getByRole('button', { name: 'Delete project', exact: true }).click();
  await undo.waitFor();
  assert.equal(await launch.isVisible(), false);
  assert.equal(await project.isVisible(), false);
  await undo.and(page.locator(':focus')).waitFor();
  await undo.click();
  await project.waitFor();
  await launch.waitFor();
  await launch.and(page.locator(':focus')).waitFor();

  const dismiss = ui.getByRole('button', { name: 'Dismiss release alert' });
  await dismiss.click();
  await dismiss.waitFor({ state: 'hidden' });
  await ui.getByRole('button', { name: 'Restore alerts' }).click();
  await dismiss.and(page.locator(':focus')).waitFor();

  const syncDetails = ui.getByRole('button', { name: 'Sync details' });
  await syncDetails.click();
  const tip = ui.getByRole('tooltip', { name: 'Last sync 3 minutes ago' });
  await tip.waitFor();
  await syncDetails.press('Escape');
  await tip.waitFor({ state: 'hidden' });
}
