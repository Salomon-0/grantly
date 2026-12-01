/**
 * grantly — tiny, fully-typed roles & permissions.
 * Wildcards and role inheritance are resolved once, at definition time, so a
 * runtime check is a Map lookup.
 */

// ───────────────────────────── Types ─────────────────────────────

/** `{ post: ["read", "update"] }` — the single source of truth for all types. */
export type ResourceMap = Record<string, readonly string[]>;

/** Every concrete permission: `"post:read" | "post:update" | …` */
export type Permission<R extends ResourceMap> = {
  [K in keyof R & string]: `${K}:${R[K][number]}`;
}[keyof R & string];

/** A permission or a wildcard pattern: `"post:*"`, `"*:read"`, `"*"`. */
export type Pattern<R extends ResourceMap> =
  | Permission<R>
  | { [K in keyof R & string]: `${K}:*` }[keyof R & string]
  | `*:${R[keyof R][number]}`
  | "*";

/** Roles of a subject: a flat list, or a list per tenant (`"*"` = global roles). */
export type SubjectRoles = readonly string[] | { readonly [tenant: string]: readonly string[] };

/** Minimal shape of whoever is being checked. Extra properties are fine. */
export interface SubjectLike {
  roles: SubjectRoles;
}

/**
 * Ownership / attribute condition. Must be synchronous.
 * Conditions built with `owner()` / `where()` also carry a `filter`, which lets `access.filter()`
 * turn them into a database query. Custom functions have none.
 */
export type Condition<S = any, T = any> = ((subject: S, resource: T) => boolean) & {
  filter?: (subject: S) => Filter;
};

/** Database-agnostic query. Convert it with `grantly/prisma` or `grantly/drizzle`. */
export type Filter =
  | { type: "all" }
  | { type: "none" }
  | { type: "eq"; field: string; value: unknown }
  | { type: "in"; field: string; values: readonly unknown[] }
  | { type: "and" | "or"; filters: Filter[] }
  | { type: "not"; filter: Filter };

/**
 * Optional compile-time types for your subject and resources, given through `types: typed<…>()`.
 * `{ subject: User; resources: { post: Post } }`
 */
export interface Typing {
  subject?: SubjectLike;
  resources?: { [resource: string]: unknown };
}

type SubOf<T> = T extends { subject: infer S extends SubjectLike } ? S : SubjectLike;
type ResOf<T> = T extends { resources: infer X } ? X : {};
type ResourceFor<P extends string, X> = P extends `${infer K}:${string}` ? (K extends keyof X ? X[K] : unknown) : unknown;

export type Rule<R extends ResourceMap, Sub = any> =
  | Pattern<R>
  | { can: Pattern<R> | readonly Pattern<R>[]; when: Condition<Sub, any> };

export interface RoleDefinition<R extends ResourceMap, N extends string, Sub = any> {
  /** Roles whose permissions this role inherits. */
  extends?: readonly N[];
  allow?: readonly Rule<R, Sub>[];
  /** Always wins over any `allow`, in this role or any other role of the subject. */
  deny?: readonly Rule<R, Sub>[];
}

export type DecisionReason = "unconditional" | "condition" | "denied" | "no-rule" | "no-roles";

export interface DecisionEvent {
  subject: SubjectLike;
  permission: string;
  resource?: unknown;
  tenant?: string;
  allowed: boolean;
  /** Role that granted (or denied) access. */
  role?: string;
  reason: DecisionReason;
}

export interface AccessConfig<R extends ResourceMap, T, Ro, Sub = any> {
  resources: R;
  roles: Ro & { [K in keyof Ro]: RoleDefinition<R, keyof Ro & string, Sub> };
  /** Type-only: `typed<{ subject: User; resources: { post: Post } }>()`. */
  types?: T;
  /** Called synchronously after every decision. Errors thrown here are ignored. */
  onDecision?: (event: DecisionEvent) => void;
}

export interface CheckOptions {
  /** Organisation the check applies to (multi-tenant subjects). */
  tenant?: string;
}

