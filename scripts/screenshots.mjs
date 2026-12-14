#!/usr/bin/env node
/**
 * Captures the README screenshots.
 *
 * Usage:
 *   1. In one terminal: npm start    (must be running on http://localhost:4000)
 *   2. In another:      npm run screenshots
 *
 * To capture specific pages: npm run screenshots -- office-mobile vector-map
 * Images land in ./screenshots/ named adminator-2026-<slug>(-dark).png.
 * Run after a fresh build or any visual change so the README stays current.
 */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '..', 'screenshots');
const BASE = process.env.BASE_URL || 'http://localhost:4000';

mkdirSync(OUT, { recursive: true });

// Each entry → one screenshot. `dark: true` flips data-theme before capture.
const SHOTS = [
  { slug: 'dashboard-light', path: '/index.html',     viewport: { width: 1440, height: 900 } },
  { slug: 'dashboard-ar', path: '/index.html?lang=ar', viewport: { width: 1440, height: 980 } },
  { slug: 'language-picker', path: '/index.html?lang=es', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'sales-es', path: '/sales.html?lang=es', viewport: { width: 1440, height: 980 }, dark: true },
  { slug: 'dashboard-layout', path: '/index.html', viewport: { width: 1280, height: 860 } },
  { slug: 'workspace-search', path: '/index.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'dashboard-insights', path: '/index.html#site-visits', viewport: { width: 1440, height: 1000 } },
  { slug: 'pinned-pages', path: '/calendar.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'inbox-selection', path: '/email.html?q=Finance', viewport: { width: 390, height: 844 } },
  { slug: 'dashboard-dark',  path: '/index.html',     viewport: { width: 1440, height: 900 }, dark: true },
  { slug: 'usage',           path: '/usage.html',       viewport: { width: 1920, height: 1000 } },
  { slug: 'automations',     path: '/automations.html', viewport: { width: 1440, height: 900 }, dark: true },
  { slug: 'theme',          path: '/theme.html', viewport: { width: 1440, height: 1010 } },
  { slug: 'templates',      path: '/templates.html', viewport: { width: 1440, height: 1060 } },
  { slug: 'api-adapters',   path: '/api-adapters.html?resource=members&source=http&role=viewer', viewport: { width: 1440, height: 1010 }, dark: true },
  { slug: 'billing',        path: '/billing.html', viewport: { width: 1440, height: 1010 }, dark: true },
  { slug: 'projects',       path: '/projects.html', viewport: { width: 1440, height: 980 } },
  { slug: 'timeline',       path: '/projects.html?view=timeline', viewport: { width: 1440, height: 1030 }, dark: true },
  { slug: 'workspace',       path: '/workspace.html', viewport: { width: 1440, height: 900 } },
  { slug: 'email',           path: '/email.html?thread=dependencies', viewport: { width: 1440, height: 900 } },
  { slug: 'compose-mobile', path: '/compose.html?reply=dependencies', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'chat-members-mobile', path: '/chat.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'chat-mobile',     path: '/chat.html?thread=sara', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'tasks-mobile',    path: '/index.html#tasks', viewport: { width: 390, height: 844 } },
  { slug: 'calendar',        path: '/calendar.html',  viewport: { width: 1440, height: 900 } },
  { slug: 'charts',          path: '/charts.html',    viewport: { width: 1440, height: 900 } },
  { slug: 'forms',           path: '/forms.html',     viewport: { width: 1440, height: 1050 } },
  { slug: 'ui-modal-mobile', path: '/ui.html#modal',  viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'buttons',         path: '/buttons.html',   viewport: { width: 1440, height: 900 } },
  { slug: 'orders-mobile',   path: '/basic-table.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'office-mobile',   path: '/google-maps.html?office=london', viewport: { width: 390, height: 844 } },
  { slug: 'vector-map',      path: '/vector-maps.html?city=london', viewport: { width: 1440, height: 900 }, dark: true },
  { slug: 'datatable',       path: '/datatable.html', viewport: { width: 1440, height: 900 } },
  { slug: 'sales',           path: '/sales.html',     viewport: { width: 1440, height: 900 } },
  { slug: 'analyst',         path: '/analyst.html',   viewport: { width: 1920, height: 1000 }, dark: true },
  { slug: 'page-starter',    path: '/blank.html', viewport: { width: 1440, height: 980 } },
  { slug: 'page-starter-mobile', path: '/blank.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: '404',            path: '/404.html', viewport: { width: 1440, height: 900 } },
  { slug: '500-mobile',     path: '/500.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'signup-mobile',   path: '/signup.html', viewport: { width: 390, height: 844 }, dark: true },
  { slug: 'signin',          path: '/signin.html',    viewport: { width: 1440, height: 900 } },
];

async function capture(browser, shot) {
  const ctx = await browser.newContext({
    viewport: shot.viewport,
    deviceScaleFactor: 2, // retina-quality
    colorScheme: shot.dark ? 'dark' : 'light',
  });
  const page = await ctx.newPage();

  // Pre-set the theme cookie/localStorage so the early-paint script picks it up.
  await page.addInitScript((theme) => {
    try { localStorage.setItem('dash26-theme', theme); } catch {}
  }, shot.dark ? 'dark' : 'light');

  const url = BASE + shot.path;
  process.stdout.write(`  → ${url}${shot.dark ? ' (dark)' : ''} ... `);

  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  if (shot.path.includes('?lang=')) {
    await page.locator('html[data-language-ready]').waitFor();
    if (shot.slug === 'language-picker') {
      await page.locator('[data-language]').click();
      await page.locator('.locale-picker [value="ar"]').check();
    }
  }
  if (shot.slug === 'templates' || shot.slug === 'api-adapters') {
    await page.locator('[data-dev-view][data-load-state="success"]').waitFor();
  }
  if (shot.slug === 'theme') {
    await page.locator('[data-theme-page][data-ready="true"]').waitFor();
    await page.getByRole('button', { name: 'Violet' }).click();
    await page.locator('[name="sidebar"][value="ink"]').check();
  }
  if (shot.slug === 'dashboard-layout') {
    await page.getByRole('button', { name: 'Customize', exact: true }).click();
    await page.getByLabel('Save as new layout').check();
    await page.getByLabel('Layout name').fill('Weekly team review');
    await page.getByRole('button', { name: 'Remove Weather' }).click();
    await page.locator('[data-add="budget"]').click();
    await page.getByRole('button', { name: 'Move AI spending up' }).click();
  }
  if (shot.slug === 'workspace-search') {
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await page.getByRole('combobox', { name: 'Search workspace' }).fill('Sara');
    await page.locator('.palette-result[data-group="Members"]').first().waitFor();
  }
  if (shot.slug === 'pinned-pages') {
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await page.getByRole('button', { name: 'Pin this page', exact: true }).click();
  }
  if (shot.slug === 'dashboard-insights') {
    await page.locator('[data-dashboard-insights][data-ready="true"]').waitFor();
    await page.getByRole('combobox', { name: 'Reporting month' }).selectOption({ label: 'August 2026' });
    await page.locator('#site-visits').evaluate(el => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 80));
  }
  if (shot.slug === 'inbox-selection') {
    const inbox = page.locator('[data-inbox-page][data-ready="true"]');
    await inbox.locator('[data-mail-star="statement"]').click();
    await inbox.getByRole('button', { name: 'Select', exact: true }).click();
    await inbox.getByRole('checkbox', { name: 'Select all matches' }).check();
  }
  if (shot.path === '/blank.html') {
    const builder = page.locator('[data-page-starter][data-ready="true"]');
    await builder.waitFor();
    if (shot.slug === 'page-starter') {
      await builder.getByLabel('Page title').fill('Weekly team review');
      await builder.getByRole('button', { name: 'Add metric' }).click();
      await builder.getByLabel('Section title').fill('New subscriptions');
      await builder.getByLabel('Value', { exact: true }).fill('128');
      await builder.getByLabel('Detail').fill('18 more than last week');
      await builder.getByRole('button', { name: 'Save changes' }).click();
      await builder.getByRole('button', { name: 'Add note' }).click();
      await builder.getByLabel('Section title').fill('Team update');
      await builder.getByLabel('Note text').fill('Onboarding experiments go live on Wednesday.');
      await builder.getByRole('button', { name: 'Save changes' }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  }
  if (shot.slug === 'signup-mobile' || shot.slug === 'signin') {
    await page.locator('[data-auth-page][data-ready="true"]').waitFor();
  }
  if (shot.slug === 'signup-mobile') {
    await page.getByLabel('Full name', { exact: true }).fill('Alex Rivera');
    await page.getByLabel('Email', { exact: true }).fill('alex@example.test');
    await page.getByLabel('Workspace slug', { exact: true }).fill('rivera-studio');
    await page.getByLabel('Password', { exact: true }).fill('preview-only-password');
    await page.getByLabel('Password', { exact: true }).blur();
  }
  if (shot.slug === 'office-mobile') {
    await page.locator('[data-office-map][data-ready="true"]').waitFor();
  }
  if (shot.slug === 'vector-map') {
    await page.locator('[data-vector-explorer][data-ready="true"] [data-vmap] svg').waitFor();
  }
  if (shot.slug === 'buttons') {
    await page.locator('[data-button-playground][data-ready="true"]').waitFor();
    await page.getByLabel('Button label').fill('Create project');
    await page.getByRole('radio', { name: 'Soft success' }).press('Space');
    await page.getByLabel('Icon', { exact: true }).selectOption('leading');
  }
  if (shot.slug === 'orders-mobile') {
    await page.locator('[data-basic-table][data-ready="true"]').waitFor();
    await page.getByLabel('Order status').selectOption({ label: 'Past due' });
  }
  if (shot.slug === 'forms') {
    await page.locator('[data-profile-form][data-ready="true"]').waitFor();
    await page.getByLabel('First name', { exact: false }).fill('Alex');
  }
  if (shot.slug === 'ui-modal-mobile') {
    await page.locator('[data-ui-elements][data-ready="true"]').waitFor();
    await page.locator('#modal').getByRole('button', { name: 'Delete sample project', exact: true }).click();
    await page.getByRole('dialog').waitFor();
  }
  if (shot.slug === 'tasks-mobile') {
    const tasks = page.locator('[data-dashboard-tasks][data-ready="true"]');
    await tasks.waitFor();
    await tasks.evaluate(card => card.scrollIntoView({ block: 'start' }));
  }
  if (shot.slug === 'chat-members-mobile') {
    await page.locator('[data-chat-page][data-ready="true"]').waitFor();
    await page.getByRole('button', { name: 'New message', exact: true }).click();
    await page.getByRole('dialog', { name: 'New message' }).waitFor();
  }
  if (shot.slug === 'charts') {
    await page.locator('[data-chart-explorer][data-ready="true"]').waitFor();
    await page.getByRole('button', { name: 'Quarter', exact: true }).click();
  }
  if (shot.slug === 'chat-mobile') {
    await page.locator('[data-chat-page][data-ready="true"]').waitFor();
  }
  if (shot.slug === 'projects' || shot.slug === 'timeline') {
    await page.locator('[data-projects-page][data-ready="true"]').waitFor();
  }
  if (shot.slug === 'calendar') {
    await page.locator('[data-calendar-page][data-ready="true"]').waitFor();
  }
  if (shot.slug === 'compose-mobile') {
    await page.locator('[data-compose-page][data-ready="true"]').waitFor();
    await page.getByRole('textbox', { name: 'Message', exact: true })
      .fill('Thanks for the update. I checked the dashboard on my phone and everything looks good.');
    await page.getByRole('textbox', { name: 'Message', exact: true }).blur();
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  if (shot.slug === 'automations') {
    await page.locator('[data-automations-page][data-ready="true"]').waitFor();
    await page.getByRole('button', { name: 'Run rules', exact: true }).click();
    await page.locator('[data-review-queue]').getByRole('button', { name: /Acknowledge/ }).first().waitFor();
  }
  // Let entry animations and chart/calendar/map renders settle.
  await page.waitForTimeout(1500);

  const file = resolve(OUT, `adminator-2026-${shot.slug}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log('saved');

  await ctx.close();
}

(async () => {
  console.log(`Capturing screenshots from ${BASE}`);
  console.log(`Output: ${OUT}\n`);

  const slugs = new Set(process.argv.slice(2));
  const shots = slugs.size ? SHOTS.filter(shot => slugs.has(shot.slug)) : SHOTS;
  if (slugs.size && shots.length !== slugs.size) throw new Error('Unrecognized screenshot slug');
  const browser = await chromium.launch();
  try {
    for (const shot of shots) await capture(browser, shot);
  } finally {
    await browser.close();
  }
  console.log(`\nDone. ${shots.length} screenshots written.`);
})();
