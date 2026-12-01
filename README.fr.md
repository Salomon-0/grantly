<h1 align="center">grantly</h1>

<p align="center">
  Rôles et permissions minuscules et entièrement typés pour Node.js.<br/>
  Héritage · wildcards · règles de propriété · multi-tenant · zéro dépendance.
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>Français</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/grantly"><img alt="npm" src="https://img.shields.io/npm/v/grantly"></a>
  <img alt="taille du cœur" src="https://img.shields.io/badge/core-%3C%202%20KB%20gzip-brightgreen">
  <img alt="licence" src="https://img.shields.io/npm/l/grantly">
</p>

## Le problème

La logique d'autorisation finit souvent éparpillée dans des tests du type `if (user.role === "admin" || post.authorId === user.id)` :
difficile à auditer, sans autocomplétion, et une faute de frappe (`"post:updat"`) refuse l'accès sans bruit (ou pire, l'accorde).

**grantly** vous permet de déclarer rôles et permissions une seule fois, puis de les vérifier avec un typage complet.
Une permission qui n'existe pas est une **erreur de compilation**.

## Démarrage en 5 lignes

```bash
npm install grantly      # ou : pnpm add grantly
```

```ts
import { defineAccess, owner } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update", "delete"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    admin: { extends: ["user"], allow: ["post:*"] },
  },
});

access.can({ id: "u1", roles: ["user"] }, "post:update", { authorId: "u1" }); // true
access.can({ id: "u2", roles: ["user"] }, "post:update", { authorId: "u1" }); // false
access.can({ id: "u2", roles: ["user"] }, "post:updat"); // ✗ erreur de compilation
```

## Fonctionnalités

- **Déclaratif** : ressources, permissions `"ressource:action"`, wildcards (`"post:*"`, `"*:read"`, `"*"`).
- **Héritage** : `admin` étend `manager` qui étend `user`. Les cycles sont rejetés à la définition, avec le chemin.
- **Propriété** : `owner("authorId")` ou toute fonction synchrone `(subject, resource) => boolean`.
- **Multi-tenant** : rôles par organisation, plus des rôles globaux optionnels (`"*"`). Aucun repli implicite d'un tenant à l'autre.
- **Types inférés** : autocomplétion des permissions et des noms de rôles ; une faute de frappe ne compile pas. Vous pouvez aussi typer votre sujet et vos ressources.
- **Adaptateurs** : NestJS (`@Roles`, `@Can`, guard), Express, Fastify, en points d'entrée séparés.
- **Règles `deny`** : `deny` l'emporte toujours, même sur un wildcard ou un `allow` hérité ; un deny conditionnel refuse par défaut.
- **Filtres de requêtes** : `access.filter()` transforme les mêmes règles en `where` Prisma / Drizzle pour lister ce qu'un utilisateur peut voir.
- **Matrice des permissions** : un tableau rôle × permission pour les audits, et `assertMatrix()` pour la verrouiller dans les tests.
- **Explain** : `access.explain()` dit *pourquoi* une vérification passe ou échoue, règle par règle.
- **Hook d'audit** : un callback optionnel reçoit chaque décision, avec sa raison.
- **Rapide et léger** : cœur d'environ 2,4 Ko gzip, sans dépendance, ~10 M de vérifications/s (wildcards et héritage sont résolus une fois, à la définition).

## Utilisation

### Rôles, héritage, wildcards

```ts
const access = defineAccess({
  resources: {
    post: ["read", "create", "update", "delete"],
    comment: ["read", "create", "delete"],
  },
  roles: {
    user: { allow: ["post:read", "post:create"] },
    manager: { extends: ["user"], allow: ["comment:*"] }, // toutes les actions sur comment
    admin: { extends: ["manager"], allow: ["*"] }, // tout
  },
});
```

### Propriété

```ts
user: {
  allow: [
    { can: ["post:update", "post:delete"], when: owner("authorId") },           // post.authorId === user.id
    { can: "post:publish", when: (user, post) => post.teamId === user.teamId }, // ou n'importe quelle fonction
  ],
}
access.can(user, "post:update", post); // la ressource est requise pour les règles conditionnelles
```

### Multi-tenant

