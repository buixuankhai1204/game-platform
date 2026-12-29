# Design: Same Hen Twice

## Core loop

Walk to a hen, decide whether she is a new one, pick her, and keep the others in the corner of your
eye. Early picks are free; each one adds a hen to remember while the flock keeps mixing. The last two
or three are the tense part. The round ends on the last new hen or the first repeated one, and a loss
shows which hens had been picked, so the player sees where they lost track. Every level adds one hen.

## Scene flow

The Phaser scenes in `docs/scenes.md` belong to the coin room and do not change:

```mermaid
stateDiagram-v2
    [*] --> Preload
    Preload --> Game: assets loaded
    Game --> Game: won, then tap or space
```

Same Hen Twice has no Phaser scenes. Its states are decided by `src/logic/hens/game.ts` and proven by
unit tests. T5 adds this diagram to `docs/scenes.md` as a second one, which `check:scenes` does not read.

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Unsupported: no WebGL 2
    Loading --> LoadFailed: a picture is missing
    LoadFailed --> Loading: tap or space
    Loading --> Playing: ready, level reached before
    Playing --> Paused: P, pause button, tab hidden
    Paused --> Playing: P, space, tap
    Paused --> Playing: start from level 1
    Playing --> Won: last new hen picked
    Playing --> Lost: a hen picked twice
    Won --> Playing: tap or space, next level
    Lost --> Playing: tap or space, same level
```

## Flows

### D1 - Walk and wander (R1, R2, R3, R14, R17, R27, R28)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant S as logic/hens/steering
    participant F as logic/hens/flock
    participant V as farm/view
    P->>M: holds an arrow key, a WASD key or a finger on the yard
    opt finger
        M->>V: where on the ground is this pixel
        V-->>M: a point in the yard
    end
    loop every frame, time cut into steps of at most 1/30 s, at most 250 ms
        M->>S: direction as seen on the screen, view side, step
        S-->>M: farmer position inside the fence
        M->>F: flock, farmer position, step, random
        F-->>M: flock with new positions
    end
    M->>V: farmer, hens, ring
    V->>V: pose legs and heads from distance walked, draw
```

A hen walks for a while in one direction, pecks for a while, then chooses again. She turns away from the
fence and steps aside from a hen or farmer closer than 0.7 metres.

### D2 - Pick a hen (R4, R5, R6, R7, R8, R9, R29)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant K as logic/hens/picking
    participant V as farm/view
    M->>K: farmer and hens
    K-->>M: ringed hen, or none
    alt Space
        P->>M: Space
        M->>M: use the ringed hen
    else touch
        P->>M: finger down
        M->>V: hens as seen on the screen
        V-->>M: a pixel for each hen
        M->>K: finger, farmer, all hens with their pixels
        K-->>M: hen under the finger if she is in reach, or none
    end
    alt no hen
        M->>M: Space does nothing, a finger walks the farmer
    else a hen
        M->>K: round, hen, time of the press
        alt under 0.6 s since the last pick
            K-->>M: unchanged
        else new hen
            K-->>M: picked, or won if she is the last
            M->>P: hop, feathers, sound, count
        else picked before
            K-->>M: lost, and which hen
            M->>P: red ring on that hen, yellow rings on the other picked hens
        end
    end
```

### D3 - Levels, times and the next round (R8, R9, R10, R11, R12, R13, R24, R25, R26)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant G as logic/hens/game
    participant L as logic/hens/save
    participant S as localStorage
    M->>S: read once when the page opens
    S-->>M: text, nothing, or an error
    M->>L: that text
    L-->>M: level, bests, sound, or the defaults
    M->>G: start the level
    G-->>M: level + 4 hens, at most 30
    M->>P: level, count 0, timer 0:00.0, the best if there is one
    P->>M: first move or pick
    M->>M: start the timer
    Note over P,M: the round is played
    alt won
        M->>L: level, this time
        L-->>M: next level, best, whether it is new
        M->>S: write, ignore an error
        M->>P: "Level 3 done!", the time, "New best!", "Tap or space for level 4"
    else lost
        M->>P: "Same hen twice!", rings, "Tap or space to try again"
    end
    Note over M: presses in the first 0.5 s are ignored
    P->>M: Space or tap
    M->>G: next level, or the same one
```

