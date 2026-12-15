# Adminator release checklist

Finish the planned features and agree on the final UI before recording video, replacing public screenshots or editing listings. Keep the [README walkthrough](../README.md#try-the-dashboard) current as controls change.

## Verify the release candidate

- [ ] Compare the candidate with the open feature branches. Check the version in both package files, run `node scripts/release-notes.mjs` and confirm the tag is available. Merging a new version to `master` triggers GitHub publication.
- [ ] Run `npm ci`, `npm audit --include=dev` and `npm audit --omit=dev`. Both CI audits block high and critical advisories. Review lower severities as well. Review GitHub security alerts and scan the candidate and built files for secrets. For leaked credentials, confirm revocation with the provider and review usage. Record the evidence privately in each alert before closing it. A clean build cannot establish revocation.
- [ ] Review the [security policy](../SECURITY.md) and [threat model](../THREAT-MODEL.md) when storage, authentication or external services change. Test the demo account guidance before entering sample data on a narrow phone.
- [ ] Check that workflow actions use reviewed full commit hashes. Keep dependency installation, builds and tests in read-only jobs. Only the publishing job needs repository write access.
- [ ] Run `npm run check` and `npm run test:browser`. Start `npm run preview` and repeat the walkthrough on the production build at `http://127.0.0.1:3001/index.html#customize` in a fresh browser profile. Check light and dark themes, keyboard navigation and a narrow phone layout.
- [ ] Verify the final page count against the built HTML files and check any size claims against the same build. Distinguish initial downloads from all lazy chunks. Preserve historical changelog figures.
- [ ] Update [Getting started](https://adminator.colorlib.com/docs/getting-started/), architecture, feature guides and the landing page in `ColorlibHQ/tailwind-templates/templates/adminator-landing/`. The [local docs directory](../docs/README.md) only redirects visitors. Document where browser data lives, which actions are simulated and how the optional server connection works.
- [ ] Try the [tutorials](https://adminator.colorlib.com/tutorials/) against the candidate. Verify a standalone HTML export, a JSON round trip, a palette preview and `npm run create:page -- team-directory --template members` in a fresh source copy. Check video playback, captions and chapters on a phone.
- [ ] Confirm the GitHub release points to the expected commit. Download `static_minified.zip`, `static_unminified.zip` and `SHA256SUMS` from the same release. Verify both archives with `shasum -a 256 -c SHA256SUMS` and compare the hashes with the GitHub asset digests.
- [ ] Update the demo and both ZIP keys before deploying the matching site and docs. Verify npm separately. Check that the site build uses the public demo URL.
- [ ] Check that the [public demo](https://preview.colorlib.com/theme/adminator/index.html), [download](https://downloads.colorlib.com/theme/adminator.zip), documentation and release notes match the same release before sending visitors there.

## Record after the UI settles

Use the verified build with sample data, a clean profile and the local analyst. Keep personal accounts, notifications and credentials out of frame.

| Suggested timing | Show the outcome |
| --- | --- |
| 0–25 seconds | Create Morning review, add the budget and mail widgets, reload and switch back to Overview. |
| 25–55 seconds | Search for `ORD-10522`, open the expanded order, explain the chart and follow the link back to its orders. |
| 55–85 seconds | On a phone, save a reply, resume it from Drafts, send it and reload Sent. Label delivery as simulated. |

- [ ] Capture fresh light and dark screenshots plus a captioned walkthrough and transcript. Check readability on a phone with audio muted.
- [ ] Put the video and written steps together on the product site. Link that page from the README and appropriate listings once the video is available.

## Refresh existing references after release

Review the current article text, comparison tables, screenshots and links together. Edit the existing Adminator entry once per article. The older scripts contain release-specific copy, post positions and dates that can be stale.

| Article | What to check |
| --- | --- |
| Colorlib [Admin dashboards](https://colorlib.com/wp/free-bootstrap-admin-dashboard-templates/) and [dark dashboards](https://colorlib.com/wp/dark-admin-dashboard-templates/) | Update the page count in the comparison and entry. Show the same saved layout in light and dark themes. |
| AdminLTE [HTML dashboards](https://adminlte.io/blog/html-dashboard-template/) and [free and premium dashboards](https://adminlte.io/blog/free-dashboard-templates/) | Check page counts and bundle figures. Link to the walkthrough for layouts and search. |
| AdminLTE [free admin panels](https://adminlte.io/blog/free-admin-panels/) and [Bootstrap examples](https://adminlte.io/blog/bootstrap-dashboard-examples/) | Correct the Bootstrap 5 descriptions and the “Administrator” typo. Adminator v4 uses vanilla JavaScript and SCSS. Bootstrap belongs to legacy v3. |
| AdminLTE [Bootstrap 5 templates](https://adminlte.io/blog/bootstrap-5-templates/) and [login forms](https://adminlte.io/blog/bootstrap-login-forms/) | Keep the legacy distinction clear. Check the actual sign-in controls and describe local demo accounts. Remove claims about unavailable social sign-in. |
| AdminLTE [e-commerce dashboards](https://adminlte.io/blog/ecommerce-admin-dashboard-templates/) and [color schemes](https://adminlte.io/blog/best-admin-dashboard-color-schemes/) | Show order search and the sales report where relevant. Check the palette against the current theme tokens. |

- [ ] Verify each edited entry on mobile and desktop, including its preview, download and walkthrough links.

### Publishing tools

The WordPress tools read credentials from the environment. Even dry runs request editable content. Set only the variables for the target sites through a local secret manager or an untracked environment file loaded with Node’s `--env-file` option.

| Site | Username | Application password |
| --- | --- | --- |
| AdminLTE | `ADMINLTE_WP_API_USER` | `ADMINLTE_WP_API_PASSWORD` |
| Colorlib | `WP_API_USER` | `WP_API_PASSWORD` |

`publish-post-screenshots.mjs` no longer reads a sibling project's environment file automatically. Use `--post` to limit the scope to one post and review the dry run before any authorized publication. The insertion and reordering scripts are unnecessary for updating existing copy.
