import assert from 'node:assert/strict';

export async function checkTaskWorkflow(page, base) {
  const title = 'Review the May forecast';
  const originalDate = '2026-04-27';
  const newDate = '2026-05-04';
  const board = page.locator('[data-dashboard-tasks][data-ready="true"]');
  const calendar = page.locator('[data-calendar-page][data-ready="true"]');
  const row = board.locator('li[data-task-id]').filter({ hasText: title });
  const agenda = calendar.locator('[data-calendar-agenda]');
  const editor = page.getByRole('dialog');
  const assignee = editor.getByRole('combobox', { name: 'Assignee' });
  const due = editor.getByLabel('Due date', { exact: true });
  const completed = editor.getByRole('checkbox', { name: 'Completed', exact: true });
  const save = editor.getByRole('button', { name: 'Save task' });

  await board.getByRole('button', { name: 'Add task' }).click();
  await editor.getByLabel('Title', { exact: true }).fill(title);
  await assignee.selectOption({ label: 'Sara Kim' });
  await due.fill(originalDate);
  await save.click();
  await row.getByText('Sara Kim', { exact: true }).waitFor();
  assert.equal(await row.locator('time').getAttribute('datetime'), originalDate);

  await row.getByRole('link', { name: 'View in calendar' }).click();
  await calendar.waitFor();
  await editor.getByRole('heading', { name: 'Edit task' }).waitFor();
  assert.equal(await due.inputValue(), originalDate);
  assert.equal(await completed.isChecked(), false);
  await due.fill(newDate);
  await assignee.selectOption({ label: 'Leo Reyes' });
  await save.click();
  const scheduled = agenda.getByRole('button', { name: `Edit task: ${title}`, exact: true });
  await scheduled.waitFor();
  const tasksFilter = calendar.getByRole('checkbox', { name: 'Tasks', exact: true });
  await tasksFilter.uncheck();
  await scheduled.waitFor({ state: 'hidden' });
  await tasksFilter.check();
  await scheduled.click();
  assert.equal(await due.inputValue(), newDate);
  await completed.check();
  await save.click();
  await editor.waitFor({ state: 'hidden' });

  await page.goBack();
  await row.getByText('Leo Reyes', { exact: true }).waitFor();
  assert.equal(await row.getByRole('link', { name: 'View in calendar' })
    .evaluate(link => link === document.activeElement), true, 'Back restores focus to the task link');
  assert.equal(await row.locator('time').getAttribute('datetime'), newDate);
  assert.equal(await row.getByRole('checkbox').isChecked(), true);
  await row.getByRole('checkbox').uncheck();
  await row.getByRole('link', { name: 'View in calendar' }).click();
  await calendar.waitFor();
  await editor.getByRole('heading', { name: 'Edit task' }).waitFor();
  await page.reload();
  await editor.getByRole('heading', { name: 'Edit task' }).waitFor();
  assert.equal(await due.inputValue(), newDate);
  assert.equal(await completed.isChecked(), false);
  await editor.getByRole('button', { name: 'Cancel' }).click();

  await calendar.getByRole('button', { name: 'Add task' }).click();
  const second = 'Prepare the cost report';
  await editor.getByLabel('Title', { exact: true }).fill(second);
  await assignee.selectOption({ label: 'Sara Kim' });
  await due.fill(newDate);
  await save.click();
  await agenda.getByRole('button', { name: `Edit task: ${second}`, exact: true }).waitFor();
  await page.goto(`${base}/index.html#tasks`);
  const secondRow = board.locator('li[data-task-id]').filter({ hasText: second });
  await secondRow.getByText('Sara Kim', { exact: true }).waitFor();
  assert.equal(await secondRow.locator('time').getAttribute('datetime'), newDate);
  assert.equal(await row.count(), 1);
}
