# Development workflow

```mermaid
flowchart LR
    I[idea or issue] --> S{fits one PR?}
    S -- yes --> IS["/issue n"]
    S -- no --> E["/epic: spec as draft PR"]
    E --> R[you review] --> ER["/epic-run: your approval"]
    IS --> B[implementer in a worktree]
    ER --> B
    B --> V[verifier, code, asset and game review]
    V -- findings, 3 rounds --> B
    V -- clean --> M[merge by risk, or you merge]
```

| Guard | What enforces it |
|---|---|
| no push to `main`, no force-push, no admin merge | `.claude/settings.json` deny rules |
| lint, format, types, assets before a commit | `hooks/pre-commit-check.sh` |
| removed Phaser 3 APIs | `hooks/phaser-v3-check.sh` (a short list, not a full check) |
| asset licence declared, maps loadable | `npm run check:assets`, CI |
| the licence is true, the game plays | `asset-reviewer`, `game-reviewer` |
| merge risk | `scripts/pr-risk.py` from `origin/main` |

The `/issue` and `/epic` flows have not been run in this repo yet.
