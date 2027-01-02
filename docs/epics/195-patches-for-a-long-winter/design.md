# Design: Patches for a Long Winter

## Core loop

Three pieces of cloth lie below a quilt. The player lays one of them; a row or column that is full is finished, counted
and comes free again. After every few pieces a knot ties itself into a square that was shown beforehand, and sits there until
its row or column is finished. A row in one single pattern also loosens the knots beside it, so it pays to sort by pattern.
Larger pieces and quicker knots make it harder. It ends when none of the three pieces fits.

The mechanic comes from [Block Blast Lite](https://apps.apple.com/us/app/id6839875988). Taken: placing offered pieces on a
board where full rows and columns are cleared. Ours: the quilt, the cloth and its stitches, the room with the stove, the
drawing, the sounds, a board of 7 by 7 squares, one new piece for each one laid, patterns that matter, and knots announced
beforehand. Not taken: an 8 by 8 board, pieces dealt three at a time, jewels and shining blocks, combo and streak points, words
of praise, levels, and a blue screen.

## Scene flow

`src/games/winter-patches/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/winter-patches/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: piece laid, rows finished, knot tied
    Playing --> Over: no piece fits
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - Laying a piece (R1, R2, R3, R4, R5, R6, R9, R11, R12, R21)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant T as turn.ts
    participant Q as quilt.ts
    alt touch
        P->>S: finger down on a piece
        loop the finger moves
            S->>Q: squares nearest to the piece, do they fit, what would be finished
            Q-->>S: marks, or none
        end
        P->>S: finger lifted
    else keyboard
        P->>S: 1 to 3 choose, arrows move, Space lays
    end
    S->>R: lay this piece on these squares
    R->>T: lay it
    alt it does not fit there
        T-->>S: refused: a dragged piece goes back, the mark of the keys stays where it is
    else it fits
        T->>Q: take the squares
        Q->>Q: count full rows and columns, clear them together
        opt a row or column of one pattern
            Q->>Q: loosen the knots beside it
        end
        T->>T: offer a new piece in this place
        T->>Q: count, sign and knot, see D2
        alt no piece fits anywhere
            R-->>S: over, and what happened, in order
        else one fits
            R-->>S: next round and what happened, in order
        end
    end
```

### D2 - Knots (R7, R8, R9, R10)

```mermaid
sequenceDiagram
    autonumber
    participant T as turn.ts
    participant Q as quilt.ts
    participant W as winter.ts
    T->>T: one piece less to the knot
    opt the square of the sign is taken, after clearing
        T->>Q: another empty square, drawn evenly
        T->>T: a count of zero goes back to one
    end
    opt the count is zero
        T->>Q: tie a knot into the square of the sign
        Q->>Q: count and clear full rows and columns as in D1
        T->>W: pieces until the next knot
        T->>Q: a new sign on an empty square
    end
```

So a knot is only tied into a square the player saw before laying the piece. There is always an empty square: a full quilt
has only full rows, and those are cleared.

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

| Module in `src/logic/winter-patches/` | Decides | Input and output |
|---|---|---|
| `winter.ts` | how hard it is now | laid pieces → share of large pieces, pieces between knots |
| `pieces.ts` | the shapes, the next piece | laid pieces, random → piece |
| `quilt.ts` | squares under a piece, fitting, clearing, loosening, signs, knots | quilt, piece, square → squares; quilt, piece, square → next quilt and what happened |
| `turn.ts` | one whole turn: laying, offers, score, sign, count, knots, whether a piece still fits | table, piece, square, random → next table and what happened, in order |
| `round.ts` | phases, the chosen piece, the mark | round, action or elapsed ms, random → next round and what happened |

```ts
type Pattern = 0 | 1 | 2;
type Square = Pattern | 'knot' | null;
interface Piece { id: number; cells: readonly { x: number; y: number }[]; pattern: Pattern }
type Quilt = readonly (readonly Square[])[];
interface Sign { x: number; y: number }
interface Table { quilt: Quilt; offers: readonly [Piece, Piece, Piece]; sign: Sign; piecesToKnot: number; laid: number; score: number; nextId: number; stuck: boolean }
interface Round { phase: Phase; table: Table; chosen: 0 | 1 | 2; mark: { x: number; y: number }; markShown: boolean; overForMs: number }
```

A quilt is a list of rows from top to bottom, each from left to right. What happened is a list the scene moves and sounds by:
`laid`, `refused`, `finished`, `loosened`, `knot`, `signMoved`, each with its squares.

**Small pieces**, up to 3 squares, 9 of them: one square; two and three in a row, lying and standing; the corner of three in its
four turns. **Large pieces**, 17 of them: the block of 2 by 2; four in a row, lying and standing; an L of four in four turns (three in
a row, a fourth at one end, above or below); two lying steps of four; a T of four, pointing up and down; blocks of 2 by 3, lying and
standing; five in a row, lying and standing; two corners of five, three in a row with two more below its left end, or
below its right end. Small or large is drawn first, then the piece evenly, then the pattern evenly.

| Value | At the start | Later |
|---|---|---|
| quilt | 7 by 7 squares, empty | |
| share of large pieces | 0.2 | 0.01 more for each piece laid, up to 0.6 |
| pieces between knots | 6 | one fewer after every 10 pieces laid, down to 3 |

A simulation with these values, in pieces laid in the middle case: somebody who lays at random 19, somebody who sees good
places but misjudges them often 84, which is 42 rows, and somebody careful 200.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts, and takes no piece | name, one sentence that names dragging and the keys, how to start and pause, best score; below them a small still picture: a corner of the quilt with a piece about to close a row; no pieces to take |
| Playing | 1, 2, 3 choose, arrows move, Space lays, P pauses | drag a piece, its lower edge 110 units above the finger; pause mark at the top right | from top to bottom: score, 40 to 150; the quilt, 160 to 804, squares of 92 units, 46 px; three places, 970 to 1190, each 220 units wide, 110 px, with pieces drawn in squares of 40 units; the whole place takes the finger. The places lie so far below the quilt that a tap on a piece never lays it |
| Paused | Space or P goes on, and lays nothing | tap goes on, and takes no piece | quilt and pieces dimmed; on a plate over the quilt "Paused" and how to go on |
| Over | Space, half a second later | tap, half a second later | the quilt stays; below it, from 824 to 924, the three offered pieces that do not fit, the newly drawn one included, dimmed and in squares of 20 units, and they take no finger; below them, from 944 to 1310, "No patch fits any more", the finished rows and columns, the best score and how to go on |

The nearest squares are those of the whole-square place whose top left corner is closest to that of the drawn piece. The piece has to
lie on the quilt with all its squares.

## Look and sound

All drawn in code with Phaser graphics, each cloth once into a texture: a wooden table in the warm light of a stove, a linen
quilt with pale seams. The three cloths are red with white stripes, cream with dark dots, and green with a light cross-stitch; each
has its own brightness, and a piece has a stitched border around its outline. A knot is a thick coil of dark wool. The sign is
a loose end of wool on its square, with as many small loops as pieces are left. Marked squares have a light dashed border; rows that
would be finished have bright seams. Finished rows are cut free and slide off as a strip; one of a single pattern is
followed by a thread that pulls the knots beside it open. Sounds: a soft pat for a laid piece, a dull knock for a refused one,
scissors and a rising pair of tones for a finished row, a zip for a loosened knot, a low pluck for a tied one, a falling tone
at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| 7 by 7 squares | 46 px on a phone, and a board of our own | 8 by 8: the board of the source |
| A new piece for each one laid | there are always three choices | three at once: the way of the source |
| A covered sign moves on | the player can choose where, not whether | covering it stops the knot: knots never come |
| A knot counts as a taken square | a knot can also help to finish a row | a hole nothing can fill: rounds end by luck |
| Pieces cannot be turned | one finger and few keys are enough | a second tap or key to turn |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1, R2, R4, R5, R11 | D1 | T1, T2 |
| R3 | D1 | T3 |
| R6, R9, R12 | D1 | T1, T2, T4 |
| R7 | D2 | T1, T2, T4 |
| R8, R10 | D2 | T1, T2 |
| R13 | D3 | T2, T4 |
| R15, R16, R17 | D3 | T2, T3 |
| R14 | Screens and input | T3, T4 |
| R18 | Screens and input | T2, T3, T4 |
| R19 | D1, D3 | T3 |
| R20 | D3 | T3 |
| R21 | D1 | T4 |
| R22 | D3 | T4 |
