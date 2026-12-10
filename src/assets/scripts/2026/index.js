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

function showWorkspaceLoadError(host) {
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'The member directory could not load. ';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn btn--ghost';
  retry.textContent = 'Reload page';
  retry.addEventListener('click', () => window.location.reload());
  message.append(retry);
  host.replaceChildren(message);
}

function initWorkspaceFeatures() {
  const directory = document.querySelector('[data-directory-demo]');
  if (directory) {
    import(/* webpackChunkName: "member-directory" */ './member-directory.js')
      .then(({ mountMemberDirectory }) => mountMemberDirectory(directory))
      .catch(() => showWorkspaceLoadError(directory));
  }
  const workspace = document.querySelector('[data-workspace]');
  if (workspace) {
    import(/* webpackChunkName: "workspace" */ './workspace.js')
      .then(({ initWorkspace }) => initWorkspace())
      .catch(() => showWorkspaceLoadError(workspace));
  }
  const notifications = document.querySelector('[data-workspace-notifications]');
  const list = document.querySelector('[data-notification-list]');
  function loadNotifications() {
    import(/* webpackChunkName: "workspace-notifications" */ './workspace-notifications.js')
      .then(({ initWorkspaceNotifications }) => initWorkspaceNotifications(list))
      .catch(() => {
        list.textContent = 'Activity could not load. Reopen notifications to retry.';
        notifications.addEventListener('click', loadNotifications, { once: true });
      });
  }
  notifications?.addEventListener('click', loadNotifications, { once: true });
}

function start() {
  mountShell();
  initShellBehaviors();
  initPalette();
  initWorkspaceFeatures();
  initCharts();
  initVectorMaps();
  initCalendarPage();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}
