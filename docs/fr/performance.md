# Performance

L'héritage et les wildcards sont résolus une seule fois, quand `defineAccess` s'exécute. Chaque rôle devient une `Map` allant de
la permission concrète vers « toujours » ou une liste de conditions : `can()` est donc une recherche par rôle du sujet.

## Benchmark

```bash
npm run bench
```

Résultat typique sur un portable récent (Node 24, [tinybench](https://github.com/tinylibs/tinybench)) ; le vôtre variera :

| Tâche | ops/sec | ns/op |
| ----- | ------: | ----: |
| permission directe | ~10,0 M | ~92 |
| héritée (admin → user) | ~9,9 M | ~91 |
| développée depuis un wildcard | ~9,8 M | ~95 |
| règle de propriété | ~10,0 M | ~95 |
| refus | ~10,1 M | ~89 |
| multi-tenant | ~9,5 M | ~113 |
| avec hook d'audit | ~9,5 M | ~105 |
| `defineAccess` (3 rôles, 9 permissions) | ~145 K | ~7 400 |

À retenir : le coût d'une vérification ne dépend ni de la profondeur de la chaîne d'héritage ni des wildcards, et le hook d'audit
n'ajoute que le coût de construction de l'événement. La définition est un coût unique au démarrage.

## Taille du bundle

`npm run size` fait échouer le build si le cœur (`dist/index.js`) atteint 5 Ko gzip. Il pèse actuellement environ 2,4 Ko.
