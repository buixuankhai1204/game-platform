# Design: Same Hen Twice

## Core loop

Walk to a hen, decide whether she is a new one, pick her, and keep the others in the corner of your
eye. Early picks are free; each one adds a hen to remember while the flock keeps mixing. The last two
or three are the tense part. The round ends on the tenth different hen or the first repeated one, and
a loss shows which hens had been picked, so the player sees where they lost track.

## Scene flow

```mermaid
stateDiagram-v2
    [*] --> Preload
    Preload --> Game: assets loaded
    Preload --> Preload: loading failed, then tap or space (new)
    Game --> Game: round over, then tap or space
```

Pause, win and lose are states inside `Game`, drawn over the yard, not scenes.

```mermaid
stateDiagram-v2
    [*] --> Playing
    Playing --> Paused: P, pause button, tab hidden
    Paused --> Playing: P, space, tap
    Playing --> Won: tenth different hen
    Playing --> Lost: a hen picked twice
    Won --> [*]: tap or space, new round
    Lost --> [*]: tap or space, new round
```

## Flows

### D1 - Walk and wander (R1, R2, R3, R18, R19)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant G as GameScene
    participant M as logic/movement
    participant F as logic/flock
    P->>G: holds an arrow key or a finger on the yard
    loop every frame, delta capped at 100 ms
        G->>M: direction, speed, delta, fence
        M-->>G: farmer position
        G->>F: flock, farmer position, delta, random
        F-->>G: flock with new positions
        G->>G: move the sprites there
    end
```

A hen walks for a while in one direction, pecks for a while, then chooses again. She turns away from
the fence and steps aside from a hen or farmer closer than 20 units.

### D2 - Pick a hen (R4, R5, R6, R7, R8, R9, R20)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant G as GameScene
    participant K as logic/picking
    G->>K: farmer and hens
    K-->>G: ringed hen, or none
    alt Space
        P->>G: Space
        G->>G: use the ringed hen
    else touch
        P->>G: finger down
        G->>K: finger, farmer, hens
        K-->>G: hen under the finger and in reach, or none
    end
    alt no hen
        G->>G: Space does nothing, a finger walks the farmer
    else a hen
        G->>K: round, hen, time of the press
        alt under 0.6 s since the last pick
            K-->>G: unchanged
        else new hen
            K-->>G: picked, or won if she is the tenth
            G->>P: hop, feathers, sound, count
        else picked before
            K-->>G: lost, and which hen
            G->>P: red ring on that hen, yellow dot above all picked hens
        end
    end
```

### D3 - Round over and restart (R8, R9, R10, R15, R16, R17)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant G as GameScene
    participant T as logic/timing
    participant S as localStorage
    G->>S: read best when the round starts
    S-->>G: text, nothing, or an error
    G->>P: the best beside the timer, if there is one
    P->>G: first move or pick
    G->>G: start the timer
    Note over P,G: the round is played
    G->>G: farmer and hens stop, timer stops
    opt won
        G->>T: this time, best text
        T-->>G: best, and whether it is new
        G->>S: write if new, ignore an error
    end
    opt lost
        G->>P: red ring on the repeated hen, yellow dot above the picked ones
    end
    G->>P: "All ten!" or "Same hen twice!", with "Tap or space"
    Note over G: presses in the first 0.5 s are ignored
    P->>G: Space or tap
    G->>G: scene.restart, a new flock, count 0
```

### D4 - Pause and hidden tab (R13, R14)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant G as GameScene
    P->>G: P, pause button, or the tab is hidden
    G->>G: stop stepping farmer, hens, timer and tweens
    G->>P: "Paused", "Tap or space"
    P->>G: P, Space or tap
    G->>G: that press is used up, held keys are forgotten
    G->>P: play goes on from the same state
```

Coming back to the tab leaves the game paused until the player asks to go on. A hidden tab does
nothing when the round is already over.

### D5 - Loading fails (R12, R22)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant L as PreloadScene
    participant G as GameScene
    L->>L: load images and sounds
    alt every image is there
        L->>G: start, even if a sound is missing
        G->>G: skip any sound that is not in the cache
    else an image is missing
        L->>P: "Could not load the farm. Tap or space to try again"
        P->>L: tap or Space
        L->>L: scene.restart
    end
```

### D6 - Sound choice (R21)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant G as GameScene
    participant S as localStorage
    G->>S: read the choice at the start, on if unreadable
    P->>G: M or sound button
    G->>G: mute or unmute, change the icon
    G->>S: keep the choice, ignore an error
```

## Logic and state

