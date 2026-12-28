---
name: new-level
description: Add or change a Tiled level that Phaser can load and a player can finish.
argument-hint: "<level name>"
---

# Levels

`public/assets/maps/<name>.json`, shaped like `room.json`: orthogonal; tile layers `floor` and `walls`
(any tile in `walls` blocks); an object layer `objects` with points: one `spawn`, one or more `coin`.
Add it to `credits.json`.

- **In Tiled**: embed the tileset in the map, tile layer format CSV, not infinite. From a `.tmx`:
  `tiled --embed-tilesets --export-map json <in.tmx> <out.json>` (on Linux under `xvfb-run`).
- **By hand or script**: `data` is `width * height` numbers, row by row; 0 is empty; a tile is its id
  plus the tileset's `firstgid`. Object `x`, `y` are pixels: tile centre is `tile * 16 + 8`.
- `scripts/make-placeholder-art.py` overwrites `room.json` and the tiles.

`npm run check:assets` rejects unknown tiles, wrong sizes, and coins that cannot be reached from the
spawn. It moves tile by tile through open cells and knows nothing of enemies, doors or jumping: a game
with those needs its own rule there. Then `/playtest` the level to its end.
