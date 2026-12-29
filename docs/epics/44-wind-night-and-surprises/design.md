# Design: Wind, Night and Surprises

## Core loop

The loop of Same Hen Twice stays: walk, decide, pick, remember. What is new is the interruption. The player
has five hens in mind, a child steps up to the fence, an arm goes back, and there is a second to choose:
pick now, or watch who runs where. The scatter lasts about two seconds, and the player's picture of the yard
either survives it or does not. Later levels have more hens, so each scatter moves more of them. Evening and
night change the mood, not the rules. A round ends as before.

## Scene flow

No state and no arrow is added: surprises happen inside `Playing`. The coin room's diagram in
`docs/scenes.md` stays as it is:

```mermaid
stateDiagram-v2
    [*] --> Preload
    Preload --> Game: assets loaded
    Game --> Game: won, then tap or space
```

So does the one for Same Hen Twice, decided by `src/logic/hens/game.ts`:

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

### D1 - Plants and wind (R1, R2, R3, R4)

```mermaid
sequenceDiagram
    autonumber
    participant M as farm/main
    participant W as logic/hens/wind
    participant V as farm/view
    participant N as farm/nature
    Note over V,N: plants are placed once, while loading, from logic/hens/planting
    loop every frame that is not paused
        M->>M: add the step to the wind's time
        M->>W: wind time, seconds into a gust or none
        W-->>M: strength from 0 to 1
        M->>V: farmer, hens, surprise, wind, light
        V->>N: wind time, strength, seconds into a gust or none
        N->>N: lean trees and grass in the vertex shader, shadows too
    end
```

The wind always blows the same way, from the left as an upright phone shows it. Strength stays under 0.5 in
a breeze and reaches 1 in a gust. A plant leans by strength and sways round that lean by time and its own
place, so neighbours do not move as one, and a gust is seen to travel over the grass.

### D2 - Light by level (R5, R6, R7)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant D as logic/hens/daylight
    participant V as farm/view
    P->>M: next round, same level, or start from level 1
    M->>D: level
    D-->>M: day, evening or night, with strengths and colours
    M->>V: light
    V->>V: set the sun, the sky's share, the exposure and the lantern
    Note over V: no light is added or removed, only its strength and colour change
```

### D3 - A surprise (R8, R9, R10, R11, R12, R15, R19)

```mermaid
sequenceDiagram
    autonumber
    participant M as farm/main
    participant S as logic/hens/surprises
    participant F as logic/hens/flock
    participant V as farm/view
    participant A as farm/sound
    loop every step of a round, once the timer runs
        M->>S: surprises, hens, view side, step, random
        alt still waiting
            S-->>M: less time left
        else time is up
            S-->>M: a new kind with its place and way
        else going on
            S-->>M: further along, perhaps with a scare or a sound
        end
        opt a scare: where from, how far, which way
            M->>F: frighten the hens it reaches
            F-->>M: hens that run
        end
        opt a sound
            M->>A: stone, gust or bird
        end
        M->>V: the surprise as it stands
        V->>V: pose the child, stone, leaves or bird from its seconds
    end
```

| Kind | Seconds from its start | Frightens |
|---|---|---|
| stone | child walks up 0 to 1.2, winds up to 2.0, stone flies to 2.7, child gone by 4.2 | at 2.7, hens within 3 metres of where it lands, away from there |
| gust | wind rises 0 to 1.0, blows to 2.5, calms down by 3.5 | at 1.0, every hen, with the wind |
| bird | crosses in a straight line at 5 metres per second and 2.2 metres high, over a hen chosen at random, from and to 3 metres outside the fence | all the time, hens within 2 metres of the point below it, away from there |

The child stands half a metre behind the fence that is far away on the screen when the surprise starts, in a
gap between the trees. Turning the phone in the middle of a throw leaves the child where they are. A hen that
already runs is not frightened again.

### D4 - Frightened hens (R10, R13, R14, R15, R16)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant F as logic/hens/flock
    M->>F: scare
    F->>F: each hen in reach gets 1 to 2 s of fright and a way out, up to 40 degrees off
    loop every step while she is frightened
        F->>F: every 0.4 s turn by up to 40 degrees
        alt the way is free
            F->>F: run at 2.6 m/s
        else fence, farmer or a hen closer than 0.7 m is in the way
            F->>F: take the nearest free way, or stand still for this step
        end
    end
    F->>F: stand for a moment, then wander as before
    P->>M: Space or tap on a running hen
    M->>M: the same pick rules as always
```

