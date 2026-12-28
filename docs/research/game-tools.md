# Tools for HTML games

Researched 28 December 2026. Lines that start "Checked" were read in the shipped source, not only on a
web page.

| Job | Tool | Verdict |
|---|---|---|
| Engine | [Phaser](https://github.com/phaserjs/phaser) 4.3.0, MIT | use it, pinned; agents read the skills shipped inside it |
| Levels | [Tiled](https://www.mapeditor.org/) 1.12.2, GPL (your maps are yours) | use it; our check rejects exports Phaser cannot load |
| Art | [Kenney](https://kenney.nl/support), CC0 | first choice |
| Sound | [Freesound](https://freesound.org/), license per sound | CC0 filter, by hand on the website |
| Trailer | [CapCut](https://www.capcut.com/) | by hand, with our own clips and sound |

## Phaser

- 4.3.0 came out on [10 December 2026](https://github.com/phaserjs/phaser/releases); the last v3 was 3.90.
  Scenes, sprites, Arcade Physics and tilemaps carry over from v3. Pipelines, `preFX`/`postFX`,
  `BitmapMask`, `setTintFill`, `Geom.Point` and `Math.PI2` do not, and `Math.TAU` changed meaning.
- The npm package has 33 agent skills in `node_modules/phaser/skills`, checked against its own version.
  That is why this repo writes no Phaser reference of its own. The same skills come as a Claude Code
  plugin, and there is a docs MCP server
  (`claude mcp add --transport http phaser-docs https://phaser.io/oss/docs/mcp`); neither is needed.
- Testing: Phaser's `HEADLESS` renderer still needs a DOM, and its own
  [test guide](https://unpkg.com/phaser@4.2.1/tests/TESTING.md) mocks canvas and WebGL. We keep rules out
  of Phaser and unit test those, then play the real build in Chrome.
- The official [Vite and TypeScript template](https://github.com/phaserjs/template-vite-ts) works; its
  `dev` and `build` scripts call an outside host, so we wrote a smaller one.

## Tiled

- Checked in Phaser 4.3.0's parser: external tilesets and compressed layers are skipped with only a console
  warning. Infinite maps do work in Phaser; our level check asks for finite ones, to test reachability.
- Checked in Tiled 1.12.2's source: `--embed-tilesets` and `--export-map` exist, so export can be scripted.
  On Linux it [needs an X server](https://doc.mapeditor.org/en/stable/manual/export/), such as Xvfb.
- The [JSON format](https://doc.mapeditor.org/en/stable/reference/json-map-format/) is simple enough for an
  agent to write. The risk is a level that loads but cannot be won, so `check:assets` walks it.

## Kenney

CC0 on the [support page](https://kenney.nl/support) and on the
[All-in-1 bundle](https://kenney.itch.io/kenney-game-assets) (19.99 USD, PNG, SVG, OGG and 3D formats).
Free single packs are enough to start; the bundle saves time, it does not add rights.

## Freesound

- [Licenses](https://freesound.org/help/faq/): CC0; CC BY (credit); CC BY-NC (no earning); old sounds may be
  Sampling+. A game with one NC sound can never carry ads or a price.
- [API](https://freesound.org/docs/api/overview.html): 60 requests a minute, 2000 a day; originals need
  [OAuth2](https://freesound.org/docs/api/authentication.html); [commercial use](https://freesound.org/help/tos_api/)
  is by agreement. Picking a sound needs ears anyway, so we do not call it.

## CapCut

- [Terms](https://www.capcut.com/clause/terms-of-service): automated access is barred and no public API was
  found. You keep your clips but grant a broad, perpetual licence over them.
- [Materials](https://www.capcut.com/clause/material-license-agreement): "Sounds" are for personal use,
  "Commercial Sounds" only for CapCut and TikTok; other material is marked per item.
- [Export](https://www.capcut.com/help/how-to-export-video-without-watermark): our own footage with free tools
  has no watermark; Pro material adds one. Limits vary by region and version.

## What came from ticket-microservice-golang

| There | Here |
|---|---|
| `/epic`, `/epic-run`, `/epic-status`, `/issue`, `/issues`, `issue-triage`, `pr-writeup`, `testing` | adapted |
| `epic-state.py`, `merge-task.py`, `worktree.py`, `pr-risk.py`, `check-pr-body.py`, context hook | ported, with tests |
| implementer, verifier, code-reviewer, spec-reviewer | adapted |
| security, saga, concurrency, migration, API reviewers | `game-reviewer`, `asset-reviewer` |
| diagrams checked against routes and events | scene diagram checked against the scenes |
| an environment per ticket (Compose, databases) | a test port per checkout; there is no backend |
| evidence from API calls | screenshots |
| clean architecture and migration hooks | ESLint rule for `src/logic`, Phaser 3 hook |
| epic PR merged by agents by default | a person merges: tests cannot tell if a game is fun |
| cost retro after each epic | left out until an epic has run here |

## Not verified

Tiled is not installed here, so no map was opened in it. CapCut's export behaviour comes from its help
pages. Kenney's site refuses automated reading; its terms come from search results for that page and
from the itch.io listing. This is a reading of licenses, not legal advice.
