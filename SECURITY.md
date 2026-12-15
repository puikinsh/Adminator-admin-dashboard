# Adminator security policy

## Report a security issue privately

Email the [package maintainer](package.json) at [hello@colorlib.com](mailto:hello@colorlib.com) with the subject **Adminator security report**. Keep details out of public issues, discussions and pull requests while the issue is under review.

## What to include

- The affected release or commit and how you obtained it, such as npm, a ZIP or a source checkout. For the Bootstrap edition, include the `legacy-v3` commit.
- The page, component or build step involved, the expected behavior and what you observed.
- Who or what could be affected, and any relevant browser, Node.js or configuration details.
- Steps to observe the behavior with fictional data in a local environment you control. Redact logs and screenshots.

**Never send credentials, session cookies, API keys, production records or personal data.** For an exposed secret, identify the service and file location without including the value. If you control the credential, replace it where needed, revoke the exposed credential at the provider and review usage. Removing it from source alone cannot revoke it.

## Scope

Use the maintainer address above for issues in Adminator’s source, packaged assets, build tools or release process. If an issue is specific to a site built with Adminator, contact its operator privately. For a dependency issue, identify the affected package and version and follow the upstream project's reporting policy too.

The sample dashboard is public. Guests can use it without signing in. Demo accounts, role controls and billing actions illustrate interface behavior. Before connecting private data, review the [production checklist](README.md#before-using-real-data) and [threat model](THREAT-MODEL.md).