This was tried in a throwaway copy of `flock.ts` before the numbers were written down: 6, 15 and 30 hens, each
kind of surprise every 11 seconds, a farmer walking about, 20 simulated minutes for each pair. The worst of all,
30 hens in gusts, had two hens 0.47 metres apart once. No two stayed under 0.7 metres for more than 0.37
seconds, every stone made at least one hen run, and every hen still pecked at least every 11.8 seconds. In
today's calm yard the closest two of 30 hens come is 0.55 metres.

### D5 - Pause, end of a round and restart (R17, R18)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant S as logic/hens/surprises
    alt paused or tab hidden
        P->>M: P, pause button, or the tab is hidden
        M->>M: no step for hens, timer, wind or surprise
        P->>M: P, Space or tap
        M->>M: go on from the same moment
    else won or lost during a surprise
        M->>S: step, round over
        S-->>M: it plays to its end, no scare, no sound, no new one
    end
    opt next round, same level, or start from level 1
        P->>M: Space, tap or button
        M->>S: start for this level
        S-->>M: nothing going on, a new wait
    end
```

### D6 - Loading, failing and slow devices (R19, R20, R21, R22)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant V as farm/view
    participant A as farm/sound
    M->>A: load six sounds
    M->>V: load sky, grass and wood, as before
    alt a picture is missing
        V-->>M: failed
        M->>P: "Could not load the farm", tap or Space tries again
    else pictures are there
        V->>V: build plants, child, stone, leaves and bird, no file needed
        V->>V: draw all of them once in both pictures, so every shader is ready
        V-->>M: ready, even if a sound is missing
        M->>P: the round
    end
    opt under 30 frames per second for 2 s
        M->>V: lighter picture
        V->>V: fewer leaves and tufts, soft spots for cast shadows, wind goes on
    end
```

Without WebGL 2 nothing changes: the page says so, as today.

## Logic and state

| Module in `src/logic/hens/` | Decides | Input and output |
|---|---|---|
| `surprises.ts` (new) | when a surprise comes, which, where, how far along it is, whom it frightens | surprises, hens, view side, playing or over, step, random → surprises, scares, sound or none |
| `flock.ts` | who runs from a scare, and how | flock, scare, random → flock; `stepFlock` moves frightened hens first |
| `wind.ts` (new) | how strong the wind is | wind time, seconds into a gust or none → 0 to 1 |
| `daylight.ts` (new) | day, evening or night, and its strengths and colours | level → light |
| `planting.ts` (new) | where trees, bushes and tufts stand, and how big they are | nothing → lists of plants |
| `framing.ts` | how far back the camera stands | as today, with the step back of R3 |
| `rules.ts` | the numbers of frightened hens | constants |

A scare is `{ from, within, way? }`: a place, a reach in metres, and a direction when all run the same way.
`flock.ts` knows no kinds of surprise. The `Surprise` type names all three kinds from T1b on, so that later
tasks do not change it.

`main.ts` owns the surprises and the wind's time, as it owns the flock and the timer. The view keeps no clock.
All random numbers come in as a function.

