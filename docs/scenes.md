# Scene flow

Checked against `src/scenes/` by `npm run check:scenes`. The names are scene keys.

```mermaid
stateDiagram-v2
    [*] --> Preload
    Preload --> Game: assets loaded
    Game --> Game: won, then tap or space
```
