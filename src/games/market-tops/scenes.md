# Scene flow

Checked against `scenes/` by `npm run check:scenes`. The names are scene keys.

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

Ready, playing, paused and over are phases inside `Play`, decided by `src/logic/market-tops/round.ts`.

While playing, each piece goes through three stages, decided there too:

```mermaid
stateDiagram-v2
    [*] --> Mounted
    Mounted --> Turning: after 500 ms
    Turning --> Done: sold, split or too thin
    Done --> Mounted: next piece, 700 ms after a sale, 1100 ms after a loss
```
