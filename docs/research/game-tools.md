# Tools for HTML games (researched 2026-12-28)

| Tool | Use | Finding that shaped the workflow |
|---|---|---|
| [Phaser](https://github.com/phaserjs/phaser) 4.3.0, MIT | engine | v4 rewrote rendering; code recalled from v3 breaks. 4.3.0 ships 33 agent skills in `node_modules/phaser/skills` |
| [Tiled](https://www.mapeditor.org/) 1.12.2 | levels | Phaser's parser ignores external tilesets and compressed layers, with a warning only |
| [Kenney](https://kenney.itch.io/kenney-game-assets) | art, audio | All-in-1 page states CC0, commercial use, no attribution |
| [Freesound](https://freesound.org/help/faq/) | sound | license differs per sound: CC0, CC BY, CC BY-NC |
| [CapCut](https://www.capcut.com/clause/material-license-agreement) | trailers | manual only; its music is restricted for commercial use |

## Phaser

- Current: [4.3.0](https://github.com/phaserjs/phaser/releases), 10 December 2026. Last v3: 3.90.0.
- Removed or replaced: pipelines, preFX/postFX, BitmapMask, `setTintFill`, `Geom.Point`, `Math.PI2`.
- Official [Vite + TypeScript template](https://github.com/phaserjs/template-vite-ts) exists. We
  wrote a smaller starter: the template's `dev` and `build` scripts make a call to an outside host.
- Also offered: a [docs MCP server and a Claude Code plugin](https://github.com/phaserjs/phaser#readme).
  Neither is enabled here; the skills in the package are enough and match the installed version.
- No official guidance found for testing games, so this repo tests pure logic with Vitest and
  one real browser run with Playwright.

## Tiled

- [JSON format](https://doc.mapeditor.org/en/stable/reference/json-map-format/) is simple enough
  to generate. Command-line export is `--export-map`; check `tiled --help` for other flags.
- Parser behaviour was read from `phaser/src/tilemaps/parsers/tiled/` in 4.3.0.

## Freesound

- [API](https://freesound.org/docs/api/overview.html): 60 requests a minute, 2000 a day. Originals
  need [OAuth2](https://freesound.org/docs/api/authentication.html).
- [API terms](https://freesound.org/help/tos_api/): commercial use is negotiated case by case. We
  do not call the API.

## CapCut

- [Terms](https://www.capcut.com/clause/terms-of-service): you keep ownership but grant a broad,
  perpetual licence over uploads; automated access is barred; no public API found.
- Music "Sounds" are personal use; "Commercial Sounds" only on CapCut and TikTok.

## What came from ticket-microservice-golang

| There | Here |
|---|---|
| `/epic`, `/epic-run`, `/issue`, `pr-writeup` | kept, much shorter |
| implementer, verifier, code-reviewer, spec-reviewer | kept |
| migration, security, saga, concurrency, API reviewers | replaced by `asset-reviewer`, `game-reviewer` |
| clean architecture per service | `src/logic` may not import Phaser (ESLint) |
| migration and architecture hooks | Phaser 3 API hook |
| `pr-risk.py`, `check-pr-body.py` | adapted |
| new-service and endpoint skills | `phaser`, `new-level`, `add-asset`, `playtest`, `trailer` |
| ticket environments, merge, evidence and diagram checkers | left out: one static app, add when needed |

## Not verified

phaser.io's home page and kenney.nl refused automated reading, so Kenney's per-pack terms come
only from the itch.io page. Tiled is not installed here, so no map was opened in it. Tiled's
license name and CapCut's free export limits were not confirmed. None of this is legal advice.
