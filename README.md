# Kilat Kart — Power-Up Kart Racer

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/gshop0164-commits/sweep3decmorn-racing-c/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/gshop0164-commits/sweep3decmorn-racing-c/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down power-up kart racer on the original **Sawah Sprint** circuit — a
winding loop through rice fields. Race 3 laps against 3 rival karts (Bimo,
Sari, Dedi), grab the floating `?` crates, and fight for the lead:

- **TURBO** — a burst of speed down the straight
- **OIL slick** — drop it behind you; rivals who hit it spin out
- **SHIELD** — blocks one oil hit

Corners reward braking early, drifting on Shift charges a release boost, and
the grass off the racing line drags you down. Lap counter, speed readout,
live positions, race timer and a minimap stay on screen; the chequered
start/finish line means something — first across it after lap 3 wins.

## Play

Open `game/index.html` in desktop Chrome, or serve `game/` with any static
server. Keyboard: arrows/WASD to drive, Shift to drift, Space to use your
item, Enter to start, R to race again, M to mute. Mouse click also starts.

## Files

- `game/index.html` — the page
- `game/src/track.js` — Sawah Sprint circuit (Catmull-Rom centreline)
- `game/src/physics.js` — kart physics: drift, boost, spin-out, bumps
- `game/src/items.js` — item crates, oil slicks, power-up use
- `game/src/ai.js` — rival drivers with corner braking and rubber-banding
- `game/src/render.js` — canvas art and HUD
- `game/src/audio.js` — synthesised WebAudio engine and effects
- `game/src/game.js` — race director: laps, places, countdown, results
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)

Built for the [Best Racing Game bounty](https://make.fun/bounty/best-racing-game-20261202-2000) on make.fun.
