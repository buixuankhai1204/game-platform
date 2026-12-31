# Design: Night Shunting

## Core loop

The player chooses a siding and then where its wagons go. Same colours come together; four at the open end leave as a
train. After every few moves a wagon rolls into the siding that was announced, so the player keeps that one open while
sorting the rest. It gets harder with more colours and with fewer moves between arrivals. It ends when a wagon arrives
at a siding that is full and does not complete a train there.

The mechanic comes from [Sort Streak](https://apps.apple.com/us/app/sort-streak-color-puzzle/id6812166638). Taken:
moving same-coloured groups between short rows until a group is complete. Ours: the yard, the drawing, the sounds, one
endless night in place of levels, and the timetable.

## Scene flow

`src/games/night-shunting/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/night-shunting/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: move, arrival, train
    Playing --> Over: wagon arrives at a full siding, no train
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - A move (R1, R2, R3)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant Y as yard.ts
    P->>S: tap a siding, or Space at the mark
    S->>R: choose siding
    alt nothing is chosen yet
        R->>Y: choose
        Y-->>S: chosen when it holds wagons, an empty one is not
    else the chosen siding again
        Y-->>S: nothing is chosen any more
    else another siding
        R->>Y: move the group
        alt empty, or ends in the same colour, with room
            Y->>Y: move as many wagons as fit
            opt four of one colour at the open end
                Y->>Y: train leaves, count it
            end
            Y-->>R: next yard, nothing chosen, one move fewer until the arrival
        else
            Y-->>S: nothing moves, the second siding is chosen
        end
    end
```

### D2 - The timetable (R4, R5, R6, R7, R8)

```mermaid
sequenceDiagram
    autonumber
    participant S as PlayScene
    participant R as round.ts
    participant Y as yard.ts
    participant T as timetable.ts
    loop while no move is left before the arrival, or no move is possible
        R->>Y: arrive
        alt the announced siding is full and does not end in three of the wagon's colour
            Y-->>R: full
            R-->>S: over
        else
            Y->>Y: wagon at the open end, a train leaves if there are four
            Y->>T: colours and moves for this number of trains
            Y->>Y: announce the next wagon and its siding
        end
    end
    R-->>S: next yard
    S->>S: shows what happened one after the other, 200 ms each, an announcement before its wagon
    Note over S,Y: the rules are already done: a tap in this time ends the showing and counts
    Note over S,R: at the end of a round it only ends the showing; the over words and the half second start after it
```

### D3 - Start, pause, end and restart (R10, R11, R12, R13, R16, R17)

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

### D4 - The mark (R15)

A thin white frame with a pointer below it, the **mark**, stands round one siding, the middle one at first. Left and right move it by one and stop at
the ends; a held arrow moves it once. Space does what a tap on the marked siding does. The mark is seen from the first key
on, also the Space that starts the round, and hidden at the next touch, which moves it along. Outside a round being played
arrows do nothing. The mark is drawn only while playing or paused:
on the over screen no key acts on a siding, and the frame of the full one says why the night ended.

## Logic and state

| Module in `src/logic/night-shunting/` | Decides | Input and output |
|---|---|---|
| `timetable.ts` | how hard it is now | trains sent → colours, moves between arrivals |
| `yard.ts` | choosing, moves, trains, arrivals, announcements, the first yard | yard, siding, random → next yard and what happened, in order |
| `round.ts` | phases, the mark, the score | round, action or elapsed ms → next round |
| `showing.ts` | what is shown while the happenings of an act follow each other | what happened, elapsed ms → the yard as it is drawn |
| `play.ts` | what a tap, Space, P and a hidden tab do, also while happenings are shown | round and showing, press or elapsed ms → next round and showing |

```ts
type Colour = 0 | 1 | 2 | 3 | 4 | 5;
interface Arrival { siding: number; colour: Colour; movesLeft: number }
interface Yard { sidings: readonly (readonly Colour[])[]; chosen: number | null; next: Arrival; trains: number }

type Happening =
  | { kind: 'moved'; from: number; to: number; count: number }
  | { kind: 'refused' | 'full'; siding: number }
  | { kind: 'announced' | 'arrived' | 'trainLeft'; siding: number; colour: Colour };
```

A siding lists its wagons from the closed end to the open one. `round.ts` passes the happenings on to the scene, which moves
and sounds by them. The next colour is drawn evenly among the colours in play, its siding evenly among those with room.
After 100 arrivals in one turn a colour that repeats the open end of its siding is no longer drawn, so that no chain can go on
for ever; in play chains stay far below that.

| Value | At the start | Later |
|---|---|---|
| sidings, places in each, wagons in a train | 5, 5, 4 | the same |
| wagons in the yard | 8, in the first four sidings, at most 3 in each, no two neighbours in a siding alike | |
| colours | 3 | 4 from 3 trains, 5 from 8, 6 from 14 |
| moves between arrivals | 3 | 2 from 3 trains, 1 from 15 |

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts, and chooses nothing | name, one sentence, how to start and pause, best score; no yard yet |
| Playing | left, right move the mark, Space chooses and moves, P pauses | tap a siding, anywhere on its length; pause mark at the top right | from top to bottom: score, announcement, five upright sidings with the open end at the top; a siding is 65 px wide to the finger |
| Paused | Space or P goes on, and chooses nothing | tap goes on, and chooses nothing | everything stands still; yard dimmed, the words over it on a dark band, "Paused" |
| Over | Space, half a second later | tap, half a second later | the full siding and the wagon before it stay in sight and are marked; the words below the score, in place of the announcement of the next wagon; beside the yard in a window much wider than high |

From top to bottom, in units: score to 200, words of the over screen to 420, next wagon and signal to 560, sidings from 580
to 1260.

The next wagon stands above its siding with the number of moves left on a signal above it, so the
announcement is where the eye already is. A tap on either counts for that siding. The chosen group is lifted a little towards the open end.

## Look and sound

All drawn in code with Phaser graphics, once each into a texture: dark blue ground, sleepers and rails with a dull
shine, buffers at the closed ends, pools of warm light from three lamps. Wagons are seen from above, with a roof line and
couplings; colours and signs: red ring, yellow triangle, blue square, green cross, white star, violet bar. A signal
shows green with more than one move left and red with one. Sounds: a couple of soft clicks for a move, a low knock for
one that is refused, while the chosen group shakes, a rolling noise for an arrival, two horn-like tones for a train, a falling tone at the
end, when the last wagon stops short before the full siding.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| A group moves as far as there is room | fewer refused taps, known from other sorting games | all or nothing: feels like a broken tap |
| Four at the open end leave, others stay | an endless yard cannot wait for a pure siding | whole siding of one colour: rounds jam |
| The fourth of a colour leaves from a full siding too | the start screen promises a train for four of one colour; ending the night there looked like a mistake of the game. The user's decision | the full siding always ends the round: played, felt unfair |
| Five sidings of five places | in the trial six sidings, or six places, made careful play nearly endless | tried: 6 by 6, 6 by 5, 5 by 6 |
| Moves count, not seconds | planning is what the mechanic is good at | a clock: another game |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1, R2, R3, R18 | D1 | T1, T2 |
| R4 | D2 | T1, T2 |
| R5, R6, R7, R8 | D2 | T1, T2 |
| R9 | D1, Look and sound | T2, T4 |
| R10, R11, R12, R13 | D3 | T2, T3 |
| R16 | D3 | T3 |
| R14 | Screens and input | T2, T3, T4 |
| R15 | D1, D4 | T3 |
| R17 | D3 | T4 |
| R19 | D1, D2, Look and sound | T4 |
