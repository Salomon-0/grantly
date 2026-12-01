# Hook d'audit

Passez `onDecision` pour être notifié de chaque décision (`can`, `assert`, et les adaptateurs, qui appellent `can`).

```ts
const access = defineAccess({
  resources,
  roles,
  onDecision(e) {
    logger.info({
      who: e.subject.id,
      permission: e.permission,
      allowed: e.allowed,
      reason: e.reason,
      grantedBy: e.role,
      tenant: e.tenant,
    });
  },
});
```

## Événement

| Champ        | Description                                                                 |
| ------------ | --------------------------------------------------------------------------- |
| `subject`    | le sujet vérifié                                                            |
| `permission` | par exemple `"post:update"`                                                 |
| `resource`   | la ressource passée à `can` (absente s'il n'y en a pas)                     |
| `tenant`     | le tenant passé à `can` (absent s'il n'y en a pas)                          |
| `allowed`    | la décision                                                                 |
| `role`       | le rôle qui a accordé l'accès, ou celui dont le `deny` s'est appliqué                      |
| `reason`     | `"unconditional"`, `"condition"`, `"denied"` (une règle `deny` s'est appliquée), `"no-rule"` (refusé, rien ne l'autorise) ou `"no-roles"` (refusé, aucun rôle applicable) |

## Garanties

- Le hook est synchrone et optionnel ; sans lui, il n'y a aucun surcoût.
- Une exception levée par le hook est ignorée : **l'audit ne peut jamais modifier une décision d'autorisation**.
  Gérez vos propres erreurs (et le travail asynchrone) à l'intérieur du hook.
- Attention à `subject` et `resource` : ils peuvent contenir des données personnelles que vous ne devriez pas journaliser telles quelles.
