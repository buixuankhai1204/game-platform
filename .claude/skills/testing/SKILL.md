---
name: testing
description: Which test a change needs, where it goes and what makes it worth having.
user-invocable: false
---

# Testing

| You changed | Write |
|---|---|
| a rule in `src/logic/`, or a `.mjs` in `scripts/` | unit, `tests/unit/*.test.ts` |
| a Phaser scene, input, loading, a level | browser, `tests/e2e/*.spec.ts`, helpers in `support.ts` |
| a small game, `src/games/<slug>/` and `src/logic/<slug>/` | the same two, in `tests/e2e/<slug>/` and `tests/unit/<slug>/` |
| anything in `src/farm/` | browser, `tests/e2e/farm/*.spec.ts`, helpers in `farm/support.ts` |
| a geometry or model builder in `src/farm/` | also unit, `tests/unit/farm/*.test.ts`, if it needs no renderer or browser |
| a `.py` in `scripts/` | `tests/scripts/test_*.py` |

- Few and high-value: boundaries, win and lose, restart, a bug just found. Not constants, not the engine.
- A new test must fail when the line it guards is removed. Try it.
- Pass time and randomness into logic. No sleeping in unit tests.
- In the browser, wait on `state(page)` with `expect.poll`, use `watchForProblems`, and end with
  `expect(problems).toEqual([])`: Phaser reports missing layers and textures on the console only, and
  Three.js its shader errors and deprecations.
- Three.js: assert on the state and where things project on the screen, not on pixel colours. Tests draw
  without a graphics card and slowly: wait on the state, never on a number of frames.
- Browser tests run in parallel: keep each independent and under about 15 seconds.
- GitHub draws without a graphics chip, several times slower than here. A browser test that judges no pixels
  skips drawing, also while the page loads. A simulation in a unit test takes at most a second here; split a
  longer one by seed.
- A limit on a random simulation is no luck of one seed: other machines round differently and walk another
  way. Measure 30 seeds as it is and 10 with the fault, and set the limit well between the two ranges.
- Do not boot Phaser or create a Three.js renderer in unit tests. If a rule needs an engine to be tested,
  it is in the wrong folder.
