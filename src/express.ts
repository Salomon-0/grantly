import type { Access, ResourceMap, Permission, SubjectLike } from "./index";

// Minimal structural types: no dependency on express' typings.
interface Req {
  [key: string]: any;
}
interface Res {
  status(code: number): Res;
  json(body: unknown): unknown;
}
type Next = (err?: unknown) => void;

export interface RequirePermissionOptions<T = any> {
  /** Who is acting. Default: `req.user`. */
  subject?: (req: T) => SubjectLike | undefined | null;
  /** Resource the permission applies to (ownership rules). May be async (e.g. DB lookup). */
  resource?: (req: T) => unknown | Promise<unknown>;
  /** Organisation for multi-tenant checks, e.g. `(req) => req.params.orgId`. */
  tenant?: (req: T) => string | undefined;
  /** Custom response. Default: 401 when no subject, 403 otherwise, JSON body. */
  onDenied?: (req: T, res: Res, next: Next, status: 401 | 403) => void;
}

/**
 * Express middleware: lets the request through only if the subject has `permission`.
 *
 * @example app.put("/posts/:id", requirePermission(access, "post:update", { resource: (req) => req.post }), handler)
 */
export function requirePermission<R extends ResourceMap, T extends Req = Req>(
  access: Access<R, any, any, any>,
  permission: Permission<R>,
  options: RequirePermissionOptions<T> = {},
) {
  return async (req: T, res: Res, next: Next): Promise<void> => {
    try {
      const subject = options.subject ? options.subject(req) : req.user;
      const deny = (status: 401 | 403) =>
        options.onDenied
          ? options.onDenied(req, res, next, status)
          : void res.status(status).json({ error: status === 401 ? "Unauthorized" : "Forbidden" });
      if (!subject) return deny(401);
      const resource = options.resource ? await options.resource(req) : undefined;
      const tenant = options.tenant?.(req);
      if (!access.can(subject, permission, resource as never, tenant === undefined ? undefined : { tenant })) return deny(403);
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Express middleware: lets the request through only if the subject holds one of `roles`
 * (directly or through inheritance).
 */
export function requireRole<N extends string, T extends Req = Req>(
  access: Access<any, N, any, any>,
  roles: N | readonly N[],
  options: Omit<RequirePermissionOptions<T>, "resource"> = {},
) {
  const wanted = ([] as N[]).concat(roles as N);
  return (req: T, res: Res, next: Next): void => {
    try {
      const subject = options.subject ? options.subject(req) : req.user;
      const deny = (status: 401 | 403) =>
        options.onDenied
          ? options.onDenied(req, res, next, status)
          : void res.status(status).json({ error: status === 401 ? "Unauthorized" : "Forbidden" });
      if (!subject) return deny(401);
      const tenant = options.tenant?.(req);
      const opts = tenant === undefined ? undefined : { tenant };
      if (!wanted.some((r) => access.hasRole(subject, r, opts))) return deny(403);
      next();
    } catch (err) {
      next(err);
    }
  };
}
