import Fastify from "fastify";
import { grantlyPlugin } from "grantly/fastify";
import { access } from "./access";

const posts: Record<string, { authorId: string }> = { p1: { authorId: "alice" } };

const app = Fastify();
// Fake authentication: an "x-user" header carries a JSON subject.
app.addHook("onRequest", async (req) => {
  (req as any).user = req.headers["x-user"] ? JSON.parse(String(req.headers["x-user"])) : undefined;
});
await app.register(grantlyPlugin, { access });

app.put(
  "/posts/:id",
  { preHandler: app.can("post:update", { resource: (req) => posts[(req.params as any).id] }) },
  async () => ({ updated: true }),
);

const call = async (user?: object) =>
  (await app.inject({ method: "PUT", url: "/posts/p1", headers: user ? { "x-user": JSON.stringify(user) } : {} }))
    .statusCode;

console.log("anonymous      ->", await call());
console.log("bob (user)     ->", await call({ id: "bob", roles: ["user"] }));
console.log("alice (author) ->", await call({ id: "alice", roles: ["user"] }));
console.log("root (admin)   ->", await call({ id: "root", roles: ["admin"] }));
await app.close();
