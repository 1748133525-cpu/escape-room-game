# The Clockmaker's Vault — a one-room escape

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/1748133525-cpu/escape-room-game/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/1748133525-cpu/escape-room-game/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

An original, complete escape-room game that plays offline in a browser
from one static file. You wake in a lamplit clockmaker's workshop: one
room, one screen, a sleeping cat, and three locks between you and the
dawn.

![The clockmaker's room at midnight](screenshots/01-cover.png)

## Play

Open `game/index.html` in any modern browser — no server, build step or
network access is needed. Click **Begin**, then click the glowing brass
dots to examine the room.

- **Read** the note on the desk, then study the painting the way it tells you to
- **Count** carefully — the desk drawer wants three digits
- **Select** an item in your pockets, then use it on something in the room
- **Mind the clock**: it keeps what time forgot
- **Hint** always knows which lock you are on (three tiers, from nudge to answer)
- **Escape** before dawdling costs you your grade — S is possible

Three small brass gears are hidden in the room for the thorough. The
cat is not a puzzle. The cat is never a puzzle.

Keyboard: **Escape** closes panels, digits type the drawer code.
Sound is generated in the browser; the lamp really turns off.

## Handing it in

Requires Node.js 22.18 or later (standard library only):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` validates that `game/index.html` makes no external requests and
that `screenshots/` holds 3–4 PNG images of at most 256 KiB each (long
side at most 1280, short side at least 480), stages `game/` and
`screenshots/` into the output directory, and writes `dossier.json`
there through `buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the whole game: SVG room, three locks, inventory,
  hints, generated sound and grading in one offline file
- `screenshots/` — four renders of the game (the room, the drawer code,
  the vault dials, dawn); the first is the cover
- `main.ts` — Node 22 entry point and dossier writer
- `vendor/makefun-game.ts` — `buildDossier` dossier builder used by `main.ts`
- `LICENSE` — MIT

Entered for the [make.fun "Make the best escape room game" bounty](https://make.fun/bounty/best-escape-room-game-20261221-1600).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
