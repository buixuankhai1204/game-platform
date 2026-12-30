# Design: Home, Settings and Wilder Hens

## Core loop

Walk, decide, pick, remember, as before. Hens now cross half the yard before they stop, and turn on the way, so
a player follows them with the eyes instead of guessing. A stone ends all calm: half of the flock bolts, the
rest walks about nervously for 8 seconds, and what the player remembered has to last through it. Around the
rounds there is now a place to come from and go back to: the home screen. A round is won or lost as before.

## Scene flow

The coin room's diagram stays as it is:

```mermaid
stateDiagram-v2
    [*] --> Preload
    Preload --> Game: assets loaded
    Game --> Game: won, then tap or space
```

The one for Same Hen Twice, decided by `src/logic/hens/game.ts`, becomes:

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Unsupported: no WebGL 2
    Loading --> LoadFailed: a picture is missing
    LoadFailed --> Loading: tap or space
    Loading --> Home: ready (new)
    Home --> Home: open or close levels, settings, how to play, credits (new)
    Home --> Playing: play, or a level chosen (new)
    Playing --> Paused: P, Escape, pause button, tab hidden
    Paused --> Playing: P, Escape, space, tap, go on
    Paused --> Playing: start again, same level (new)
    Paused --> Paused: open or close settings (new)
    Paused --> Home: home (new)
    Playing --> Won: last new hen picked
    Playing --> Lost: a hen picked twice
    Won --> Playing: tap or space, next level
    Lost --> Playing: tap or space, same level
    Won --> Home: home, Escape (new)
    Lost --> Home: home, Escape (new)
```

Two arrows go: `Loading --> Playing` and "start from level 1".

## Flows

### D1 - Home, levels and back (R1, R2, R3, R4, R7, R32)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant U as farm/menu
    participant M as farm/main
    participant G as logic/hens/game
    M->>G: loaded
    G-->>M: Home, at the highest level reached
    loop while Home is shown
        M->>M: step hens and wind, not the timer, no surprise
    end
    alt play
        P->>U: "Play level N"
        U->>M: play N
        M->>G: play N
        G-->>M: Playing, a new round
    else another level
        P->>U: "Levels", a level
        U->>M: open levels, then play that level
        M->>G: open, play
        G-->>M: Playing, a new round
    else a panel and back
        P->>U: "Settings", "How to play" or "Credits"
        M->>G: open
        P->>U: "Back" or Escape
        M->>G: back
        G-->>M: the screen it was opened from
    end
```

### D2 - Pause, result and giving up (R5, R6, R7, R8, R17)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant G as logic/hens/game
    participant A as farm/sound and farm/music
    alt pause
        P->>M: P, Escape, pause button, or the tab is hidden
        M->>G: pause
        G-->>M: Paused
        M->>A: stop short sounds, music at half; all silent if the tab is hidden
        P->>M: go on, start again, settings or home
        M->>G: press, restart, open or home
    else won or lost
        G-->>M: Won or Lost
        P->>M: Space, tap or button, at least 0.5 s later
        M->>G: press or home
    end
    Note over M,G: home drops the round and shows the yard of the highest level reached
```

A tab hidden on the home screen or on a result card pauses nothing, since nothing is at stake; it only falls
silent.

### D3 - Settings (R11, R12, R13, R14)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant U as farm/menu/settings
    participant M as farm/main
    participant S as logic/hens/save
    participant A as farm/sound and farm/music
    P->>U: move a slider, or choose the hens
    U->>M: the one value that changed
    M->>S: change the save
    S-->>M: the save, kept if the browser allows it
    M->>A: volumes, sound on or off
    Note over M: hens take the new temper when the next round starts
    M->>U: show the values of the save
```

Hens behind the home screen take the chosen temper at once. A round holds the temper it began with, and its best
time is kept under that temper.

### D4 - Music and farmyard sounds (R15, R16, R17, R18, R19)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant T as logic/hens/tune
    participant A as farm/music
    participant B as browser audio
    P->>M: first key or button
    M->>A: start
    A->>T: which notes, when
    T-->>A: the score
    A->>B: render the tune and three kinds of farmyard sound once, off screen
    alt rendered
        B-->>A: loops
        A->>B: play the tune, and the farmyard sound of this light
    else the browser cannot
        A->>A: stay silent
    end
    M->>A: light, paused, volumes, hidden
```

### D5 - Restless hens (R20, R21, R22, R23, R26)

```mermaid
sequenceDiagram
    autonumber
    participant M as farm/main
    participant F as logic/hens/flock
    participant K as logic/hens/tempers
    M->>F: step, with the temper of the round
    F->>K: the numbers of this temper, or of an uneasy hen
    opt a hen sets out
        F->>F: look a few ways at random, take the one with most room, draw a pace
    end
    opt her next turn is due
        F->>F: turn at random, draw a new pace, unless a hen is too close
    end
    F->>F: keep apart, go round the farmer, peck when due, as before
