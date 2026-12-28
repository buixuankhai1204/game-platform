---
name: phaser
description: Write or change Phaser code in this repo - which version-matched Phaser skill to read, and the repo's scene and logic conventions. Load before touching src/.
---

# Phaser work

1. Read `node_modules/phaser/skills/README.md`, then only the skills for your task
   (`scenes`, `loading-assets`, `physics-arcade`, `tilemaps`, `input-keyboard-mouse-touch`,
   `audio-and-sound`, `scale-and-responsive`, ...).
2. Missing `node_modules`: `npm ci`.
3. New scene: a class in `src/scenes/`, registered in `src/main.ts`; load its assets in `Preload`.
4. New rule: a pure function in `src/logic/` with a test, called from the scene.
5. State the browser test needs goes on `document.body.dataset`, only under `import.meta.env.DEV`.

Optional, installed by the user if wanted: the docs MCP
`claude mcp add --transport http phaser-docs https://phaser.io/oss/docs/mcp`.
