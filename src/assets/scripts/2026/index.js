/**
 * 2026 entry point.
 *
 * Order of operations:
 *   1. Import the SCSS bundle (extracted to its own CSS file in production).
 *   2. Mount the shell (sidebar/topbar/footer) into the page placeholders.
 *   3. Wire shell behaviors (theme toggle, dropdowns, nav groups, todos).
 *
 * Each *-2026.html page has data-active + data-crumbs on <body> and three
 * placeholder divs ([data-shell-sidebar], [data-shell-topbar],
 * [data-shell-footer]) inside the .shell wrapper.
 */

import '../../styles/2026/index.scss';
import { mountShell } from './Shell.js';
import { initShellBehaviors } from './init.js';
import { initCharts } from './charts.js';
import { initVectorMaps } from './maps.js';
import { initCalendarPage } from './calendar.js';
import { initPalette } from './palette.js';

function loadAnalyst() {
  return import(/* webpackChunkName: "sales-analyst" */ './analyst.js');
}

function showLoadError(host) {
  const notice = document.createElement('p');
  notice.setAttribute('role', 'alert');
  notice.textContent = 'This workspace could not load. ';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn btn--ghost';
  retry.addEventListener('click', () => window.location.reload());
  retry.textContent = 'Reload page';
  notice.append(retry);
  host.prepend(notice);
}

function initSalesWorkspace() {
  const report = document.querySelector('[data-sales-report]');
  if (report) {
    const explain = report.querySelector('a[data-analyst-open]');
    if (explain) explain.search = window.location.search;
    import(/* webpackChunkName: "sales-report" */ './sales-report.js')
      .then(module => module.initSalesReport())
      .catch(() => showLoadError(report));
  }
  const analyst = document.querySelector('[data-analyst-page]');
  if (analyst) {
    loadAnalyst().then(module => module.initAnalystPage()).catch(() => showLoadError(analyst));
  }
  if (!report && !document.querySelector('[data-analyst-open]')) return;
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-analyst-open]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
    event.preventDefault();
    loadAnalyst().then(module => module.openAnalystPanel(link)).catch(() => window.location.assign(link.href));
  });
}

function start() {
  mountShell();
  initShellBehaviors();
  initPalette();
  initCharts();
  initVectorMaps();
  initCalendarPage();
  initSalesWorkspace();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}
