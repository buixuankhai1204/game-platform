# game-platform

HTML games built with [Phaser 4](https://phaser.io/), TypeScript and Vite.

```bash
npm ci
npm run dev
```

Open http://localhost:8080 and move with the arrow keys.

| Command | What it does |
|---|---|
| `npm run check` | lint, format, types, asset licences and maps, unit tests, build |
| `npm run test:e2e` | browser smoke test (uses the installed Google Chrome) |
| `python3 scripts/make-placeholder-art.py` | regenerate the placeholder tiles and room (overwrites Tiled edits) |

Every file in `public/assets/` needs an entry in `public/assets/credits.json`. Levels are
[Tiled](https://www.mapeditor.org/) JSON maps with embedded tilesets and uncompressed layers.
- `/epic`, `/issue` and the other workflow commands: see `docs/development-workflow.md`.
