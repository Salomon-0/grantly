# NestJS

```ts
import { Can, GrantlyModule, Roles } from "grantly/nest";
```

Optional peer dependencies: `@nestjs/common`, `@nestjs/core`, `reflect-metadata`.

## Setup

```ts
@Module({
  imports: [
    GrantlyModule.forRoot({
      access,
      // subject: (req) => req.user,            // default
      // tenant: (req) => req.params.orgId,     // default tenant for every check
      // global: true,                          // register AccessGuard globally (default)
    }),
  ],
})
export class AppModule {}
```

With `global: false`, apply the guard yourself: `@UseGuards(AccessGuard)`.

## Decorators

```ts
@Controller("posts")
export class PostsController {
  @Put(":id")
  @Can("post:update", {
    resource: (req) => this.posts.findOne(req.params.id), // sync or async
    tenant: (req) => req.params.orgId, // optional, overrides the module default
  })
  update() {}

  @Get("stats")
  @Roles("manager") // admins pass too (inheritance)
  stats() {}
}
```

- `@Can(permission, options?)` — requires a permission. Autocompleted when you pass the resources type: `Can<typeof resources>("…")`.
- `@Roles(...roles)` — requires at least one of the roles (directly or inherited).
- Use both on one handler: **both** must pass.
- Method-level metadata overrides class-level metadata.
- Routes without decorators are not restricted.

## Responses

`401 Unauthorized` when no subject is found, `403 Forbidden` when denied. Both use Nest's standard exceptions,
so your exception filters apply.

## Injecting `access`

```ts
import { GRANTLY_ACCESS } from "grantly/nest";

constructor(@Inject(GRANTLY_ACCESS) private readonly access: typeof import("./access").access) {}
```