```ts
const user = { id: "u1", roles: { acme: ["admin"], globex: ["user"], "*": ["support"] } };
access.can(user, "org:manage", undefined, { tenant: "acme" }); // true  (admin dans acme)
access.can(user, "org:manage", undefined, { tenant: "globex" }); // false (simple user dans globex)
```

Les rôles sous `"*"` s'appliquent partout. Un sujet multi-tenant vérifié **sans** tenant ne reçoit que ses rôles `"*"`.

### Audit

```ts
defineAccess({
  /* … */
  onDecision: ({ subject, permission, allowed, reason, role, tenant }) => logger.info({ permission, allowed, reason }),
});
```

`reason` vaut `"unconditional" | "condition" | "no-rule" | "no-roles"`. Un hook qui lève une exception ne modifie jamais une décision.

### Deny

```ts
editor: { extends: ["user"], allow: ["post:*"], deny: ["post:delete"] },
suspended: { deny: ["*"] },
```

`deny` l'emporte toujours : sur un `allow` wildcard, sur un `allow` hérité, et sur n'importe quel autre rôle du sujet.
Un deny avec condition (`{ can: "post:update", when: (u, post) => post.locked }`) s'applique quand la condition passe,
et **refuse par défaut** quand aucune ressource n'est fournie.

### Explain

```ts
access.explain(user, "post:delete", post);
// { allowed: false, reason: "denied", roles: ["editor"],
//   rules: [{ effect: "deny", role: "editor", from: "editor", conditional: false, matched: true }, …] }
```

Toutes les règles applicables, le rôle qui les a déclarées (`from`) et si elles correspondent. N'appelle pas `onDecision`.

### Filtres de requêtes (Prisma, Drizzle)

```ts
import { where, owner } from "grantly";
import { toPrisma } from "grantly/prisma"; // ou toDrizzle depuis "grantly/drizzle"

// roles: { user: { allow: [{ can: "post:read", when: where({ status: "published" }) }, { can: "post:update", when: owner("authorId") }] } }
const posts = await prisma.post.findMany({ where: toPrisma(access.filter(user, "post:read")) });
```

Les lignes renvoyées sont exactement celles que `can()` autorise. Seules les conditions `owner()` / `where()` peuvent devenir des requêtes ;
une fonction personnalisée lève `NotFilterableError` dans `filter()` (elle fonctionne toujours dans `can()`).

### Matrice des permissions

```ts
import { assertMatrix, matrixToMarkdown, permissionMatrix } from "grantly/matrix";

writeFileSync("PERMISSIONS.md", matrixToMarkdown(permissionMatrix(access)));
assertMatrix(access, { user: { "post:delete": "conditional" }, admin: { "post:delete": "allow" } }); // dans un test
```

### Sujet et ressources typés

```ts
import { defineAccess, typed } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update"] },
  types: typed<{ subject: User; resources: { post: Post } }>(), // uniquement des types, aucun coût à l'exécution
  roles: { member: { allow: [{ can: "post:update", when: (user, post: Post) => post.teamId === user.teamId }] } },
});

access.can(user, "post:update", post); // ✓
access.can(user, "post:update", { nope: 1 }); // ✗ ce n'est pas un Post
```

### Autres fonctions

```ts
access.assert(user, "post:delete", post); // lève ForbiddenError au lieu de renvoyer false
access.hasRole(user, "manager"); // true pour les managers *et* les admins (héritage)
access.permissionsOf("manager"); // liste triée et entièrement résolue
```

## NestJS

```ts
// app.module.ts
@Module({
  imports: [GrantlyModule.forRoot({ access })], // le sujet est request.user par défaut ; enregistre le guard globalement
})
export class AppModule {}

// posts.controller.ts
import { Can, Roles } from "grantly/nest";

@Controller("posts")
export class PostsController {
  @Put(":id")
  @Can("post:update", { resource: (req) => this.posts.findOne(req.params.id) }) // peut être asynchrone
  update() {}

  @Get("stats")
  @Roles("manager") // les admins passent aussi
  stats() {}
}
```

