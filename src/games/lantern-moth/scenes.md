# Scene flow

Checked against `scenes/` by `npm run check:scenes`. The names are scene keys.

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

Ready, playing, paused and over are phases inside `Play`, decided by `src/logic/lantern-moth/round.ts`.
A freed moth flies out while playing: until it is gone no ring turns and the candle stands still.
