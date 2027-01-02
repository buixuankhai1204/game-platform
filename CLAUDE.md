# CLAUDE.md

HTML games in TypeScript 6 and Vite. Each game has one engine:

| Game | Engine | Code | Page |
|---|---|---|---|
| Same Hen Twice, a 3D farmyard | Three.js 0.188 | `src/farm/` | `index.html` |
| Coin room, top-down | Phaser 4.3 | `src/scenes/` | `coin-room.html` |
| Small games, 2D, one thumb | Phaser 4.3 | `src/games/<slug>/` | `<slug>.html` |

The list of all games is HTML without an engine: `list.html`, at `/list`, code in `src/list/`. It reads the `<title>`,
`<meta name="description">` (one sentence) and `<meta name="category">` of each game's page; every game page has all
three, and a copy of the starter gets a sentence and a category of its own.

| Path | Holds |
|---|---|
| `src/logic/` | game rules as pure functions: no Phaser, Three.js, DOM, clock or `Math.random`; pass those in |
| `src/scenes/` | Phaser scenes: load, draw, input, physics. They ask `logic`, they do not decide |
| `src/games/<slug>/` | a small game: `main.ts`, `scenes/` and its flow, `scenes.md`; rules in `src/logic/<slug>/`. It adds files and changes none; `node scripts/new-game.mjs` copies `starter` |
| `src/farm/` | Three.js code: state and frame loop, view, input, HTML HUD. It asks `logic`, it does not decide |
| `public/assets/` | art, sound, Tiled maps; every file is listed in `credits.json` |
| `docs/scenes.md` | the coin room's scene flow; like each small game's, checked against the code |
| `scripts/` | asset, scene, PR and epic tooling |

`npm run dev` · `npm run check` (all but the browser) · `npm run test:e2e` (plays the build in Chrome).

## Rules

- **`src/scenes/`, `src/games/`: Phaser 4, not 3.** Most Phaser code in memory and on the web is v3. Load
  the `phaser` skill before writing any.
- **`src/farm/`: Three.js as installed.** Its API changes with every release. Load the `three` skill before
  writing any.
- **No comments in code**; names carry the intent.
- **Playable by touch and by keyboard**, readable at 375 px wide, and restartable.
- **Frame-rate independent**: velocities, tweens, timer events or the frame's elapsed time, never per-frame
  steps.
- **Original work.** Names, characters, levels, art and music are ours or licensed: CC0, CC BY with
  credit in the game, never NC. No copies of existing games.
- **Downloads** of assets need the user's yes, each time.
- **No keys or tokens** in the repo or the game: everything shipped is public.

## Workflow

- Bigger than one PR: `/epic`, the user's review of the draft PR, then `/epic-run`, the only approval except a
  `/clones` pick.
- Small games from the charts: `/clones`. The user's pick from its shortlist approves that batch, nothing else.
- One PR: `/issue <n>`; the backlog: `/issues`. Branches are `issue/`, `task/` and `epic/`.
- After every merge: `/retro` runs without asking and opens a PR when the workflow should change; only the
  user merges it.
- Every session and agent runs on Opus: working right comes first. Only the user lowers a model for cost.
- A run writes to the user only for news: a task merged, a decision that is theirs, something blocked, the
  hand-over; three sentences at most before the hand-over. A task begun, one check passed, a clean review and a
  check that runs again are no news: go on working or write only "Still running."
- Never wait by the clock: no `sleep` over 2 seconds and no loop that watches a log. Run a command directly, or
  in the background and go on with other work until you are told it ended.
- By hand: `/new-level`, `/add-asset`, `/playtest`, `/trailer`, `/pr-writeup`.
- Never push to `main`. A new convention updates this file and the skill or agent it affects.

How it fits together: `docs/development-workflow.md`. Why these tools: `docs/research/game-tools.md`.
