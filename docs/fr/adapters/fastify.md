# Fastify

```ts
import { grantlyPlugin } from "grantly/fastify";
```

Nécessite `fastify` ≥ 4 (dépendance pair optionnelle).

## Enregistrement

```ts
await app.register(grantlyPlugin, {
  access,
  // subject: (req) => req.user,          // par défaut
  // tenant: (req) => req.params.orgId,   // tenant par défaut pour chaque vérification
});
```

Le plugin n'est pas encapsulé (comme `fastify-plugin`) : `app.can` et `app.hasRole` sont donc disponibles dans toutes les routes.

## Pré-handlers

```ts
app.put(
  "/posts/:id",
  { preHandler: app.can("post:update", { resource: async (req) => load(req) }) },
  handler,
);

app.get("/admin", { preHandler: app.hasRole("admin") }, handler);
app.get("/team", { preHandler: app.hasRole(["manager", "admin"], { tenant: (req) => req.params.orgId }) }, handler);
```

## Réponses

`401 { "error": "Unauthorized" }` sans sujet, `403 { "error": "Forbidden" }` en cas de refus.

::: tip Authentifiez d'abord
Renseignez `req.user` dans un hook antérieur (par exemple `onRequest` avec `@fastify/jwt`), ou fournissez votre propre fonction `subject`.
:::
