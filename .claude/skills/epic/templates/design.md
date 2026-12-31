# Design: <title>

## Core loop

<What the player does every few seconds, what makes it harder, how it ends. If the mechanic comes from another
game: its name and store page, what is taken (the mechanic only), what is ours (at least one rule).>

## Scene flow

The new `docs/scenes.md` diagram, or for a small game `src/games/<slug>/scenes.md`, with arrows this
epic adds marked `(new)`.

```mermaid
stateDiagram-v2
    [*] --> Preload
```

## Flows

One per requirement group, including lose, restart, pause and failed loading.

### D1 - <flow>

```mermaid
sequenceDiagram
    autonumber
```

## Logic and state

| Module in `src/logic/` | Decides | Input and output |
|---|---|---|

## Screens and input

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|

## Assets

| File | Source | License | Size |
|---|---|---|---|

## Decisions

| Decision | Why | Alternatives |
|---|---|---|

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
