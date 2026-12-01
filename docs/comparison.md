# Comparison with CASL and Casbin

grantly is **smaller and stricter about types**, and does **less**. Pick the tool that fits your problem.

|                                    | grantly                    | [CASL](https://casl.js.org)                  | [Casbin](https://casbin.org) (node-casbin)      |
| ---------------------------------- | -------------------------- | -------------------------------------------- | ----------------------------------------------- |
| Model                              | RBAC + ownership + tenants | Attribute-based abilities                    | Policy models (RBAC, ABAC, ACL…) via PERM files |
| Typos in permissions fail to compile | ✅ inferred from definition | Partial (you type subjects/actions yourself) | ❌ (policies are runtime strings)               |
| `deny` / inverted rules (`cannot`) | ✅ (`deny`, always wins)   | ✅                                           | ✅                                              |
| Field-level permissions            | ❌                         | ✅                                           | ❌ (model it yourself)                          |
| Conditions                         | JS functions, `owner()`    | MongoDB-style queries or functions           | Expressions in the model                        |
| Turn rules into DB queries         | ✅ (Prisma, Drizzle; `owner()` / `where()` only) | ✅ (Prisma, Mongoose…)         | ❌                                              |
| Policies in a DB / hot reload      | ❌ (code is the policy)    | You build it                                 | ✅ (storage adapters, watchers)                 |
| Async conditions                   | ❌                         | ❌                                           | ✅                                              |
| Multi-tenant                       | ✅ built in                | You model it                                 | ✅ (domains)                                    |
| Dependencies                       | 0                          | a few                                        | several                                         |

## When to choose which

- **CASL** — you need field-level rules, richer MongoDB-style conditions, or ORMs grantly has no converter for.
- **Casbin** — policies must live in a database, change at runtime, or be shared across languages and services.
- **grantly** — rules live in code, are role-based with ownership and tenants, and you want the compiler on your side with minimal weight.

## What grantly deliberately does not do (yet)

Field-level permissions, async conditions, query filters from arbitrary functions (only `owner()` / `where()` convert), and runtime policy storage.
Keeping the surface small is what makes the core fit in ~2.4 KB and keeps decisions easy to reason about.

::: info
This comparison reflects each project's documented features at the time of writing. Check their documentation for the latest.
:::
