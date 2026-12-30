# Scene flow

Checked against `src/scenes/` by `npm run check:scenes`. The names are scene keys.

```mermaid
stateDiagram-v2
    [*] --> Preload
    Preload --> Game: assets loaded
    Game --> Game: won, then tap or space
```

## Same Hen Twice

Decided by `src/logic/hens/game.ts` and its unit tests; `check:scenes` reads only the diagram above.

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Unsupported: no WebGL 2
    Loading --> LoadFailed: a picture is missing
    LoadFailed --> Loading: tap or space
    Loading --> Home: ready
    Home --> Home: open or close levels, settings, how to play, credits
    Home --> Playing: play, or a level chosen
    Playing --> Paused: P, Escape, pause button, tab hidden
    Paused --> Playing: P, Escape, pause button, space, tap, go on
    Paused --> Playing: start again, same level
    Paused --> Paused: open or close settings
    Paused --> Home: home
    Playing --> Won: last new hen picked
    Playing --> Lost: a hen picked twice
    Won --> Playing: tap or space, next level
    Lost --> Playing: tap or space, same level
    Won --> Home: home, Escape
    Lost --> Home: home, Escape
```