```

| Temper | Walks last | Pace, times her kind's | Turns on the way | Ways looked at | Pecks and stands last |
|---|---|---|---|---|---|
| Calm | as today | 1 | never | 1 | as today |
| Lively | 2 times | 0.8 to 1.6 | every 0.7 to 1.8 s, up to 90 degrees | 2 | 0.6 times |
| Wild | 3 times | 0.9 to 2.2 | every 0.5 to 1.3 s, up to 120 degrees | 3 | 0.4 times |
| Uneasy, after a stone | 1.5 times | 1.5 to 2.4 | every 0.4 to 1 s, up to 120 degrees | 2 | 0.3 times |

No pace goes over 1.95 metres per second, so the farmer, at 3, catches every hen.

A lively, wild or uneasy hen keeps 0.7 metres from the others, the rule `KEEP_APART` that frightened hens follow
today. Without it, 2 of 330 longer runs came under the 0.4 metres of R26. Calm hens do not have the rule, since R22
keeps them as they are.
Calm hens keep it too from the first scare that reaches the yard until the next round, as R26 needs it; calm hens
that nothing has frightened move as before (R22).

This was tried in a throwaway copy of `flock.ts` before the numbers were written down: 6, 15 and 30 hens, a
farmer walking about, 8 runs of 120 seconds each. "Off after 2 s" is the middle error of guessing that a walking
hen goes straight on.

| 6 hens, no surprise | Middle walk | Off after 2 s | Walked in a minute |
|---|---|---|---|
| Calm, as today | 2.4 m | 0.9 m | 30 m |
| Lively | 5.1 m | 1.3 m | 51 m |
| Wild | 8.3 m | 2.0 m | 69 m |

The worst of all runs, with stones and gusts every 11 seconds, had two hens 0.46 metres apart, two hens under
0.7 metres for 0.57 seconds, and a hen that did not peck for 13 seconds. The limits are 0.4 metres, 1 second and
15 seconds. With 30 hens the yard is so full that middle walks shrink to 3.8 metres lively and 5.2 wild.

### D6 - The stone (R24, R25, R26)

```mermaid
sequenceDiagram
    autonumber
    participant S as logic/hens/surprises
    participant M as farm/main
    participant F as logic/hens/flock
    participant V as farm/view
    S-->>M: the stone lands: a scare with its reach, its seconds and how long it leaves hens uneasy
    M->>F: frighten
    F->>F: within 5 m: run away for 2 to 3.5 s
    F->>F: everyone: uneasy for 8 s, a runner once she has stopped
    V->>V: feathers where a hen begins to run from a stone
    F->>F: uneasy is over: the temper of the round again
```

In the trial a stone made 22 to 31 in 100 hens run before, and 46 to 57 in 100 with these numbers. In the
6 seconds after it a hen ended 3.7 metres from where she stood, against 2.4 before (6 hens, calm). A second stone
while hens are uneasy starts their 8 seconds anew. Pause freezes them; a new round clears them.

### D7 - The eagle (R27, R28, R29, R30)

```mermaid
sequenceDiagram
    autonumber
    participant S as logic/hens/crossings
    participant F as logic/hens/flock
    participant V as farm/bird
    S->>S: choose a hen, a way across, and the lowest point near her
    loop while it flies
        S-->>V: place, height, and how far along
        V->>V: pose wings, tail, feet and tilt from how far along it is
        S-->>F: scare hens within 2 m of the point below it
    end
```

| Part of the flight | Height | Speed over the ground | Pose |
|---|---|---|---|
| comes in | 5 m | 4 to 5 m/s | glides, fingers spread, head searching |
| drops | 5 to 2.2 m | up to 8 m/s | wings drawn in, tail closed, nose down |
| lowest point | 2.2 m | fastest just before it | wings and tail thrown open, feet forward |
| climbs away | 2.2 to 5 m | 4 to 5 m/s | deep beats, body tilted up, then a glide |

The way over the hen is drawn at random among those that come at least 2 metres inside the fence within 3 metres
of her; from a corner that is about the way through the middle. The lowest point is the one nearest to her that is
so far inside, so that the eagle is above the trees again when it reaches them. At 2.2 metres it clears the
farmer. The path is one smooth curve of time.

### D8 - Loading, failing and slow devices (R13, R19, R31)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant M as farm/main
    participant V as farm/view
    M->>V: load sky, grass and wood; build everything else
    alt a picture is missing
        M->>P: "Could not load the farm", tap or Space tries again
    else ready, even if a sound is missing
        V->>V: draw all once, the eagle in both pictures too
        M->>P: the home screen
    end
    Note over M: music is made only after the first press, so loading takes no longer
```

