---
name: playtest
description: Play the game in a browser like a player would and report what breaks, with screenshots. Use after any player-visible change.
---

# Playtest

Use the build, not the dev server: `npx vite build --mode e2e --outDir <scratch>/play` and
`npx vite preview --outDir <scratch>/play --port <free port> --strictPort`, in the background. Stop it by
its process id when done. Drive it with a Playwright script (`channel: 'chrome'`) or the browser tool.
A script
outside the checkout imports it by path:
`import { chromium } from '<checkout>/node_modules/@playwright/test/index.mjs'`.
`document.body.dataset.state` holds the game state, so wait on that, not on time.

1. Load it. Read the console: a Phaser warning usually means an asset or layer did not load.
2. Play the changed flow to its end with keys, then again with touch at 375x667 (`hasTouch: true`).
3. Restart twice, then play again: leftovers from the last run show up here.
4. Try to break it: opposite keys together, a corner, a key held while the scene changes, reload in the
   middle, resize while playing.
5. Screenshot each state and look at it: is text readable at phone size, does anything overlap?

Report findings with steps to reproduce and a screenshot, and say what you did not try. Fun, difficulty
and sound are for a person to judge: say so instead of passing them.
