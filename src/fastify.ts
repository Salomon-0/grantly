import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Access, Permission, ResourceMap, SubjectLike } from "./index";

export interface GrantlyFastifyOptions {
  access: Access<any, any, any, any>;
  /** Who is acting. Default: `req.user`. */
  subject?: (req: FastifyRequest) => SubjectLike | undefined | null;
  /** Default tenant resolver for every check. */
  tenant?: (req: FastifyRequest) => string | undefined;
}

export interface GuardOptions {
  /** Resource the permission applies to (ownership rules). May be async. */
  resource?: (req: FastifyRequest) => unknown | Promise<unknown>;
  tenant?: (req: FastifyRequest) => string | undefined;
}

type Hook = (req: FastifyRequest, reply: FastifyReply) => Promise<void>;

declare module "fastify" {
  interface FastifyInstance {
    /** `preHandler` hook requiring `permission`. Provided by `grantlyPlugin`. */
    can(permission: string, options?: GuardOptions): Hook;
    /** `preHandler` hook requiring one of `roles`. Provided by `grantlyPlugin`. */
    hasRole(roles: string | readonly string[], options?: Pick<GuardOptions, "tenant">): Hook;
  }
}

/**
 * Fastify plugin: decorates the instance with `can()` and `hasRole()` pre-handlers.
 *
 * @example
 * await app.register(grantlyPlugin, { access });
 * app.put("/posts/:id", { preHandler: app.can("post:update", { resource: (req) => req.post }) }, handler);
 */
export function grantlyPlugin(fastify: FastifyInstance, opts: GrantlyFastifyOptions, done: (err?: Error) => void): void {
  const { access } = opts;
  const subjectOf = (req: FastifyRequest) => (opts.subject ? opts.subject(req) : (req as any).user) as SubjectLike | undefined | null;

  fastify.decorate("can", (permission: string, options: GuardOptions = {}): Hook => {
    return async (req, reply) => {
      const subject = subjectOf(req);
      if (!subject) return void (await reply.code(401).send({ error: "Unauthorized" }));
      const resource = options.resource ? await options.resource(req) : undefined;
      const tenant = (options.tenant ?? opts.tenant)?.(req);
      if (!access.can(subject, permission as Permission<ResourceMap>, resource as never, tenant === undefined ? undefined : { tenant })) {
        return void (await reply.code(403).send({ error: "Forbidden" }));
      }
    };
  });

  fastify.decorate("hasRole", (roles: string | readonly string[], options: Pick<GuardOptions, "tenant"> = {}): Hook => {
    const wanted = ([] as string[]).concat(roles as string);
    return async (req, reply) => {
      const subject = subjectOf(req);
      if (!subject) return void (await reply.code(401).send({ error: "Unauthorized" }));
      const tenant = (options.tenant ?? opts.tenant)?.(req);
      const o = tenant === undefined ? undefined : { tenant };
      if (!wanted.some((r) => access.hasRole(subject, r, o))) return void (await reply.code(403).send({ error: "Forbidden" }));
    };
  });

  done();
}

// Same effect as `fastify-plugin`, without the dependency: decorators are visible to the parent scope.
(grantlyPlugin as any)[Symbol.for("skip-override")] = true;
(grantlyPlugin as any)[Symbol.for("fastify.display-name")] = "grantly";
