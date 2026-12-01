# Multi-tenant

Un utilisateur peut être admin dans une organisation et simple utilisateur dans une autre. Donnez au sujet une table tenant → rôles :

```ts
const user = {
  id: "u1",
  roles: { acme: ["admin"], globex: ["user"], "*": ["support"] },
};

access.can(user, "org:manage", undefined, { tenant: "acme" }); // true
access.can(user, "org:manage", undefined, { tenant: "globex" }); // false
```

## Règles

| `roles` du sujet         | Vérification          | Rôles utilisés                          |
| ------------------------ | --------------------- | --------------------------------------- |
| `["admin"]` (liste)      | avec ou sans tenant   | `admin` (les rôles en liste sont globaux) |
| `{ acme: [...] }`        | `tenant: "acme"`      | rôles de `acme` + rôles `"*"`           |
| `{ acme: [...] }`        | `tenant: "other"`     | rôles `"*"` uniquement                  |
| `{ acme: [...] }`        | sans tenant           | rôles `"*"` uniquement                  |

Il n'y a **aucun repli implicite** d'un tenant à l'autre : les rôles de `acme` ne fuient jamais vers `globex`, et oublier
l'option `tenant` n'élargit jamais l'accès. La clé `"*"` contient les rôles qui s'appliquent partout (support, super-admins).

## Dans les adaptateurs

Chaque adaptateur accepte une fonction `tenant`, par exemple `tenant: (req) => req.params.orgId`.
Voir [NestJS](../adapters/nestjs), [Express](../adapters/express), [Fastify](../adapters/fastify).
