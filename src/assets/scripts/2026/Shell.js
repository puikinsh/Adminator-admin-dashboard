/**
 * 2026 Shell renderer.
 *
 * Each page provides:
 *   <body data-active="dashboard" data-crumbs="Workspace | Dashboard">
 *     <div class="shell">
 *       <div data-shell-sidebar></div>
 *       <div class="main">
 *         <div data-shell-topbar></div>
 *         <main class="content"> ...page content... </main>
 *         <div data-shell-footer></div>
 *       </div>
 *     </div>
 *   </body>
 *
 * mountShell() fills the three placeholder divs with the shared chrome,
 * marking the active sidebar item and writing the breadcrumbs.
 *
 * NAV is the single source of truth — adding a page is one entry here.
 */

import packageInfo from '../../../../package.json';
import customPages from '../../../custom-pages.json';

export const NAV = [
  {
    label: 'Workspace',
    items: [
      { key: 'dashboard', text: 'Dashboard', href: 'index.html',
        icon: '<path d="M3 12 12 3l9 9"/><path d="M5 10v10h14V10"/>' },
      { key: 'sales', text: 'Sales report', href: 'sales.html',
        icon: '<path d="M3 3v17h18M7 15l4-5 4 2 6-7"/>' },
      { key: 'analyst', text: 'AI sales analyst', href: 'analyst.html',
        icon: '<path d="M3 4h18v13H9l-5 4v-4H3zM7 13v-3m5 3V7m5 6V9"/>' },
      { key: 'docs', text: 'Documentation', href: 'https://adminator.colorlib.com/docs/', badge: { kind: 'new', text: 'DOCS' },
        icon: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>' },
      { key: 'workspace', text: 'Members & settings', href: 'workspace.html',
        icon: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>' },
      { key: 'theme', text: 'Theme customizer', href: 'theme.html',
        icon: '<path d="M4 3h16v7H4zM20 6h2v7H12v3"/><rect x="10" y="16" width="4" height="6" rx="1"/>' },
      { key: 'pro', text: 'Go Pro', href: 'https://dashboardpack.com/?utm_source=colorlib&utm_medium=adminator-demo&utm_campaign=sidebar-go-pro', badge: { kind: 'pro', text: 'PRO' },
        icon: '<path d="M12 2 15 8l6.5 1-4.8 4.6L18 20l-6-3-6 3 1.3-6.4L2.5 9 9 8z"/>' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { key: 'projects', text: 'Projects', href: 'projects.html',
        icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v5m4-5v8m4-8v3"/>' },
      { key: 'usage', text: 'AI usage & costs', href: 'usage.html',
        icon: '<path d="M3 3v18h18M6 16l4-6 4 3 6-8"/><circle cx="20" cy="5" r="1"/>' },
      { key: 'billing', text: 'Billing', href: 'billing.html',
        icon: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>' },
      { key: 'automations', text: 'Automations', href: 'automations.html',
        icon: '<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="15" y="15" width="6" height="6" rx="1.5"/><path d="M6 9v6a3 3 0 0 0 3 3h6M9 6h6a3 3 0 0 1 3 3v6"/>' },
    ],
  },
  {
    label: 'Communications',
    items: [
      { key: 'email', text: 'Email inbox', href: 'email.html',
        icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>' },
      { key: 'compose', text: 'Compose', href: 'compose.html',
        icon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>' },
      { key: 'calendar', text: 'Calendar', href: 'calendar.html',
        icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
      { key: 'chat', text: 'Chat', href: 'chat.html',
        icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' },
    ],
  },
  {
    label: 'Developers',
    items: [
      { key: 'templates', text: 'Page templates', href: 'templates.html',
        icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 9v11"/>' },
      { key: 'api-adapters', text: 'API adapters', href: 'api-adapters.html',
        icon: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>' },
    ],
  },
  {
    label: 'Components',
    items: [
      { key: 'charts', text: 'Charts', href: 'charts.html', badge: { kind: 'new', text: 'NEW' },
        icon: '<path d="M3 20V4M7 20v-6M11 20v-10M15 20v-4M19 20V8"/>' },
      { key: 'forms', text: 'Forms', href: 'forms.html',
        icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 10h10M7 14h7"/>' },
      { key: 'ui', text: 'UI Elements', href: 'ui.html',
        icon: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>' },
      { key: 'buttons', text: 'Buttons', href: 'buttons.html',
        icon: '<rect x="3" y="8" width="18" height="8" rx="4"/>' },
      { key: 'tables', text: 'Tables',
        icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 16h18M9 4v16"/>',
        children: [
          { key: 'basic-table', text: 'Basic Table', href: 'basic-table.html' },
          { key: 'datatable',   text: 'Data Table',  href: 'datatable.html' },
        ],
      },
      { key: 'maps', text: 'Maps',
        icon: '<path d="M9 20V4l6 4v16z"/><path d="M3 7l6-3v16l-6 3z"/><path d="M15 8l6-3v16l-6 3"/>',
        children: [
          { key: 'google-maps', text: 'Google Map', href: 'google-maps.html' },
          { key: 'vector-maps', text: 'Vector Map', href: 'vector-maps.html' },
        ],
      },
      { key: 'pages', text: 'Pages',
        icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
        children: [
          { key: 'blank',   text: 'Blank page starter', href: 'blank.html' },
          { key: '404',     text: '404',     href: '404.html' },
          { key: '500',     text: '500',     href: '500.html' },
          { key: 'signin',  text: 'Sign In', href: 'signin.html' },
          { key: 'signup',  text: 'Sign Up', href: 'signup.html' },
        ],
      },
    ],
  },
];

if (customPages.length) {
  NAV.push({
    label: 'Pages',
    items: customPages.map(({ key, text }) => ({
      key, text, href: `${key}.html`,
      icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    })),
  });
}

const BRAND_LOGO = `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
  <path fill="#ffffff" d="M14.747 9.125c.527-1.426 1.736-2.573 3.317-2.573c1.643 0 2.792 1.085 3.318 2.573l6.077 16.867c.186.496.248.931.248 1.147c0 1.209-.992 2.046-2.139 2.046c-1.303 0-1.954-.682-2.264-1.611l-.931-2.915h-8.62l-.93 2.884c-.31.961-.961 1.642-2.232 1.642c-1.24 0-2.294-.93-2.294-2.17c0-.496.155-.868.217-1.023l6.233-16.867zm.34 11.256h5.891l-2.883-8.992h-.062l-2.946 8.992z"/>
</svg>`;

const CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 18 6-6-6-6"/></svg>';

function renderNavLink(item, activeKey) {
  const label = item.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const active = item.key === activeKey ? ' is-active' : '';
  const badge = item.badge
    ? `<span class="nav-badge ${item.badge.kind}">${item.badge.text}</span>`
    : '';
  const external = /^https?:\/\//.test(item.href) ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `
    <a class="nav-link${active}" href="${item.href}" aria-label="${label}"${active ? ' aria-current="page"' : ''}${external}>
      <svg viewBox="0 0 24 24">${item.icon}</svg>
      <span>${label}</span>
      ${badge}
    </a>`;
}

function renderNavGroup(item, activeKey) {
  const active = item.children.some(child => child.key === activeKey);
  const submenu = item.children
    .map(child => `<a href="${child.href}"${child.key === activeKey ? ' class="is-active" aria-current="page"' : ''}>${child.text}</a>`)
    .join('');
  return `
    <div class="nav-item-group${active ? ' is-open' : ''}" data-nav-group>
      <button type="button" class="nav-link" aria-label="${item.text}" aria-expanded="${active}" aria-controls="nav-${item.key}" data-nav-toggle>
        <svg viewBox="0 0 24 24">${item.icon}</svg>
        <span>${item.text}</span>
        ${CHEV}
      </button>
      <div class="nav-submenu" id="nav-${item.key}">${submenu}</div>
    </div>`;
}

function renderSection(section, activeKey) {
  const items = section.items.map((item) => (
    item.children ? renderNavGroup(item, activeKey) : renderNavLink(item, activeKey)
  )).join('');
  return `
    <nav class="nav-section" aria-label="${section.label}">
      <div class="nav-label">${section.label}</div>
      ${items}
    </nav>`;
}

function renderSidebar(activeKey) {
  const sections = NAV.map((s) => renderSection(s, activeKey)).join('');
  return `
    <aside class="d-sidebar" id="sidebar" aria-label="Main navigation">
      <div class="brand">
        <div class="brand-logo">${BRAND_LOGO}</div>
        <div class="brand-text">
          <div class="brand-name">Adminator</div>
          <div class="brand-tag">v${packageInfo.version} · <span>preview</span></div>
        </div>
        <button type="button" class="hamburger" data-drawer-close aria-label="Close navigation">
          <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </div>
      ${sections}
      <div class="sidebar-footer">
        <a class="workspace" href="workspace.html#profile" aria-label="View John Doe’s profile">
          <div class="workspace-avatar">JD</div>
          <div class="workspace-text">
            <div class="workspace-name">John Doe</div>
            <div class="workspace-role">Owner</div>
          </div>
          <svg class="workspace-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="m7 9 5-5 5 5"/><path d="m7 15 5 5 5-5"/>
          </svg>
        </a>
      </div>
    </aside>`;
}

function renderCrumbs(crumbsAttr) {
  if (!crumbsAttr) return '';
  const parts = crumbsAttr.split('|').map((p) => p.trim()).filter(Boolean);
  const sep = '<svg class="sep" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>';
  return parts.map((p, i) => {
    const cls = i === parts.length - 1 ? ' class="current"' : '';
    const label = p.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `${i > 0 ? sep : ''}<span${cls}>${label}</span>`;
  }).join('');
}

function renderTopbar(crumbsAttr) {
  return `
    <header class="d-topbar">
      <div class="crumbs">
        <button class="hamburger" data-drawer-open aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        ${renderCrumbs(crumbsAttr)}
      </div>
      <div class="topbar-actions">
        <button type="button" class="cmd" data-palette-open aria-label="Open command palette" aria-haspopup="dialog" aria-keyshortcuts="Meta+k Control+k">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
          <span>Search workspace</span>
          <kbd class="kbd">${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
        </button>

        <div class="dd-wrap">
          <button class="icon-btn" data-dropdown data-workspace-notifications aria-controls="workspace-notifications" aria-label="Notifications">
            <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          </button>
          <div class="dd-menu" id="workspace-notifications" role="region" aria-label="Recent workspace activity">
            <div class="dd-head">
              <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              Notifications
            </div>
            <div class="dd-list" data-notification-list></div>
            <a class="dd-footer" href="workspace.html#activity">View workspace activity →</a>
          </div>
        </div>

        <div class="dd-wrap">
          <button class="icon-btn" data-dropdown data-chat-menu aria-controls="recent-chats" aria-label="Messages">
            <svg viewBox="0 0 24 24"><path d="M21 11a8 8 0 0 1-8 8H8l-5 3V11a9 9 0 0 1 18 0Z"/></svg>
          </button>
          <div class="dd-menu" id="recent-chats" role="navigation" aria-label="Recent chats">
            <div class="dd-head">Recent chats</div>
            <div class="dd-list" data-chat-menu-list></div>
            <a class="dd-footer" href="chat.html">View all conversations →</a>
          </div>
        </div>

        <button class="icon-btn" id="themeToggle" aria-label="Toggle theme"></button>

        <div class="dd-wrap">
          <button type="button" class="avatar" data-dropdown aria-controls="account-links" aria-label="Account menu">G</button>
          <div class="dd-menu dd-profile" id="account-links" role="navigation" aria-label="Account links">
            <div class="dd-profile-head">
              <div class="dd-profile-name" data-account-name>Guest preview</div>
              <div class="dd-profile-email" data-account-email hidden></div>
              <div class="dd-profile-workspace" data-account-workspace hidden></div>
            </div>
            <a class="dd-menu-item" href="workspace.html#settings">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              Settings
            </a>
            <a class="dd-menu-item" href="theme.html">
              <svg viewBox="0 0 24 24"><path d="M4 3h16v7H4zM20 6h2v7H12v3"/><rect x="10" y="16" width="4" height="6" rx="1"/></svg>
              Theme customizer
            </a>
            <a class="dd-menu-item" href="billing.html">
              <svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>
              Billing
            </a>
            <a class="dd-menu-item" href="workspace.html#profile">
              <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <span data-account-profile-label>Profile</span>
            </a>
            <a class="dd-menu-item" href="email.html">
              <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
              Email inbox
            </a>
            <div class="dd-divider"></div>
            <a class="dd-menu-item" href="signin.html" data-auth-signin>Sign in</a>
            <button type="button" class="dd-menu-item danger" data-auth-signout hidden>
              <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
              Sign out
            </button>
            <p class="dd-auth-error" data-signout-error role="alert" hidden></p>
          </div>
        </div>
      </div>
    </header>`;
}

function renderFooter() {
  return `
    <footer class="d-footer">
      <div>© 2026 · Designed by <a href="https://colorlib.com" target="_blank" rel="nofollow noopener noreferrer">Colorlib</a></div>
      <div class="d-footer-meta">
        <span>v${packageInfo.version}</span>
        <span>preview build</span>
      </div>
    </footer>`;
}

export function mountShell() {
  const body = document.body;
  const activeKey = body.getAttribute('data-active') || '';
  const crumbs = body.getAttribute('data-crumbs') || '';

  const sidebarHost = document.querySelector('[data-shell-sidebar]');
  const topbarHost  = document.querySelector('[data-shell-topbar]');
  const footerHost  = document.querySelector('[data-shell-footer]');

  if (sidebarHost) sidebarHost.outerHTML = renderSidebar(activeKey);
  if (topbarHost)  topbarHost.outerHTML  = renderTopbar(crumbs);
  if (footerHost)  footerHost.outerHTML  = renderFooter();
}