### D4 - Pause and hidden tab (R13, R22, R23)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    P->>M: P, pause button, or the tab is hidden
    M->>M: stop farmer, hens, timer, hops and feathers
    M->>P: "Paused", "Tap or space", button "Start from level 1"
    alt go on
        P->>M: P, Space or tap
        M->>M: that press is used up, held keys are forgotten
        M->>P: play goes on from the same state
    else start over
        P->>M: "Start from level 1"
        M->>M: level 1, bests kept
        M->>P: a new round with 5 hens
    end
```

Coming back to the tab leaves the game paused until the player asks to go on. A hidden tab does nothing
when the round is already over.

### D5 - Loading, failing and unsupported (R18, R19, R20, R31)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant V as farm/view
    M->>V: create a WebGL 2 picture
    alt no WebGL 2
        V-->>M: refused
        M->>P: "This game needs WebGL 2"
    else
        M->>V: load sky, grass, wood, sounds
        V-->>P: loading bar
        alt every picture is there
            V-->>M: ready, even if a sound is missing
            M->>P: the first round
        else a picture is missing
            M->>P: "Could not load the farm. Tap or space to try again"
            P->>M: tap or Space
            M->>V: load again what is missing
        end
    end
```

### D6 - Sound choice (R30)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant S as localStorage
    Note over M: the choice was read with the level, on if unreadable
    P->>M: M or sound button
    M->>M: mute or unmute, change the icon, nothing else
    M->>S: keep the choice, ignore an error
```

### D7 - Slow device (R21)

```mermaid
sequenceDiagram
    autonumber
    participant V as farm/view
    participant Q as logic/hens/quality
    loop every frame while playing
        V->>Q: time since the last frame
        Q-->>V: full, or lighter after 2 s under 30 per second
    end
    V->>V: soft spots for cast shadows, one pixel per CSS px, for the rest of the visit
