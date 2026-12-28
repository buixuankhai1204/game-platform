---
name: testing
description: Which tests a change needs and where they go.
user-invocable: false
---

# Testing

| You changed | Write |
|---|---|
| a rule in `src/logic/` or `scripts/assets.mjs` | unit, `tests/unit/*.test.ts` |
| a scene, input, loading, a map | browser, `tests/e2e/*.spec.ts`, plus `/playtest` |

- Few and high-value: boundaries, timing, state changes, bugs just found. No tests of constants
  or of Phaser itself.
- Inject time and randomness; never sleep in a unit test.
- In the browser wait on state (`toHaveAttribute`), not on timeouts, and fail on console warnings:
  Phaser reports unloadable maps and textures there.
- A new test must fail when the line it guards is removed.
