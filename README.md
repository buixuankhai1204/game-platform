# game-platform

HTML games built with TypeScript and Vite:

| Game | Engine | Address |
|---|---|---|
| Same Hen Twice (being built): a 3D farmyard where you pick every hen once | [Three.js](https://threejs.org/) | `/` |
| Coin room: collect the coins | [Phaser 4](https://phaser.io/) | `/coin-room.html` |

```bash
npm ci
npm run dev
```

Open http://localhost:8080 plus the address above. In Same Hen Twice, walk with the arrow keys or WASD, pick
with Space, pause with P and turn sound off with M; or hold, touch and use the buttons. In the coin room, move with the arrow keys, or hold
a finger or the mouse where you want to go. `PORT=9000 npm run dev` uses another port.

| Command | What it does |
|---|---|
| `npm run check` | lint, format, types, assets and maps, unit tests, build |
| `npm run test:e2e` | plays the built game in the installed Google Chrome, on a port of its own per checkout |
| `python3 scripts/make-sounds.py` | remakes the farm's three sounds |
| `python3 scripts/make-placeholder-art.py` | regenerates the placeholder tiles and room (overwrites Tiled edits) |

Every file in `public/assets/` needs an entry in `public/assets/credits.json`. Levels are
[Tiled](https://www.mapeditor.org/) JSON maps with embedded tilesets and CSV layers;
`npm run check:assets` rejects a map Phaser cannot load or a player cannot win.

The agent commands (`/epic`, `/issue`, `/playtest`, ...) are in [docs/development-workflow.md](docs/development-workflow.md).
