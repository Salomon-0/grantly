# TypeScript

Tout est inféré depuis l'objet passé à `defineAccess`. Nécessite TypeScript ≥ 5.0.

```ts
const access = defineAccess({
  resources: { post: ["read", "update"], user: ["ban"] },
  roles: { user: { allow: ["post:read"] }, admin: { extends: ["user"], allow: ["*"] } },
});

access.can(u, "post:update"); // ✓ autocomplète "post:read" | "post:update" | "user:ban"
access.can(u, "post:updat"); // ✗ Argument of type '"post:updat"' is not assignable…
access.can(u, "user:read"); // ✗ "read" n'est pas une action de "user"
access.permissionsOf("admn"); // ✗ ce rôle n'existe pas

defineAccess({ resources, roles: { a: { extends: ["b"] } } }); // ✗ rôle "b" inconnu
defineAccess({ resources, roles: { a: { allow: ["post:fly"] } } }); // ✗ permission inconnue
defineAccess({ resources, roles: { a: { allow: ["*:fly"] } } }); // ✗ wildcard inconnu
```

## Types exportés

```ts
import type { Permission, Pattern, SubjectLike, Access, DecisionEvent } from "grantly";

type P = Permission<typeof resources>; // "post:read" | "post:update" | "user:ban"
```

::: tip
Utilisez `as const` sur les objets `resources` partagés déclarés hors de l'appel, pour que les listes d'actions restent des types littéraux.
Les objets écrits directement dans l'appel sont inférés comme `const` automatiquement.
:::

## JavaScript pur

Les types n'existent qu'à la compilation : grantly **valide donc aussi à l'exécution**. Les rôles inconnus, les permissions
inconnues et l'héritage circulaire lèvent une erreur dès que `defineAccess` s'exécute.

## Sujet et ressources typés

Par défaut, `can` accepte n'importe quel sujet possédant `roles`, et n'importe quelle ressource. Déclarez vos propres types avec
`types: typed<…>()` (uniquement des types : rien n'est ajouté à l'exécution) :

```ts
import { defineAccess, owner, typed } from "grantly";

interface User { id: string; teamId: string; roles: string[] }
interface Post { id: string; authorId: string; teamId: string }

const access = defineAccess({
  resources: { post: ["read", "update", "delete"], comment: ["read"] },
  types: typed<{ subject: User; resources: { post: Post } }>(),
  roles: {
    member: {
      allow: [
        "post:read",
        { can: "post:update", when: (user, post: Post) => post.teamId === user.teamId }, // `user` est un User
        { can: "post:delete", when: owner<Post>("authorId") }, // nom du champ vérifié
      ],
    },
  },
});

access.can(user, "post:update", post); // ✓
access.can(user, "post:update", { nope: 1 }); // ✗ ce n'est pas un Post
access.can({ roles: ["member"] }, "post:read"); // ✗ ce n'est pas un User
access.can(user, "comment:read", anything); // ✓ comment n'a pas de type déclaré, il reste ouvert
```

- la ressource est typée **par permission** : les vérifications `"post:*"` prennent un `Post` ;
- dans `when`, `user` est typé depuis `subject`, et vous annotez vous-même la ressource (`post: Post`) ;
- `owner<Post>("authorId")` refuse un champ qui n'existe pas sur `Post`.
