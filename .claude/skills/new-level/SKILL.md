---
name: new-level
description: Add or change a Tiled level so Phaser can load it.
argument-hint: "<level name>"
---

# Levels

`public/assets/maps/<name>.json`, like `room.json`: orthogonal, layers `floor`, `walls`
(anything non-empty collides) and `objects` (points named `spawn`, `coin`).

- In Tiled: tick **Embed in map**, layer format **CSV**, save as JSON. Phaser 4.3.0 ignores
  external tilesets and compressed layers with only a console warning.
- By hand or script: tile ids start at the tileset's `firstgid`; `data` has `width * height`
  entries; add the file to `credits.json`.
- `scripts/make-placeholder-art.py` rewrites `room.json`. Do not run it after editing that room
  in Tiled.

Then `npm run check:assets` and `/playtest`: every coin reachable, no spawn inside a wall.
