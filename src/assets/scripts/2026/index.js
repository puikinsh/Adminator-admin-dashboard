/**
 * 2026 entry point.
 *
 * Order of operations:
 *   1. Import the SCSS bundle (extracted to its own CSS file in production).
 *   2. Mount the shell (sidebar/topbar/footer) into the page placeholders.
 *   3. Wire shell behaviors (theme toggle, dropdowns, nav groups, todos).
 *
 * Each dashboard page has data-active + data-crumbs on <body> and three
 * placeholder divs ([data-shell-sidebar], [data-shell-topbar],
 * [data-shell-footer]) inside the .shell wrapper.
 */

import '../../styles/2026/_shared.scss';
import { mountShell } from './Shell.js';
import { initAccountMenu } from './account-menu.js';
import { initShellBehaviors } from './init.js';
import { initPalette } from './palette.js';
import { initLanguage } from './i18n.js';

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

function initWorkspaceFeatures() {
  const developers = document.querySelector('[data-developer-page]');
  if (developers) {
    import(/* webpackChunkName: "developer-tools" */ './developer-tools.js')
      .then(({ initDeveloperTools }) => initDeveloperTools(developers))
      .catch(() => showLoadError(developers));
  }
  const resource = document.querySelector('[data-resource-page]');
  if (resource) {
    import(/* webpackChunkName: "resource-page" */ './resource-page.js')
      .then(({ initResourcePage }) => initResourcePage(resource))
      .catch(() => showLoadError(resource));
  }
  const theme = document.querySelector('[data-theme-page]');
  if (theme) {
    import(/* webpackChunkName: "theme-customizer" */ './theme-customizer.js')
      .then(({ initThemeCustomizer }) => initThemeCustomizer())
      .catch(() => showLoadError(theme));
  }
  const billing = document.querySelector('[data-billing-page]');
  if (billing) {
    import(/* webpackChunkName: "billing" */ './billing.js')
      .then(({ initBilling }) => initBilling())
      .catch(() => showLoadError(billing));
  }
  const directory = document.querySelector('[data-directory-demo]');
  if (directory) {
    import(/* webpackChunkName: "member-directory" */ './member-directory.js')
      .then(({ mountMemberDirectory }) => mountMemberDirectory(directory))
      .catch(() => showLoadError(directory));
  }
  const workspace = document.querySelector('[data-workspace]');
  if (workspace) {
    import(/* webpackChunkName: "workspace" */ './workspace.js')
      .then(({ initWorkspace }) => initWorkspace())
      .catch(() => showLoadError(workspace));
  }
  const projects = document.querySelector('[data-projects-page]');
  if (projects) {
    import(/* webpackChunkName: "projects" */ './projects.js')
      .then(({ initProjects }) => initProjects())
      .catch(() => showLoadError(projects));
  }
  const usage = document.querySelector('[data-usage-page]');
  if (usage) {
    import(/* webpackChunkName: "ai-usage" */ './usage.js')
      .then(({ initUsage }) => initUsage())
      .catch(() => showLoadError(usage));
  }
  const automations = document.querySelector('[data-automations-page]');
  if (automations) {
    import(/* webpackChunkName: "automations" */ './automations.js')
      .then(({ initAutomations }) => initAutomations())
      .catch(() => showLoadError(automations));
  }
  const tasks = document.querySelector('[data-dashboard-tasks]');
  if (tasks) {
    import(/* webpackChunkName: "dashboard-tasks" */ './dashboard-tasks.js')
      .then(({ initDashboardTasks }) => initDashboardTasks())
      .catch(() => showLoadError(tasks));
  }
  const quickChat = document.querySelector('[data-quick-chat]');
  if (quickChat) {
    import(/* webpackChunkName: "recent-chats" */ './recent-chats.js')
      .then(({ initQuickChat }) => initQuickChat(quickChat))
      .catch(() => { quickChat.querySelector('[data-quick-chat-name]').textContent = 'Open chat to view conversations.'; });
  }
  const messages = document.querySelector('[data-chat-menu]');
  messages?.addEventListener('click', () => {
    if (messages.getAttribute('aria-expanded') !== 'true') return;
    const list = document.querySelector('[data-chat-menu-list]');
    import(/* webpackChunkName: "recent-chats" */ './recent-chats.js')
      .then(({ renderRecentChats }) => renderRecentChats(list))
      .catch(() => { list.textContent = 'Recent chats could not load.'; });
  });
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

async function start() {
  mountShell();
  await initLanguage();
  initShellBehaviors();
  initAccountMenu();
  initPalette();
  initWorkspaceFeatures();
  const authPage = document.querySelector('[data-auth-page]');
  if (authPage) {
    import(/* webpackChunkName: "auth-forms" */ './auth-forms.js')
      .then(({ initAuthForms }) => initAuthForms())
      .catch(() => showLoadError(authPage));
  }
  const starter = document.querySelector('[data-page-starter]');
  if (starter) {
    import(/* webpackChunkName: "page-starter" */ './page-starter.js')
      .then(({ initPageStarter }) => initPageStarter())
      .catch(() => showLoadError(starter));
  }
  const profile = document.querySelector('[data-profile-form]');
  if (profile) {
    import(/* webpackChunkName: "profile-form" */ './profile-form.js')
      .then(({ initProfileForm }) => initProfileForm())
      .catch(() => showLoadError(profile));
  }
  const elements = document.querySelector('[data-ui-elements]');
  if (elements) {
    import(/* webpackChunkName: "ui-elements" */ './ui-elements.js')
      .then(({ initUiElements }) => initUiElements())
      .catch(() => showLoadError(elements));
  }
  const buttons = document.querySelector('[data-button-playground]');
  if (buttons) {
    import(/* webpackChunkName: "button-playground" */ './button-playground.js')
      .then(({ initButtonPlayground }) => initButtonPlayground())
      .catch(() => showLoadError(buttons));
  }
  const basicTable = document.querySelector('[data-basic-table]');
  if (basicTable) {
    import(/* webpackChunkName: "basic-table" */ './basic-table.js')
      .then(({ initBasicTable }) => initBasicTable())
      .catch(() => showLoadError(basicTable));
  }
  const inbox = document.querySelector('[data-inbox-page]');
  if (inbox) {
    import(/* webpackChunkName: "mail-inbox" */ './inbox.js')
      .then(({ initInbox }) => initInbox())
      .catch(() => showLoadError(inbox));
  }
  const compose = document.querySelector('[data-compose-page]');
  if (compose) {
    import(/* webpackChunkName: "mail-compose" */ './compose.js')
      .then(({ initCompose }) => initCompose())
      .catch(() => {
        compose.querySelector('[data-compose-loading]')?.remove();
        showLoadError(compose);
      });
  }
  const explorer = document.querySelector('[data-chart-explorer]');
  const dashboard = document.querySelector('[data-dashboard-insights]');
  if (explorer) {
    import(/* webpackChunkName: "chart-explorer" */ './chart-explorer.js')
      .then(({ initChartExplorer }) => initChartExplorer())
      .catch(() => showLoadError(explorer));
  } else if (dashboard) {
    import(/* webpackChunkName: "dashboard-insights" */ './dashboard-insights.js')
      .then(({ initDashboardInsights }) => initDashboardInsights())
      .catch(() => showLoadError(dashboard));
  } else if (document.querySelector('canvas[data-chart-key]')) {
    import(/* webpackChunkName: "chart-runtime" */ './charts.js')
      .then(({ initCharts }) => initCharts())
      .catch(() => showLoadError(document.querySelector('.content') || document.body));
  }
  const offices = document.querySelector('[data-office-map]');
  if (offices) {
    import(/* webpackChunkName: "office-map" */ './office-map.js')
      .then(({ initOfficeMap }) => initOfficeMap())
      .catch(() => showLoadError(offices));
  }
  const vectorMap = document.querySelector('[data-vector-explorer]');
  if (vectorMap) {
    import(/* webpackChunkName: "vector-explorer" */ './maps.js')
      .then(({ initVectorMaps }) => initVectorMaps())
      .catch(() => showLoadError(vectorMap));
  }
  const chat = document.querySelector('[data-chat-page]');
  if (chat) {
    import(/* webpackChunkName: "team-chat" */ './chat.js')
      .then(({ initChat }) => initChat())
      .catch(() => showLoadError(chat));
  }
  const calendar = document.querySelector('[data-calendar-page]');
  if (calendar) {
    import(/* webpackChunkName: "calendar-page" */ './calendar.js')
      .then(({ initCalendarPage }) => initCalendarPage())
      .catch(() => showLoadError(calendar));
  }
  initSalesWorkspace();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}
