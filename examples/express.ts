import express from "express";
import { requirePermission } from "grantly/express";
import { access } from "./access";

const posts: Record<string, { authorId: string }> = { p1: { authorId: "alice" } };

const app = express();
// Fake authentication: an "x-user" header carries a JSON subject.
app.use((req: any, _res, next) => {
  req.user = req.headers["x-user"] ? JSON.parse(String(req.headers["x-user"])) : undefined;
  next();
});

app.put(
  "/posts/:id",
  requirePermission(access, "post:update", { resource: (req: any) => posts[req.params.id] }),
  (_req, res) => void res.json({ updated: true }),
);

const server = app.listen(0, async () => {
  const { port } = server.address() as { port: number };
  const call = async (user?: object) => {
    const r = await fetch(`http://localhost:${port}/posts/p1`, {
      method: "PUT",
      headers: user ? { "x-user": JSON.stringify(user) } : {},
    });
    return r.status;
  };
  console.log("anonymous      ->", await call());
  console.log("bob (user)     ->", await call({ id: "bob", roles: ["user"] }));
  console.log("alice (author) ->", await call({ id: "alice", roles: ["user"] }));
  console.log("root (admin)   ->", await call({ id: "root", roles: ["admin"] }));
  server.close();
});
