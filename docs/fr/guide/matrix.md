# Matrice des permissions

Un tableau rôle × permission qui montre d'un coup d'œil **qui peut faire quoi** : pour les audits, les revues de code et la documentation.

```ts
import { matrixToMarkdown, permissionMatrix } from "grantly/matrix";

console.log(matrixToMarkdown(permissionMatrix(access)));
```

| Permission | user | editor | admin |
| --- | :---: | :---: | :---: |
| `post:read` | 🔶 | ✅ | ✅ |
| `post:update` | 🔶 | 🔶 | ✅ |
| `post:delete` | 🔶 | 🔶 | ✅ |

✅ autorisé · 🔶 conditionnel (propriété, …) · ⛔ refusé · – non accordé

Les cellules viennent de [`explain`](./explain) : elles reflètent donc exactement l'héritage, les wildcards et `deny`. Un rôle autorisé
mais pouvant être touché par un `deny` conditionnel s'affiche en 🔶.

## Versionnez-la

Générez-la dans un script et commitez `PERMISSIONS.md` : chaque pull request qui change les accès apparaît comme un diff lisible.

```ts
// scripts/permissions.ts, à lancer avec tsx
import { writeFileSync } from "node:fs";
import { matrixToMarkdown, permissionMatrix } from "grantly/matrix";
import { access } from "../src/access";

writeFileSync("PERMISSIONS.md", matrixToMarkdown(permissionMatrix(access)) + "\n");
```

## Verrouillez-la dans un test

`assertMatrix` fait échouer le test, en listant chaque différence, si un changement donne (ou retire) un droit par accident :

```ts
import { assertMatrix } from "grantly/matrix";

it("les permissions sont celles attendues", () => {
  assertMatrix(access, {
    user: { "post:read": "allow", "post:delete": "conditional", "user:ban": "none" },
    admin: { "user:ban": "allow" },
    suspended: { "post:read": "denied" },
  });
});
```

```
Permission matrix mismatch:
  user × post:delete: expected "none", got "conditional"
```

Seules les cellules que vous listez sont vérifiées. Valeurs possibles : `"allow"`, `"conditional"`, `"denied"`, `"none"`.

## Usage programmatique

`permissionMatrix(access)` renvoie `{ roles, permissions, cells }` où `cells[role][permission]` est une valeur de cellule :
vous pouvez donc l'afficher en HTML, en CSV ou dans un écran d'administration.