/** One rule that applies to a (subject, permission) pair, as reported by `explain`. */
export interface ExplainedRule {
  effect: "allow" | "deny";
  /** Role of the subject that holds the rule. */
  role: string;
  /** Role that declared the rule (differs from `role` when inherited). */
  from: string;
  conditional: boolean;
  /** `true` if the rule applies: unconditional, or its condition passed (a deny with no resource always applies). */
  matched: boolean;
}

export interface Explanation {
  allowed: boolean;
  permission: string;
  tenant?: string;
  reason: DecisionReason;
  /** Roles of the subject that were considered (after tenant resolution). */
  roles: string[];
  rules: ExplainedRule[];
}

export interface Access<R extends ResourceMap, N extends string, Res = {}, Sub extends SubjectLike = SubjectLike> {
  /** `true` if the subject holds `permission` (for `resource`, when a rule needs it). */
  can<S extends Sub, P extends Permission<R>>(subject: S, permission: P, resource?: ResourceFor<P, Res>, options?: CheckOptions): boolean;
  /** Same as `can`, but throws {@link ForbiddenError} when denied. */
  assert<S extends Sub, P extends Permission<R>>(subject: S, permission: P, resource?: ResourceFor<P, Res>, options?: CheckOptions): void;
  /**
   * Why a check is allowed or denied: every rule that applies, and which matched.
   * Meant for debugging and support tooling — it does not call `onDecision`, and it runs
   * every condition (no short-circuit).
   */
  explain<S extends Sub, P extends Permission<R>>(subject: S, permission: P, resource?: ResourceFor<P, Res>, options?: CheckOptions): Explanation;
  /**
   * Query selecting the resources the subject may access with `permission`: the database version of `can`.
   * Needs every applicable condition to come from `owner()` / `where()`, otherwise throws {@link NotFilterableError}.
   */
  filter<S extends Sub, P extends Permission<R>>(subject: S, permission: P, options?: CheckOptions): Filter;
  /** `true` if the subject holds `role`, directly or through inheritance (admin -> manager). */
  hasRole<S extends Sub>(subject: S, role: N, options?: CheckOptions): boolean;
  /** Concrete permissions a role can be granted, inheritance and wildcards resolved (sorted). Unconditionally denied ones are excluded. */
  permissionsOf(role: N): Permission<R>[];
  /** Defined role names. */
  readonly roles: readonly N[];
  /** Every concrete permission, e.g. `"post:read"`. */
  readonly permissions: readonly Permission<R>[];
}

// ───────────────────────────── Errors ─────────────────────────────

