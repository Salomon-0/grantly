# NestJS

```ts
import { Can, GrantlyModule, Roles } from "grantly/nest";
```

Dépendances pair optionnelles : `@nestjs/common`, `@nestjs/core`, `reflect-metadata`.

## Mise en place

```ts
@Module({
  imports: [
    GrantlyModule.forRoot({
      access,
      // subject: (req) => req.user,            // par défaut
      // tenant: (req) => req.params.orgId,     // tenant par défaut pour chaque vérification
      // global: true,                          // enregistre AccessGuard globalement (par défaut)
    }),
  ],
})
export class AppModule {}
```

Avec `global: false`, appliquez le guard vous-même : `@UseGuards(AccessGuard)`.

## Décorateurs

```ts
@Controller("posts")
export class PostsController {
  @Put(":id")
  @Can("post:update", {
    resource: (req) => this.posts.findOne(req.params.id), // synchrone ou asynchrone
    tenant: (req) => req.params.orgId, // optionnel, remplace la valeur par défaut du module
  })
  update() {}

  @Get("stats")
  @Roles("manager") // les admins passent aussi (héritage)
  stats() {}
}
```

- `@Can(permission, options?)` : exige une permission. Autocomplétée si vous passez le type des ressources : `Can<typeof resources>("…")`.
- `@Roles(...roles)` : exige au moins un des rôles (directement ou par héritage).
- Les deux sur un même handler : **les deux** doivent passer.
- Les métadonnées au niveau de la méthode remplacent celles de la classe.
- Les routes sans décorateur ne sont pas restreintes.

## Réponses

`401 Unauthorized` quand aucun sujet n'est trouvé, `403 Forbidden` en cas de refus. Les deux utilisent les exceptions standard de Nest,
donc vos filtres d'exception s'appliquent.

## Injecter `access`

```ts
import { GRANTLY_ACCESS } from "grantly/nest";

constructor(@Inject(GRANTLY_ACCESS) private readonly access: typeof import("./access").access) {}
```
