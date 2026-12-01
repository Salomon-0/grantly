---
layout: home

hero:
  name: grantly
  text: Des rôles et permissions vérifiés par le compilateur.
  tagline: Minuscule, typé et sans dépendance. Héritage, wildcards, règles de propriété et multi-tenant pour Node.js.
  actions:
    - theme: brand
      text: Démarrer
      link: /fr/guide/getting-started
    - theme: alt
      text: Pourquoi grantly ?
      link: /fr/comparison
    - theme: alt
      text: GitHub
      link: https://github.com/Salomon-0/grantly

features:
  - icon: 🧷
    title: Les fautes de frappe ne compilent pas
    details: Permissions et noms de rôles sont inférés depuis votre définition. "post:updat" est une erreur de compilation, avec autocomplétion partout.
  - icon: 🪶
    title: Moins de 2 Ko, zéro dépendance
    details: Le cœur pèse environ 2,4 Ko gzip. Wildcards et héritage sont résolus une seule fois, donc une vérification est une simple lecture dans une Map (~10 M/s).
  - icon: 🏢
    title: Multi-tenant par conception
    details: Des rôles différents par organisation, des rôles globaux optionnels, et aucun repli implicite d'un tenant à l'autre.
  - icon: 👤
    title: Règles de propriété
    details: owner("authorId") ou n'importe quelle fonction synchrone décide si un utilisateur peut toucher cette ressource précise.
  - icon: 🔌
    title: NestJS, Express, Fastify
    details: Des points d'entrée séparés avec guards, décorateurs, middleware et plugins. Les frameworks restent des dépendances pair optionnelles.
  - icon: 🔍
    title: Auditable
    details: Un hook optionnel reçoit chaque décision avec sa raison, pour alimenter vos logs ou votre SIEM.
---

<div class="home-install">

```bash
npm install grantly
```

</div>

<div class="home-code">

## Déclarez une fois, vérifiez partout

```ts
import { defineAccess, owner } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update", "delete"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    admin: { extends: ["user"], allow: ["post:*"] },
  },
});

access.can(user, "post:update", post); // propriété vérifiée
access.can(user, "post:updat"); // ✗ erreur de compilation
```

</div>
