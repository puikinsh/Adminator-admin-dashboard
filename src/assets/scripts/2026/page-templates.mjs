import { escapeHtml, pageShell } from './page-shell.mjs';

export const templates = {
  orders: { title: 'Order overview', slug: 'order-overview', description: 'Revenue, customers and sales channels' },
  tasks: { title: 'Task tracker', slug: 'task-tracker', description: 'Work in progress, owners and deadlines' },
  members: { title: 'Team directory', slug: 'team-directory', description: 'Members, departments and access' },
};

// Keys used by the shell without a corresponding file of the same name.
const reserved = ['dashboard', 'docs', 'pro', 'tables', 'maps', 'pages', 'constructor'];

export function validatePageOptions({ slug, title, resource, source, role }) {
  if (typeof slug !== 'string' || slug.length > 60 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('Use up to 60 lowercase letters, numbers and single hyphens. Start the page slug with a letter.');
  }
  if (reserved.includes(slug)) throw new Error('This page slug is reserved by Adminator.');
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 64 || /\p{Cc}/u.test(title)) {
    throw new Error('Enter a page title with 1 to 64 printable characters.');
  }
  if (!Object.hasOwn(templates, resource)) throw new Error('Choose an orders, tasks or members template.');
  if (!['workspace', 'http'].includes(source)) throw new Error('Choose a workspace or http source.');
  if (!['manager', 'viewer'].includes(role)) throw new Error('Choose the manager or viewer role.');
  return { slug, title: title.trim(), resource, source, role };
}

export function createTemplatePage(options) {
  const { slug, title, resource, source, role } = validatePageOptions(options);
  const base = source === 'http' ? ' data-base-url="./api/"' : '';
  const content = `          <header class="hero">
            <div class="hero-text">
              <h1 class="hero-title">${escapeHtml(title)}</h1>
              <p class="hero-sub">${templates[resource].description}</p>
            </div>
            <button type="button" class="btn btn--ghost" data-resource-refresh>Refresh</button>
          </header>
          <!-- Enforce permissions on your server. The role below controls the demo UI. -->
          <div data-resource-page data-resource="${resource}" data-source="${source}"${base} data-role="${role}"></div>
          <noscript>Enable JavaScript to load this page.</noscript>`;
  return pageShell(slug, title, content);
}
