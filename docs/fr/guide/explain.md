# Explain

`can()` répond *oui* ou *non*. `explain()` répond **pourquoi**, ce dont vous avez besoin quand un utilisateur dit « je n'arrive pas à modifier ça ».

```ts
access.explain(user, "post:delete", post);
```

```ts
{
  allowed: false,
  permission: "post:delete",
  reason: "denied",            // "unconditional" | "condition" | "denied" | "no-rule" | "no-roles"
  roles: ["editor"],           // rôles du sujet pris en compte (après résolution du tenant)
  rules: [
    { effect: "deny",  role: "editor", from: "editor", conditional: false, matched: true },
    { effect: "allow", role: "editor", from: "user",   conditional: true,  matched: false },
  ],
}
```

## Règles

| Champ | Signification |
| ----- | ------------- |
| `effect` | `"allow"` ou `"deny"` |
| `role` | le rôle du sujet qui possède la règle |
| `from` | le rôle qui l'a **déclarée**. Diffère de `role` quand elle est héritée (`editor` l'hérite de `user`) |
| `conditional` | la règle a une condition `when` |
| `matched` | la règle s'applique : sans condition, ou condition satisfaite. Un `deny` conditionnel sans ressource correspond toujours (refus par défaut) |

La décision suit la même logique que `can()` : refusé si un `deny` correspond, sinon autorisé si un `allow` correspond.
Un test de la suite de grantly vérifie que `explain().allowed === can()` sur une matrice de sujets, de permissions et de ressources.

## À savoir

- `explain()` **n'appelle pas `onDecision`** : c'est un outil de débogage, pas une décision d'accès.
- Il **exécute toutes les conditions**, sans court-circuit, pour que vous les voyiez toutes. Gardez des conditions sans effet de bord.
- N'exposez pas le résultat tel quel aux utilisateurs finaux : il révèle la structure de vos rôles et règles.

```ts
// Outillage de support : pourquoi cette requête a-t-elle été refusée ?
const why = access.explain(user, "post:update", post, { tenant: orgId });
if (!why.allowed) logger.warn({ reason: why.reason, rules: why.rules });
```
