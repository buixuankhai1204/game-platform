# CLAUDE.md

HTML games on Phaser 4.3, TypeScript 6, Vite. One game so far: a top-down coin room.

## Layout

| Path | Holds |
|---|---|
| `src/logic/` | game rules as pure functions. No Phaser, no DOM, no `Math.random` or clock inside: pass them in |
| `src/scenes/` | Phaser scenes: load, draw, input, physics. They call `logic`, they don't decide rules |
| `public/assets/` | art, sound, maps. Every file is listed in `credits.json` |
| `scripts/` | asset checks, placeholder art, PR checks |
| `tests/unit`, `tests/e2e` | Vitest, Playwright |

## Commands

`npm run dev` (port 8080) · `npm run check` (everything except the browser) · `npm run test:e2e`.

## Phaser 4, not Phaser 3

Most code written from memory is Phaser 3. Before using a Phaser API, read the matching skill in
`node_modules/phaser/skills/<topic>/SKILL.md` (start with `phaser4-core`, and
`v3-to-v4-migration` for anything that renders). They ship with the installed version.

## Rules

- No comments in code; names carry the intent.
- Movement and timers are frame-rate independent: velocities, tweens, timer events or `delta`.
- A scene that can restart removes what it registered on global emitters in `shutdown`.
- Tiled maps: JSON, orthogonal, tilesets embedded, no layer compression.
- Assets: CC0, CC BY (credit shown to players) or our own. Never NC, Sampling+, or anything
  copied from another game. Characters, names, levels and music are original.
- Downloading an asset needs the user's yes, one file or pack at a time.
- No API keys in the game or the repo.

## Workflow

- Bigger than one PR: `/epic`, the user reviews the draft PR, then `/epic-run` (the only approval).
- One PR: `/issue <n>`.
- Building blocks: `/phaser`, `/new-level`, `/add-asset`, `/playtest`, `/trailer`.
- Never push to `main`. Details: `docs/development-workflow.md`.