| File in `src/farm/` | Does |
|---|---|
| `surprises.ts` (new) | shows the surprise that is going on, one part file for each kind |
| `stone.ts`, `child-model.ts`, `gust.ts`, `bird.ts` (new) | the child and the stone, the leaves, the bird |
| `nature.ts` (new) | puts trees and grass in the scene, hands them wind and picture |
| `sway.ts` (new) | the vertex shader change that leans a plant, for its look and its shadow |
| `trees.ts`, `grass.ts` (new) | geometry and colours; bushes belong to `trees.ts`; `grass.ts` also draws its blades behind rings and hens and takes the ground's shadow |
| `scenery.ts` | sun, sky, haze, depth of shadow and the ground's tint follow the light; the shadow camera reaches the trees |
| `farmer-model.ts` | the lantern and its point light |

`document.body.dataset.state` gains `surprise` (kind, seconds, and where the child, stone or bird is, also on
the screen), `sky`, `lantern`, `wind` (time and strength), and `running`, the ids of frightened hens. The
address option `?surprise=none` turns surprises off and is what the browser tests' `open` helper uses, so that
the tests of today keep their quiet yard. `?surprise=stone`, `gust` or `bird` makes that kind, and only it,
come 1 second after the timer starts and again 2 seconds after each one ends, on every level. Anything else is
ignored. `logic/hens/surprises.ts` reads the option.

What the parts agree on, built by T1b (the last two by T7a) so that later tasks need not change each other's files:

- `main.ts` starts the surprises with the level, the address option and random numbers, for the first round and
  for every new one: next level, same level, start from level 1. Nothing of the round before is left.
- Each step is told whether the timer runs. Until it does, no waiting time passes.
- One step of the surprises returns the surprises, the scares and the sound to play, if any. It is told whether
  the round is over. `main.ts` steps it whenever the game is not paused, before it skips the hens of a finished
  round.
- The place of the child, stone, gust or bird is given by one function of `surprises.ts`, for any
  kind. For the stone that is its whole path: from the child's hand in a low arc to the ground, below the top
  bar in the four windows. The view draws it there and the state reports it from there.
- `farm/surprises.ts` hands each part file the surprise and the picture, full or lighter, and offers `warm`,
  which shows every part once so that its shaders are built while loading.
- A gust reaches a plant later the further downwind it stands. `sway.ts` does this from the seconds into the
  gust and the plant's place, for trees and grass alike.
- Each vertex of a plant says how much it leans and how much it flutters, so a trunk can stand while leaves
  tremble.

## Look

| Part | How |
|---|---|
| Trees | about ten orchard trees of 2.4 to 3.2 metres, 1.2 to 2.5 metres outside the fence; a bent trunk and a crown of small leaf clusters in several greens, so that light falls through and shadows are dappled |
| Bushes | a few, at most 0.7 metres, on the near sides, where a tree would hide the yard |
| Grass | long tufts of 0.2 to 0.45 metres outside the fence, shorter only at its very foot, more than half of them within 1 metre of it and none beyond 3.5; the lighter picture keeps the half nearest the fence. Inside, about 120 wide tufts under 0.12 metres, a greener green than the lawn, only within 1 metre of the fence, clear of the bare earth. No tuft stands in a bush |
| Bend | the strongest gust moves the top of a tree by 0.27 of its height and of a bush by 0.3; more would let a tree cover the yard (R2). The breeze moves them about a third as far |
| Evening | low golden sun, cool light in the shadows, so that hens stand out from the ground; the sun keeps its direction, so shadows stay where they are |
| Night | blue moonlight from the same direction, a dim blue sky, and the farmer's lantern: warm, about 3 metres of reach, no shadows of its own |
| Child | same style as the farmer, 1.2 metres tall, cap, striped shirt, shorts; no resemblance to anyone |
| Stone | thumb-sized in life, drawn 0.12 metres wide so that it can be seen, and in flight never smaller than a few pixels; dust where it lands, then it shrinks away |
| Leaves | about 40, blown across the yard in a gust, above the hens' heads |
| Bird | dark brown bird of prey seen from above, 1.4 metres of wings, glides and beats now and then |

Rings, panels and buttons look as they do today. The rings are not affected by light, so they stay bright at
night.

## Screens and input

