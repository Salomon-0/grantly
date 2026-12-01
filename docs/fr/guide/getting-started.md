# Démarrage

## Installation

::: code-group

```bash [npm]
npm install grantly
```

```bash [pnpm]
pnpm add grantly
```

:::

Nécessite Node ≥ 18 et TypeScript ≥ 5.0 (pour les types inférés). Fonctionne en ESM et en CommonJS.

## Définir vos règles d'accès

```ts
import { defineAccess, owner } from "grantly";

export const access = defineAccess({
  resources: {
    post: ["read", "create", "update", "delete"],
    comment: ["read", "create", "delete"],
  },
  roles: {
    user: {
      allow: ["post:read", "post:create", { can: ["post:update", "post:delete"], when: owner("authorId") }],
    },
    manager: { extends: ["user"], allow: ["comment:*"] },
    admin: { extends: ["manager"], allow: ["*"] },
  },
});
```

`resources` est l'unique source de vérité : chaque permission est de la forme `"ressource:action"`, et tous les types
(permissions, wildcards, noms de rôles) en sont dérivés.

## Vérifier les permissions

```ts
const user = { id: "u1", roles: ["user"] };

access.can(user, "post:read"); // true
access.can(user, "post:update", { authorId: "u1" }); // true  (propriétaire)
access.can(user, "post:update", { authorId: "u2" }); // false
access.assert(user, "comment:delete"); // lève ForbiddenError
```

Un *sujet* est un objet qui possède une propriété `roles` : une liste de noms de rôles, ou une table tenant → noms de rôles
(voir [multi-tenant](./multi-tenant)). Les autres propriétés (`id`, `teamId`…) vous appartiennent, pour vos règles de propriété.

::: warning Vous authentifiez, grantly autorise
grantly fait confiance à `subject.roles`. Déduisez-les d'une session ou d'un jeton vérifié, jamais d'une saisie utilisateur.
:::

## Suite

- [Rôles, héritage et wildcards](./roles)
- Branchez-le sur [NestJS](../adapters/nestjs), [Express](../adapters/express) ou [Fastify](../adapters/fastify)
- Lancez les [exemples](https://github.com/Salomon-0/grantly/tree/main/examples)
