---
name: phaser
description: Write or change Phaser code in this repo - which version-matched Phaser skill to read first, and where scenes, rules and input go. Load before touching src/scenes/ or src/games/.
---

# Phaser work

For the coin room (`src/scenes/`) and the small games (`src/games/<slug>/`). Code in `src/farm/` is
Three.js: read the `three` skill instead.

Read `node_modules/phaser/skills/phaser4-core/SKILL.md` first; its table says which other skill covers
your task. They match the installed version, so they beat memory and web tutorials, which are mostly
Phaser 3. When a skill does not settle it, check `node_modules/phaser/types/phaser.d.ts`.

In this repo:

- **Small game**: page `<slug>.html`, code in `src/games/<slug>/` (`main.ts`, `scenes/`, `scenes.md`), rules in
  `src/logic/<slug>/`, tests in `tests/unit/<slug>/` and `tests/e2e/<slug>/`. A new one adds
  files and changes none.
- **Scene**: a class in `src/scenes/`, listed in `src/main.ts`, its assets loaded in `PreloadScene`; in a
  small game a class in its `scenes/`, listed in a literal `scene: [...]` in its own `main.ts`. Draw every
  `scene.start`, `launch`, `switch`, `run` and `restart` in `docs/scenes.md`, or the small game's `scenes.md`
  (`npm run check:scenes`).
- **Restart**: scene instances are reused. Set state in `create`, not in the constructor or field
  initialisers. Remove listeners you put on `this.events`, `this.scale`, `this.registry`,
  `this.game.events` or `this.sound` on `SHUTDOWN`.
- **Rule**: a pure function in `src/logic/` with a unit test. The scene passes in what it saw and
  applies the answer.
- **Input**: everything works with keys and with one pointer; phones have no keyboard.
- **Events**: constants (`Input.Events.POINTER_DOWN`), never strings.
- **Text**: in a pixel-art game keep `resolution` at 1; a higher one is resampled into noise.
- **State for browser tests**: `document.body.dataset.state`, behind
  `import.meta.env.MODE !== 'production'`.
