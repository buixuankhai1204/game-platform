# Development workflow

| Work | Flow | Your part |
|---|---|---|
| A new game, or more than one PR | `/epic`, then `/epic-run` | review one spec, approve with one command, play the result |
| One PR | `/issue <n>`, or `/issues` for the backlog | open the issue, review PRs that are not low risk |
| Up to three small games from the charts | `/clones` | pick from the shortlist, play each game, merge or close each |
| Looking back | `/retro`, by itself after each merge or epic | say what annoyed you, merge or refuse its PR |

```mermaid
sequenceDiagram
    actor U as You
    participant O as Claude
    participant I as implementer, own worktree
    participant V as verifier and reviewers
    U->>O: /epic "a game about ..."
    O->>U: draft PR: requirements, flows, tasks
    U->>O: comments, then /epic-run - the approval
    loop each task whose dependencies are merged
        O->>I: task, spec, checks to pass
        I->>O: PR into the epic branch, with screenshots
        O->>V: run, review and play it
        V-->>I: findings, at most three rounds
        O->>O: merge-task.py merges when nothing is open
    end
    O->>V: verify and play the whole game
    O->>U: epic PR, ready for you to play and merge
```

`/clones` starts from the store charts instead of an idea. It takes a mechanic only; name, look, levels and at
least one rule are ours.

```mermaid
sequenceDiagram
    actor U as You
    participant C as /clones
    participant G as GitHub
    participant I as implementer, one for each game
    U->>C: /clones
    C->>C: measure the charts, search the web, drop what does not fit
    C->>G: batch issue with the shortlist
    C->>U: at most six briefs, up to three recommended, the cost
    U->>C: "1, 3 and 4" - the approval, or "discard"
    par each picked game
        C->>G: epic issue, reviewed spec, draft PR
        C->>I: one task after another, checked as in /epic-run
        C->>U: PR ready: an address to play it at, what was taken, what is ours
    end
    U->>G: merge or close each, in any order
```

You decide which games are built, any change to a picked brief, and whether each game is merged. You can drop a
picked game at any time; the others go on. `/clones scan` stops at the shortlist, or says where an open
batch stands.

GitHub is the state, so any command can be run again to resume. `/epic-status` shows where things are.

## Engines

Each game uses one engine: the coin room Phaser (`src/scenes/`), Same Hen Twice Three.js (`src/farm/`), each
small game Phaser (`src/games/<slug>/`). All keep their rules in `src/logic/`. Agents read the `phaser` or `three` skill to match the files they
touch; the Phaser hook looks for removed Phaser 3 names in every `src/**/*.ts` file, and the scene check
compares `src/scenes/` with `docs/scenes.md` and each `src/games/<slug>/` with its own `scenes.md`.

A small game adds files and changes none, so several can be built at once and merged in any order. The build
takes every `.html` file in the root folder; `starter.html`, the game new ones are copied from with
`scripts/new-game.mjs`, is left out of production.

## What enforces the rules

| Rule | Enforced by |
|---|---|
| no push to `main`, force-push or admin merge | deny rules in `.claude/settings.json` |
| lint, format, types, assets and scenes pass before a commit | `hooks/pre-commit-check.py`, the verifier, then CI before `main` |
| nobody waits by the clock: no `sleep` over 2 seconds | `hooks/no-long-sleep.py` |
| common removed Phaser 3 calls | `hooks/phaser-v3-check.sh`; the full list is in Phaser's skills |
| rules stay out of scenes and views | ESLint: `src/logic` cannot import Phaser, Three.js, `src/scenes/`, `src/farm/` or `src/games/` |
| a level loads and can be won, assets are credited | `npm run check:assets` |
| every scene diagram matches its code | `npm run check:scenes` |
| a PR description is complete | `scripts/check-pr-body.py`, run by `merge-task.py`, and in CI for PRs into `main` |
| no merge with an open finding or stale check | `scripts/merge-task.py` |
| every declared screenshot is there before an epic goes into `main` | `scripts/evidence.py`, in `/epic-run` and CI |
| CI is green before a merge into `main`; task PRs into an epic branch do not wait for it | `scripts/merge-task.py`, `ci.yml` |
| who may merge | `scripts/pr-risk.py`, read from `origin/main` so a PR cannot lower its own risk |

An epic runs as much side by side as it safely can. A task that waits for another still starts on the files
nobody else is changing, stops at `PREPARED` without a PR, and is finished, checked and merged once the tasks
before it are in. At most four implementers run at once; `/clones` runs one for each game, three in all.

Parallel agents do not collide: each has its own worktree, a cloned `node_modules`, and a browser-test port
derived from its folder.

## Models

Every agent in `.claude/agents/` has `model: opus`, and `.claude/settings.json` makes Opus the default for the
session that leads them. To save cost later, lower one agent's `model:` line at a time and compare serious
findings per round in `/retro` before and after.

## Getting better

Each merge leaves facts behind, and `/retro` reads them:

1. **Keep.** Every review round is recorded on its PR by `merge-task.py`, or by `retro.py record` when you
   merge.
2. **Measure.** `python3 scripts/retro.py facts --epic <id>` shows time to merge, commits after opening, red CI,
   serious findings per round, agent minutes and tokens, and names the PRs that stand out.
3. **Change.** A cause seen twice, or once and costly, becomes at most three changes in a `retro/`
   PR, opened without asking. Nothing to change means no PR, only a comment with the numbers.
4. **Judge.** `docs/retro/log.md` says which number each change should move. The next `/retro` compares, and
   removes what did not help.

When you merge a PR yourself, the next session you start runs its retrospective after your own request.
Agent minutes and tokens exist only on the machine that ran the agents.

## Starting

`scripts/setup-labels.sh` once creates the labels. `/epic` and `/issue` need `gh` logged in and Google
Chrome installed.
