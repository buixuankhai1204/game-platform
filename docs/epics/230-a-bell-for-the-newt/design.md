# Design: A Bell for the Newt

## Core loop

The player holds a thumb on the screen and the bell goes down. It always wants to tip over to the side it leans to, and the
deeper it is the more; the thumb moves the press to the raised side and levels it. Every lean lets air out. Leaning is also the
only way to move sideways, and bubbles that give air back rise a little to the side: so the player leans on purpose, briefly, and
comes level again. Currents push from one side after a sign. When a lean gets out of hand, letting go rights the bell but
costs depth and more air than levelling a small lean does. It ends when the air is gone; the greatest depth counts.

The mechanic comes from [洗面器チャレンジ](https://playshelfgames.com/en/g/sink-the-washbasin/). Taken: pressing something buoyant
down while keeping it level, so that its air stays in. Ours: the newt, the glass bell, the garden pond at night and its lamplight, the
drawing, the sounds, bubbles caught under the rim, the glide that reaches them, announced currents, letting go as a
rescue, and the newt that swims home at the end. Not taken: a bath, a basin, a hand, the bathroom, its way of showing
depth, its words, and the bell shooting up as the end.

## Scene flow

`src/games/newt-bell/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/newt-bell/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space, which press at once
    Playing --> Playing: press, tip, let go, bubble, current
    Playing --> Over: no air left
    Playing --> Paused: P, pause mark, tab hidden, focus lost
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - Pressing, leaning and letting go (R1, R2, R3, R4, R5, R6, R7, R8, R13, R14, R15, R22, R24)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant B as bell.ts
    participant W as water.ts
    P->>S: finger down, moved or lifted, or Space and arrows
    S->>R: pressed by thumb at a place, pressed by keys with a side, or let go
    opt let go while playing, pressed until now
        R->>B: letGo(bell)
        B-->>R: bell, without a gulp of air if deeper than 1 m
        R-->>S: gulp, if one went out
    end
    loop every frame
        S->>R: step(elapsed, random)
        loop each whole 1/120 second that is due, 100 ms at most
            R->>B: move the bell: press, sink or rise, tip, glide, air
            B-->>R: next bell
            R->>W: move bubbles and the current, send new ones
            W-->>R: next water, air from a caught bubble
            alt no air left
                R-->>S: over
            end
        end
        R-->>S: next round and what happened: leak, caught, sign, over
    end
```

One step of `dt` = 1/120 s, in this order. A lean or press to the right is positive.

1. **Press.** It goes from -1, the left end, to 1, the right end, and moves towards its wanted place by at most 8 a second. By
   thumb the wanted place is the way of the finger divided by 160 units (80 px on the phone); past an end the middle moves
   along, so that turning back counts at once. By keys it is `-0.5 * tip * lean / 36`, which takes away half of what
   the lean adds to itself, plus 0.8 to the side of the arrow, kept within the ends. Let go, it is 0.
2. **Depth.** The speed nears its aim, the sink speed down or the rise speed up, with a time constant of 0.25 s
   (`speed += (aim - speed) * (1 - exp(-dt / 0.25))`). At the surface the bell stops.
3. **Spill.** Each metre risen costs 0.05 of a full bell.
4. **Lean.** Pressed: `lean += (tip * lean + 36 * press + push) * dt`, in degrees. Let go: `lean *= exp(-2 * dt)`, and no
   current leans it. It is kept within 60 degrees to each side.
5. **Glide.** `x += 16 * lean * dt`, in units, from 160 to 590.
6. **Leak.** `air -= leak * (|lean| - 1) * dt` when the lean is over 1 degree, also while the bell rises let go, but not while
   it floats let go at depth 0.

There is no swing in this: the press sets how fast the lean changes, so a steady hand is enough and nothing has to be caught
on the beat. R7 holds because at 12 degrees and the height of the strongest push down to 400 m a thumb at the end of the rail
rights the bell by 36 - 9.6 - 22 = 4.4 degrees a second, and an arrow by 28.8 - 4.8 - 22 = 2.0.

**The gulp** is no part of a step. `letGo(bell)` in `bell.ts` takes 0.08 of the air if the bell is deeper than 1 m, and nothing
else. `round.ts` calls it once when a pressed bell is let go, only while playing, so neither a pause nor going from one hold to
another costs it. If it takes the last air, the next step ends the round.

The steps due are counted as `floor((spareMs + elapsedMs) * 120 / 1000 + 0.000001)`, so that rounding never loses one; what is
left over, never below 0, waits in `spareMs`.

**What letting go costs.** Half a second let go from level costs 0.12 of the air at 50 m and 0.17 at 250 m, with the rise that
goes on after pressing again. It is a rescue for large leans. In calm water it is the cheaper way out from about 40
degrees at 50 m and 30 at 250 m; at 250 m from 40 degrees it costs 0.37 of the air, where pressing costs more than a full bell.
In a current at its height it pays from about 30 degrees at 50 m and 15 at 250 m. As a way to play it is too dear, see the table of players.

### D2 - Bubbles and currents (R9, R10, R11, R12)

```mermaid
sequenceDiagram
    autonumber
    participant R as round.ts
    participant W as water.ts
    participant S as PlayScene
    R->>W: bell, greatest depth, random
    alt the depth for the next bubble is reached
        W->>W: a place 150 to 240 units beside the bell, next depth drawn
    end
    alt the depth for the next current is reached and none runs
        W->>W: a side drawn, sign for 1.5 s, next depth drawn
        W-->>S: sign, from the left or the right
        W->>W: push for 2 s: 0.4 s growing, 0.4 s fading
    end
    alt a bubble passes the line of the rim from below
        alt its middle is at most 110 units beside the middle of the bell
            W-->>R: air + 0.2, at most 1
        else
            W->>W: it rises on, and bursts at the surface or leaves the screen
        end
    end
```

- A bubble starts 860 units under the rim, which is the lower edge of a 375x667 screen, and rises 1.2 m a second through the
  water; the bell comes towards it, so it is in sight for 2 seconds or more. Taller screens show that place: there the bubble
  swells out of its weed in the first 0.3 s. It is gone when it is 700 units above the
  rim, or bursts when it comes to the surface. A bell that floats at the surface catches one that comes up under it.
- Its side is drawn at random. If its place would be left of x = 90 or right of x = 660, the other side is taken, and one of
  the two always fits.
- **Why it is always within reach:** the bell has to glide 130 units at most and has 2 seconds: about 4 degrees on average. With a
  lean of up to 6 degrees and no delay a simulated player missed none in 200 draws at each depth, by thumb or by keys. By thumb it
  gained at least 0.12 of the air at 100 m, 0.09 at 250 m and 0.05 at 400 m, with a current from either side that was at any
  moment of its way. Keys, which are less fine, always gained down to 250 m, and in calm water at 400 m; in a current there the worst draw
  lost 0.09.
- The side of a current is drawn at random. It leans the bell away from where it comes from, so the answer is always to press
  on the side it comes from.
- The first bubble comes at 12 m, the first current at 24 m, so each shows itself alone. Further ones come after the gap in
  the table times a random 0.8 to 1.2. A current that is due while one runs waits for its end.
- The bell starts with a lean of 3 degrees to a side drawn at random, so that doing nothing is no way to play.

### D3 - Start, pause, end and restart (R16, R17, R18, R19, R20, R21, R23, R25, R26)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant L as round.ts
    participant B as Browser
    S->>B: read the best score
    alt storage refuses
        B-->>S: error, so best is 0 and lives in memory
    end
    Note over P,S: S passes on one act per frame and ignores key repeats of Space and P
    P->>S: tap or Space, and keeps holding
    S->>L: act: ready becomes playing, pressed
    opt P, pause mark, tab hidden or focus lost
        S->>L: pause: playing becomes paused, the finger is forgotten
        Note over S,L: step changes nothing while paused
        P->>S: tap, Space or P
        S->>L: resume: the same round goes on, pressed if the finger that resumes it, or Space, holds
    end
    L-->>S: over
    S->>B: end sound, if there is Web Audio
    S->>B: write the best score, if storage lets it
    P->>S: tap or Space
    alt less than 500 ms after the end
        L-->>S: nothing changes
    else later
        L-->>S: ready, scene restarts, nothing is pressed
    end
```

When the window is resized during a touch, the place of the finger at that moment counts as the place the press has.

## Logic and state

| Module in `src/logic/newt-bell/` | Decides | Input and output |
|---|---|---|
| `pond.ts` | how the water is at a depth | depth → the values of the table |
| `bell.ts` | one step of the bell; the gulp of letting go | bell, what presses, push, seconds → next bell; `letGo`: bell → bell |
| `water.ts` | bubbles and currents | water, bell, greatest depth, seconds, random → next water, air caught, push |
| `round.ts` | phases, whole steps, score, the order of things | round, action or elapsed ms, random → next round and what happened |

```ts
type Hold = { by: 'thumb'; place: number } | { by: 'keys'; side: -1 | 0 | 1 } | null
interface Bell { depth: number; speed: number; lean: number; press: number; x: number; air: number }
interface Bubble { x: number; below: number }
interface Current { from: 'left' | 'right'; ms: number }
interface Water { bubbles: readonly Bubble[]; current: Current | null; nextBubbleAt: number; nextCurrentAt: number }
interface Round { phase: Phase; bell: Bell; water: Water; hold: Hold; greatest: number; spareMs: number; overForMs: number }
```

`below` is how far the bubble is under the line of the rim. The rim stays on the line y = 470 of the screen and the pond moves
past it. The bell starts at x = 375, the middle of the pond. It is 260 units wide at the rim and 230 high. The pond is 690 units wide, from x = 30 to 720.

| Value | At the surface | At 250 m | Deeper |
|---|---|---|---|
| sink speed | 3 m/s | 2.2 m/s | the same |
| rise speed when let go | 3 m/s | 6 m/s | the same |
| `tip`, how much a lean adds to itself | 0.3 a second | 0.8 a second | the same |
| `push` of a current at its height | 10 degrees/s | 22 degrees/s | the same down to 400 m, then 5 more for each 100 m |
| `leak` for each degree over 1 | 0.005 a second | 0.012 a second | grows on by the same step |
| gap between bubbles | 15 m | 25 m | 0.3 m more for each further metre |
| gap between currents | 24 m | 10 m | the same |

In between every value changes evenly with depth. A full bell has air 1. The score is the greatest depth in whole metres,
rounded down.

**Simulated players**, 30 rounds each with the steps above; `push` is what the current does at that moment.

- A player decides at the start and then every so many seconds, and keeps to it in between. It sees lean, place and push as they
  were before its delay. To the lean it adds its change a second, taken over the 0.1 s before that, times "ahead", and an error
  drawn evenly from minus to plus the number in the table.
- The lean it wants is 8 degrees towards the nearest bubble that is still under the rim, if it goes for bubbles and that one is more
  than 80 units aside; otherwise 0.
- It presses at `-gain * (lean - wanted) - counter * push / 36`, kept within -1 and 1. By thumb that is the place. By keys it
  adds this number to a sum at each decision; above 0.4 it holds right until the next one and takes 0.8 off the sum, below -0.4 left
  and adds 0.8, else no arrow; the sum is kept within -1 and 1.
- Those who do not steer press in the middle, or Space alone. They let go while the lean they see is over a limit, or in turns.

| Player | Decides every | Delay | Ahead | Error | Gain | Counter | Bubbles | By thumb, median | By keys, median |
|---|---|---|---|---|---|---|---|---|---|
| newcomer | 0.35 s | 0.35 s | 0 | 8 | 0.06 | 0 | no | 30 s, 85 m | 30 s, 86 m |
| casual | 0.25 s | 0.28 s | 0.15 | 4 | 0.06 | 0 | yes | 75 s, 200 m | 72 s, 193 m |
| practised | 0.12 s | 0.2 s | 0.15 | 2 | 0.07 | 0.6 | yes | 128 s, 319 m | 125 s, 311 m |
| flawless | every step | 0.05 s | 0 | 0 | 0.12 | 1 | yes | 324 s, 750 m | 184 s, 441 m |
| holds, never lets go | | | | | 0 | 0 | no | 10 s, 27 m | 13 s, 38 m |
| lets go above 8 degrees until under 1.5 | 0.1 s | 0.15 s | 0 | 2 | 0 | 0 | no | 21 s, 39 m | 26 s, 55 m |
| lets go above 20 degrees until under 1.5 | 0.1 s | 0.15 s | 0 | 2 | 0 | 0 | no | 16 s, 32 m | 23 s, 58 m |
| presses 3 s, lets go 0.4 s, in turns | 0.05 s | | | | 0 | 0 | no | 15 s, 33 m | 19 s, 43 m |

More than 35 limits and rhythms were tried; the best without steering came to 43 m by thumb and 59 m by keys.

`tests/unit/newt-bell/players.test.ts` plays 30 rounds of each, three of the flawless one, each row and input in a test of its
own, so that each stays within a second on a busy machine too. It holds the medians to these limits, by thumb and by keys: a
newcomer lasts 20 to 60 s; a practised player 90 to 220 s; keys reach at least 0.8 of the thumb's depth at the first three skills
(measured in 20 other sets of 30 rounds: 0.85 to 1.01); those who do not steer reach at most 0.85 of the newcomer's depth with
the same input (measured: 0.28 to 0.80); and no flawless round lasts ten minutes.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel. Scale is `EXPAND`, as in the starter.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts and presses | tap starts, and the same finger presses | name at the top; below it the bell at the surface with the newt; under the bell a sentence for touch and one for keys, how to start and to pause, best score |
| Playing | Space held presses, left and right tip the bell; P pauses | hold anywhere, drag up to 80 px to either side; the thumb need not cover the bell; pause mark at the top right | metres at the top, the air bar below them, the bell 130 px wide with its rim at 235 px, the pond fills the rest |
| Paused | Space or P goes on | tap goes on, and the finger presses | pond dimmed to every edge; on a plate "Paused" and how to go on |
| Over | Space, half a second later | tap, half a second later | the bell sinks out of sight within half a second, the newt swims where it was; metres at the top, below the newt "No air left", the best score and how to go on |

A long hold opens no menu and selects nothing on the page. The two sentences on the ready screen: "Hold to
press the bell down, and drag to its raised side to keep it level." and "Keys: hold Space, and tip it with left and right."

## Look and sound

All drawn in code with Phaser graphics, in flat greens: a pond at night, lighter at the top where a garden lamp stands at its
edge, darker with depth. A small lamp hangs in the bell, and its light lies as two or three flat, round steps of lighter green
around it. Banks of round stones and roots stand at both sides, and weeds reach in from them; a bubble comes off the tip of one.
At the surface there are a low garden, grass and the lamp. Banks and garden go on to every edge of a wide screen.

- **Bell:** pale glass outline, brass rim, and a brass rail over the top. A dark stone on the rail is the press: it lies on
  the rail while the player presses, and hangs above it as an outline when let go.
- **Air:** the water line stands in the bell, and is flat however the bell leans. The bar at the top says the same.
- **Newt:** orange-brown with a crest and a long tail, sits on a ring in the top of the bell and holds on when it leans.
- **Leak:** small bubbles leave at the raised side of the rim, more and bigger the more is lost.
- **Gulp:** one big burst of bubbles from under the whole rim, both sides at once, at the moment of letting go; it rises and is gone in
  0.6 s. A leak is a thin row from one side.
- **Bubble to catch:** as big as the newt's head, with a thick pale ring and a glint; leaked ones are small dots.
- **Current:** during the sign three arrow heads at the bank it comes from fill one after the other, so the moment can be
  read from the shape alone. While it pushes, the arrow heads and bits of leaf run across the pond the way it goes.
- **Less motion:** weeds stand still. Nothing ever shakes or flashes.

Sounds: soft ticks for a leak, closer together when more is lost; a deep blub for the gulp; a round plop for a caught bubble; a low swell for the sign; a
falling gurgle at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| The press sets how fast the lean changes, without any swing | calm, easy to learn, the same at every frame rate | a real float with weight and swing: twitchy, and hard to keep stable |
| Whole steps of 1/120 s, 100 ms a frame at most | the same round everywhere; a stall costs the player nothing | one step a frame: another game at 30 and at 144 frames |
| Every lean over 1 degree leaks | the brief says so, and it makes each bubble worth a short lean | a safe range: in the simulation good players then lost no air for over a minute and bubbles were useless |
| The place of the finger counts from where it went down | the thumb does not cover the bell | pressing on the bell itself: hidden when it matters |
| With no arrow held the press takes away half of the tipping | keys come as deep as a thumb | no help: up to a sixth less deep; taking all of it away: Space alone goes too far without steering |
| Letting go rights the bell and costs depth, a gulp and a spill of air | a slipped thumb is no end, and pumping is no way to play | the round ends; or no gulp: by keys, letting go now and then in place of steering then beat the newcomer |
| Below 400 m currents outgrow the press | even a flawless round ends | growing leaks alone: a flawless player went on for over a quarter of an hour |
| Leaning moves the bell sideways | catching a bubble becomes a choice with a price | a bell that stays in the middle: bubbles would be luck |
| The newt swims home at the end and the bell sinks | nobody drowns, and it is another end than the source's | the bell shoots up |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T1, T2, T3 |
| R2 | D1 | T1, T2 |
| R3 | D1 | T1, T3 |
| R4, R7 | D1 | T1 |
| R5 | D1 | T1, T2, T4 |
| R6 | D1 | T1, T2, T4 |
| R8 | D1 | T1, T2 |
| R9 | D2 | T1, T2, T4 |
| R10, R12 | D2 | T1 |
| R11 | D2 | T1, T2, T4 |
| R13, R15 | D1 | T2 |
| R14 | D1 | T2, T4 |
| R16 | D3 | T2, T3, T4 |
| R17 | D3, Screens and input | T3, T4 |
| R18, R19, R20 | D3 | T2, T3 |
| R21 | D3, Screens and input | T2, T3, T4 |
| R22 | D1 | T3 |
| R23 | D3 | T3 |
| R24 | D1 | T4 |
| R25, R26 | D3 | T4 |
