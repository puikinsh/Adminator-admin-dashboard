import assert from 'node:assert/strict';

export async function checkProjects(browser, base) {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      viewport: phone ? { width: 360, height: 680 } : { width: 1440, height: 900 },
      colorScheme: phone ? 'dark' : 'light', hasTouch: phone, reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    page.setDefaultTimeout(7500);
    try {
      await page.goto(`${base}/projects.html`);
      const root = page.locator('[data-projects-page][data-ready="true"]');
      const activate = locator => phone ? locator.tap() : locator.click();
      const button = name => page.getByRole('button', { name, exact: true });
      const link = name => page.locator('main').getByRole('link', { name, exact: true });
      const dialog = page.getByRole('dialog');
      const select = name => dialog.getByRole('combobox', { name, exact: true });
      const field = name => dialog.getByLabel(name, { exact: true });
      const project = root.getByLabel('Switch project');
      await root.waitFor();
      if (!phone) {
        const card = root.locator('[data-task-id="task-pricing"]');
        await card.dragTo(root.locator('[data-stage="review"]'));
        await root.locator('[data-stage="review"] [data-task-id="task-pricing"]').waitFor();
      }
      await activate(button('Milestones'));
      assert.equal(await root.locator('.project-card').count(), 2);
      await activate(button('Timeline'));
      assert.equal(await root.locator('.project-diamond').count(), 2);
      await activate(button('Milestones'));
      await page.reload();
      await root.locator('.project-timeline').waitFor();
      if (!phone) await root.locator('[data-stage="review"][data-task-id="task-pricing"]').waitFor();
      await activate(button('Board'));
      const name = 'Winter release';
      const title = 'Check launch copy';
      await activate(button('New project'));
      await field('Project name').fill(name);
      await activate(button('Create project'));
      const id = await project.inputValue();
      await activate(button('Add your first task'));
      await field('Title').fill(title);
      await field('Start date').fill('2026-12-18');
      await field('Due date').fill('2026-12-20');
      await select('Assignee').selectOption({ label: 'Sara Kim' });
      await select('Priority').selectOption('high');
      await activate(button('Save task'));
      await root.getByLabel(`Move ${title}`).selectOption('doing');
      await page.reload();
      const active = root.locator('[data-stage="doing"]');
      await active.getByText('Sara Kim').waitFor();
      await root.getByLabel('Search tasks').fill('no match');
      await activate(button('Clear filters'));
      await activate(button(`Edit ${title}`));
      assert.equal(await select('Status').inputValue(), 'doing');
      assert.equal(await select('Priority').inputValue(), 'high');
      await activate(button('Cancel'));
      await activate(link('Calendar'));
      const calendar = page.locator('[data-calendar-page][data-ready="true"]');
      await calendar.waitFor();
      assert.equal(await calendar.getByLabel('Filter by project').inputValue(), id);
      assert.equal(await calendar.locator('[data-calendar-agenda] button').count(), 1);
      await activate(calendar.locator('[data-calendar-agenda] button'));
      await field('Due date').fill('2026-12-22');
      await field('Milestone').check();
      await activate(button('Save task'));
      await activate(link('Open board'));
      await active.locator('time[datetime="2026-12-22"]').waitFor();
      await active.getByText('Milestone', { exact: true }).waitFor();

      await page.goto(`${base}/index.html#tasks`);
      const dashboard = page.locator('[data-dashboard-tasks][data-ready="true"]');
      await dashboard.getByLabel('Show tasks for').selectOption(id);
      await dashboard.getByRole('checkbox').check();
      await activate(dashboard.getByRole('link', { name: 'Open board' }));
      await root.locator('[data-stage="done"]').getByText(title).waitFor();
      assert.equal(await root.locator('progress').getAttribute('value'), '1');
      await activate(button('Edit project'));
      await field('Project name').fill('Revised release');
      await activate(button('Save changes'));
      assert.equal(await project.inputValue(), id);
      await activate(button(`Edit ${title}`));
      await activate(button('Delete task'));
      await activate(button('Confirm delete'));
      await button('Add your first task').waitFor();
      await activate(button('Edit project'));
      await activate(button('Delete project'));
      await activate(button('Confirm delete'));
      await page.reload();
      await root.waitFor();
      assert.equal(await project.locator(`option[value="${id}"]`).count(), 0);
      assert.deepEqual(errors, [], 'No project workflow page errors');
    } finally {
      await page.close();
    }
  }
}