| Module in `src/logic/` | Decides | Input and output |
|---|---|---|
| `movement.ts` (exists) | the farmer's step, kept inside the fence | position, direction, speed, delta, bounds → position |
| `flock.ts` | where hens start, how each kind moves, keeping apart | flock, farmer, delta, random → flock |
| `picking.ts` | the ringed hen, the hen a touch means, the pause between picks, won and lost | round, hen id, time → round |
| `timing.ts` | time text, best time, reading a stored best | milliseconds, stored text → text, best, is new |

`picking.ts` takes the place of `round.ts`. A round is `{ picked: ids, total, lastPickAt, outcome }`,
where the outcome is `playing`, `won` or `lost` with the repeated hen. A hen is
`{ id, x, y, kind, heading, mode, modeLeft }`; whether she was picked is only in the round.

`document.body.dataset.state`, outside production builds, holds the farmer, the hens with id and
position, the ringed hen, the picked ids, the outcome, and later the pause, time, best and last sound.
Browser tests find hens through it, so they need no fixed seed.

## Screens and input

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Playing | arrows walk, Space picks the ringed hen, P pauses, M sound | hold to walk, touch a hen in reach to pick | the 320 by 480 view becomes 375 by 562; hens are 28 CSS px, the touch circle 46 |
| Playing, top band of 40 units | | pause and sound buttons, 40 by 40 units | "Picked 3/10" on the left with "0:42.1  Best 0:58.3" under it, buttons 46 CSS px on the right |
| Paused | P or Space goes on | tap goes on | one word and one line, centred |
| Won or lost | Space starts again | tap starts again | a two- or three-line panel in the top third, clear of most hens |
| Loading failed | Space tries again | tap tries again | two centred lines |

The top band is y 0 to 40. The fence runs around the rest, and the farmer and hens stay between x 16 and
304 and y 56 and 464, so nothing walks under the band. A touch on the band never walks the farmer, and
a button does only its own job in every state: the sound button neither resumes nor restarts. The pause
button does nothing once a round is over.

Until the first input the yard shows two lines: "Pick every hen once" and "Arrows + space, or hold + tap".

The red ring and yellow dots of a lost round are plain Phaser shapes, not images.

## Assets

| File | Source | License | Size |
|---|---|---|---|
| `tiles/farm.png` (grass, fence) | `scripts/make-placeholder-art.py` | original | under 5 KB |
| `sprites/farmer.png` (stand, walk) | same script | original | under 5 KB |
| `sprites/hen.png` (stand, walk, peck) | same script | original | under 5 KB |
| `sprites/ui.png` (ring, feather, pause, sound on, sound off) | same script | original | under 5 KB |
| `audio/pick.wav`, `audio/win.wav`, `audio/lose.wav` | `scripts/make-sounds.py` | original | under 40 KB each, mono |

Until T4, the starter's `tiles/basic.png` stands in for all of them.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Pick by a press, with a ring showing which hen | a repeated pick ends the round, so it must be the player's own mistake | pick on contact: hens would walk into a loss |
| A touch picks the hen under the finger, not the ringed one | the player looks at a hen, not at a ring | the ringed hen: loses rounds when two hens stand close |
| Ignore picks for 0.6 s after one | a double press is a slip, not a memory error | lose at once: feels unfair |
| Positions are stepped in `src/logic/`, without Arcade physics | the rules in R2, R3, R18 and R19 become unit tests; an open yard needs no tile collisions | Arcade bodies: needs a browser to test |
| An upright 320 by 480 view | phones are the hard case, and the text stays readable | 320 by 192 as now: tiny on a phone |
| No Tiled map | one rectangle with a fence has nothing to lay out | a map: the checker wants coins and a spawn |
| Pause and results inside `GameScene` | they share its state and are a few lines of text | overlay scenes: more flow to draw and check |
| WAV made by a script | short, played by every browser, needs no encoder or download | `.ogg` plus `.mp3` as `/add-asset` advises for downloads: needs ffmpeg |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T1 |
| R2 | D1 | T3 |
| R3 | D1 | T1 (farmer), T3 (hens) |
| R4, R5, R7, R8, R9 | D2 | T2 |
| R6 | D2 | T2, T4 |
| R10 | D3 | T2 |
| R11 | Screens and input | T1, T2 (text), T6, T8 (buttons) |
| R12 | D5 | T4 |
| R13, R14 | D4 | T6, T7 (timer) |
| R15, R16, R17 | D3 | T7 |
| R18, R19 | D1 | T5 |
| R20 | D2 | T8 |
| R21 | D6 | T8 |
| R22 | D5 | T8 |
