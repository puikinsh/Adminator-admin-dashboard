# Adminator — 2026 Admin Dashboard Template

[![npm version](https://img.shields.io/npm/v/adminator-admin-dashboard.svg?logo=npm&label=npm)](https://www.npmjs.com/package/adminator-admin-dashboard)
[![npm downloads](https://img.shields.io/npm/dw/adminator-admin-dashboard.svg?logo=npm&label=downloads)](https://www.npmjs.com/package/adminator-admin-dashboard)
[![jsDelivr](https://img.shields.io/jsdelivr/npm/hw/adminator-admin-dashboard.svg?logo=jsdelivr&label=jsDelivr)](https://www.jsdelivr.com/package/npm/adminator-admin-dashboard)
[![GitHub stars](https://img.shields.io/github/stars/puikinsh/Adminator-admin-dashboard?style=flat&logo=github&label=stars)](https://github.com/puikinsh/Adminator-admin-dashboard/stargazers)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Made with Webpack 5](https://img.shields.io/badge/Webpack-5-8dd6f9.svg?logo=webpack&logoColor=black)](https://webpack.js.org/)
[![No jQuery](https://img.shields.io/badge/jQuery-free-success.svg)](#tech-stack)
[![Dark mode](https://img.shields.io/badge/dark%20mode-ready-5a0fc8.svg)](#theming)

**Adminator 4.5** is a vanilla-JS dashboard template with 28 pages in English, Spanish and Arabic. Arabic switches the dashboard to a right-to-left layout. Generate pages from workspace or HTTP data, customize the theme, manage subscriptions and projects, turn messages into tasks and events, and explore sales with a built-in analyst. The demos run locally without an API key.

[Live demo](https://preview.colorlib.com/theme/adminator/) · [Quick start](#quick-start) · [Documentation](https://adminator.colorlib.com/docs/getting-started/) · [Video tutorials](https://adminator.colorlib.com/tutorials/) · [Dashboard builder](https://adminator.colorlib.com/tools/dashboard-builder/)

> **Use sample data only.** Anyone can open the dashboard as a guest. Demo sign-in and role controls do not protect private records. [Before using real data](#before-using-real-data) · [Threat model](THREAT-MODEL.md) · [Report a security issue privately](SECURITY.md)

### Choose a starting point

| Goal | Start here | What you get |
| --- | --- | --- |
| Explore the template | [Try the dashboard](#try-the-dashboard) | A sample workspace with layouts, orders, tasks and mail saved in your browser. |
| Serve the dashboard | [Download the static ZIP](https://downloads.colorlib.com/theme/adminator.zip) | Extract and serve the entire directory over HTTP. Keep the hashed assets and `api/` folder together. |
| Build a custom page | [Clone the source](#install-and-run) and [generate a page](#generate-a-page) | A webpack project with a page generator, reusable templates and sample HTTP responses. |
| Design visually | [Watch the builder lesson](https://adminator.colorlib.com/tutorials/#builder) | Export standalone HTML for viewing and save JSON to continue editing in the builder. |
| Adapt an example | [Templates](https://adminator.colorlib.com/templates/) · [Components](https://adminator.colorlib.com/components/) · [Color palettes](https://adminator.colorlib.com/tools/dashboard-color-palette/) | Download examples or preview a palette in the dashboard and save the theme. |

The browser simulates mail delivery and billing. Clearing site data removes local changes. The sales analyst runs locally unless you enable the [optional model connection](#optional-model-connection).

For the Bootstrap edition, see [legacy v3](https://github.com/puikinsh/Adminator-admin-dashboard/tree/legacy-v3).

## Preview

### Light mode

![Adminator 2026 — Light Mode](screenshots/adminator-2026-dashboard-light.png)

### Dark mode

![Adminator 2026 — Dark Mode](screenshots/adminator-2026-dashboard-dark.png)

### A few of the included pages

<table>
  <tr>
    <td align="center" width="33%"><img src="screenshots/adminator-2026-email.png" alt="Email"><br><strong>Email</strong> — responsive inbox and thread reader</td>
    <td align="center" width="33%"><img src="screenshots/adminator-2026-calendar.png" alt="Calendar"><br><strong>Calendar</strong> — editable events and calendar views</td>
    <td align="center" width="33%"><img src="screenshots/adminator-2026-charts.png" alt="Charts"><br><strong>Charts</strong> — revenue by month, quarter, or year</td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/adminator-2026-forms.png" alt="Forms"><br><strong>Forms</strong> — profile settings and drafts</td>
    <td align="center"><img src="screenshots/adminator-2026-datatable.png" alt="Data Table"><br><strong>Data Table</strong> — save and share member views</td>
    <td align="center"><img src="screenshots/adminator-2026-signin.png" alt="Sign In"><br><strong>Sign In</strong> — browser-local demo accounts</td>
  </tr>
</table>

## Upgrade to a Premium Dashboard

Need advanced features, dedicated support, and production-ready code? Explore our handpicked collection of professional admin templates on [DashboardPack](https://dashboardpack.com/?utm_source=github&utm_medium=readme&utm_campaign=adminator).

<table>
  <tr>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/tailpanel/?utm_source=github&utm_medium=readme&utm_campaign=adminator">
        <img src="screenshots/tailpanel.png" alt="TailPanel — modern React and Tailwind CSS admin panel" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/tailpanel/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>TailPanel</strong></a>
      <br>
      <sub>React + TypeScript + Tailwind CSS + Vite. 9 dashboard designs, dark and light themes.</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/admindek-html/?utm_source=github&utm_medium=readme&utm_campaign=adminator">
        <img src="screenshots/admindek.png" alt="Admindek — feature-rich Bootstrap 5 dashboard with dark mode" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/admindek-html/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>Admindek</strong></a>
      <br>
      <sub>Bootstrap 5 + vanilla JS. 100+ components, dark/light modes, RTL support, 10 color presets.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/adminty-html-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=adminator">
        <img src="screenshots/adminty.png" alt="Adminty — Bootstrap 5 admin template with 160+ pages" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/adminty-html-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>Adminty</strong></a>
      <br>
      <sub>Bootstrap 5. 160+ ready-made pages, full UI component library for rapid development.</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/architectui-dashboard-html-pro/?utm_source=github&utm_medium=readme&utm_campaign=adminator">
        <img src="screenshots/architectui.png" alt="ArchitectUI — modular Bootstrap admin with 250+ widgets" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/architectui-dashboard-html-pro/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>ArchitectUI</strong></a>
      <br>
      <sub>Bootstrap 5. 250+ components, modular architecture, 9 unique dashboard layouts.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/kero-jquery-html-dashboard-pro/?utm_source=github&utm_medium=readme&utm_campaign=adminator">
        <img src="screenshots/kero.png" alt="Kero — Bootstrap 5 dashboard with horizontal and sidebar layouts" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/kero-jquery-html-dashboard-pro/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>Kero</strong></a>
      <br>
      <sub>Bootstrap 5 + Webpack. Dual layout system (horizontal + sidebar), SASS theming.</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/cryptocurrency-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=adminator">
        <img src="screenshots/cryptocurrency.png" alt="Cryptocurrency Dashboard — ICO and Bitcoin admin panel" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/cryptocurrency-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>Cryptocurrency Dashboard</strong></a>
      <br>
      <sub>Bootstrap. Built specifically for ICO platforms, Bitcoin tracking, and crypto portfolios.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <a href="https://dashboardpack.com/?utm_source=github&utm_medium=readme&utm_campaign=adminator"><strong>View All Premium Templates</strong></a>
</p>

## Table of Contents

- [What's New in v4.5](#whats-new-in-v45)
- [Quick Start](#quick-start)
- [Before using real data](#before-using-real-data)
- [Pages Included](#pages-included)
- [Page templates and API adapters](#page-templates-and-api-adapters)
- [Architecture](#architecture)
- [Language and RTL support](#language-and-rtl-support)
- [Theming](#theming)
- [Tech Stack](#tech-stack)
- [Migrating from v3](#migrating-from-v3)
- [Staying on v3](#staying-on-v3)
- [Browser Support](#browser-support)
- [Changelog](#changelog)
- [Authors](#authors)
- [License](#license)

## What's New in v4.5

- **Build a workspace.** Save [dashboard layouts](#dashboard-layouts), pin pages and use [workspace search](#workspace-search-and-pinned-pages) to jump to people, messages or orders.
- **Follow work across pages.** [Turn a message into a task](#from-a-message-to-a-task-or-event), check it on a [project timeline](#projects) or add a calendar event. [Resume drafts on mobile](#inbox-and-compose) and verify your reply in Sent.
- **Explore the numbers.** Check [sales and contributing orders](#sales-report-and-analyst), ask the analyst a question and try [usage rules](#ai-usage-and-automations) or [plan changes](#plans-and-billing).
- **Adapt the template.** [Customize and export a theme](https://adminator.colorlib.com/tutorials/#template), switch to [Spanish or Arabic](#language-and-rtl-support) or [build a team directory](https://adminator.colorlib.com/tutorials/#developer) from the source.
- **Prepare for production.** The 4.5.1 source adds guidance on the sign-in and sign-up pages, a [security policy](SECURITY.md) and a [threat model](THREAT-MODEL.md).

### Bundle size

The current production build links shared styles and each page’s own stylesheet before first paint. The dashboard loads Chart.js when the monthly chart approaches the viewport. Run `npm run release:minified` to check each page against the initial JS and CSS budgets of 140 KiB raw and 35 KiB gzip.

In the 4.5.0 build, the dashboard’s initial JS and CSS total 30.9 KiB gzip. The largest initial payload is 33.7 KiB gzip. These figures exclude HTML, fonts, images and lazy chunks. The table below records earlier releases through v4.2.0.

| Metric                              | v3.0.0  | v4.0.0  | v4.2.0                |
| ----------------------------------- | ------- | ------- | --------------------- |
| JS + CSS on **every** page          | ~4.8 MB | 726 KB  | **130 KB** (28 KB gz) |
| Chart.js, fetched by 2 of 18 pages  | bundled | bundled | 200 KB (67 KB gz)     |
| FullCalendar, fetched by 1 of 18    | bundled | bundled | 287 KB + 15 KB CSS (84 gz) |
| jsvectormap, fetched by 1 of 18     | bundled | bundled | 133 KB (49 KB gz)     |
| Top-level npm dependencies          | 16      | 8       | **3**                 |

See [CHANGELOG.md](CHANGELOG.md) for the full release notes, including the migration guide.

## Quick Start

### Prerequisites

- **Node.js** 22.22.2 or higher (24 LTS recommended — see `.nvmrc`)
- **npm** 10 or higher (ships with Node.js)

### Install and run

```bash
# Clone the repo
git clone https://github.com/puikinsh/Adminator-admin-dashboard.git adminator
cd adminator

# Install the locked dependencies (Node.js >= 22.22.2)
npm ci

# Start the dev server (http://localhost:4000)
npm start
```

### Try the dashboard

Start with the sample data in a fresh browser profile after [starting the dev server](#install-and-run). Use the same browser and address throughout. The demo stores layouts and messages locally, simulates mail delivery and can explain sample sales without an API key.

1. **Make a morning view.** Open [Customize](http://localhost:4000/index.html#customize), check **Save as new layout** and enter `Morning review`. Under **Add widgets**, select **AI spending** and **Unread mail**. Leave both at **Half** and choose **Save layout**.
2. **Check the result.** Scroll to the bottom. The two widgets share a row on wide screens and stack on phones. Reload, then use **Dashboard layout** beside the date to switch between **Overview** and **Morning review**. Your original layout is intact.
3. **Investigate an order.** Open Search in the top bar or press **⌘K** or **Ctrl+K**. Search for `ORD-10522` and choose the result under **Orders**. The report opens on the prior week (Nov 23 – Nov 29) with the **Felt desk mat** order expanded. Scroll up to **Daily revenue**, choose **Explain this chart** and follow **View contributing orders** to check the figures behind the explanation.
4. **Resume a reply.** In the same top bar, search for `Dependency bump merged` and open the **Mail** result. Choose **Reply**, type a note and choose **Save & close**. Choose **Back to list**, open **Drafts** and select the same subject. Choose **Send**, then reload **Sent** to see your reply.
5. **Try a new brand.** In [Theme customizer](http://localhost:4000/theme.html), choose **Violet** and the **Ink** sidebar. Export the theme, reset it and import the file. Open **Billing** to see how the colors carry over.
6. **Check a subscription change.** In [Billing](http://localhost:4000/billing.html), choose **Change plan → Annual → Choose Business**. Review the unused time credit before confirming. Open the new invoice, then follow **View AI usage** to see the higher request limit. This changes only the local demo.
7. **Preview an API response.** In [API adapters](http://localhost:4000/api-adapters.html), choose **Members**, **Viewer** and **Access denied**. Select **Load live data** and then **Open template**. Switch to **Manager** to export the filtered directory.
8. **Switch languages.** Open the globe in the top bar and select **العربية**. Check the preview, then apply the language. Open the dashboard and the calendar from the right sidebar. The globe stays available in every language.

For more options, see [dashboard layouts](#dashboard-layouts), [workspace search](#workspace-search-and-pinned-pages), [Inbox and Compose](#inbox-and-compose), [theming](#theming) and [plans and billing](#plans-and-billing).

### Before using real data

1. **Replace demo sign-in.** Use your authentication service and enforce permissions on the server for every record, change and export. A hidden button or a browser profile cannot protect an API.
2. **Treat build files as public.** Use fictional records in `src/api/`. Fetch private records from an [authenticated backend](#connect-your-data) and return only the fields and rows each user may see. Keep credentials out of client bundles and static files.
3. **Check what persists.** Sign-out ends the demo session. Drafts, conversations and workspace edits can remain in the browser. Use separate test profiles when switching users and review what appears in shared links and downloads.
4. **Review external services.** Handle delivery, invitations and payments on the server. Before enabling the [model connection](#optional-model-connection), review which questions and report data the provider will receive.

Test with sample records in two workspaces. Confirm the backend denies guests access to private data, keeps each workspace's records separate and ends access after sign-out. See the [threat model](THREAT-MODEL.md) and [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

### Build commands

```bash
# Development server with HMR
npm start

# Production build (extracted CSS, minified)
npm run release:minified

# Default build (extracted CSS, unminified — useful for debugging)
npm run build

# Lint everything (JS + SCSS) — must be 0/0 to ship
npm run lint

# Verify lint, unit tests, production assets, and bundle budgets
npm run check

# Serve the existing production build without recompiling (port 3001)
npm run preview

# Browser checks for every page in both themes at desktop/mobile widths
npx playwright install chromium
npm run test:browser

# Write dist/bundle-report.html without opening a browser
npm run build:analyze

# Wipe dist/
npm run clean
```

The development server binds to `127.0.0.1` by default. For deliberate LAN testing, run `npx cross-env HOST=0.0.0.0 npm start`. webpack caches compilations in `node_modules/.cache/webpack/`; minified, unminified, and development builds use separate caches.

PR checks test Node 22/24, audit production and development dependencies, enforce production bundle budgets and exercise Chromium on Node 24. High and critical advisories fail CI. For a release, update the package and lockfile versions together and add a dated changelog entry. Pushes to `master` validate every change and create archives only for an unreleased version. Dependabot checks npm and GitHub Actions weekly.

Starting with 4.5.1, the release job publishes `SHA256SUMS` alongside the two ZIPs. Download all three files from the same GitHub release. In their directory, run `shasum -a 256 -c SHA256SUMS` on macOS or `sha256sum -c SHA256SUMS` on Linux. Both ZIPs should report `OK` before you extract them.

### Release and publication

Use the [release checklist](.github/RELEASE_CHECKLIST.md) to coordinate the final build, documentation, walkthrough and listing updates.

The canonical release history is [CHANGELOG.md](CHANGELOG.md), also published at [adminator.colorlib.com/docs/changelog/](https://adminator.colorlib.com/docs/changelog/). The release workflow extracts the current version's notes with `node scripts/release-notes.mjs` and includes them in the GitHub release alongside both ZIP variants.

The product website and live documentation are maintained in the `ColorlibHQ/tailwind-templates` monorepo under `templates/adminator-landing/` and deployed to the existing `adminator-colorlib` Cloudflare Pages project. Demo files are served from the `colorlib-preview` R2 bucket at `theme/adminator/`; downloadable ZIPs live in `colorlib-downloads` at `theme/adminator.zip` and a versioned key.

For publication, verify the release, upload hashed demo assets before HTML, preserve older hashed assets for cached pages, update both download keys, deploy the website/docs, and verify the live routes and files. npm publication is a separate authenticated step; check its current registry version before announcing an npm release.

### Install via npm

The current v4 line is published as [`adminator-admin-dashboard`](https://www.npmjs.com/package/adminator-admin-dashboard) on npm:

```bash
npm install adminator-admin-dashboard
```

The package ships both `src/` and a pre-built `dist/`. Import the source stylesheet in a Sass-enabled bundler:

```js
// In a Sass-enabled bundler / app
import 'adminator-admin-dashboard/src/assets/styles/2026/index.scss';
// dist/index.html and the other prebuilt pages are also in node_modules
```

Or copy the prebuilt files out of `node_modules/adminator-admin-dashboard/dist/` and serve them statically. Built CSS/JS filenames contain content hashes; use the references in the generated HTML instead of assuming a fixed `dist/style.css` filename.

> **⚠️ Don't pin to `@^2` or `@^3`.** Older majors on npm (2.7.x – 2.9.0) point to legacy code from before the 2026 redesign — they predate the token-driven design system, dark mode, and the new shell architecture. The latest `4.x` is what corresponds to this repository.

### CDN (jsDelivr)

The npm package ships the pre-built `dist/`, so the full static template is reachable via [jsDelivr](https://www.jsdelivr.com/package/npm/adminator-admin-dashboard) without installing anything. Each demo HTML references its CSS/JS via relative paths, so every page renders complete with all assets straight from the CDN:

```text
https://cdn.jsdelivr.net/npm/adminator-admin-dashboard@4/dist/index.html
https://cdn.jsdelivr.net/npm/adminator-admin-dashboard@4/dist/email.html
https://cdn.jsdelivr.net/npm/adminator-admin-dashboard@4/dist/calendar.html
https://cdn.jsdelivr.net/npm/adminator-admin-dashboard@4/dist/charts.html
https://cdn.jsdelivr.net/npm/adminator-admin-dashboard@4/dist/datatable.html
```

Useful for design-system inspection, quick prototyping, or embedding a single page in a sandbox. Pin to `@4` for the latest 4.x, or to `@4.1.5` for an exact release.

**Heads-up on hashing.** Webpack emits content-hashed asset filenames (`style.ee7b6e3f.css`, `2026.f17e3cec.js`), so direct CDN URLs for those individual chunks change on every release. For a single-file `<script src>` drop-in with a stable URL, install via npm and bundle through your own setup. The CDN's strength here is the ready-to-use demo pages.

## Pages Included

Dashboard pages share a sidebar, topbar, footer, and theme. Authentication and error pages use the same theme in a standalone layout.

| Page              | Description                                                          |
| ----------------- | -------------------------------------------------------------------- |
| Dashboard         | Named layouts with nine widgets including KPIs, tasks, AI spending and unread mail |
| Sales report      | Compare weekly revenue, explore orders by day and channel, save a view, export filtered CSV |
| AI sales analyst  | Keep report conversations and drafts, ask follow-ups and inspect supporting orders |
| Theme customizer  | Live color, typography, sidebar and density controls with portable JSON settings |
| Billing           | Subscription plans, renewal controls, usage limits and printable invoice history |
| Page templates    | Preview and generate an order overview, task tracker or team directory |
| API adapters      | Inspect workspace and HTTP responses, preview access and error states and copy JavaScript |
| Projects          | Kanban boards, interactive timelines, assignments, milestone tracking and calendar deadlines |
| Email             | Responsive thread reader with search, drafts, Sent, and archive    |
| Calendar          | Create, edit, filter, and delete events in FullCalendar day, week, month, and agenda views           |
| Chat              | Direct messages from the workspace directory, saved drafts, and conversation history              |
| Compose           | Local message and reply editor with persistent drafts             |
| Charts            | Six themed charts with a revenue table, shareable grouping, and PNG export |
| Forms             | Edit a local profile, resume a draft, and fix field validation errors |
| UI Elements       | Keyboard-accessible tabs, disclosures, tooltips, and a confirmation dialog with undo |
| Buttons           | Button playground with live preview, loading state and copyable HTML       |
| Basic Table       | Searchable, sortable orders, CSV export and server status                  |
| Data Table        | Member directory with saved views, share links, configurable columns, bulk role edits and CSV export |
| AI usage & costs  | Filter sample spend, requests, and tokens by period and model, and set a monthly budget |
| Automations       | Evaluate usage rules, inspect run history, and acknowledge flagged results |
| Members & settings | Workspace preferences, invitations, access changes, and activity history |
| Google Maps       | Searchable office directory, saved locations and directions                               |
| Vector Maps       | City session map with region filtering, city details and SVG export                |
| Blank             | Build a dashboard from metrics, notes and checklists, then download its HTML template |
| Sign In / Sign Up | Browser-local demo accounts, validated forms and remembered sign-in                                |
| 404 / 500         | Dashboard recovery, Inbox and Calendar shortcuts, and server-error retry |

### 404 and 500 pages

Open `404.html` or `500.html` to preview either design. Both offer **Back to dashboard**. The 404 also links to Inbox and Calendar. On a server error, **Try again** requests the same address, including its query string. The links work with JavaScript disabled.

With `npm start` or `npm run preview`, visiting a missing page shows the 404 at the original address. The built preview also serves the 500 page for unexpected document errors. On your own host, configure the error documents and HTTP status codes. When serving them at nested URLs, resolve the dashboard links and bundled assets from your template’s deployment directory. Leave the retry link relative to the current document.

### Sign In and Sign Up

Create a demo account with a made-up email, a workspace handle and a unique demo password. **Sign In** opens the sample dashboard with the account name and workspace in the account menu. Sign-in lasts for the tab unless you choose the 30-day option. **Sign out** ends the session. You can also explore the sample dashboard as a guest.

Accounts live in this browser’s IndexedDB on the preview origin. The demo uses Web Crypto to derive a salted password verifier and runs on localhost or HTTPS. The dashboard’s sample data stays publicly accessible. Follow the [production checklist](#before-using-real-data) before connecting private records.

### Forms and UI Elements

In **Forms**, edit the example profile and reload to pick up your draft. Choose **Save profile** to keep your changes in this browser, or **Discard draft** to restore the saved profile. The example uses its own local data.

In **UI Elements**, use the arrow keys to switch tabs. Open the sample project's confirmation dialog, use Escape to cancel, or confirm and then undo the change.

### Buttons and Basic Table

On **Buttons**, choose a variant, size, label and icon placement. Click the preview to try the loading state, or copy its HTML to reuse in another Adminator page.

On **Basic Table**, search orders by ID or customer, filter by status and use the column headers to sort. The first eight orders appear initially. **Show all orders** expands the list, and **Export CSV** downloads every matching order in the current sort order. The server table has its own **Needs attention** filter for degraded or down services.

### Google Maps and Vector Maps

On **Google Maps**, pick an office to see its address, get directions, or load its Google map. Add a location to keep it in this browser. The directory works before you load Google Maps. Search and directions links use Google’s key-free [Maps URLs](https://developers.google.com/maps/documentation/urls/get-started).

On **Vector Maps**, filter the sample sessions by region or select a city from the map or the ranked list. **Export SVG** downloads the current map. Use **View office** and **View city sessions** to move between the two pages for any of the five sample offices.

### Dashboard layouts

Choose [**Customize**](screenshots/adminator-2026-dashboard-layout.png) on the dashboard to rearrange widgets with the drag handles or arrow buttons. Set a widget to **Full** to fill a row. Two adjacent **Half** widgets share a row on wide screens. A **Half** widget without a partner fills the row. On a phone, the same widgets stack in order. Remove widgets with the minus button or add them back from **Add widgets**. The optional **AI spending** and **Unread mail** widgets use the same local data as the usage report and Inbox.

**Save layout** updates the current arrangement. To keep the original, check **Save as new layout**, enter a unique name of up to 40 characters and save. Keep at least one widget in each layout. Switch layouts beside the date. **Restore defaults** resets the widgets in the editor and takes effect when you save. You can delete a layout when you have more than one. Layouts and the current selection are stored in this browser.

Under **Site visits**, select a region to open its cities in Vector Maps. Change the **Reporting month** in **Monthly stats** to compare revenue with the previous year and see the year-to-date total. The sample Rīga forecast has a **Temperature unit** selector that remembers your choice across reloads.

### Workspace search and pinned pages

Use the [topbar Search button](screenshots/adminator-2026-workspace-search.png), **⌘K**, **Ctrl+K**, or **/** outside an input. Start typing to find pages and actions. Two or more characters also search workspace members, chat messages, analyst chat names and submitted questions, mail, projects, calendar events, tasks, invoices, and current or prior week sales orders. Try `ORD-10522` to open an expanded order, `Sara Kim` for several kinds of results, or `Customize dashboard` to edit your layout from another page. Choose a result with the arrow keys and Enter or tap it directly. Escape returns to the previous control. Record results are limited to four per group and exclude drafts. Searches run locally.

Open Search from a dashboard page and choose **Pin this page**. Your pinned pages appear first when the search field is empty. Return to a pinned page and choose **Unpin this page** to remove it. Pins are saved in this browser.

### Projects

Open **Operations → Projects**. Select the project name to switch between **Website redesign** and **Mobile app**, or choose **New project** to start with an empty board. The pencil beside the name lets you rename the project. To delete a project you created, move or delete its tasks first.

1. Choose **Add task** or use the plus on a board column. Set the assignee, priority, status, start date and due date. Add notes or check **Milestone** for a single date.
2. Drag a card between columns or use the two arrows on the card to choose a status by touch or keyboard. **Done** updates the progress bar. Search tasks, filter by assignee or choose **Milestones** to focus on checkpoints.
3. Switch to **Timeline** to see task durations and milestone diamonds. Select a row to edit it. **Calendar** opens the same project’s deadlines. Dragging a deadline shifts both dates by the same number of days.
4. Open **Dashboard → Tasks** and select the project. Check off a task and follow **Open board** to find it under **Done**. Choosing **No project** in the task editor moves the task to **Personal tasks** and clears project-specific fields.

[View the board](screenshots/adminator-2026-projects.png) · [View the timeline in dark mode](screenshots/adminator-2026-timeline.png)

### From a message to a task or event

In [Email inbox](screenshots/adminator-2026-email.png) or [Chat](screenshots/adminator-2026-chat-mobile.png), open a conversation. Use the checkbox icon on a message to **Create task** or the calendar icon to **Create event**. Review the suggested title and dates. For a task, select a project and assignee if needed, then save.

The actions become **Open task** and **Open event** for that message. Each message can have one of each. Project tasks open on the board, while personal tasks and events open in Calendar. Choose **View original email** or **View original chat** to return to the exact message, even after archiving a thread. Existing drafts stay separate. Duplicating an event creates an independent copy. Deleting a linked task or event makes its creation button available again.

Projects, tasks, messages and events use local storage in the same browser and origin. Links identify records by ID. Assignments and events in the demo send no invitations or notifications to other people.

### Dashboard tasks

In **Tasks**, choose **Add task**, select a workspace member, and set a due date. Select the due date to open the same task in Calendar. Reschedule it by editing its due date or dragging it on the calendar. Completing or reopening the task on either page updates both. Tasks are saved in this browser on this origin.

### Charts

In **Charts**, choose **Month**, **Quarter**, or **Year** to group the sample revenue for 2025 and 2026. **View data** shows the figures behind the chart. The page URL keeps the grouping when you reload or share it. **Export PNG** downloads an image of the selected revenue view in the current theme.

### Chat and Calendar

In **Chat**, choose **New message** and search for an active workspace member. You can also open a member’s profile in **Members & settings** or **Data Table** and choose **Message** to reach the same conversation.

Pick a conversation and start typing. Switch to another thread or reload the page, then return to finish the draft. **Send** adds the message to that conversation. The topbar **Messages** button opens your most recent chats from any dashboard page. In the sample conversation with Sara Kim, **Open in calendar** takes you to the pricing meeting she shared.

In **Calendar**, choose **New event** or open an existing event to edit it. Use the calendar filters and the day, week, month, or agenda view to find it again. Search the visible dates by title, calendar category or task assignee. Open a saved event to duplicate it as an editable copy or download its .ics file for another calendar. Chat and calendar changes are stored in the current browser on this origin.

### Inbox and Compose

Open **Email inbox**, select a thread, and choose **Reply**. Compose saves your edits as you type. Leave the editor and reopen the reply from the thread or **Drafts**. Choose **Send** to add it to the conversation and **Sent**, where it remains after a reload. **Compose** starts a separate message. The demo keeps mail in this browser on this origin and simulates delivery locally.

Star a conversation to find it in **Starred**, or choose **Mark as unread** in the reader to revisit it later. In the Inbox, use **Select** to archive several conversations at once. **Select all matches** respects the current search and unread filter. **Undo** restores the threads moved by that action.

### Plans and billing

Open [**Operations → Billing**](screenshots/adminator-2026-billing.png) to compare the Starter, Team and Business plans. **Change plan** shows monthly and annual pricing. Choose a plan to review the credit for unused time, any credit left over and the total due. **Confirm change** starts a new period and adds an invoice. **Cancel subscription** schedules cancellation at the end of the current period. **Resume subscription** restores automatic renewal.

- **Workspace seats** counts active members. Pending invitations and suspended members use no seats. A smaller plan must fit current usage. If all seats are occupied, free a seat or upgrade before reactivating someone.
- **AI requests** uses the whole sample month across all models. Filters on the usage report and the spending budget are independent of this allowance.
- **Invoice history** supports search, year filters and paging. Open an invoice by number or search for `INV-2026-012` in the command palette. **Download** saves a standalone HTML invoice you can print or save as PDF from your browser.

The demo uses sample US dollar prices and a fixed December 10, 2026 date matching the usage report. It stores subscription changes under `adminator-billing-v1` on this browser origin. No payment information is collected, no charges are made, and time does not advance. For production, connect a billing provider and validate permissions, plan changes and entitlements on your server.

### AI usage and automations

In **AI usage & costs**, select a period or model to explore the report. Expand **Sample model rates** to see how input and output tokens are priced. The budget always covers all models for the current sample month. In **Automations**, set a budget threshold, choose **Run rules**, and inspect the measured value recorded for each rule. A triggered rule creates a flag you can acknowledge.

The two pages use the same sample usage and fictional model prices. Budgets, rules, and run results stay in browser storage. Runs start on demand.

<table>
  <tr>
    <td width="50%"><img src="screenshots/adminator-2026-usage.png" alt="AI usage report showing spend and budget"></td>
    <td width="50%"><img src="screenshots/adminator-2026-automations.png" alt="Automation rules and run history"></td>
  </tr>
</table>

### Members and settings

Open `workspace.html` to try managing a team. Invite a member, change a role, or suspend and restore access. The activity tab and the topbar notifications show those changes. The directory on `datatable.html` reads the same records. The demo stores changes in this browser on this origin. Invites and roles are simulated locally. A deployed app needs its own email and authorization services.

![Workspace member directory](screenshots/adminator-2026-workspace.png)

### Data Table views and bulk edits

On **Data Table**, pick a preset such as **Active admins** or use search, role and status to filter members. Sort by a column heading, set the page size and open **Columns** to choose which details to show. Choose **Save view** and give it a name. Reopen it from **Table view** in this browser. **Delete view** removes a saved view and leaves the members intact.

**Share view** shows a link you can review before copying. The URL includes the search text, filters, sort order, columns and page size. Anyone opening the link sees matching members from their own workspace. The link leaves out the saved name and row selections.

Select members across pages and choose **Change role**. Review the names and current roles before choosing **Apply role**. Owners are excluded. Open **Members & settings** to see each change in the activity log. **Export CSV** includes selected members, or all matches if none are selected. It respects the optional columns and always includes ID, name and email.

### Sales report and analyst

Open **Sales report** from the dashboard or command palette. Set a period and channel, then select a day on the chart to see its orders. **Explain this chart** opens an analyst with those filters. Each supported answer links to the orders behind it. The dashboard's sales card is rendered at build time from the same sample data.

<table>
  <tr>
    <td width="50%"><img src="screenshots/adminator-2026-sales.png" alt="Sales report with current and previous daily revenue"></td>
    <td width="50%"><img src="screenshots/adminator-2026-analyst.png" alt="Sales analyst with a revenue comparison and a link to contributing orders"></td>
  </tr>
</table>

Share the report URL to share filters. **Save view** remembers one report selection in this browser.

#### Analyst conversations

Open **AI sales analyst** and select **Weekly sales**. On a phone, use **Chats** to see the list. Try the following questions in order in the local demo.

| Ask | Check the result |
| --- | --- |
| `How many orders?` | The Nov 30 – Dec 6 sample report has 47 orders. |
| `What about Retail?` | The same week has 19 retail orders. |
| `And last week?` | The previous week has 17 retail orders. Follow **View contributing orders** to inspect them. |

Each answer keeps its own evidence link. Choose a bar in the briefing to open that day's orders. You can also ask for the leading channel, average order value, best sales day or an exact order ID in the current selection.

**New chat** starts a separate conversation for a week, channel and optional day. Give it a name or use the suggested one. Use the pencil beside its title to rename or delete it. Questions, answers and unfinished drafts stay in the current browser on this origin. Switch chats or reload to resume. **Stop** interrupts an answer and **Retry** reuses its question.

From **Sales report**, choose **Explain this chart** and start a question. **Full page** opens the same conversation with your draft intact. Use **Search** to find a chat by its name or a submitted question. Unsent drafts stay out of search.

#### Optional model connection

For a local preview using OpenAI, set `OPENAI_API_KEY` and `OPENAI_MODEL` in the server environment, choosing a model available to your account that supports Chat Completions. Build the site and start the opt-in preview:

```sh
npm run build
npm run preview -- --analyst
```

Open the loopback address printed by the server. Each request sends the current question and report aggregates to the model. The adapter does not send prior turns or unsent drafts. The follow-up examples above use the local demo. The adapter computes the figures from the selected sample orders on the server. The initial briefing is computed locally in both modes. Model requests use your provider account.

For another backend, add `<meta name="adminator-analyst-endpoint" content="/api/sales-analyst">` to the pages that host the analyst (dashboard, report, and analyst). The client posts JSON with `question`, `filters` (period, channel, day), and a numeric `summary`, and expects `{"answer":"plain text"}`. Use a same-origin route on your authenticated backend and compute its report from data the caller can access. The included [adapter](scripts/sales-analyst.mjs) is for loopback development.

## Page templates and API adapters

### Generate a page

Open [**Developers → Page templates**](screenshots/adminator-2026-templates.png). Choose **Order overview**, **Task tracker** or **Team directory**. Search and filter the preview to see the totals change. **Manager** can download every matching row as CSV, including rows on other pages. **Viewer** hides the export button.

Select **Use template**, enter a title and slug, then copy the command into a terminal at the project root. For example, this creates a read-only directory using HTTP data.

```sh
npm run create:page -- team-health --template members --source http --role viewer --title "Team health"
```

The generator writes `src/team-health.html` and registers it in [src/custom-pages.json](src/custom-pages.json). Restart `npm start` or rebuild. Open `team-health.html` from the sidebar or search for **Team health** with **⌘K** or **Ctrl+K**. The generator refuses to overwrite an existing file or registration.

- **Defaults** are `--template orders`, `--source workspace` and `--role manager`. The slug supplies the title when you omit `--title`. Run `npm run create:page -- --help` for the available options.
- **Manual setup** works with **Download HTML** or **Copy HTML**. Save the source file under `src/`, append the displayed object to the array in `src/custom-pages.json` and rebuild. The downloaded file uses the Adminator build for styles and scripts. It contains no sample records.
- **Removal** requires deleting the generated HTML file and its matching manifest entry, then restarting the dev server or rebuilding.

### Connect your data

In [**Developers → API adapters**](screenshots/adminator-2026-api-adapters.png), choose a resource and source. **Workspace** reads the current sales report, project and personal tasks, or member directory. **HTTP JSON** fetches sample files from [src/api/](src/api/). Both adapters expose `list(resource, { signal })` and resolve to an array of validated records. The inspector shows the normalized response and a JavaScript example for the selection. **Loading**, **Empty**, **Server error** and **Access denied** simulate states without a request. **Run request** returns to live data.

On a generated page, set `data-source="http"` and change `data-base-url="./api/"` to your same-origin directory. For example, this mount requests `GET /service/v1/tasks.json` when the page loads or the user selects **Refresh**.

```html
<div data-resource-page data-resource="tasks" data-source="http"
     data-base-url="/service/v1/" data-role="viewer"></div>
```

Return an object with an `items` array. Use `{"items":[]}` for an empty result. Every record needs a unique nonempty string `id` and the fields below. The adapters discard extra fields and reject invalid records. Filtering, pagination and totals use the full list in the browser.

| Example | Fields in addition to `id` |
| --- | --- |
| [orders.json](src/api/orders.json) | `customer`, `product`, `channel`, `date` (YYYY-MM-DD), `amountCents` (nonnegative integer, USD) |
| [tasks.json](src/api/tasks.json) | `title`, `project`, `assignee`, `stage` (`todo`, `doing`, `review`, `done`), `dueDate` (YYYY-MM-DD or an empty string) |
| [members.json](src/api/members.json) | `name`, `email`, `department` (may be empty), `role` (`owner`, `admin`, `editor`, `viewer`), `status` (`active`, `pending`, `suspended`) |

You can also use the [adapters](src/assets/scripts/2026/resource-adapters.js) directly in a module in `src/assets/scripts/2026/`.

```js
import { createHttpAdapter, createWorkspaceAdapter } from './resource-adapters.js';

const remote = createHttpAdapter({ baseUrl: '/service/v1/', timeoutMs: 10000 });
const local = createWorkspaceAdapter();

export function loadTasks(useApi, signal) {
  return (useApi ? remote : local).list('tasks', { signal });
}
```

The HTTP adapter allows same-origin GET requests and rejects redirects, credentials in URLs, query strings and fragments. The default timeout is ten seconds. Changing selections or refreshing cancels the previous request. A 401 or 403 shows **Access denied**. Other failures offer a retry. **Enforce permissions on the server.** The role controls example buttons only. Anyone who receives the response can read its contents. Keep credentials and private records out of the bundled JSON files.

## Architecture

The full architecture is documented in [CLAUDE.md](CLAUDE.md). The short version:

```text
src/
├── *.html                       # Page templates
├── custom-pages.json            # generated page registrations
├── api/                         # public example responses
└── assets/
    ├── scripts/2026/            # Runtime modules
    │   ├── index.js             # entry: imports SCSS, mounts shell, runs init
    │   ├── Shell.js             # NAV manifest + sidebar/topbar/footer renderers
    │   ├── init.js              # theme toggle, dropdowns, accordions, tabs, etc.
    │   ├── i18n.js             # dictionary loading and message lookup
    │   ├── locales/             # Spanish and Arabic translations
    │   ├── locale-format.mjs    # locale-aware dates, amounts and numbers
    │   ├── appearance.mjs       # first paint, theme settings and persistence
    │   ├── theme-customizer.js  # live controls and JSON import/export
    │   ├── developer-tools.js   # template gallery and adapter inspector
    │   ├── page-templates.mjs   # shared browser and CLI source generator
    │   ├── resource-adapters.js # workspace and HTTP reads
    │   ├── resource-controller.js # loading, cancellation and retry
    │   ├── resource-view.js     # filtered metrics, tables and CSV
    │   ├── billing.js           # plan comparison and invoice history
    │   ├── billing-store.js     # usage limits and demo subscription changes
    │   ├── billing-invoice.js   # printable offline invoice
    │   ├── sales-data.mjs        # shared orders and report totals
    │   ├── sales-report.js      # filters, chart drill-down and CSV
    │   ├── analyst.js           # sales analyst page and side panel
    │   ├── analyst-store.js     # browser-local conversations and drafts
    │   ├── member-views.js      # member view settings and share links
    │   ├── charts.js            # Chart.js seeds, theme-aware
    │   ├── projects.js          # project picker, board and timeline
    │   ├── task-store.js        # shared project and personal tasks
    │   ├── message-actions.js   # inbox and chat task and event actions
    │   ├── calendar.js          # FullCalendar 7, theme-aware
    │   ├── office-map.js        # office directory and Google Maps links
    │   └── maps.js              # city sessions, region filters and SVG export
    └── styles/2026/             # SCSS for the shell, pages and widgets
        ├── index.scss           # standalone entry for base styles
        ├── _tokens.scss         # CSS variables (light + dark)
        ├── _shell.scss          # sidebar, topbar, footer chrome
        ├── _components.scss     # buttons, cards, hero, table, tag
        ├── _ui.scss             # alerts, badges, progress, tabs, modal
        ├── _forms.scss          # inputs, select, switch, check, radio
        ├── _auth.scss / _error.scss / _chat.scss / _data.scss / _charts.scss
        ├── _dashboard.scss / _email.scss / _calendar.scss / _projects.scss
        ├── _fullcalendar.scss   # FullCalendar 7 token bridge
        └── _responsive.scss     # shared responsive rules
```

Every shell page follows the same anatomy:

```html
<body data-active="dashboard" data-crumbs="Workspace | Dashboard">
  <div class="shell">
    <div data-shell-sidebar></div>      <!-- rendered by Shell.js -->
    <div class="main">
      <div data-shell-topbar></div>     <!-- rendered by Shell.js -->
      <main class="content">
        <!-- page-specific content -->
      </main>
      <div data-shell-footer></div>     <!-- rendered by Shell.js -->
    </div>
  </div>
</body>
```

`data-active` matches a `key` in `Shell.js`'s `NAV` manifest. `data-crumbs` is a `|`-separated breadcrumb (last segment is highlighted as the current page).

### Adding a new page

For orders, tasks or members, [generate a page](#generate-a-page) to register it automatically. For a custom layout, follow these steps.

1. Open `blank.html`, name your dashboard, and add metric, note or checklist sections. Edit and reorder them to suit your page. The draft stays in this browser when you reload.
2. Select **Download HTML** and place the downloaded `page-*.html` in `src/`. The template contains your content and the shared sidebar, topbar and footer mount points. You can also write a template using the body anatomy above.
3. Register the filename without `.html` in the `titles` map in `webpack/plugins/htmlPlugin.js`. For example, use `'page-weekly-review': 'Adminator · Weekly review'` for `page-weekly-review.html`.
4. To show the new page in the sidebar, add an entry to `NAV` in `src/assets/scripts/2026/Shell.js` with the same `key` as the template’s `data-active` and its filename as the `href`.
5. Restart the dev server or rebuild. Webpack adds the dashboard assets to the registered template.

## Language and RTL support

Choose the [globe in the top bar](screenshots/adminator-2026-language-picker.png) to preview dates, numbers, currency and reading direction. Save your edits first. **Apply language** reloads the current page and saves the choice for future visits in this browser. **Cancel** or Escape leaves the page unchanged. The picker also appears on sign-in, sign-up and error pages.

| Language | Direction | Local preview after `npm start` |
| --- | --- | --- |
| English (US), default | Left to right | [Dashboard](http://localhost:4000/index.html?lang=en) |
| Español (España) | Left to right | [Informe de ventas](http://localhost:4000/sales.html?lang=es) |
| العربية (مصر) | Right to left | [لوحة التحكم](http://localhost:4000/index.html?lang=ar) |

A link with `?lang=es`, `?lang=ar` or `?lang=en` previews that language in the current tab. The preview follows navigation via `sessionStorage` and leaves the saved browser preference alone. Applying a choice in the picker clears the tab override. English is the fallback for an unknown message or unavailable translation pack.

[Arabic dashboard](screenshots/adminator-2026-dashboard-ar.png) · [Spanish sales report](screenshots/adminator-2026-sales-es.png)

The document sets `lang` and `dir` before first paint. The sidebar, drawer, menu placement, table alignment and directional controls follow the reading direction. Code samples, identifiers and map coordinates keep their own orientation. Dates and amounts use browser `Intl` formatters. Currency stays in USD. Names, messages, drafts, saved records, external API data and some sample content retain their original wording. Some less common notices may use English fallback.

### Translate a page

The English interface text is the lookup key. Add matching entries to the [Spanish and Arabic catalogs](src/assets/scripts/2026/locales/) in the same group. Use `pages` for page content, `ui` for shared controls and `format` for specialized messages. Keep named placeholders identical across languages. Only the chosen translation pack loads.

Static text, placeholders, tooltips and accessible labels are translated when the page starts. Use `translate="no"` around verbatim content. For a dynamic component, translate the empty template first, then insert data. This example assumes a new component with a `[data-sales-total]` field.

```js
import { localize, t } from './i18n.js';
import { formatNumber } from './locale-format.mjs';

export function renderSummary(panel, count) {
  localize(panel);
  const label = count === 1 ? '{count} order' : '{count} orders';
  panel.querySelector('[data-sales-total]').textContent = t(label, {
    count: formatNumber(count),
  });
}
```

Keep IDs, input values, ISO dates and amounts in storage independent of display text. Use CSS logical properties such as `margin-inline-start` and `text-align: end`. Check the result at both [desktop and mobile widths](scripts/language-smoke.mjs) with `npm run test:browser` after rebuilding.

## Theming

Try a palette on the [dashboard](http://localhost:4000/index.html?accent=0F766E&mode=dark). A six-digit hex `accent` without the hash and a `mode` of `light` or `dark` preview a theme on that dashboard URL. Use **Save theme** to keep it across pages or **Discard** to return to the saved settings. Switching modes during the preview leaves the saved theme untouched.

Open [**Workspace → Theme customizer**](screenshots/adminator-2026-theme.png) or choose **Theme customizer** in the account menu. Try a preset, enter a six-digit hex color or use the color picker. The preview uses the same weekly data as the sales report. Choose a week, then select a day or channel to open its report.

Pick **System**, **Light** or **Dark** and adjust typography, sidebar and density. The topbar toggle selects light or dark explicitly. Select **System** to follow the device again. Colors adjust for contrast and the settings apply to other tabs on the same origin. The browser stores explicit mode in `dash26-theme` and other choices in `adminator-appearance-v1`.

- **Export theme** downloads `adminator-theme.json`. Use **Import** in another browser to restore all five settings. Imports accept version 1 JSON files up to 16 KB.
- **Copy CSS** copies the current mode’s color variables for your stylesheet. Switch modes to get the other set.
- **Reset** restores the original styling and system mode without changing your layout, billing or workspace data. **Undo** reverses a reset or import.

For a new default theme, edit the CSS variables in `src/assets/styles/2026/_tokens.scss`. The shared appearance function runs in the document head before the page renders. Keep it self-contained when extending the available choices.

```scss
:root[data-theme="light"] {
  --primary:       #2563EB;
  --primary-light: #3B82F6;
  --primary-dark:  #1D4ED8;
  --primary-soft:  #EFF6FF;

  --bg-body:    #F0F4F8;
  --bg-card:    #FFFFFF;
  --bg-hover:   #F8FAFC;

  --t-base:     #1E293B;   /* primary text */
  --t-muted:    #52637A;
  --t-light:    #5F6F84;

  /* ... plus success / warning / danger / info / purple / pink / teal / orange */
}

:root[data-theme="dark"] {
  /* dark variants of the same tokens */
}
```

To change appearance from another module in `src/assets/scripts/2026/`, use the same validated settings as the customizer.

```js
import { preferences, setAppearance } from './appearance.mjs';

setAppearance({ ...preferences.read(), mode: 'dark', accent: '#7C3AED', density: 'compact' });
```

Charts and maps update automatically when the theme changes.

## Tech Stack

### Build & tooling

- [**Webpack 5**](https://webpack.js.org/) — bundler
- [**Sass**](https://sass-lang.com/) (modern `@use` syntax) — preprocessor
- [**PostCSS**](https://postcss.org/) — autoprefix + future-CSS
- [**ESLint 10**](https://eslint.org/) (flat config) + [**Stylelint 18**](https://stylelint.io/) — linting
- [**Vitest 5**](https://vitest.dev/) + jsdom — unit tests
- No transpiler. Webpack 5 parses ES modules natively and the browser targets
  (Chrome/Firefox 90+, Safari/iOS 15+) need no downlevelling, so Babel was
  removed in v4.2.0 after an A/B build proved it changed nothing.

### Runtime libraries

- [**Chart.js 4.6**](https://www.chartjs.org/) — line/bar/doughnut/radar/area/stacked charts
- [**FullCalendar 7**](https://fullcalendar.io/) — Day/Week/Month/Agenda calendar views
- [**jsvectormap 1.7**](https://github.com/themustafaomar/jsvectormap) — interactive world map

### Fonts

- [**Inter**](https://rsms.me/inter/) — body text
- [**Inter Tight**](https://rsms.me/inter/) — display headings
- [**JetBrains Mono**](https://www.jetbrains.com/lp/mono/) — numerics, code, eyebrows

Each HTML template links Google Fonts in its head so the browser can request the font stylesheet alongside the dashboard styles.

### Removed in v4.0

The following dependencies were dropped — none of them are used in the new design:

- `bootstrap`, `@popperjs/core` — replaced with custom UI primitives
- `dayjs` — replaced with native `Intl.DateTimeFormat`
- `perfect-scrollbar` — native scrollbars styled via CSS
- `masonry-layout`, `load-google-maps-api`, `skycons`, `brand-colors` — unused

## Migrating from v3

v4 is a rewrite, not an upgrade. The class names, file paths, and JS APIs all changed. If you have a v3 project with custom work:

1. **Treat v4 as a fresh template.** Don't try to merge — copy your custom content into the new shell.
2. **Move theme overrides** from Bootstrap variables to `_tokens.scss`.
3. **Adopt the page anatomy** (`data-active`, `data-crumbs`, three placeholder divs).
4. **Port custom JS** from `AdminatorApp` / `Sidebar` / `ChartComponent` classes to the data-attribute pattern in `init.js`.

For a smoother path, **stay on v3** — see below.

## Staying on v3

If you've built on v3 and prefer the old design, the v3 codebase lives on the [`legacy-v3`](https://github.com/puikinsh/Adminator-admin-dashboard/tree/legacy-v3) branch and will continue to receive **security updates** for at least 12 months.

```bash
# Get v3 from the legacy-v3 git branch
git clone -b legacy-v3 https://github.com/puikinsh/Adminator-admin-dashboard.git adminator-v3
```

> **Note on npm and v3.** v3 was never published to npm. The published versions are 2.7.x–2.9.0 (the older line) and 4.1.5+ (the 2026 redesign — current `latest`). If you specifically need v3, clone the branch above. If you need the older legacy code that predates v3 too, `npm install adminator-admin-dashboard@^2` lands you on 2.9.0.

## Browser Support

Modern evergreen browsers — Chrome, Firefox, Safari, Edge (last 2 versions). The template uses `color-mix()`, CSS custom properties, `aspect-ratio`, container queries are not yet used. IE11 is not supported.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the full version history.

### Latest releases

- **v4.5.0** (2026-12-14) — 28 pages, connected workflows, themes, three languages, reusable page templates and API adapters.
- **v4.4.1** (2026-11-16) — Dependency refresh (zero audit advisories, Stylelint 18, jsdom 31) and a mobile overflow fix on the UI page.
- **v4.4.0** (2026-10-13) — Dependency refresh, smaller production output, faster cached builds, theme-toggle fixes, and browser verification. See [release notes](https://adminator.colorlib.com/docs/changelog/).

- **v4.0.0** (2026-04-27) — The 2026 redesign. New design system, Bootstrap dropped, ~85% bundle reduction. [Details](CHANGELOG.md#400---2026-04-27).
- **v3.0.0** (2026-01-13) — Architecture release. New utility modules, Vitest, code splitting, bundle analyzer.
- **v2.7.1** — Fully jQuery-free.
- **v2.6.0** — Dark mode system.

## Adminator for Other Platforms

- [Adminator RTL](https://github.com/mortezakarimi/Adminator-admin-dashboard-rtl) — right-to-left languages (Arabic, Hebrew, Persian)

## Authors

[Colorlib](https://colorlib.com)

## More Resources from Colorlib

- [Free Bootstrap Admin Dashboards](https://colorlib.com/wp/free-bootstrap-admin-dashboard-templates/)
- [HTML5 & CSS3 Login Forms](https://colorlib.com/wp/html5-and-css3-login-forms/)
- [Bootstrap Registration Forms](https://colorlib.com/wp/free-bootstrap-registration-forms/)
- [CSS Table Templates](https://colorlib.com/wp/css3-table-templates/)
- [Bootstrap Sidebar Examples](https://colorlib.com/wp/bootstrap-sidebar/)
- [Bootstrap 5 Templates](https://colorlib.com/wp/cat/bootstrap-5/)
- [HTML Website Templates](https://colorlib.com/wp/templates/)
- [Free CSS Templates](https://colorlib.com/wp/free-css-website-templates/)

## License

Adminator is licensed under [The MIT License](LICENSE). Use, copy, modify, merge, publish, distribute, sublicense, and sell copies — but always credit Colorlib as the original author.