Without WebGL 2 the page says so, as today. The switch to the lighter picture works as today, and counts frames
only during a round.

## Logic and state

| Module in `src/logic/hens/` | Decides | Input and output |
|---|---|---|
| `game.ts` | which screen is shown, which panel is open over it, what a press means | game, event → game |
| `save.ts` | what is kept, defaults, best times by temper | store, save, change → save |
| `tempers.ts` (new) | the numbers of calm, lively, wild and uneasy | temper → numbers |
| `flock.ts` | how hens of a temper walk, who is uneasy | flock, farmer, step, random, temper → flock |
| `surprises.ts` | the stone's scare | as today |
| `crossings.ts` | the eagle's path, height, speed and how far along it is | surprise → place |
| `tune.ts` (new) | notes of the tune; which farmyard sounds belong to which light | nothing → score; sky → sounds |
| `level-pages.ts` (new) | which levels are on which page | highest level, page → levels |

What the parts agree on, so that tasks need not change each other's files:

- `Game` gains the name `home` and `panel: 'levels' | 'settings' | 'howTo' | 'credits' | null`. New events:
  `play` with a level, `home` with the highest level reached, `open` with a panel, `back`. `restart` starts the
  same level again. From home every panel opens, from pause only settings. While a panel is open only `back`,
  and `play` from the levels, do anything.
- `Save` gains `music` and `effects` (whole numbers 0 to 10), `hens: 'calm' | 'lively' | 'wild'`, and
  `wilderBests: { lively, wild }`. `bests` stays and holds the calm ones. `bestsOf(save, temper)` and
  `keepWin(…, temper)` hide that from everyone else.
- `stepFlock` takes the temper last, calm when left out. A scare may say `seconds`, the shortest and longest run,
  and `uneasy`, seconds for the whole yard; without them it works as today.
- `src/farm/menu/menus.ts` shows the menus for a game and a save, and hands back `play`, `home`, `open`, `back`,
  `goOn`, `restart`, `change` (a part of the save) and `pressed` (any button). Each panel has its own file and
  its own style file. The first task makes all four with title and "Back", so that later tasks only fill them.
- While a menu has the focus, `input.ts` leaves the arrows, Enter and Space to it. M turns sound off and on
  everywhere.
- `document.body.dataset.state` gains `panel`, `hensAre` (the round's temper), `music` (playing,
  loudness) and `farmyard` (day, evening, night or none). `name` can be `Home`. How
  uneasy a hen is stands with her in `hens`, which already holds all she is.
- Browser tests get past the home screen by pressing "Play", in the shared `loaded` helper. The `open` helper
  adds calm hens to whatever save a test has put in place, if it names none, so that tests of today keep their
  yard.

| File in `src/farm/` | Does |
|---|---|
| `menu/menus.ts`, `menu/menu.css` (new) | which menu is shown, focus, arrows, the look all menus share |
| `menu/home.ts`, `menu/cards.ts` (new) | home screen; pause and result cards |
| `menu/settings.ts`, `menu/levels.ts`, `menu/how-to.ts`, `menu/credits.ts` (new) | the four panels |
| `hud.ts` | only the bar and the first hint of a round |
| `music.ts`, `farmyard.ts` (new) | render and play the tune; render the farmyard sounds |
| `sound.ts` | short sounds that overlap, volumes, one audio context for all |
| `bird.ts` | the eagle's shape and poses |

## Look

| Part | How |
|---|---|
| Name | "Same Hen Twice" in heavy, round cream letters with a dark brown edge, slightly tilted, two hen footprints beside it; drawn with CSS and our own SVG |
| Buttons | painted wood: warm brown with a lighter upper edge and a dark lower one, cream letters, pressed down by 2 px; the main one of a screen is straw yellow with dark letters |
| Cards and panels | cream paper with dark brown letters, round corners, a soft shadow; the yard stays visible around them |
| Home screen | name at the top, buttons below it, the yard clearly visible between and behind; on a phone held sideways the name on the left, buttons on the right |
| Focus | a 3 px dark ring with a light one around it, on every control |
| Bar in a round | as today, with the new letters and buttons |
| Movement | menus fade and rise within 0.2 seconds; not at all where the device asks for less motion |
| Eagle | dark brown, coverts a little lighter without rows of bright edges, golden nape, grey-brown bars only on the spread tail; broad wings, overlapping feathers, five to seven fingers bent up at the tips; small flat head, hooked dark beak with a yellow base, no eyes seen from above; yellow feet; feathers and body move into each other without a gap |

## Sound