Réponses : `401` sans sujet, `403` en cas de refus. Les décorateurs de méthode remplacent ceux de la classe.
Les dépendances pair (`@nestjs/common`, `@nestjs/core`, `reflect-metadata`) sont optionnelles et nécessaires uniquement pour `grantly/nest`.

## Express

```ts
import { requirePermission, requireRole } from "grantly/express";

app.put(
  "/posts/:id",
  requirePermission(access, "post:update", {
    resource: (req) => db.posts.find(req.params.id), // peut être asynchrone
    // subject: (req) => req.user (par défaut), tenant: (req) => req.params.orgId
  }),
  handler,
);
app.get("/admin", requireRole(access, "admin"), handler);
```

## Fastify

```ts
import { grantlyPlugin } from "grantly/fastify";

await app.register(grantlyPlugin, { access });
app.put("/posts/:id", { preHandler: app.can("post:update", { resource: (req) => load(req) }) }, handler);
app.get("/admin", { preHandler: app.hasRole("admin") }, handler);
```

## Comparaison avec CASL et Casbin

En bref : grantly est **plus petit et plus strict sur les types**, et il en **fait moins**. Choisissez l'outil adapté à votre besoin.

|                                    | grantly                         | [CASL](https://casl.js.org)                  | [Casbin](https://casbin.org) (node-casbin)      |
| ---------------------------------- | ------------------------------- | -------------------------------------------- | ----------------------------------------------- |
| Modèle                             | RBAC + propriété + tenants      | Capacités basées sur les attributs           | Modèles de politiques (RBAC, ABAC, ACL…) via fichiers PERM |
| Une faute de frappe ne compile pas | ✅ inféré depuis la définition  | Partiel (vous typez sujets/actions vous-même) | ❌ (politiques = chaînes évaluées à l'exécution) |
| `deny` / règles inversées (`cannot`) | ✅ (`deny`, l'emporte toujours) | ✅                                           | ✅                                              |
| Permissions au niveau des champs   | ❌                              | ✅                                           | ❌ (à modéliser soi-même)                       |
| Conditions                         | Fonctions JS, `owner()`         | Requêtes style MongoDB ou fonctions          | Expressions dans le modèle                      |
| Filtrer les requêtes BDD (`accessibleBy`) | ✅ (Prisma, Drizzle ; `owner()` / `where()` seulement) | ✅ (Prisma, Mongoose…) | ❌                                              |
| Politiques en base / rechargement à chaud | ❌ (le code est la politique) | À construire                              | ✅ (adaptateurs de stockage, watchers)          |
| Conditions asynchrones             | ❌                              | ❌ (synchrone)                               | ✅ (enforcer asynchrone)                        |
| Multi-tenant                       | ✅ intégré                      | À modéliser                                  | ✅ (domaines)                                   |
| Dépendances                        | 0                               | quelques-unes                                | plusieurs                                       |
| Aides pour frameworks              | NestJS, Express, Fastify        | Nombreux paquets communautaires              | Nombreux paquets communautaires                 |

**Choisissez CASL** si vous avez besoin de règles par champ, de conditions style MongoDB plus riches, ou d'ORM pour lesquels grantly n'a pas de convertisseur.
**Choisissez Casbin** si les politiques doivent vivre en base, changer à l'exécution, ou être partagées avec d'autres langages.
**Choisissez grantly** si vos règles vivent dans le code, sont basées sur des rôles avec propriété et tenants, et que vous voulez le compilateur de votre côté avec un poids minimal.

> Cette comparaison reflète les fonctionnalités documentées de chaque projet au moment de la rédaction ; consultez leur documentation pour l'état actuel.

## Compatibilité

Node ≥ 18 · ESM et CJS · TypeScript ≥ 5.0 (utilise les paramètres de type `const`) · npm et pnpm.

## Docs, exemples, contribuer

- Documentation : voir [`docs/`](./docs) (VitePress, en anglais et en français). Lancez `npm run docs:dev`.
- Exemples exécutables : [`examples/`](./examples) — `npm run example:basic | example:express | example:fastify | example:nest`.
- Benchmark : `npm run bench`.
- [CONTRIBUTING](./CONTRIBUTING.md) · [SECURITY](./SECURITY.md) · [Licence MIT](./LICENSE)
