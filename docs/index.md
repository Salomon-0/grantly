---
layout: home

hero:
  name: grantly
  text: Roles & permissions that the compiler checks.
  tagline: Tiny, typed and dependency-free. Inheritance, wildcards, ownership rules and multi-tenant for Node.js.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Why grantly?
      link: /comparison
    - theme: alt
      text: GitHub
      link: https://github.com/Salomon-0/grantly

features:
  - icon: 🧷
    title: Typos don't compile
    details: Permissions and role names are inferred from your definition. "post:updat" is a compile-time error, with autocomplete everywhere.
  - icon: 🪶
    title: Under 2 KB, zero dependencies
    details: The core is about 2.4 KB gzipped. Wildcards and inheritance are resolved once, so a check is a map lookup (~10M/s).
  - icon: 🏢
    title: Multi-tenant by design
    details: Different roles per organisation, optional global roles, and no implicit fallback between tenants.
  - icon: 👤
    title: Ownership rules
    details: owner("authorId") or any synchronous function decides whether a user may touch this particular resource.
  - icon: 🔌
    title: NestJS, Express, Fastify
    details: Separate entry points with guards, decorators, middleware and plugins. Frameworks stay optional peer dependencies.
  - icon: 🔍
    title: Auditable
    details: One optional hook receives every decision with its reason, to feed your logs or your SIEM.
---

<div class="home-install">

```bash
npm install grantly
```

</div>

<div class="home-code">

## Declare once, check anywhere

```ts
import { defineAccess, owner } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update", "delete"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    admin: { extends: ["user"], allow: ["post:*"] },
  },
});

access.can(user, "post:update", post); // ownership checked
access.can(user, "post:updat"); // ✗ compile error
```

</div>
