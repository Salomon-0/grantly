# Express

```ts
import { requirePermission, requireRole } from "grantly/express";
```

Aucune dépendance aux types d'Express : les middlewares sont typés structurellement.

## `requirePermission(access, permission, options?)`

```ts
app.put(
  "/posts/:id",
  requirePermission(access, "post:update", {
    resource: async (req) => db.posts.findById(req.params.id), // synchrone ou asynchrone
    tenant: (req) => req.params.orgId, // optionnel
    // subject: (req) => req.session.user,  // par défaut : req.user
  }),
  handler,
);
```

`permission` est vérifiée par le compilateur par rapport à votre définition.

## `requireRole(access, roles, options?)`

```ts
app.get("/admin", requireRole(access, "admin"), handler);
app.get("/team", requireRole(access, ["manager", "admin"], { tenant: (req) => req.params.orgId }), handler);
```

Laisse passer quand le sujet possède l'un des rôles, directement ou par héritage.

## Réponses

`401 { "error": "Unauthorized" }` sans sujet, `403 { "error": "Forbidden" }` en cas de refus.
Personnalisez avec `onDenied` :

```ts
requirePermission(access, "post:update", {
  onDenied: (req, res, next, status) => next(status === 401 ? new UnauthorizedError() : new ForbiddenError()),
});
```

Les erreurs levées par les fonctions `subject`, `resource` ou `tenant` sont transmises à `next(err)`.