export class GrantlyError extends Error {
  readonly code: string = "GRANTLY_ERROR";
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class CircularInheritanceError extends GrantlyError {
  override readonly code = "CIRCULAR_INHERITANCE";
  constructor(readonly path: readonly string[]) {
    super(`Circular role inheritance: ${path.join(" -> ")}`);
  }
}

export class UnknownRoleError extends GrantlyError {
  override readonly code = "UNKNOWN_ROLE";
  constructor(readonly role: string) {
    super(`Unknown role "${role}"`);
  }
}

export class UnknownPermissionError extends GrantlyError {
  override readonly code = "UNKNOWN_PERMISSION";
  constructor(readonly permission: string) {
    super(`Permission "${permission}" does not match any declared resource:action`);
  }
}

export class NotFilterableError extends GrantlyError {
  override readonly code = "NOT_FILTERABLE";
  constructor(
    readonly permission: string,
    readonly role: string,
  ) {
    super(`Cannot build a query for "${permission}": a condition declared by role "${role}" is a custom function. Use owner() or where().`);
  }
}

export class ForbiddenError extends GrantlyError {
  override readonly code = "FORBIDDEN";
  constructor(
    readonly permission: string,
    readonly tenant?: string,
  ) {
    super(`Forbidden: missing permission "${permission}"${tenant === undefined ? "" : ` in "${tenant}"`}`);
  }
}

// ───────────────────────────── Helpers ─────────────────────────────

const isNil = (v: unknown) => v === undefined || v === null;

/**
 * Equality conditions on the resource. A value is a constant, an array (any of), or a function of the subject.
 * `where({ teamId: (user) => user.teamId, status: ["published", "draft"] })`.
 * Never matches when an expected value is `null` / `undefined`. Can be turned into a query by `access.filter()`.
 */
export function where<T = any>(fields: { [K in Extract<keyof T, string>]?: unknown }): Condition {
  const keys = Object.keys(fields);
  const raw = Object.values(fields);
  const valueAt = (i: number, subject: any) => (typeof raw[i] === "function" ? (raw[i] as (s: any) => unknown)(subject) : raw[i]);
  const fn: Condition = (subject, resource) => {
    for (let i = 0; i < keys.length; i++) {
      const v = valueAt(i, subject);
      if (isNil(v) || (Array.isArray(v) ? !v.includes(resource?.[keys[i]!]) : resource?.[keys[i]!] !== v)) return false;
    }
    return true;
  };
  fn.filter = (subject) =>
    and(
      keys.map((k, i): Filter => {
        const v = valueAt(i, subject);
        return isNil(v) ? NONE : Array.isArray(v) ? { type: "in", field: k, values: v } : { type: "eq", field: k, value: v };
      }),
    );
  return fn;
}

/**
 * Ownership rule: `resource[field] === subject[subjectField]`.
 * `owner("authorId")` → `post.authorId === user.id`. Pass the resource type to check the field name:
 * `owner<Post>("authorId")`.
 */
export function owner<T = any>(field: Extract<keyof T, string>, subjectField = "id"): Condition {
  return where({ [field]: (subject: any) => subject?.[subjectField] });
}

/** Type-only marker for `types:` — returns an empty object, the generic does all the work. */
export function typed<T extends Typing>(): T {
  return {} as T;
}

// ───────────────────────────── Core ─────────────────────────────

interface Grant {
  /** Role that declared the rule. */
  from: string;
  when?: Condition;
}
interface Entry {
  allow: Grant[];
  deny: Grant[];
  /** Set when some allow rule is unconditional. */
  free?: true;
}
type Compiled = Map<string, Entry>;
type Trace = { role?: string; reason: DecisionReason };

const EMPTY: readonly string[] = [];
const own = Object.prototype.hasOwnProperty;

const ALL: Filter = { type: "all" };
const NONE: Filter = { type: "none" };
const and = (fs: Filter[]): Filter => {
  if (fs.some((f) => f.type === "none")) return NONE;
  const xs = fs.filter((f) => f.type !== "all");
  return xs.length === 0 ? ALL : xs.length === 1 ? xs[0]! : { type: "and", filters: xs };
};
const or = (fs: Filter[]): Filter => {
  if (fs.some((f) => f.type === "all")) return ALL;
  const xs = fs.filter((f) => f.type !== "none");
  return xs.length === 0 ? NONE : xs.length === 1 ? xs[0]! : { type: "or", filters: xs };
};
const not = (f: Filter): Filter => (f.type === "all" ? NONE : f.type === "none" ? ALL : { type: "not", filter: f });

function put(out: Compiled, perm: string, kind: "allow" | "deny", g: Grant): void {
  let e = out.get(perm);
  if (!e) out.set(perm, (e = { allow: [], deny: [] }));
  const list = e[kind];
  if (list.some((x) => x.when === g.when)) return;
  list.push(g);
  if (kind === "allow" && !g.when) e.free = true;
}

export function defineAccess<
  const R extends ResourceMap,
  const T extends Typing = {},
  const Ro extends Record<string, unknown> = never,
>(config: AccessConfig<R, T, Ro, SubOf<T>>): Access<R, keyof Ro & string, ResOf<T>, SubOf<T>> {
  type N = keyof Ro & string;
  const { resources, roles, onDecision } = config;
  const defs = roles as Record<string, RoleDefinition<R, N>>;

  const all: string[] = [];
  for (const res of Object.keys(resources)) {
    for (const action of resources[res]!) {
      if (/[:*]/.test(res) || /[:*]/.test(action) || !res || !action) {
        throw new GrantlyError(`Invalid resource/action "${res}:${action}" (empty, ":" and "*" are reserved)`);
      }
      all.push(`${res}:${action}`);
    }
  }

  const expand = (pattern: string): string[] => {
    let out: string[];
    if (pattern === "*") out = all;
    else {
      const i = pattern.indexOf(":");
      const res = pattern.slice(0, i);
      const act = pattern.slice(i + 1);
      out =
        i < 0
          ? []
          : all.filter((p) => {
              const j = p.indexOf(":");
              return (res === "*" || p.slice(0, j) === res) && (act === "*" || p.slice(j + 1) === act);
            });
    }
    if (!out.length) throw new UnknownPermissionError(pattern);
    return out;
  };

  let hasDeny = false;
  const compiled = new Map<string, Compiled>();
  const ancestors = new Map<string, Set<string>>();
  const resolve = (name: string, stack: readonly string[]): Compiled => {
    const done = compiled.get(name);
    if (done) return done;
    const at = stack.indexOf(name);
    if (at >= 0) throw new CircularInheritanceError([...stack.slice(at), name]);
    if (!own.call(defs, name)) throw new UnknownRoleError(name);

    const def = defs[name]!;
    const out: Compiled = new Map();
    const anc = new Set<string>();
    for (const parent of def.extends ?? []) {
      anc.add(parent);
      const parentRules = resolve(parent, [...stack, name]);
      for (const a of ancestors.get(parent)!) anc.add(a);
      for (const [perm, e] of parentRules) {
        for (const g of e.allow) put(out, perm, "allow", g);
        for (const g of e.deny) put(out, perm, "deny", g);
      }
    }
    for (const kind of ["allow", "deny"] as const) {
      for (const rule of def[kind] ?? []) {
        const patterns = typeof rule === "string" ? [rule] : ([] as string[]).concat(rule.can);
        const when = typeof rule === "string" ? undefined : (rule.when as Condition);
        for (const pattern of patterns) {
          for (const perm of expand(pattern)) {
            put(out, perm, kind, when ? { from: name, when } : { from: name });
            if (kind === "deny") hasDeny = true;
          }
        }
      }
    }
    compiled.set(name, out);
    ancestors.set(name, anc);
    return out;
  };

  const names = Object.keys(defs) as N[];
  for (const name of names) resolve(name, []);

  const rolesFor = (subject: SubjectLike, tenant?: string): readonly string[] => {
    const r = subject.roles;
    if (Array.isArray(r)) return r;
    const map = r as Record<string, readonly string[]>;
    const t = tenant !== undefined && own.call(map, tenant) ? map[tenant] : undefined;
    const g = own.call(map, "*") ? map["*"] : undefined;
    return t && g ? [...t, ...g] : (t ?? g ?? EMPTY);
  };

  const has = (resource: unknown) => resource !== undefined && resource !== null;
  // A conditional deny that cannot be evaluated (no resource) applies: fail closed.
  const denyApplies = (g: Grant, subject: SubjectLike, resource: unknown) => !g.when || !has(resource) || g.when(subject, resource);

  const evaluate = (subject: SubjectLike, permission: string, resource: unknown, tenant: string | undefined, trace?: Trace): boolean => {
    const list = rolesFor(subject, tenant);
    if (trace) trace.reason = list.length ? "no-rule" : "no-roles";
    if (hasDeny) {
      for (const role of list) {
        const e = compiled.get(role)?.get(permission);
        if (e?.deny.some((g) => denyApplies(g, subject, resource))) {
          if (trace) {
            trace.role = role;
            trace.reason = "denied";
          }
          return false;
        }
      }
    }
    for (const role of list) {
      const e = compiled.get(role)?.get(permission);
      if (!e) continue;
      if (e.free) {
        if (trace) {
          trace.role = role;
          trace.reason = "unconditional";
        }
        return true;
      }
      if (has(resource)) {
        for (const g of e.allow) {
          if (g.when!(subject, resource)) {
            if (trace) {
              trace.role = role;
              trace.reason = "condition";
            }
            return true;
          }
        }
      }
    }
    return false;
  };

  const can = (subject: SubjectLike, permission: string, resource?: unknown, options?: CheckOptions): boolean => {
    const tenant = options?.tenant;
    if (!onDecision) return evaluate(subject, permission, resource, tenant);
    const trace: Trace = { reason: "no-rule" };
    const allowed = evaluate(subject, permission, resource, tenant, trace);
    try {
      const event: DecisionEvent = { subject, permission, allowed, reason: trace.reason };
      if (resource !== undefined) event.resource = resource;
      if (tenant !== undefined) event.tenant = tenant;
      if (trace.role !== undefined) event.role = trace.role;
      onDecision(event);
    } catch {
      /* an audit failure must never change an authorization decision */
    }
    return allowed;
  };

  const explain = (subject: SubjectLike, permission: string, resource?: unknown, options?: CheckOptions): Explanation => {
    const tenant = options?.tenant;
    const list = rolesFor(subject, tenant);
    const rules: ExplainedRule[] = [];
    for (const role of list) {
      const e = compiled.get(role)?.get(permission);
      if (!e) continue;
      for (const effect of ["deny", "allow"] as const) {
        for (const g of e[effect]) {
          const matched =
            effect === "deny" ? denyApplies(g, subject, resource) : !g.when || (has(resource) && g.when(subject, resource));
          rules.push({ effect, role, from: g.from, conditional: !!g.when, matched });
        }
      }
    }
    const hit = (effect: string) => rules.filter((r) => r.effect === effect && r.matched);
    const allows = hit("allow");
    const denied = hit("deny").length > 0;
    const allowed = !denied && allows.length > 0;
    const reason: DecisionReason = denied
      ? "denied"
      : allows.length
        ? allows.some((r) => !r.conditional)
          ? "unconditional"
          : "condition"
        : list.length
          ? "no-rule"
          : "no-roles";
    const out: Explanation = { allowed, permission, reason, roles: [...list], rules };
    if (tenant !== undefined) out.tenant = tenant;
    return out;
  };

  const filter = (subject: SubjectLike, permission: string, options?: CheckOptions): Filter => {
    const entries = rolesFor(subject, options?.tenant).flatMap((role) => {
      const e = compiled.get(role)?.get(permission);
      return e ? [e] : [];
    });
    const convert = (g: Grant) => {
      if (!g.when!.filter) throw new NotFilterableError(permission, g.from);
      return g.when!.filter(subject);
    };
    // Grants inherited by several roles are the same object: a Set keeps each rule once.
    const unique = (kind: "allow" | "deny") => [...new Set(entries.flatMap((e) => e[kind]))];
    const denies: Filter[] = [];
    for (const g of unique("deny")) {
      if (!g.when) return NONE;
      denies.push(not(convert(g)));
    }
    const allowed = entries.some((e) => e.free) ? ALL : or(unique("allow").map(convert));
    return and([allowed, ...denies]);
  };

  return {
    can: can as Access<R, N, ResOf<T>, SubOf<T>>["can"],
    filter: filter as Access<R, N, ResOf<T>, SubOf<T>>["filter"],
    permissions: all as Permission<R>[],
    assert(subject: SubjectLike, permission: string, resource?: unknown, options?: CheckOptions) {
      if (!can(subject, permission, resource, options)) throw new ForbiddenError(permission, options?.tenant);
    },
    explain: explain as Access<R, N, ResOf<T>, SubOf<T>>["explain"],
    hasRole(subject: SubjectLike, role: string, options?: CheckOptions) {
      for (const r of rolesFor(subject, options?.tenant)) if (r === role || ancestors.get(r)?.has(role)) return true;
      return false;
    },
    permissionsOf(role: N) {
      const c = resolve(role, []);
      return [...c]
        .filter(([, e]) => e.allow.length && !e.deny.some((g) => !g.when))
        .map(([perm]) => perm)
        .sort() as Permission<R>[];
    },
    roles: names,
  } as Access<R, N, ResOf<T>, SubOf<T>>;
}
