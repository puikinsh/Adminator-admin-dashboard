import assert from 'node:assert/strict';
import { readdir, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { checkLanguages } from './language-smoke.mjs';
import { checkResponsiveLayouts } from './responsive-smoke.mjs';
import { startPreview } from './preview.mjs';
import { checkAnalystConversation, checkAnalystWorkspace, checkDashboardSalesLinks, checkSalesWorkflow } from './sales-smoke.mjs';
import { checkCalendar, checkChat } from './communications-smoke.mjs';
import { checkPagePins } from './page-pins-smoke.mjs';
import { checkDashboardLayouts } from './dashboard-layout-smoke.mjs';
import { checkWorkspaceSearch } from './workspace-search-smoke.mjs';
import { checkDashboardInsights } from './dashboard-insights-smoke.mjs';
import { checkConnectedWorkflows } from './connected-workflows-smoke.mjs';
import { checkDeveloperTools } from './developer-smoke.mjs';
import { checkBilling } from './billing-smoke.mjs';
import { checkThemeCustomizer } from './theme-smoke.mjs';
import { checkProjects } from './projects-smoke.mjs';
import { checkTaskWorkflow } from './tasks-smoke.mjs';
import { checkProfileForm, checkUiElements } from './components-smoke.mjs';
import { checkChartExplorer, checkMemberChat } from './chat-charts-smoke.mjs';
import { checkButtonPlayground, checkBasicTable } from './buttons-tables-smoke.mjs';
import { checkOfficeMap, checkVectorMap } from './maps-smoke.mjs';
import { checkAuthFlow, checkGuestLink } from './auth-smoke.mjs';
import { checkErrorRecovery, checkRecoveryWithoutJavaScript } from './error-smoke.mjs';
import { checkPageStarter } from './page-starter-smoke.mjs';
import { checkMail } from './mail-smoke.mjs';
import { checkOperations } from './operations-smoke.mjs';
import { checkTableViews, checkWorkspace } from './workspace-smoke.mjs';

const pages = (await readdir(new URL('../src/', import.meta.url))).filter(f => f.endsWith('.html'));
assert(pages.length > 0, 'Expected page templates in src/');
const server = await startPreview(0);
const base = `http://127.0.0.1:${server.address().port}`;
let browser;
let count = 0;
try {
  assert.equal((await fetch(`${base}/%2e%2e%2fpackage.json`)).status, 403);
  assert.equal((await fetch(`${base}/%zz`)).status, 400);
  browser = await chromium.launch();
  await checkRecoveryWithoutJavaScript(browser, base);
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
      // Keep CI deterministic: exercise local assets, not third-party fonts/maps.
      await context.route('**/*', route => {
        if (new URL(route.request().url()).origin === base) return route.continue();
        return route.abort();
      });
      for (const file of pages) {
        const page = await context.newPage();
        const errors = [];
        const features = new Set();
        page.on('pageerror', error => errors.push(error.message));
        page.on('response', response => {
          if (response.url().startsWith(base) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
        });
        page.on('requestfailed', request => {
          if (request.url().startsWith(base)) errors.push(`Failed request: ${request.url()}`);
        });
        page.on('request', request => {
          const feature = new URL(request.url()).pathname.match(/\/(?:vendor-)?(chartjs|fullcalendar|jsvectormap|sales-report|sales-analyst|ai-usage|developer-tools|resource-page|theme-customizer|billing|projects|automations|workspace|member-directory|workspace-notifications|mail-inbox|mail-compose|team-chat|calendar-page|recent-chats|dashboard-tasks|profile-form|ui-elements|chart-explorer|button-playground|basic-table|office-map|vector-explorer|auth-forms|page-starter|dashboard-insights)(?:\.[\w-]+)?\.(?:js|css)$/);
          if (feature) features.add(feature[1]);
        });
        try {
          assert.equal((await page.goto(`${base}/${file}`)).status(), 200);
          const hasShell = await page.locator('.shell').count();
          if (hasShell) await page.locator('.d-sidebar').waitFor({ state: 'attached' });
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
          const expected = [];
          if (await page.locator('canvas[data-chart-key]').count()) {
            expected.push('chartjs');
            if (file === 'index.html') {
              await page.locator('[data-dashboard-insights][data-ready="true"]').waitFor();
              if (width === 390) assert(!features.has('chartjs'), 'Chart.js loaded while offscreen');
              await page.locator('[data-chart-key="dashboard-monthly"]').scrollIntoViewIfNeeded();
            }
            await page.waitForFunction(() => [...document.querySelectorAll('canvas[data-chart-key]')].every(canvas => {
              const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
              return pixels.some((value, index) => index % 4 === 3 && value > 0);
            }));
          }
          if (await page.locator('[data-vmap]').count()) {
            expected.push('vector-explorer', 'jsvectormap');
            await page.locator('[data-vmap] svg path').first().waitFor({ state: 'attached' });
          }
          if (await page.locator('[data-fc]').count()) {
            expected.push('fullcalendar', 'calendar-page');
            await page.locator('[data-calendar-page][data-ready="true"]').waitFor();
            const initial = page.locator('.cal-view-tab.is-active');
            assert.equal((await initial.textContent()).trim(), width === 390 ? 'Agenda' : 'Month');
            await page.getByRole('button', { name: 'Month', exact: true }).click();
            await page.locator('.fc-dow').first().waitFor({ state: 'attached' });
            for (const view of ['Week', 'Day', 'Agenda', 'Month']) {
              await page.locator('.cal-view-tab', { hasText: view }).click();
              assert.equal(await page.locator('.cal-view-tab.is-active').textContent(), view);
            }
          }
          if (hasShell) {
            if (width === 390) {
              await page.locator('[data-drawer-open]').click();
              await page.locator('.drawer-backdrop').click({ position: { x: 380, y: 100 } });
              assert.equal(await page.locator('body').evaluate(el => el.classList.contains('has-drawer-open')), false);
            }
            await page.locator('[data-palette-open]').click();
            await page.locator('.palette-input').fill('toggle theme');
            await page.locator('.palette-result').click();
            assert.equal(await page.locator('html').getAttribute('data-theme'), theme === 'light' ? 'dark' : 'light');
            await page.locator('#themeToggle').click();
            assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
          }
          if (file === 'email.html' || file === 'compose.html') {
            const editor = file === 'compose.html';
            expected.push(editor ? 'mail-compose' : 'mail-inbox');
            await page.locator(editor ? '[data-compose-page][data-ready="true"]' : '[data-inbox-page][data-ready="true"]').waitFor();
          }
          if (file === 'signin.html' || file === 'signup.html') {
            expected.push('auth-forms');
            await page.locator('[data-auth-page][data-ready="true"]').waitFor();
          }
          if (file === 'blank.html') {
            expected.push('page-starter');
            await page.locator('[data-page-starter][data-ready="true"]').waitFor();
          }
          if (file === 'google-maps.html') {
            expected.push('office-map');
            await page.locator('[data-office-map][data-ready="true"]').waitFor();
          }
          if (file === 'buttons.html') {
            expected.push('button-playground');
            await page.locator('[data-button-playground][data-ready="true"]').waitFor();
          }
          if (file === 'basic-table.html') {
            expected.push('basic-table');
            await page.locator('[data-basic-table][data-ready="true"]').waitFor();
          }
          if (file === 'charts.html') {
            expected.push('chart-explorer');
            await page.locator('[data-chart-explorer][data-ready="true"]').waitFor();
          }
          if (file === 'chat.html') {
            expected.push('team-chat');
            await page.locator('[data-chat-page][data-ready="true"]').waitFor();
          }
          if (file === 'index.html') {
            expected.push('dashboard-insights', 'dashboard-tasks', 'recent-chats');
            await page.locator('[data-dashboard-insights][data-ready="true"]').waitFor();
            await page.locator('[data-dashboard-tasks][data-ready="true"]').waitFor();
            await page.locator('[data-quick-chat-messages] .chat-row').first().waitFor({ state: 'attached' });
          }
          if (file === 'forms.html') {
            expected.push('profile-form');
            await page.locator('[data-profile-form][data-ready="true"]').waitFor();
          }
          if (file === 'ui.html') {
            expected.push('ui-elements');
            await page.locator('[data-ui-elements][data-ready="true"]').waitFor();
          }
          if (file === 'sales.html') {
            expected.push('sales-report');
            await page.locator('[data-sales-report][data-ready="true"]').waitFor();
          }
          if (file === 'analyst.html') {
            expected.push('sales-analyst');
            await page.locator('[data-analyst-answer]').first().waitFor();
          }
          if (file === 'workspace.html' || file === 'datatable.html') {
            expected.push(file === 'workspace.html' ? 'workspace' : 'member-directory');
            await page.getByRole('table', { name: 'Workspace members' }).waitFor();
          }
          if (file === 'templates.html' || file === 'api-adapters.html') {
            expected.push('developer-tools');
            await page.locator('[data-developer-page][data-ready="true"]').waitFor();
            await page.locator('[data-load-state="success"]').waitFor();
          }
          if (await page.locator('[data-resource-page]').count()) {
            expected.push('resource-page');
            await page.locator('[data-resource-page][data-load-state="success"]').waitFor();
          }
          if (file === 'theme.html' || file === 'billing.html') {
            expected.push(file === 'theme.html' ? 'theme-customizer' : 'billing');
            await page.locator('[data-ready="true"]').first().waitFor();
          }
          if (file === 'projects.html') {
            expected.push('projects');
            await page.locator('[data-projects-page][data-ready="true"]').waitFor();
          }
          if (file === 'usage.html' || file === 'automations.html') {
            expected.push(file === 'usage.html' ? 'ai-usage' : 'automations');
            await page.locator('[data-ready="true"]').first().waitFor();
          }
          assert.deepEqual([...features].sort(), expected.sort(), 'Only features required by this page should load initially');
          if (file === 'blank.html') {
            await checkPageStarter(page);
            await checkPagePins(page, base);
          }
          if (file === '404.html') await checkErrorRecovery(page, base, 404);
          if (file === '500.html') await checkErrorRecovery(page, base, 500);
          if (file === 'signin.html') await checkGuestLink(page);
          if (file === 'signup.html') await checkAuthFlow(page, base);
          if (file === 'google-maps.html') await checkOfficeMap(page);
          if (file === 'vector-maps.html') await checkVectorMap(page);
          if (file === 'buttons.html') await checkButtonPlayground(page);
          if (file === 'basic-table.html') await checkBasicTable(page);
          if (file === 'calendar.html') await checkCalendar(page, base);
          if (file === 'charts.html') await checkChartExplorer(page);
          if (file === 'chat.html') {
            await checkChat(page, base);
            await checkMemberChat(page, base);
          }
          if (file === 'email.html') await checkMail(page, base);
          if (file === 'usage.html') await checkOperations(page, base);
          if (file === 'workspace.html') await checkWorkspace(page, base);
          if (file === 'index.html') {
            await checkDashboardInsights(page);
            await checkTaskWorkflow(page, base);
            await checkDashboardSalesLinks(page);
          }
          if (file === 'forms.html') await checkProfileForm(page);
          if (file === 'ui.html') await checkUiElements(page);
          if (file === 'sales.html') await checkSalesWorkflow(page);
          if (file === 'analyst.html') await checkAnalystConversation(page);
          assert.deepEqual(errors, [], 'No runtime errors or failed local assets');
          count++;
        } catch (error) {
          await mkdir(new URL('../test-results/', import.meta.url), { recursive: true });
          await page.screenshot({ path: `test-results/${file}-${width}-${theme}.png`, fullPage: true });
          throw new Error(`${file} (${width}px, ${theme}): ${error.message}`, { cause: error });
        } finally {
          await page.close();
        }
      }
      await context.close();
      console.log(`Passed ${width}px ${theme}: ${pages.length} pages`);
    }
  }
  await checkDashboardLayouts(browser, base);
  await checkWorkspaceSearch(browser, base);
  await checkThemeCustomizer(browser, base);
  await checkBilling(browser, base);
  await checkDeveloperTools(browser, base);
  await checkProjects(browser, base);
  await checkConnectedWorkflows(browser, base);
  await checkAnalystWorkspace(browser, base);
  await checkTableViews(browser, base);
  await checkResponsiveLayouts(browser, base, pages);
  await checkLanguages(browser, base, pages);
  console.log(`Browser checks passed: ${count} page/theme/viewport combinations.`);
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
