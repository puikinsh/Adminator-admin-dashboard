# Adminator threat model

## Scope and assumptions

This model covers the Adminator 4.5 template and its local development tools. Treat every file in the static demo as public. A visitor can inspect every field an API sends to their browser, even when the interface hides it. The demo has no private workspaces.

A production application needs to protect account access, workspace records, exports, provider credentials and release integrity. The team deploying the application owns the controls in the last column.

## Data flows and responsibilities

| Boundary | Template behavior | Production responsibility |
| --- | --- | --- |
| Visitor to dashboard | [Demo accounts](src/assets/scripts/2026/auth-store.js) use a salted password verifier in IndexedDB. A [demo session](src/assets/scripts/2026/auth-session.js) lasts for the tab or up to 30 days when remembered. | Authenticate users on a backend and enforce session expiry and sign-out there. Determine roles from trusted server records. |
| Browser to workspace | Drafts, analyst conversations and edits can persist in browser storage after sign-out. Someone using the same browser profile and origin may see them. | Separate records by user and workspace. Keep sensitive data out of [browser storage](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html#storage-apis) and clear cached views on sign-out or account changes. |
| Browser to API | The [HTTP adapter](src/assets/scripts/2026/resource-adapters.js) uses same-origin GET requests, rejects redirects and validates records. The browser receives the full list before it filters rows. | Authorize each read, change and export on the server. Return only permitted rows and fields. Enforce membership, role changes and payment decisions there. |
| External data to UI | Shared views can put search text and filters in URLs. The [theme importer](src/assets/scripts/2026/theme-customizer.js) checks file size, version and supported values. | Keep sensitive fields out of URLs. Validate imported, saved and API data before use. Use `textContent` for user and model text. |
| Dashboard to file | Member CSVs can contain names and email addresses. Invoices and calendar downloads also leave the app. | Limit exports to approved fields and rows. Encode values for their file format. Review the saved file before sharing it. Signing out cannot recall a download. |

## Optional sales analyst

By default, the analyst answers from sample data locally. The opt-in [preview service](scripts/preview.mjs) listens on loopback. Its [model adapter](scripts/sales-analyst.mjs) sends the current question, filters and server-computed aggregates to the provider. It keeps the key on the server and omits prior turns and unsent drafts.

For production, authenticate requests, compute aggregates from records the caller may access and decide which fields can leave your service. Keep provider credentials out of the frontend. Set usage limits on the backend and require a separate authorization check for any action suggested by a model.

## Build and release

Maintainers should review dependency and workflow changes, verify the release archives and keep publication credentials out of shipped files. Teams deploying a fork own their hosting configuration, backend and release process. Repeat the [production checks](README.md#before-using-real-data) whenever a new data source, storage mechanism, export or external service changes a boundary. [Report concerns privately](SECURITY.md).
