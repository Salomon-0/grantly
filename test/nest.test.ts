import "reflect-metadata";
import { Controller, Get, Put, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { defineAccess, owner } from "../src/index";
import { Can, GrantlyModule, Roles } from "../src/nest";

const access = defineAccess({
  resources: { post: ["read", "update"], org: ["manage"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    manager: { extends: ["user"] },
    admin: { extends: ["manager"], allow: ["org:manage"] },
  },
});

@Controller("posts")
@Can("post:read")
class PostsController {
  @Get()
  list() {
    return { ok: true };
  }
  @Put(":id")
  @Can("post:update", { resource: async (req: any) => ({ authorId: req.params.id }) })
  update() {
    return { ok: true };
  }
}

@Controller("admin")
class AdminController {
  @Get("open")
  open() {
    return { ok: true };
  }
  @Get("managers")
  @Roles("manager")
  managers() {
    return { ok: true };
  }
  @Get("org/:org")
  @Roles("admin")
  @Can("org:manage", { tenant: (req: any) => req.params.org })
  org() {
    return { ok: true };
  }
}

let app: INestApplication;
const boot = async (user: any, opts: { global?: boolean; tenant?: boolean } = {}) => {
  const mod = await Test.createTestingModule({
    imports: [
      GrantlyModule.forRoot({
        access,
        ...(opts.global === undefined ? {} : { global: opts.global }),
        ...(opts.tenant ? { tenant: (req: any) => req.params.org } : {}),
        subject: (req) => (req.headers["x-user"] ? JSON.parse(req.headers["x-user"] as string) : null),
      }),
    ],
    controllers: [PostsController, AdminController],
  }).compile();
  app = mod.createNestApplication();
  await app.init();
  return (url: string, method: "get" | "put" = "get") => {
    const r = request(app.getHttpServer())[method](url);
    return user ? r.set("x-user", JSON.stringify(user)) : r;
  };
};

afterEach(async () => {
  await app?.close();
});

describe("nest adapter", () => {
  it("@Can at class and method level, 401 / 403 / 200", async () => {
    expect((await (await boot(undefined))("/posts")).status).toBe(401);
    expect((await (await boot({ roles: [] }))("/posts")).status).toBe(403);
    expect((await (await boot({ roles: ["user"] }))("/posts")).status).toBe(200);
  });
  it("method-level @Can overrides class-level and supports async ownership", async () => {
    const r = await boot({ id: "u1", roles: ["user"] });
    expect((await r("/posts/u1", "put")).status).toBe(200);
    expect((await r("/posts/u2", "put")).status).toBe(403);
  });
  it("@Roles honours inheritance; undecorated routes stay open", async () => {
    const r = await boot({ roles: ["admin"] });
    expect((await r("/admin/managers")).status).toBe(200);
    expect((await r("/admin/open")).status).toBe(200);
    await app.close();
    const u = await boot({ roles: ["user"] });
    expect((await u("/admin/managers")).status).toBe(403);
  });
  it("multi-tenant roles + permissions together", async () => {
    const user = { roles: { acme: ["admin"], globex: ["manager"] } };
    const r = await boot(user, { tenant: true });
    expect((await r("/admin/org/acme")).status).toBe(200);
    expect((await r("/admin/org/globex")).status).toBe(403);
  });
  it("global: false does not register the guard", async () => {
    const r = await boot(undefined, { global: false });
    expect((await r("/posts")).status).toBe(200);
  });
});
