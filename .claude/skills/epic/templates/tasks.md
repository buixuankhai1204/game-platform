# Tasks: <title>

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | <imperative title> | gameplay | logic | — | 1 | S | game-reviewer | |
| T2 | <imperative title> | levels | level | T1 | 2 | M | game-reviewer, asset-reviewer | |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

## T1 - <imperative title>

- **Goal:** <one sentence>
- **Requirements:** R1
- **Flows:** D1
- **Skill:** none
- **Files:** `src/logic/<name>.ts`
- **Done when:**
  - [ ] <observable criterion>
- **Verify:** `npm run check`
- **Evidence:** `<screenshot-name>`, or `none` (<reason>); drawn once, before the epic goes into `main`
- **Out of scope:** <...>

## Change log
