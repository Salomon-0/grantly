# Filtres de requêtes

`can()` vérifie **une** ressource que vous avez déjà chargée. Pour **lister** des ressources (« montre-moi les articles que je peux lire »),
il faut les mêmes règles sous forme de requête de base de données. `access.filter()` s'en charge.

```ts
import { defineAccess, owner, where } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update"] },
  roles: {
    user: {
      allow: [
        { can: "post:read", when: where({ status: "published" }) },
        { can: "post:update", when: owner("authorId") },
      ],
    },
    teamMember: { extends: ["user"], allow: [{ can: "post:read", when: where({ teamId: (user) => user.teamId }) }] },
  },
});

access.filter({ id: "u1", teamId: 7, roles: ["teamMember"] }, "post:read");
// { type: "or", filters: [ { type: "eq", field: "status", value: "published" },
//                          { type: "eq", field: "teamId", value: 7 } ] }
```

Le résultat est un [`Filter`](#forme-d-un-filter) simple et sérialisable. Convertissez-le pour votre base :

- [Prisma](../adapters/prisma) : `toPrisma(filter)`
- [Drizzle](../adapters/drizzle) : `toDrizzle(filter, table)`

## `where()` et `owner()`

Seules les conditions **déclaratives** peuvent devenir des requêtes :

| Helper | Signification |
| ------ | ------------- |
| `owner("authorId")` | `resource.authorId === subject.id` |
| `where({ status: "published" })` | constante |
| `where({ status: ["draft", "review"] })` | l'une des valeurs (`IN`) |
| `where({ teamId: (user) => user.teamId })` | valeur prise sur le sujet |

Plusieurs champs sont combinés avec AND. Une valeur `null` ou `undefined` ne correspond jamais (un utilisateur sans `id`
ne possède rien), exactement comme `owner()` dans `can()`.

Une **fonction personnalisée** `when: (user, post) => …` fonctionne toujours avec `can()`, mais `filter()` lève `NotFilterableError`
(code `NOT_FILTERABLE`, avec le rôle qui l'a déclarée), car une fonction ne peut pas devenir une requête.
Ce n'est pas une erreur si la permission est déjà accordée sans condition par un autre rôle.

## Comment les règles se combinent

Pour un sujet et une permission :

```
autorisé = (allow sans condition  ?  tout  :  OU des conditions allow)
           ET NON(chaque deny conditionnel)
```

Un `deny` sans condition donne « rien ». `filter()` et `can()` sont toujours d'accord : les tests de grantly vérifient que les lignes
sélectionnées par le filtre sont exactement celles que `can()` autorise, sur de nombreux sujets, permissions et lignes.

## Multi-tenant

```ts
access.filter(user, "post:read", { tenant: "acme" });
```

Mêmes règles de tenant que `can()`. Le filtre n'ajoute **pas** `WHERE org_id = …` à votre place : limitez vous-même votre table au tenant.

## Forme d'un Filter

```ts
type Filter =
  | { type: "all" }                                   // aucune restriction
  | { type: "none" }                                  // rien
  | { type: "eq"; field: string; value: unknown }
  | { type: "in"; field: string; values: unknown[] }
  | { type: "and" | "or"; filters: Filter[] }
  | { type: "not"; filter: Filter };
```

Une autre base (MongoDB, Kysely, chaînes SQL…) ? Parcourez ce petit arbre : `toPrisma` fait environ 20 lignes.
