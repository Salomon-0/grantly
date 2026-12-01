# Performance

Inheritance and wildcards are resolved once, when `defineAccess` runs. Each role becomes a `Map` from concrete
permission to "always" or a list of conditions, so `can()` is a lookup per role of the subject.

## Benchmark

```bash
npm run bench
```

Typical output on a recent laptop (Node 24, [tinybench](https://github.com/tinylibs/tinybench)); yours will differ:

| Task | ops/sec | ns/op |
| ---- | ------: | ----: |
| direct permission | ~10.0 M | ~92 |
| inherited (admin → user) | ~9.9 M | ~91 |
| wildcard-expanded | ~9.8 M | ~95 |
| ownership rule | ~10.0 M | ~95 |
| denied | ~10.1 M | ~89 |
| multi-tenant | ~9.5 M | ~113 |
| with audit hook | ~9.5 M | ~105 |
| `defineAccess` (3 roles, 9 permissions) | ~145 K | ~7 400 |

Takeaways: the cost of a check does not depend on the depth of the inheritance chain or on wildcards, and the audit
hook adds only the cost of building the event. Definition is a one-off at startup.

## Bundle size

`npm run size` fails the build if the core (`dist/index.js`) reaches 5 KB gzip. It is currently about 2.4 KB.
