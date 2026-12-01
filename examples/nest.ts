import "reflect-metadata";
import { Controller, Get, Module, Put } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Can, GrantlyModule, Roles } from "grantly/nest";
import { access } from "./access";

const posts: Record<string, { authorId: string }> = { p1: { authorId: "alice" } };

@Controller("posts")
class PostsController {
  @Put(":id")
  @Can("post:update", { resource: (req) => posts[req.params.id] })
  update() {
    return { updated: true };
  }

  @Get("stats")
  @Roles("manager") // admins pass too: admin inherits manager
  stats() {
    return { posts: Object.keys(posts).length };
  }
}

@Module({
  imports: [
    GrantlyModule.forRoot({
      access,
      // Fake authentication: an "x-user" header carries a JSON subject.
      subject: (req) => (req.headers["x-user"] ? JSON.parse(req.headers["x-user"]) : undefined),
    }),
  ],
  controllers: [PostsController],
})
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
await app.listen(0);
const base = await app.getUrl();
const call = async (path: string, method: string, user?: object) =>
  (await fetch(base + path, { method, headers: user ? { "x-user": JSON.stringify(user) } : {} })).status;

console.log("PUT anonymous      ->", await call("/posts/p1", "PUT"));
console.log("PUT bob (user)     ->", await call("/posts/p1", "PUT", { id: "bob", roles: ["user"] }));
console.log("PUT alice (author) ->", await call("/posts/p1", "PUT", { id: "alice", roles: ["user"] }));
console.log("GET stats admin    ->", await call("/posts/stats", "GET", { roles: ["admin"] }));
console.log("GET stats user     ->", await call("/posts/stats", "GET", { roles: ["user"] }));
await app.close();
