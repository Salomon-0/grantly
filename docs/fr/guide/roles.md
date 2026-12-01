# Rôles, héritage et wildcards

## Permissions

Une permission est de la forme `"ressource:action"`, construite à partir des `resources` que vous déclarez. Les noms ne peuvent pas être vides ni contenir `:` ou `*`.

## Wildcards

| Motif       | Signification                               |
| ----------- | ------------------------------------------- |
| `"post:*"`  | toutes les actions sur `post`               |
| `"*:read"`  | l'action `read` sur toutes les ressources   |
| `"*"`       | tout                                        |

Les wildcards sont **développés à la définition**, à partir de vos ressources déclarées. Deux conséquences :

- un motif qui ne correspond à rien (`"*:fly"`) lève immédiatement `UnknownPermissionError`, et non au moment d'une requête ;
- les vérifications sont des recherches exactes, donc les wildcards ne coûtent rien à l'exécution.

## Héritage

```ts
roles: {
  user: { allow: ["post:read"] },
  manager: { extends: ["user"], allow: ["comment:*"] },
  admin: { extends: ["manager"], allow: ["*"] },
}
```

Un rôle reçoit tout ce que ses parents possèdent, y compris leurs [règles de propriété](./ownership). Les parents multiples et
les structures en losange fonctionnent. `extends` n'accepte que des rôles que vous avez définis (vérifié par TypeScript, puis à l'exécution).

### Cycles

`a → b → c → a` lève `CircularInheritanceError` quand vous appelez `defineAccess`, avec le chemin complet :

```
Circular role inheritance: a -> b -> c -> a
```

### Vérifier des rôles

```ts
access.hasRole(admin, "user"); // true : admin hérite de manager qui hérite de user
access.permissionsOf("manager"); // ["comment:create", …, "post:read", …] triée et résolue
```

## Sémantique

- Une permission est accordée si l'un des rôles du sujet l'autorise (`allow`), **sauf** si un `deny` s'applique (voir ci-dessous).
- Une règle inconditionnelle l'emporte toujours sur une règle conditionnelle pour la même permission.
- Les rôles inconnus d'un sujet n'accordent rien.

## Deny

```ts
roles: {
  editor: { extends: ["user"], allow: ["post:*"], deny: ["post:delete"] },
  suspended: { deny: ["*"] },
}
```

**`deny` l'emporte toujours.** Il l'emporte sur un `allow` wildcard du même rôle, sur un `allow` hérité ou déclaré par un rôle enfant,
et sur tout `allow` des autres rôles du sujet (un utilisateur à la fois `editor` et `suspended` ne peut rien faire).
Il n'existe aucun moyen d'annuler un deny, ce qui garde la règle facile à raisonner.

Un deny peut être conditionnel :

```ts
locked: { allow: ["post:update"], deny: [{ can: "post:update", when: (user, post) => post.locked }] }
```

- il s'applique quand sa condition passe ;
- quand **aucune ressource** n'est fournie, il ne peut pas être évalué, donc il s'applique quand même : grantly **refuse par défaut** ;
- `permissionsOf` exclut les permissions refusées sans condition, et garde celles refusées conditionnellement.
