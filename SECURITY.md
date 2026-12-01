# Security Policy

grantly makes authorization decisions, so security reports are taken seriously.

## Supported versions

Only the latest minor release of the latest major version receives security fixes.

## Reporting a vulnerability

**Please do not open a public issue.** Use GitHub's private
[security advisories](../../security/advisories/new) for this repository ("Report a vulnerability").

Include a minimal reproduction and the impact (for example: a permission granted when it should be denied).
You can expect an acknowledgement within a few days. Fixes are released as patch versions and credited
in the advisory unless you prefer otherwise.

## Design notes relevant to security

- Fail closed: unknown roles, unknown tenants, missing resources for conditional rules, all result in **denial**.
- A multi-tenant subject checked without a tenant only receives its global (`"*"`) roles.
- Conditions that throw propagate the error (the request is not silently allowed).
- A failing audit hook never changes a decision.
- Role and tenant lookups ignore prototype keys (`__proto__`, `constructor`).
- grantly does **not** authenticate anyone: you are responsible for trusting `subject.roles`
  (for example, derive them from a verified session or token, never from user input).
