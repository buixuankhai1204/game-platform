---
name: playtest
description: Play the game in a browser and report what breaks, with screenshots. Use after any player-visible change.
---

# Playtest

1. `npm run dev` (or `npm run build && npm run preview`); note the address it prints.
2. In the browser tool, or a Playwright script with `channel: 'chrome'`: load it, read the console,
   screenshot the first frame.
3. Play the changed flow to its end. Then try: hold two opposite keys, push into walls and
   corners, reload mid-game, switch tabs and back, resize to 375 px wide.
4. Report console errors and warnings, stuck states, unreadable text, and what was not tried.
   Touch controls do not exist yet: say so rather than passing a phone layout.
