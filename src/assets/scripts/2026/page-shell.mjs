import { appearance } from './appearance.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => entities[character]);
}

// Shared by the section builder, downloadable templates and the CLI.
// Only pass trusted markup as content. Escape all titles and user fields.
export function pageShell(pageKey, title, content) {
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=Inter+Tight:wght@500;600;700&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap">
    <title>${escapeHtml(title)} · Adminator</title>
    <script>(${appearance})().apply()</script>
  </head>
  <body data-active="${pageKey}" data-crumbs="Pages | ${escapeHtml(title.replaceAll('|', '·'))}">
    <div class="shell">
      <div data-shell-sidebar></div>
      <div class="main">
        <div data-shell-topbar><a class="btn btn--ghost" href="index.html">Back to dashboard</a></div>
        <main class="content" style="overflow-wrap: anywhere">
${content}
        </main>
        <div data-shell-footer></div>
      </div>
    </div>
  </body>
</html>
`;
}
