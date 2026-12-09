# Arboris — instructions agents

Appliquer les skills de `.cursor/skills/` sur **chaque PR** de ce dépôt.

## Skills à charger

| Skill | Quand |
| --- | --- |
| `ponytail` | Plus petit diff qui marche ; pas de code spéculatif. |
| `brainstorming` + `writing-plans` | Clarifier le besoin, puis écrire un plan avant le code. |
| `verification-before-completion` | Vérifier le comportement (tests, build, parcours) avant de déclarer terminé. |
| `systematic-debugging` / `superpowers-tdd` | Bugs reproductibles : hypothèses, TDD, pas de patch à l’aveugle. |
| `context-engineering` | Contexte court : lire peu, citer les fichiers utiles, éviter de ruminer. |
| `spec-driven-development` / `to-spec` / `grill-with-docs` | Spécifier avant d’implémenter ; challenger les trous. |
| `ce-plan` / `ce-debug` / `ce-simplify-code` | Plan Compound Engineering, debug, simplifier le diff. |
| `caveman` | **Uniquement** pour réduire la verbosité du **chat**. Ne s’applique **pas** au code, aux messages de commit, ni aux descriptions de PR. |

Ne pas exposer ces copies `.cursor/skills/` comme skills du catalogue (le catalogue lit `prisma/skills/` seulement).

## Contraintes du dépôt

- Prisma **7.10.1** — ne pas bumper.
- Install : `npm i --legacy-peer-deps`.
- `engines.node` : **22.x**.
- TanStack Start **≥ 1.168.60**.
- Jamais de workflow GitHub Actions lancé à la main.
- Jamais de publication npm.
- Jamais de secret affiché (`.env`, tokens Vercel/Neon, share tokens).
- Ne pas toucher aux réglages Vercel / Neon de prod.
- Prune guard sync **500 / 0.7** inchangé.