No new screen, key, button or text.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Playing | as today; surprises need no input | as today | trees above the yard and at its upper corners; the child, about 23 px tall, stands clear of the top bar |
| Won or lost | Space goes on | tap goes on | the panel lies over the treetops |
| Paused | P or Space goes on | tap goes on | as today |

On a phone held sideways only about 40 px lie between the top bar and the far fence, so treetops there pass
behind the bar. The child still shows from hat to feet.

## Assets

No download. Models are built in code; sounds come from `scripts/make-sounds.py`, as today's do.

| File in `public/assets/` | Source | License | Size |
|---|---|---|---|
| `audio/stone.wav`: a thud and startled clucks | `scripts/make-sounds.py` | original | under 40 KB |
| `audio/gust.wav`: wind that swells and fades | `scripts/make-sounds.py` | original | under 40 KB |
| `audio/bird.wav`: a shrill cry | `scripts/make-sounds.py` | original | under 40 KB |

The game loads about 4.8 MB of assets today, so 120 KB more stays under the 6 MB of R22 together with the code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Light goes by level | every player sees night by level 3; one look per round; easy to test | by the clock: many players would never see it; during a round: hens get harder to see halfway |
| Trees shade part of the yard by day | dappled shade that moves makes the wind visible; R6 sets the limit | trees only where no shadow falls inside: an empty left side |
| Night keeps every hen readable | the game is watching all hens | only the lantern's circle lit: a new and much harder game; it could become a mode later |
| Surprises can be seen coming | a loss should be the player's own mistake | no warning: more shock, and wrong picks that feel unfair |
| Hens run at 2.6 metres per second | clearly faster than the sprinter's 1.8, and still slower than the farmer | faster than the farmer: a picked hen could not be followed |
| Running hens keep 0.7 metres apart | two hens that overlap cannot be told apart afterwards | let them pass through each other: simpler, and unfair |
| A third surprise is a bird, not a dog or a fox | it crosses the yard itself, and needs no running four-legged model | a dog behind the fence: only the hens along one side would react |
| Trees and grass in code | free tree models are tens of megabytes and the game may load six | Poly Haven trees: too large; flat pictures of trees: wrong from above |
| Sway in the vertex shader | thousands of blades cost nothing on the processor | moving each blade in code: too slow on phones |
| The sun keeps its direction in the evening and at night | shadows, their camera and the sky photo stay matched | a lower sun: shadows twice as long hide hens |
| The camera steps back on large windows only | there the yard fills the picture and trees would be cut off; phones have no room to give | everywhere: hens on a phone would be under 20 CSS px |
| Wind makes a sound only in a gust | the sound player plays one sound at a time, and that is enough | a wind loop under everything: a second player to build and mute |
| Numbers of wind, light and plants live in their own modules | nobody else needs them, and tasks can run side by side | all in `rules.ts`: every task would change the same file |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T2 (places), T9 |
| R2 | D1 | T2 (places and sizes), T9, T10 |
| R3 | D1 | T2 |
| R4 | D1 | T2 (strength), T7a, T7b, T9, T10 |
| R5 | D2 | T2 (rule), T5 |
| R6 | D2 | T12 |
| R7 | D2 | T5 (plain), T12 |
| R8 | D3 | T4, T8 (three kinds) |
| R9 | D3 | T1b (stone), T6 (child) |
| R10 | D3, D4 | T1a (reach), T1b |
| R11 | D3 | T8, T11 |
| R12 | D3 | T8, T11 |
| R13 | D4 | T1a |
| R14 | D4 | T1a (stone), T8 (gust and bird) |
| R15 | D3, D4 | T1a, T1b, T8 |
| R16 | D4 | T1b |
| R17 | D5 | T4 (surprise), T7b (wind) |
| R18 | D5 | T4 |
| R19 | D3, D6 | T3 (files), T1b and T8 (when), T7b (played) |
| R20 | D6 | T9, T10 |
| R21 | D6 | T1b (`warm`), T7b, T11 |
| R22 | D6 | T3 |
| R23 | D6 | the final check of the epic; T9 and T10 report what they measure |
