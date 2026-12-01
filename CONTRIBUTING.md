# Contributing to grantly

Thanks for helping! grantly is deliberately small: the public API is minimal and stable, so
changes that add surface area need a strong justification.

## Setup

```bash
npm install      # or: pnpm install
npm test         # unit tests (Vitest)
npm run lint
npm run typecheck
npm run build && npm run size   # core must stay under 5 KB gzip
npm run bench
```

## Guidelines

- **Core has zero dependencies** and stays under 5 KB gzip (`npm run size` enforces it).
- Adapters (`src/nest.ts`, `src/express.ts`, `src/fastify.ts`) must not import runtime code from the core,
  and framework packages must stay optional peer dependencies.
- Every change needs tests. Coverage thresholds (90 %) are enforced by `npm run test:cov`.
- Type-level behaviour (typos failing to compile) is tested with `@ts-expect-error` in `test/core.test.ts`.
- Security-sensitive behaviour (no implicit tenant fallback, prototype-key safety, fail-closed) must not regress.

## Releasing (maintainers)

We use [Changesets](https://github.com/changesets/changesets) and semantic versioning.

1. In your PR, run `npx changeset` and describe the change (patch / minor / major).
2. When merged to `main`, the release workflow opens a "Version Packages" PR.
3. Merging that PR publishes to npm with provenance.

## Commit / PR

Keep PRs focused. Describe the problem, the change, and any API impact.
