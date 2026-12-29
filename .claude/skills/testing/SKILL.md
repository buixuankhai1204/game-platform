---
name: testing
description: Which test a change needs, where it goes and what makes it worth having.
user-invocable: false
---

# Testing

| You changed | Write |
|---|---|
| a rule in `src/logic/`, or a `.mjs` in `scripts/` | unit, `tests/unit/*.test.ts` |
| a scene, input, loading, a level | browser, `tests/e2e/*.spec.ts`, helpers in `support.ts` |
| a `.py` in `scripts/` | `tests/scripts/test_*.py` |

- Few and high-value: boundaries, win and lose, restart, a bug just found. Not constants, not Phaser.
- A new test must fail when the line it guards is removed. Try it.
- Pass time and randomness into logic. No sleeping in unit tests.
- In the browser, wait on `state(page)` with `expect.poll`, use `watchForProblems`, and end with
  `expect(problems).toEqual([])`: Phaser reports missing layers and textures only on the console.
- Browser tests run in parallel: keep each independent and under about 15 seconds.
- GitHub draws without a graphics chip, several times slower than here. A browser test that judges no pixels
  skips drawing, also while the page loads. A simulation in a unit test takes at most a second here; split a
  longer one by seed.
- Do not boot Phaser in unit tests. If a rule needs Phaser to be tested, it is in the wrong folder.