```

## Logic and state

| Module in `src/logic/hens/` | Decides | Input and output |
|---|---|---|
| `rules.ts` | every number: yard size, speeds of the farmer and each kind of hen, reach, hens per level | constants, `hensIn(level)` |
| `steering.ts` | the farmer's step, inside the fence, turned to match the view side | position, direction, view side, step → position |
| `flock.ts`, `kinds.ts` | where hens start, how each kind moves, keeping apart | flock, farmer, step, random → flock |
| `picking.ts` | the ringed hen, the hen a touch means, the pause between picks, won and lost | round, hen id, time → round |
| `game.ts` | which state comes next, what a press means in each state | state, event → state |
| `framing.ts` | where the camera stands so the whole yard shows | window width and height, HUD height → position, target, view side |
| `save.ts` | reading and changing what is kept | text → level, bests, sound; and back |
| `gait.ts` | how legs, neck and body are posed | distance walked, mode, time since a pick → pose |
| `timing.ts` | time text and best time | milliseconds, best → text, best, is new |
| `quality.ts` | when to draw a lighter picture | frame times → full or lighter |

The view keeps no clock of its own: hops, feathers and poses move only by the time steps and pick events
that `main.ts` hands it, so stopping those stops everything. `main.ts` also tells it whether a round is
being played, and writes the quality it reports into the state.

`fromKeys`, `towards` and `velocity` in `src/logic/movement.ts` are reused as they are. Logic never
imports Three.js; ESLint enforces it.

| File in `src/farm/` | Does |
|---|---|
| `main.ts` | owns the state and the frame loop, asks logic, tells view, HUD and sound |
| `input.ts` | keys and one pointer, turned into events |
| `view.ts` | the Three.js renderer, camera, rings, pixel to ground and back |
| `hen-model.ts`, `farmer-model.ts` | geometry, colours and poses |
| `scenery.ts` | ground, fence, sky, sun, shadows |
| `hud.ts` | text, panels and buttons as HTML over the canvas |
| `feathers.ts`, `sound.ts` | effects |

The yard is 9 by 14 metres. The farmer starts in the middle. An upright window looks along the 14
metres from a short side; a wide one looks along the 9 metres from a long side. The camera stands high
enough to see over the near fence, and the player cannot turn it.

`document.body.dataset.state`, outside production builds, holds the state name, level, farmer, hens
with id, position and pixel on the screen, the ringed hen, the picked ids, and later the time, best,
last sound and quality. Browser tests find hens through it, so they need no fixed seed. The address
option `?quality=lighter` or `?quality=full` fixes the picture; browser tests use the lighter one, since
CI draws without a graphics card, and evidence screenshots use the full one.

## Look

| Part | How |
|---|---|
| Light | the sky photograph lights everything softly; one sun, placed where the photo has it, casts soft shadows |
| Ground | `leafy_grass` repeated and turned so that no pattern shows, with a worn, lighter patch in the middle |
| Fence | posts and rails in code, `weathered_brown_planks` on them |
| Hen | one smooth body in code, warm brown with a darker tail and neck, feather pattern and bumps computed in code without a canvas, red comb and wattles, yellow legs; body, neck and legs move apart |
| Farmer | rounded body in code: straw hat, checked shirt, dungarees, boots; arms and legs swing |
| Picture | film-like tone mapping, sRGB output, smoothed edges |

All hens share one geometry and one material per part, drawn as instances, so 30 hens cost as many draw
calls as one.

## Screens and input

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Playing | arrows or WASD walk, Space picks the ringed hen, P pauses, M sound | hold to walk, touch a hen in reach to pick | the yard fills the screen under a 64 px bar; hens are 20 to 35 CSS px long |
| Playing, top bar | | pause and sound buttons, 48 by 48 CSS px | "Level 3 · Picked 2/7" on the left with "0:42.1  Best 0:58.3" under it, buttons on the right |
| Paused | P or Space goes on, Tab reaches the button | tap goes on, button starts over | a small panel in the middle |
| Won or lost | Space goes on | tap goes on | a small panel under the bar, clear of most hens |
| Loading | | | a bar and "Loading the farm" |
| Loading failed | Space tries again | tap tries again | two centred lines |
| No WebGL 2 | | | two centred lines |

On level 1, until the first input, the yard shows two lines: "Pick every hen once" and how to play
by key (WASD or arrows, and space) and by touch (hold, and tap). A button does only its own job in every state: the sound button neither resumes nor goes
on, and the pause button does nothing once a round is over. A button pressed by finger or mouse gives up
keyboard focus at once, so that the next Space picks a hen and does not press the button again.

## Assets

Downloaded from Poly Haven, CC0, which needs no credit in the game. Sizes were read from its public
listing on 28 December 2026; nothing has been downloaded yet.

| File in `public/assets/` | Source | License | Size |
|---|---|---|---|
| `farm/sky.hdr` | [meadow_2](https://polyhaven.com/a/meadow_2), Sergej Majboroda, 1k | CC0-1.0 | 1.55 MB |
| `farm/grass_diff.jpg`, `farm/grass_nor.jpg` | [leafy_grass](https://polyhaven.com/a/leafy_grass), Charlotte Baglioni, 1k | CC0-1.0 | 1.20 and 1.47 MB |
| `farm/wood_diff.jpg`, `farm/wood_nor.jpg` | [weathered_brown_planks](https://polyhaven.com/a/weathered_brown_planks), Dimitrios Savva and Rico Cilliers, 1k | CC0-1.0 | 0.23 and 0.22 MB |
| `audio/pick.wav`, `audio/win.wav`, `audio/lose.wav` | `scripts/make-sounds.py` | original | under 40 KB each |

That is about 4.7 MB; with sounds and code it stays under the 6 MB of R18. Three files are over 1 MB
because the ground fills most of the screen and the sky lights it. Until T9, plain colours stand in.

## Workflow

The repo now has two engines. Each game uses one; the coin room keeps Phaser.

| Today | Change | Task |
|---|---|---|
| `CLAUDE.md` says the games are on Phaser and "Phaser 4, not 3" | name both games and engines; Phaser rules for `src/scenes/`, Three.js rules for `src/farm/` | T2 |
| `phaser` skill says to load it before touching `src/` | only before `src/scenes/` | T2 |
| no Three.js guidance | a `three` skill: check `node_modules/three` types and examples before memory, since its API changes every release; import extras from `three/addons/`; free geometries, materials and textures; colour spaces; share and instance; keep rules in logic; HUD in HTML | T2 |
| `implementer` always loads `phaser`; `code-reviewer` checks only Phaser types | load the skill that fits the files; check the types of the engine in use | T2 |
| `add-asset` knows Kenney and Freesound, and asks for `.ogg` plus `.mp3` | add Poly Haven, and allow a short `.wav` made here | T2 |
| `testing`, `playtest`, `asset-reviewer`, `/epic` speak of Phaser only | say what holds for both, and what to look at in 3D | T2 |
| ESLint keeps `phaser` and scenes out of `src/logic` | also `three` and `src/farm` | T1 |
| one page is built | two pages are built | T1 |
| browser tests need no graphics | Chrome is started so that WebGL 2 works without a graphics card | T1 |

Agents started by `/epic-run` use the skills and agents of the user's checkout, so what T2 changes does
not reach them until the epic is merged. That is why every Three.js task names the skill file to read
from its own branch.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Three.js 0.188.0, pinned exactly | the user chose natural 3D; it has real light, shadows and materials, and an MIT license | Phaser's World3D: retro by design; Babylon.js: as able, but larger; a game engine export: heavy on phones |
| Keep Phaser for the coin room | removing it would leave the Phaser skill, hook and checks without anything to check | drop Phaser: loses the 2D path this repo was set up for |
| Model hens and farmer in code | no free realistic ones were found; ours match each other and need no loader | CC0 hens from OpenGameArt: cartoon style, and a `.blend` file we cannot convert here; bought models: licenses, cost, and a new asset rule |
| The camera shows the whole yard and does not follow | the game is about watching every hen | a camera behind the farmer: hens leave the picture, and memory turns into luck |
| HUD in HTML | sharp text, real buttons, keyboard focus for free | text in 3D: blurry on phones |
| Pick by a press, with a ring showing which hen | a repeated pick ends the round, so it must be the player's own mistake | pick on contact: hens would walk into a loss |
| A touch picks the hen under the finger, not the ringed one | the player looks at a hen, not at a ring | the ringed hen: loses rounds when two hens stand close |
| Ignore picks for 0.6 s after one | a double press is a slip, not a memory error | lose at once: feels unfair |
| No physics engine | an open yard needs only distances, which unit tests can check | a physics library: more to download and to test |
| WAV made by a script | short, played by every browser, needs no encoder or download | `.ogg` plus `.mp3`: needs ffmpeg |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T3 |
| R2 | D1 | T6 |
| R3 | D1 | T3 (farmer), T6 (hens) |
| R4, R5, R7, R8, R9 | D2, D3 | T4 (rules), T5 (play) |
| R6 | D2 | T5, T8 |
| R10, R12 | D3 | T7 |
| R11 | D3 | T4, T5 (same level), T7 (next level) |
| R13 | D3, D4 | T10 |
| R14 | Screens and input | T1 |
| R15 | Screens and input | T5 (text), T10, T12 (buttons) |
| R16 | Look | T9 |
| R17 | D1 | T8 |
| R18, R19 | D5 | T9 |
| R20 | D5 | T1 |
| R21 | D7 | T10 |
| R22, R23 | D4 | T10, T11 (timer) |
| R24, R25 | D3 | T11 |
| R26 | D3 | T7 (level), T11 (bests), T12 (sound) |
| R27, R28 | D1 | T6 |
| R29 | D2 | T12 |
| R30 | D6 | T12 |
| R31 | D5 | T12 |
| R32 | Workflow | T1, T2 |