| Sound | How |
|---|---|
| Tune | about 30 seconds, plucked strings and a soft bass in a major key, 90 beats a minute, original; quiet enough to think |
| Farmyard | loops of 8 to 12 seconds: chirps and a light breeze; fewer chirps and one cricket; several crickets |
| `press.wav` | a short wooden knock |
| `stone.wav` | the thud, then a longer and wilder burst of alarm |
| `bird.wav` | a falling eagle scream and one beat of heavy wings |

"Music" turns the tune, "Sounds" turns everything else. "All sound" is the sound button and M.

## Screens and input

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Home | Up, Down or Tab, Enter or Space; "Play" has the focus | buttons | name in two lines, "Play" across, the other four buttons in two columns under it |
| Levels | arrows, Enter; Escape goes back | level, next page, "Back" | 3 across, 4 down, number and best time |
| Settings | Up and Down between controls, Left and Right to change; Escape | drag or tap a slider, tap a choice | one control below the other |
| How to play | Escape | "Back" | three short lines with pictures: walk, pick, remember; keys and fingers both |
| Credits | Escape | "Back" | one line for each author |
| Playing | as today, and Escape pauses | as today | as today |
| Paused | P, Escape or Space goes on; Tab or arrows to the buttons | tap beside the buttons goes on | card in the middle |
| Won or lost | Space goes on, Escape goes home, Tab or arrows to the buttons | tap goes on, or a button | card at the top, the rings of a lost round stay visible |

On pause and result cards no button has the focus at first, so that Space means what it did. The first arrow or
Tab puts it on the main button.

## Assets

No download. Sounds come from `scripts/make-sounds.py`, music and farmyard from code at run time, pictures in the
menus are SVG in our own files.

| File in `public/assets/` | Source | License | Size |
|---|---|---|---|
| `audio/press.wav` (new) | `scripts/make-sounds.py` | original | under 10 KB |
| `audio/stone.wav` (changed) | `scripts/make-sounds.py` | original | under 60 KB |
| `audio/bird.wav` (changed) | `scripts/make-sounds.py` | original | under 60 KB |

The page loads about 5.5 MB today, so these and the new code stay under 6 MB.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| The home screen lies over the living yard | shows the game at once, needs no picture and no second scene | a painted title picture: a new asset, and a load more |
| Lively hens unless the player chooses | today's walk is the one found too easy to foresee | calm at first: nothing changes for a player who never opens settings |
| Best times apart for each temper | a wild round takes longer, and would never beat a calm best | one best: "New best!" would vanish for wild players |
| A new temper waits for the next round | one round, one temper, one best time | at once: a best time could be won half calm |
| A stone upsets the whole yard | hens warn each other; the player must watch all of them | only a wider circle: hens at the far end would peck on |
| One stone at a time | the player can still follow the hens | several stones: hens would never calm down, and losing would be luck |
| Tune and farmyard rendered by the browser | no download out of the 0.4 MB left, no license | a sound file: 30 seconds are over 1 MB as WAV |
| The eagle is built in code, anew | the game loads no models today, and a loader and file cost download | a model made in Blender: more freedom of shape; the next step if this one still looks false |
| The eagle never drops below 2.2 metres | it must not fly through the farmer | down to the hens: more drama, and a bird inside a person |
| Menus are HTML | keyboard, touch and screen readers work by themselves | drawn in 3D: all of that by hand |
| "Levels" in pages of 12 | nothing scrolls, and the list has no end | a scrolling list: the page stops scrolling for the game |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T1 |
| R2 | D1 | T1 |
| R3 | D1 | T10 |
| R4 | D1 | T6 (start again), T10 |
| R5 | D2 | T6 |
| R6 | D2 | T6 |
| R7 | D1, D2 | T1 (home), T6 (pause) |
| R8 | D2 | T6 |
| R9 | D1, D3 | T6 (menus), T8 (settings), T15, T12 (all) |
| R10 | D1, D2, D3 | T15, T12 |
| R11 | D3 | T8 |
| R12 | D3 | T7 (kept), T8, T11 (volumes heard) |
| R13 | D3, D8 | T7 |
| R14 | D3 | T7, T8 (used) |
| R15 | D4 | T13 (notes), T5 (loop), T14, T11 |
| R16 | D4 | T13 (which), T11 |
| R17 | D2, D4 | T11 |
| R18 | D4 | T14 (overlap), T11 |
| R19 | D4, D8 | T5, T14, T11 |
| R20 | D5 | T2 |
| R21 | D5 | T2 |
| R22 | D5 | T2 |
| R23 | D5 | T2, T9 (uneasy) |
| R24 | D6 | T9 |
| R25 | D6 | T9 |
| R26 | D5, D6 | T2, T9 |
| R27 | D7 | T3 |
| R28 | D7 | T3 (path), T4 (size) |
| R29 | D7 | T4 |
| R30 | D7 | T4 |
| R31 | D8 | T4 (shaders), T11 and T15, T12 (size) |
| R32 | D1 | T10 |
