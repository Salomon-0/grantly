# Règles de propriété

Certaines permissions dépendent de la ressource précise concernée : « modifier **ses propres** articles ».

```ts
import { owner } from "grantly";

user: {
  allow: [
    { can: "post:update", when: owner("authorId") }, // post.authorId === user.id
  ],
}

access.can(user, "post:update", post);
```

## `owner(field, subjectField = "id")`

Correspond quand `resource[field] === subject[subjectField]`. Ne correspond jamais si l'un des deux côtés vaut `null` ou
`undefined` : `undefined === undefined` ne peut donc jamais accorder l'accès.

```ts
owner("ownerId", "uid"); // resource.ownerId === subject.uid
```

## Conditions personnalisées

`when` est n'importe quelle fonction synchrone `(subject, resource) => boolean` :

```ts
{ can: ["post:update", "post:delete"], when: (user, post) => post.teamId === user.teamId }
```

Une même condition peut s'appliquer à plusieurs permissions avec un tableau ou un wildcard (`can: "post:*"`).

## Règles à connaître

- **La ressource est requise.** `access.can(user, "post:update")` sans ressource vaut `false` quand seules des règles conditionnelles s'appliquent.
- Les conditions sont **synchrones**. Chargez d'abord la ressource (dans votre contrôleur, ou via l'option `resource` de l'adaptateur, qui peut être asynchrone), puis vérifiez.
- Une condition qui **lève une exception** la propage : grantly refuse par défaut au lieu d'autoriser en silence.
- Les conditions sont héritées avec le reste des règles d'un rôle.
