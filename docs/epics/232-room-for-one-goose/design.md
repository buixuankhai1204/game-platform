# Design: Room for One Goose

## Core loop

A long line of geese passes our goose. Holding makes our goose faster, letting go makes it slower, so the player brings it
level with a gap and keeps it there: then it turns in by itself. All the while a cloud bank comes nearer in its own strip of
sky, and tired geese fall back, so that a gap closes behind them and one opens ahead of them. Every flock joined counts one and
the next one comes at once: faster, with smaller gaps, and with wind that changes how fast the goose gains speed. It ends with a
bump or at the cloud.

The mechanic comes from [初見殺し合流](https://playshelfgames.com/en/g/game42gouryu/). Taken: matching speed and place to join
a moving line before the own way runs out. Ours: geese over autumn fields, seen from above by day; the drawing, the words and
the sounds; tired geese that move the gaps; headwind and tailwind; a drifting cloud bank in place of a lane that is built so; an
endless row of flocks made by rule. Not taken: a road, cars, night, lamps, a speedometer, a crash, a list of 20 places and the
way back to the place before the last one.

## What counts

Everything is measured along the flight. The camera flies with the flock, so the line stands still on the screen, a smaller y
is further ahead, and **flying at the flock's speed looks like standing still**.

| Word | Exactly |
|---|---|
| touch | the middle of our goose is less than 70 units from the middle of a goose in the line |
| room | our goose is between two geese of the line, at least 85 units from the middle of each, 15 more than a touch, and the two are at least 205 units apart, but for a rounding error. Width alone decides, whatever the flock and also while a goose falls back |
| speed fits | at most 60 units a second faster or slower than the flock |
| turning in | while there is room **and** the speed fits, our goose moves towards the line; the first 40 in 100 of the way take 500 ms |
| leaning back | when one of the two is lost in those 500 ms, it moves back as fast as it came; nothing else happens |
| point of no return | 40 in 100 of the way: its wing reaches the line. From here on the way in goes on by itself for 400 ms, whatever the speed, nobody in the line falls back, and the cloud can do nothing any more. The button still steers |
| joined | the end of those 400 ms without a touch |
| bump | a touch within those 400 ms. Before the point nobody can be touched, however close our goose passes |
| the sky ends | the edge of the cloud reaches the beak, 35 units ahead of the middle, before the point. In the tick in which both happen the point counts, not the cloud |

Why these numbers: to cross all speeds that fit takes 490 ms at most, with the slowest gain or loss of speed (245), less than the
500 ms up to the point: who only holds, or only lets go, always flies past a gap and is never drawn in by chance. And at
the point the gap is always at least 205 units wide. From every place and speed it can have there, in every wind,
one of the two, holding or letting go for the whole 400 ms, brings it in without a touch; the script tried 425 states in each
wind. The wrong one bumps from near the end of a gap, and with much wind late in a round from its middle too: 400 ms move the
goose up to 37 units, and 32 are to spare at 205.

## Scene flow

`src/games/one-goose/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/one-goose/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: flock joined, next flock comes
    Playing --> Over: bump, or the open sky ends
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - Joining a flock (R1, R2, R3, R4, R5, R6, R7, R8, R10, R12, R21)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant F as flight.ts
    participant K as flock.ts
    loop every frame
        P->>S: finger or Space goes down or up
        S->>R: hold or let go
        S->>R: step(elapsed, random)
        loop each tick of 1/120 second in the elapsed time, the rest is kept for the next frame
            alt a flock is passing
                R->>F: tick(flight, flock, held)
                F->>F: speed by button and wind, then the place, then tired geese, then the cloud
                alt past the point of no return
                    F-->>R: bumped at a touch, joined at the end of the way
                else before it
                    F->>F: room and speed fit: further in, otherwise back out
                    F-->>R: the sky has ended when the cloud is at the beak and the point is not reached
                end
                alt joined
                    R->>K: next flock for the new count, random
                    R->>R: count one more, 1200 ms until it is there
                else bumped or the sky has ended
                    R-->>S: over, and why
                end
            else between two flocks
                R->>R: the time runs, then the next flight begins
            end
        end
        R-->>S: next round and what happened: came, tired, turning, joined, bumped, sky ended
    end
```

Between two flocks nothing can go wrong. The view shows the 1200 ms like this:

| Time | Flocks | Cloud | Our goose |
|---|---|---|---|
| 0 to 400 ms | the old one stays, the geese beside ours nod | the old one stands where it was | flies in the line |
| 400 to 800 ms | the old one turns off to the right and fades out | the old one fades out where it stands | leaves the line towards its own sky |
| 600 to 1200 ms | the next one comes in from the right and fades in, its gaps in their places | the next one fades in with its edge at y = 60, where it starts | glides to its next start place |

From 400 to 1200 ms our goose follows one smooth curve that reaches the start place with the speed the flight begins with, 60 to
360 units a second slower than the flock, so that it is already falling back when the button counts again and nothing jerks. The
fields change evenly from the old flock's speed to the next one's in the same time. The first flock and cloud of a round are there
from the first moment, and our goose begins at its start place, 60 units a second slower.

### D2 - Making a flock (R3, R8, R9, R10, R11)

1. Our goose **starts** at a place drawn from y = 600 to 860, always at 500 units a second. The line has a goose 45 units ahead
   of and one 45 units behind that place: there is never a gap beside the start.
2. From there the line is built forwards and backwards: up to two closed places, then a gap, and so on. Closed places are 80
   to 100 units from middle to middle, gaps as wide as the table says. Up to the sixth flock there is one gap ahead
   and one behind; later none to two on each side, at least one and at most three in all. All gaps lie between y = 190 and
   y = 1230; a draw whose gaps do not fit in there is thrown away and counts as one of the tries in step 6. Beyond that the line goes on, closed, to y = -300 and 1634; the view draws it on to the edge of the screen.
3. **Tired geese** are drawn among those with a gap behind them and a closed place ahead, if the gap
   stays in view when it moves. The first sign comes 500 to 1400 ms
   after the flock. A tired goose shows it for 900 ms, then falls back at 110 units a second until it is 80 units from the goose behind it.
   The next sign comes 300 to 1000 ms after the last fall. The gap is not lost: it has moved ahead by one goose.
4. The **wind** is drawn evenly from headwind, calm and tailwind, from the fifth flock on.
5. **Is it fair?** The **steady flyer** flies it with the same `tick` as the player. It aims at one gap and follows one rule:
   - for the first 800 ms the button is free; after that it may change at every tick, but not within 100 ms of the last change
   - it knows the flight only as it was 150 ms ago: our goose's place and speed, and the two geese of the gap. Where our goose is now
     it reckons as that place plus that speed times 0.15 s
   - from there it reckons the stopping place: the way it takes to come to the flock's speed, speed squared divided by twice
     this wind's gain when our goose is slower, added behind; by twice this wind's loss when it is faster, added ahead
   - it holds when the stopping place lies behind the middle of the gap, and lets go otherwise

   A gap is tried with its two geese alone first, which is quick, and left out at once when the cloud would reach its last place within
   2.6 s. The first gap that passes is then tried in the whole flock; when it fails there, the next one that passed
   is. The flock is kept when the steady flyer joins and the cloud would still need 600 ms to its beak at that moment.
6. After 30 tries without a flock to keep the **plain flock** comes: start at y = 740, calm air, nobody tired, a goose 45 units
   ahead of and behind the start, one gap directly behind the goose behind, one closed place ahead of the goose ahead and then the other
   gap; both gaps are as wide as the table says, all closed places 90 units. It can always be joined by the gap behind. The simulation
   needed it for fewer than 1 flock in 100 at the twentieth and 2 in 100 at the fortieth, measured in T1.

Only one gap is promised, and the player is not told which. Late in a round that is mostly one behind: a gap ahead is nearer, but
the cloud reaches it first, and seeing that is part of the game. To make a flock takes 0.7 ms on average and 5 ms at most on this
computer, once in 1200 ms.

### D3 - Start, pause, end and restart (R13, R15, R16, R17, R20, R22)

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
    S->>L: act: ready becomes playing, and the press is a hold
    opt P, pause mark, or tab hidden
        S->>L: pause: playing becomes paused, nothing is held any more
        Note over S,L: step changes nothing while paused
        P->>S: tap, Space or P
        S->>L: resume: the same round goes on, a tap or Space is a hold
    end
    L-->>S: over, nothing is held any more
    S->>B: end sound, if there is Web Audio
    S->>B: write the best score, if storage lets it
    P->>S: tap or Space
    alt less than 500 ms after the end
        L-->>S: nothing changes
    else later
        L-->>S: ready, scene restarts
    end
```

A finger or key that was down before a pause, the end or a restart does nothing until it is pressed again. When the window
loses the keyboard, Space counts as let go, since its release would never arrive.

## Logic and state

| Module in `src/logic/one-goose/` | Decides | Input and output |
|---|---|---|
| `level.ts` | how hard the next flock is | flocks joined → the values of the table |
| `flight.ts` | speed, place, tired geese, cloud, turning in, joined, bumped, sky ended | flight, flock, held → flight one tick later |
| `steady.ts` | the steady flyer and whether it joins | flock, gap → how it ends and how much time is left |
| `flock.ts` | geese, falls, wind and start of a flock, and that it is fair | flocks joined, random → flock |
| `round.ts` | phases, the button, ticks, the count, the time between flocks | round, action or elapsed ms, random → next round and what happened |

```ts
type Wind = 'headwind' | 'calm' | 'tailwind';
interface Level { flockSpeed: number; gap: number; cloudSpeed: number; falls: number; windy: boolean }
interface Fall { goose: number; signAtMs: number; way: number }
interface Flock { geese: readonly number[]; falls: readonly Fall[]; start: number; wind: Wind; level: Level }
interface Flight { y: number; faster: number; wayIn: number; geese: readonly number[]; cloud: number; fallsMs: number; end: 'joined' | 'bumped' | 'sky ended' | null }
interface Round { phase: Phase; held: boolean; flock: Flock; flight: Flight; joined: number; betweenMs: number; restMs: number; overForMs: number }
```

Places are y in units of the screen; `faster` is our goose's speed less the flock's. Logic ticks at 120 a second whatever the
screen does; the view draws our goose, the falling geese and the cloud ahead by the rest that is not ticked yet, so that nothing stutters.

| Value | First flock | After 20 | After 40 and later |
|---|---|---|---|
| speed of the flock, units a second | 560 | 800 | 860 |
| gap, middle to middle | 290 | 220 | 205 |
| cloud, units a second towards the line | 55 | 110 | 140 |
| tired geese in a flock | 0 up to the second, 1 up to the eighth | 2 | 2 |
| wind | calm up to the fourth | drawn | drawn |

In between, the first three change evenly with every flock joined; "up to the second" means while fewer than 2 are joined. As our
goose always starts at 500, a faster flock leaves it behind at first: by 60 units a second at the start, by 360 in the end.

| Value | Always |
|---|---|
| gain of speed while held, loss while free, in calm air | 340 units a second, every second |
| headwind | gain times 0.72, loss times 1.35 |
| tailwind | gain times 1.35, loss times 0.72 |
| speed limits | 200 faster and 360 slower than the flock |
| edge of the cloud when a flight begins | y = 60 |
| lowest place of our goose | y = 1230 |

With these numbers the cloud reaches the middle of the screen after about 10 s at the first flock and 4 s in the end. A simulation,
30 rounds each with three sets of seeds, gave as the middle case:

| Player | Reacts after | Aims off by | Misjudges the gain by | Presses at least | Flocks | Seconds |
|---|---|---|---|---|---|---|
| newcomer | 450 ms | 70 units | 50 % | 250 ms | 4 to 5 | 48 to 55 |
| practised | 250 ms | 25 units | 15 % | 120 ms | 12 to 13 | 81 to 91 |
| presses at random | | | | | 0 | 12 to 14 |
| only holds | | | | | 0 | 3 |
| does nothing | | | | | 0 | 21 |
| steady flyer, told the fair gap | 150 ms | 0 | 0 | 100 ms | never ends | |

Newcomer and practised know what they press, and take the nearest gap that they think they can reach before the cloud: after 1300 and
500 ms, with 0.9 and 1.5 s to spare beyond a way of 250 units a second. They look again every 600 ms.
Of the newcomer's rounds 6 in 90 ended with a bump, of the practised player's 1 in 90; all others ended at the cloud.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel. We look down on the fields and fly up the screen, so the long
side of an upright phone shows what is ahead and behind: the line is in view from y = 190 to 1230, 520 px. The line leans a
little, from x = 420 at the top to 530 at the bottom; our goose's own sky is a strip 190 units to the left of it and leans with it.
A goose is 70 units long, 35 px, and 110 wide. The bottom 100 units hold no gap, and both sides beside the line are free for the thumb:
it can hold anywhere.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts | name; "Hold a finger or Space to fly faster, let go to fall back. Stay level with a gap and you slip in."; how to start and pause, best score; below them a small still picture: a line with a gap, our goose beside it, the cloud ahead |
| Playing | Space held or free; P pauses | a finger held or lifted, anywhere | flocks joined at the top left on a small plate; pause mark at the top right, below it the wind: arrow and word; letters at least 15 px |
| Paused | Space or P goes on | tap goes on | sky dimmed; on a plate over it "Paused" and how to go on |
| Over | Space, half a second later | tap, half a second later | an even, pale field without line and cloud; the flocks joined, "You bumped into a goose" or "The open sky ended", the best score and how to go on; below them our goose, small, resting on the field |

## Look and sound

All drawn in code with Phaser graphics. Fields seen from far above in ochre, rust, stubble yellow and dark green, with hedges, a
stream and a lone tree here and there; they stream down at the flock's speed and cover the screen to every edge at any
size. Geese are grey-brown with a dark neck and pale tail band, wings that beat by elapsed time. Our goose has a red scarf
**and** a lighter body with a thin dark outline, so that it stands out in grey too. What matters is told by shape or place:

- **speed fits**: two short straight lines trail from the wing tips; otherwise there are none
- **turning in**: our goose leans and moves towards the line; from the point of no return its wings are held still, spread, until it is in
- **tired**: the goose beats its wings at half the pace, hangs its head to the side and loses a feather; it looks so from the sign until it has stopped falling
- **wind**: thin streaks drift over the picture, down for headwind, up for tailwind, none in calm air; beside them arrow and word
- **cloud**: a pale, billowing bank with a dark lower rim, from the left edge of the screen to just short of the line; the lowest point of
  its rim is the edge that counts
- **joined**: the geese next to ours nod and honk; **bump**: both flutter apart, a few feathers sink, nobody is hurt

Sounds: a swell of wind as a flock comes, rising for tailwind and falling for headwind; one weary low honk for a tired goose; a soft
whirr for turning in, only when our goose leaves its own sky and not again within a second; two glad honks for joined; a dull thud and a flutter for a bump; a soft fading rush for the cloud.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Our goose turns in by itself when room and speed fit | one button, and the rule can be said in one sentence | a second button or a swipe: not the brief; a fixed place where the way runs into the line: no gap to choose |
| Leaning back is free, past the point there is no way back | a bump looks like one, and nobody is hit by a goose half a wing away | a touch counts at once: birds that are visibly apart would bump |
| The camera flies with the flock | every gap is in view for the whole time, and the right speed is seen as standing still | a camera on our goose: gaps leave the screen |
| The cloud drifts along instead of standing over the land | it is seen for 4 to 10 s; one that stands would rush in within 2 s | a number that counts down: one more thing to read |
| A gap is room from 205 units on, in every flock | one button is then enough to get in, and a closing gap lets our goose in until it is as small as the smallest gap of the game | from 170 units on: late in a fall no single button would help; only at the flock's own width: gaps that look wide enough would refuse |
| The way in after the point takes 400 ms | as above | 500 ms: from the middle of a small gap both buttons bump |
| A fall moves room, it never takes it away | a gap closes and there is another one goose further | gaps that just shut: fairness is hard to see |
| A flock is tried by a steady flyer before it is sent | the promise covers wind, falls, other gaps and cloud together | a formula: would leave out some of them |
| Ticks of 1/120 s in the logic | the same round at every frame rate, exactly | one step a frame: small differences at the limits |

**Not "The Owl's Late Round"** (#154, not picked): that was about holding to climb and letting go to glide, with weight and strength
running out, to a target on the ground. Here nothing climbs, sinks or tires our goose; the button sets the speed along a line seen from
above, and the aim is to be level with a moving gap at its own speed. Only "hold and let go" and a bird are shared.

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T1, T2, T3 |
| R2 | D1 | T1 |
| R3 | D1, D2 | T1, T2 |
| R4, R10 | D1, D2 | T1 |
| R5, R7 | D1 | T1, T2 |
| R6 | D1 | T2 |
| R8 | D1, D2 | T1, T2, T4 |
| R9 | D2 | T1 |
| R11 | D2 | T1 |
| R12 | D1 | T2, T4 |
| R13 | D3 | T2, T4 |
| R14 | Screens and input | T3, T4 |
| R15, R17 | D3 | T3 |
| R16 | D3 | T2, T3 |
| R18 | Screens and input | T3, T4 |
| R19 | D1, D3 | T2, T3 |
| R20 | D3 | T2, T3 |
| R21 | D1 | T4 |
| R22 | D3 | T4 |
