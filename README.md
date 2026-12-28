# game-platform

HTML games built with [Phaser 4](https://phaser.io/), TypeScript and Vite.

```bash
npm ci
npm run dev
```

Open http://localhost:8080. Move with the arrow keys, or hold a finger or the mouse where you want
to go. `PORT=9000 npm run dev` uses another port.

| Command | What it does |
|---|---|
| `npm run check` | lint, format, types, assets and maps, unit tests, build |
| `npm run test:e2e` | plays the built game in the installed Google Chrome, on a port of its own per checkout |
| `python3 scripts/make-placeholder-art.py` | regenerates the placeholder tiles and room (overwrites Tiled edits) |

Every file in `public/assets/` needs an entry in `public/assets/credits.json`. Levels are
[Tiled](https://www.mapeditor.org/) JSON maps with embedded tilesets and CSV layers;
`npm run check:assets` rejects a map Phaser cannot load or a player cannot win.

The agent commands (`/epic`, `/issue`, `/playtest`, ...) are in [docs/development-workflow.md](docs/development-workflow.md).
