# Design: Low Tide Pockets

## Core loop

The player looks at three jars, finds an uncovered thing that one of them asks for, and taps it. A thing no jar wants
goes into one of four pockets, from where a later jar may take it. After every few picks a wave lays new things on
top, so what was free a moment ago may be covered now. It gets harder with more kinds, of which only three are wanted
at a time, and with waves that come after fewer picks. It ends when a picked thing has nowhere to go.

The mechanic comes from [Tidy Room!](https://apps.apple.com/us/app/tidy-room/id6831317859). Taken: picking wanted
things out of an overlapping pile with little room for the others. Ours: the beach, the drawing, the sounds, one endless
round in place of rooms, and the tide.

## Scene flow

`src/games/low-tide/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/low-tide/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: pick, wave
    Playing --> Over: no jar and no pocket
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - A pick (R1, R2, R3, R4, R9, R19)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant B as beach.ts
    P->>S: tap at a point, or Space on the marked thing
    S->>B: thingAt: topmost thing under the point
    alt nothing there, or it is covered
        B-->>S: the same beach
        S->>P: a covered thing shakes, no pick is counted
    else uncovered
        S->>R: pick this thing
        R->>B: pick
        alt a jar asks for its kind
            B->>B: into the jar
        else a pocket is free
            B->>B: into the pocket
        else
            B-->>R: no room
            R-->>S: over
        end
        loop while a jar holds three
            B->>B: count it, choose a new kind, take matching things from the pockets
        end
        B-->>S: next beach, picks before the wave one less
    end
```

### D2 - The tide (R5, R6, R7, R8, R19)

```mermaid
sequenceDiagram
    autonumber
    participant S as PlayScene
    participant R as round.ts
    participant B as beach.ts
    participant T as tide.ts
    R->>B: no picks left, or the pile is empty
    B->>T: kinds and picks for this number of filled jars
    B->>B: lay up to seven new things on top, never more than 44 in all
    B-->>R: next beach, waveMs = 600
    loop until waveMs is 0
        S->>R: step(elapsed), a pick changes nothing
        S->>S: things slide in with the water
    end
    R-->>S: picks are taken again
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

### D4 - Moving the mark by keyboard (R15)

The mark sits on one uncovered thing, at first the one nearest to the middle of the field. An arrow key moves it to the
nearest uncovered thing within 45 degrees of the arrow, ties to the lower id; when there is none, to the nearest uncovered
thing on that side at all, and when there is none either, the mark stays. After
a pick or a wave it goes to the uncovered thing nearest to where it was. The mark is hidden when a round starts and after
each touch: the first arrow or Space then only shows it, and picks and moves nothing. Arrows and Space do nothing during
a wave, and arrows do nothing on the ready, paused and over screens.

## Logic and state

| Module in `src/logic/low-tide/` | Decides | Input and output |
|---|---|---|
| `tide.ts` | how hard it is now | filled jars → kinds, picks between waves |
| `beach.ts` | what covers what, what a finger hits, picks, jars, pockets, waves | point → thing id or none; beach, thing id, random → next beach and what happened, in order |
| `marking.ts` | where the mark goes | round, mark, direction → the next mark |
| `round.ts` | phases, the wave's time, the score, the thing without room | round, action or elapsed ms → next round |

```ts
type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
interface Thing { id: number; kind: Kind; x: number; y: number }
interface Jar { kind: Kind; held: number }
interface Beach { pile: readonly Thing[]; jars: readonly Jar[]; pockets: readonly Kind[]; filled: number; picksLeft: number; nextId: number }
```

The pile is in order, the topmost last. What happened is a list the scene moves and sounds by:
`picked`, `refused`, `jarFull`, `fromPocket`, `wave`, `lost`, each with the things it is about. A thing is **covered** when a later one lies less than 96 units from it, centre to
centre. Things are 124 units wide; their centres lie in a field of 476 by 356 units. A finger hits the topmost thing
whose centre is within 62 units, whatever its drawn outline is.

| Value | At the start | Later |
|---|---|---|
| things on the beach | 26 | at most 44 |
| kinds | 4 | one more after every 3 filled jars, up to 8 |
| picks between waves | 7 | one fewer after every 4 filled jars, down to 4 |
| things in a wave | 7 | the same, fewer when the pile would pass 44 |
| jars, things in a jar, pockets | 3, 3, 4 | the same |

- **Kinds in play**: the first ones of this list: fan shell, green glass, cork, round button, spiral shell, blue glass,
  square button, long shell. Each new thing, in the first pile and in a wave, draws one of them evenly at random.
- **Where a thing lands**: two random places are tried; the one with fewer centres within 96 units is taken, on a tie
  the first.
- **What a new jar asks for**: the candidates are the kinds in play that no other jar asks for, without the kind just
  filled. One of those that pile and pockets hold at least three of is drawn at random; if there is none, the
  candidate they hold most of, ties to the one earlier in the list. Two jars never ask for the same kind. The three jars
  at the start are chosen the same way, one after the other.
- **Order within a pick**: the thing goes to its jar or pocket; full jars are counted and replaced until none is full;
  then the wave is decided with the new number of filled jars. Every wave, also one that comes early because the pile
  is empty, sets the picks left anew. A pick that ends the round brings no wave.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts, and picks nothing | name, one sentence, how to start and pause, best score, and a row of the eight kinds as samples; no pile, jars or pockets yet |
| Playing | arrows mark, Space picks, P pauses | tap a thing; pause mark at the top right | from top to bottom: score, jars, pile, water line with the picks left, pockets; a thing is 62 px wide |
| Paused | Space or P goes on, and picks nothing | tap goes on, and picks nothing | board dimmed, "Paused" |
| Over | Space, half a second later | tap, half a second later | "No jar and no free pocket"; the thing that had no room is marked, its id is `lost` in the round; jars filled, best score |

## Look and sound

All drawn in code with Phaser graphics, once each into a texture: pale sand, dark wet sand at the water line. Three
shells (fan, spiral, long), two pieces of sea glass (green rounded triangle, blue oval), a cork, a round button with
two holes and a square one with four. Uncovered things have a light rim and a shadow; covered ones are flat and darker.
The water lies below the line with the picks left; the jars are glass, the pockets cloth. The keyboard mark is a pulsing
dark ring with a white border, a colour no kind has; a red ring closes round the thing that had no room. Words that
things can pass stand on plates.
Jars show the outline of what they ask for and fill up with it. Sounds: a pebble click for a pick, a low knock for a
covered thing, a rising pair of tones for a full jar, soft noise for the wave, a falling tone at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Things have fixed round reach, not their exact outline | a rule the player can see and a test can state | exact outlines: unclear edges, costly |
| Picks count, not seconds | the source's calm is what people like in it; the tide gives pressure without a clock | a clock: another game |
| A wave may bring nothing that is wanted | in the trial, a promised wanted thing made careful play endless | a promise: no end |
| Pocketed things flow into new jars by themselves | one kind of tap only | tapping pockets: a second rule to explain |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1, R2, R3, R4, R9 | D1 | T1, T2 |
| R5, R8 | D2 | T1, T2 |
| R7 | D2 | T2 |
| R6 | D2 | T2 |
| R10, R11, R12, R13 | D3 | T2, T3 |
| R16 | D3 | T3 |
| R14 | D1, Screens and input | T2, T3, T4 |
| R15 | D1, D4 | T3, T4 |
| R17 | D3 | T4 |
| R19 | D1, D2, D3 | T4 |
| R18 | D1, Look and sound | T4 |
