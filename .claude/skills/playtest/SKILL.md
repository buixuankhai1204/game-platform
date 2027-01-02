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
`document.body.dataset.state` holds the game state, so wait on that, not on time. For the server, check every
half second whether it answers.

1. Load it (the coin room is at `coin-room.html`, a small game at `<slug>.html`). Read the console: a
   Phaser warning usually means an asset or layer did not load, a Three.js one a shader, texture or
   deprecated call.
2. Play the changed flow to its end with keys, then again with touch at 375x667 (`hasTouch: true`). Look at it at
   844x390 and 1920x950 too, playing and paused: ground, scenery and dimming must reach every edge.
3. Restart twice, then play again: leftovers from the last run show up here.
4. Try to break it: opposite keys together, a corner, a key held while the scene changes, reload in the
   middle, resize while playing.
5. Screenshot each state and look at it: is text readable at phone size, does anything overlap?
6. In a 3D game also: is the whole play area in view upright and sideways, do things stand on the ground
   with their shadows, does anything pass through anything, are textures stretched, black or visibly
   repeated, are colours washed out or too dark, do legs move with the distance walked? Judge the look on
   the full picture (`?quality=full`, where the game has it). Save large pictures as `.jpg`: evidence over
   400 kB is refused.
7. For each new or changed model, crop it large in every pose, at phone and desktop size, and compare it with
   what it is meant to be in life: outline, proportions, colours, and movement in pictures 0.1 seconds apart.
   Name what gives it away as false. "Can be told apart" is not enough.

Report findings with steps to reproduce and a screenshot, and say what you did not try. Fun, difficulty
and sound are for a person to judge: say so instead of passing them.
