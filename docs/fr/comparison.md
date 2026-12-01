# Comparaison avec CASL et Casbin

grantly est **plus petit et plus strict sur les types**, et il en **fait moins**. Choisissez l'outil adapté à votre problème.

|                                    | grantly                    | [CASL](https://casl.js.org)                  | [Casbin](https://casbin.org) (node-casbin)      |
| ---------------------------------- | -------------------------- | -------------------------------------------- | ----------------------------------------------- |
| Modèle                             | RBAC + propriété + tenants | Capacités basées sur les attributs           | Modèles de politiques (RBAC, ABAC, ACL…) via fichiers PERM |
| Une faute de frappe ne compile pas | ✅ inféré depuis la définition | Partiel (vous typez sujets/actions vous-même) | ❌ (politiques = chaînes à l'exécution)       |
| `deny` / règles inversées (`cannot`) | ✅ (`deny`, l'emporte) | ✅                                           | ✅                                              |
| Permissions au niveau des champs   | ❌                         | ✅                                           | ❌ (à modéliser soi-même)                       |
| Conditions                         | Fonctions JS, `owner()`    | Requêtes style MongoDB ou fonctions          | Expressions dans le modèle                      |
| Transformer les règles en requêtes BDD | ✅ (Prisma, Drizzle ; `owner()` / `where()` seulement) | ✅ (Prisma, Mongoose…)    | ❌                                              |
| Politiques en base / rechargement à chaud | ❌ (le code est la politique) | À construire                          | ✅ (adaptateurs de stockage, watchers)          |
| Conditions asynchrones             | ❌                         | ❌                                           | ✅                                              |
| Multi-tenant                       | ✅ intégré                 | À modéliser                                  | ✅ (domaines)                                   |
| Dépendances                        | 0                          | quelques-unes                                | plusieurs                                       |

## Quand choisir quoi

- **CASL** : vous avez besoin de règles par champ, de conditions style MongoDB plus riches, ou d'ORM pour lesquels grantly n'a pas de convertisseur.
- **Casbin** : les politiques doivent vivre en base, changer à l'exécution, ou être partagées entre langages et services.
- **grantly** : vos règles vivent dans le code, sont basées sur des rôles avec propriété et tenants, et vous voulez le compilateur de votre côté avec un poids minimal.

## Ce que grantly ne fait volontairement pas (encore)

Les permissions par champ, les conditions asynchrones, les filtres de requêtes issus de fonctions arbitraires (seuls `owner()` / `where()`
sont convertibles) et le stockage de politiques à l'exécution. Garder une surface réduite permet au cœur de tenir en ~2,4 Ko et de garder des décisions faciles à raisonner.

::: info
Cette comparaison reflète les fonctionnalités documentées de chaque projet au moment de la rédaction. Consultez leur documentation pour l'état actuel.
:::
