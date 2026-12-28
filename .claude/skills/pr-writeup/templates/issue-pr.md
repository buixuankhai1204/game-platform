Closes #<issue number> · **Risk:** <low | medium | high>

## Summary

<What was wrong or missing for the player, and what is true now. Two sentences.>

## Root cause

<file:line and why, or "Not a bug" and why the change is needed.>

## What changed

- <behaviour, not file names>

## Flow diagram

<The changed flow in Mermaid, or "No runtime flow changes.">

## Acceptance criteria

| Criterion | Evidence |
|---|---|
| <criterion> | <test name or screenshot> |

## Verification

| Check | Result |
|---|---|
| `npm run check` | <result with counts> |
| `npm run test:e2e` | <result with counts> |

Not run: <what and why, or "nothing">.

## Review

| Reviewer | Findings | Outcome |
|---|---|---|
| code-reviewer | <n> | <fixed, disputed with reason, minor left> |

## Risk and rollback

<Output of `scripts/pr-risk.py --format md`, and how to undo it.>
