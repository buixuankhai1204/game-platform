# Design: Snowball Before Noon

## Core loop

The snowball rolls down by itself; the player moves it left and right. Strips of light appear faintly on the snow where
sunbeams are about to fall, and a moment later they strike: whatever part of the ball lies in them is gone. Patches of old
snow give some back, but mostly lie where the next beam falls, so taking one is a dare. Towards noon the beams get wider,
slant and cross, come sooner after their sign, and the slope gets faster. It ends when less than a fifth of the ball is left.

The mechanic comes from [斬撃豆腐 (Zangeki Tofu)](https://apps.apple.com/jp/app/id6852195348). Taken: dodging announced
straight strikes with a body that loses exactly the part that was hit. Ours: the snowball, the wood, the morning, the sun and
its light, the drawing, the sounds, an endless slope counted in metres in place of a short way to an opponent, the patches of
old snow, and beams that grow with the climbing sun. Not taken: food, a kitchen, blades, a chef, a way that ends at somebody,
a percentage as the score, soup, and the sharing picture of the cut body.

## Scene flow

`src/games/before-noon/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/before-noon/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: roll, beams strike, patch rolled over
    Playing --> Over: too little snow left
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - Rolling and being hit (R1, R2, R3, R4, R7, R10, R11, R20)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant B as ball.ts
    participant M as beams.ts
    loop every frame
        P->>S: finger moved, or arrow key held
        S->>R: steer to a place, or to one side
        S->>R: step(elapsed, random)
        loop each thing that happens within the elapsed time, in order of time
            R->>R: ball goes towards its target at top speed at most, metres grow
            alt the breath is over
                R->>M: announce beams for the ball and its snow, the patch and the time of the morning
                M-->>R: beams, ways out and their time
            else a patch passes the line of the ball
                R->>B: in reach: give back up to 40 cells
            else the announcement is over
                R->>B: strike: take the cells that lie in a beam
                alt less than a fifth is left
                    R-->>S: over
                else enough left
                    R->>R: the next breath begins, every third one sends a patch
                end
            end
        end
        R-->>S: next round and what happened: announced, struck, lost, patch
    end
```

### D2 - Choosing beams (R5, R6, R8, R9)

1. The **way out** is a place on the slope for a whole ball. It lies at most 0.4 of the distance the ball can roll in the
   announcement away from the ball, and so far from the target of the first beam that a beam straight down over it is clear.
   There is always such a place: at least 264 units of the slope are in reach, and the target takes 234 away at most.
2. With a patch there is a second way out, for a ball on the patch: at most 280 units from it, and as far from the target.
3. The **first beam** goes through the middle of its target. The target is a cell of the ball that is still there, drawn
   at random; with a patch it is the place where the patch passes the line of the ball, except for every fourth patch, which
   may lie in a beam all the same. Angles are drawn until the beam keeps clear of every way out, at most 40 times; then it is a beam
   straight down the slope over the target, which always keeps clear.
4. **Further beams** are drawn at random places and angles and kept when they are clear of every way out, and more than two
   half widths or half a radian away from every other beam. One that finds no place in 40 draws is left out.
5. "Clear" means: the middle of a whole ball there is at least its radius, half the beam and 6 units away from the middle
   line of the beam.

A patch is sent at the start of a breath, from above the screen. It starts at y = -250, as tall phones show some of what is above 0, at a
place from x = 105 to 645, and passes the line of the ball 380 ms before the strike, so
that breath lasts as long as the patch needs: way / speed + 380 ms - announcement. In 380 ms the ball rolls 418 units. A
ball at the far edge of the patch's reach needs 90 + 280 = 370 to the way out.

### D3 - Start, pause, end and restart (R12, R14, R15, R16, R19, R21)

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
    P->>S: tap or Space
    S->>L: act: ready becomes playing
    opt P, pause mark, or tab hidden
        S->>L: pause: playing becomes paused
        Note over S,L: step changes nothing while paused
        P->>S: tap, Space or P
        S->>L: resume: the same round goes on
    end
    L-->>S: over
    S->>B: end sound, if there is Web Audio
    S->>B: write the best score, if storage lets it
    P->>S: tap or Space
    alt less than 500 ms after the end
        L-->>S: nothing changes
    else later
        L-->>S: ready, scene restarts
    end
```

## Logic and state

| Module in `src/logic/before-noon/` | Decides | Input and output |
|---|---|---|
| `morning.ts` | how hard it is now | played ms → the values of the table |
| `ball.ts` | which cells a whole ball has, which a beam takes, which a patch gives back, how much is left | cells, beams, place of the ball → cells |
| `beams.ts` | ways out and beams | place and snow of the ball, patch and its number, values of the table, random → beams and ways out |
| `round.ts` | phases, time, steering, metres, patches, the order of things | round, action or elapsed ms, random → next round and what happened |

```ts
interface Beam { x: number; angle: number; halfWidth: number }
interface Patch { x: number; y: number }
interface Announcement { beams: readonly Beam[]; waysOut: readonly number[]; totalMs: number; leftMs: number }
interface Round { phase: Phase; x: number; target: number; snow: readonly boolean[]; breathMs: number; announced: Announcement | null; patch: Patch | null; strikes: number; patches: number; playedMs: number; metres: number; overForMs: number }
```

The ball's middle lies on the line y = 960 and goes from x = 105 to x = 645: a slope 690 units wide, from 30 to 720, and a
ball with a radius of 75. Cells are 10 by 10 units in a field of 15 by 15, those whose middle is within the radius. A beam goes over
the whole screen; `x` is where its middle line crosses the line of the ball, `angle` is counted from straight down, in
radians. All beams of one announcement strike in the same moment. Beams stand still on the screen from the
sign to the strike; only snow, firs and patches stream past. Everything is drawn past 0 and 1334 as well, for tall phones. A patch is in reach when its middle is at most 90
units beside the middle of the ball at the moment it passes the line.

| Value | At the start | At noon, after 60 s | Later |
|---|---|---|---|
| announcement | 1700 ms | 800 ms | shrinks on to 600 ms at 120 s |
| breath between strike and sign, without a patch | 700 ms | 150 ms | the same |
| half width of a beam | 12 units | 36 units | the same |
| beams at once | 1 | 1 to 3, evenly drawn | the same |
| steepest slant, to both sides | 18 degrees | 60 degrees | the same |
| speed of the slope | 500 units a second | 800 | the same |

In between every value changes evenly with time; the most beams at once is 1 up to 20 s, 2 up to 40 s, then 3. The ball's
top speed is always 1100 units a second. 100 units are one metre. A patch comes with the third announcement and every third
one after it.

A simulation of 200 rounds each with these values: somebody who never moves lasts 18 s in the middle case, a newcomer who
decides after a second and misjudges by up to one and a half times the radius of the ball 41 s, a practised player who decides
after 550 ms and is up to 45 units off 115 s, and one who always takes the way out never ends. With noon after 90 s, as first
planned, these were 19, 54 and 162 s.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts, and the same finger steers on | name, one sentence that names both dragging and the arrow keys, how to start and pause, best score; below them a small still picture: a ball with a bite out of it beside a beam |
| Playing | left, right roll; P pauses | drag anywhere, the ball moves as far as the finger, so that the thumb need not cover it; pause mark at the top right | metres at the top, below them the sun on its arc and the snow left as a small bar; the slope fills the screen; the ball is 75 px wide |
| Paused | Space or P goes on | tap goes on, and the finger steers | slope dimmed; on a plate over it "Paused" and how to go on |
| Over | Space, half a second later | tap, half a second later | the slope goes still and turns into an even, pale background without beams; the metres, "Too little snow left", the best score and how to go on stand above the ball, which lies small at its line |

## Look and sound

All drawn in code with Phaser graphics: pale blue snow with soft tracks that stream past, dark firs seen from above along
both edges and their long shadows, the ball white with a blue shade, rough edges where snow is gone and small lumps that roll over it
so that it is seen to turn. An announced beam is a strip with a thin golden rim and a faint dapple that fills from the rim to
the middle as its time runs out, so the moment can be read from the shape alone; a striking beam is bright white-gold over
its whole width for 150 ms, and the snow it takes leaves as steam. Old snow is a small white heap with a
few needles on it, of the same snow as the ball. The sun climbs an arc at the top. Sounds: a soft rising shimmer for a sign, a warm short
hiss for a strike, a drip when snow is lost, a crunch for a patch, a falling tone and a trickle at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| The ball moves as far as the finger, wherever it is | the thumb does not cover the ball | the ball under the finger: hidden when it matters |
| A top speed for finger and key alike | the same way out is in reach for both | a ball that jumps to the finger: no dare in a patch |
| One announcement at a time | the promise of a way through can be proven | overlapping ones: no proof, unfair ends |
| The patch is judged at the moment it passes | one long step gives the same round as many short ones | a touch over some frames |
| The shape does not turn while the ball rolls | the player can plan with the holes | turning holes: luck |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1, R11 | D1 | T2 |
| R10 | D1 | T2, T4 |
| R2 | D1 | T3 |
| R4 | D1 | T1, T2 |
| R3, R7 | D1 | T1, T2, T4 |
| R5, R6, R8 | D2 | T1 |
| R9 | D2 | T1, T2 |
| R12 | D3 | T2, T4 |
| R14, R15, R16 | D3 | T2, T3 |
| R13 | Screens and input | T3, T4 |
| R17 | Screens and input | T2, T3, T4 |
| R18 | D1, D3 | T3 |
| R19 | D3 | T3 |
| R20 | D1 | T4 |
| R21 | D3 | T4 |
