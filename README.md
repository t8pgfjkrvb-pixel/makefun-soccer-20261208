# Neon Derby — 5-a-side Arcade Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/t8pgfjkrvb-pixel/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/t8pgfjkrvb-pixel/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 2D top-down soccer game built for the make.fun "best soccer game" bounty:
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600). You coach
**Neon United** (red) against **Dockside Athletic** (blue) in a fast 5-a-side match: pass into
space, charge your shots, mind your stamina, and beat the keeper before the clock runs out.

## Play

Open `game/index.html` in a desktop browser (or serve the folder, e.g. `node serve.ts` style static
server). No network, no build step.

| Action | Keys |
| --- | --- |
| Move current player | WASD / Arrow keys |
| Aim passes & shots | Mouse |
| Short pass (to feet, with lead) | J or Left-click |
| Through pass (into space) | K |
| Shoot | Hold & release L / Space / Right-click — longer charge = harder and higher |
| Sprint | Shift (drains the stamina bar) |
| Press / tackle | J (without the ball) |
| Slide tackle | K (without the ball; risky — can foul) |
| Match length | 1 / 2 / 3 before kickoff (1, 2 or 3 minutes) |
| Kick off / restart | Enter / R |

You always control the Neon United player nearest the ball (yellow ring). Teammates make runs and
hold width; Dockside press, drop off, counter-attack and shoot. Both keepers track the ball, rush
loose balls and dive at shots.

## Features

- Full match flow: kickoff → clock → goal celebrations with confetti and a jumping crowd → centre
  reset → full-time whistle and result screen → restart.
- Ball physics: friction, rolling spin, shot height with shadow and scale, post rebounds, bounces.
- Set pieces: throw-ins, corners and goal kicks when the ball leaves the pitch.
- Synthesized WebAudio sound: whistles, kicks, post clang, saves, crowd cheers — no audio files.
- Striped pitch with complete markings, numbered shirts with direction ticks, speed streaks so a
  fast ball stays readable, and a persistent scoreboard (teams, score, clock, stamina).

## Source layout

- `game/src/config.js` — pitch, teams, formations, physics constants
- `game/src/input.js` — keyboard/mouse, aiming
- `game/src/world.js` — match state, kickoff, goals, set pieces, clock
- `game/src/physics.js` — ball flight, kicks, posts, player motion
- `game/src/ai.js` — runs, pressing, counters, goalkeepers
- `game/src/render.js` — pitch, crowd, players, ball, banners
- `game/src/audio.js` — WebAudio-synthesized match sounds
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|attack|goal|fulltime`)
- `game/src/main.js` — boot and fixed-step loop
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)

Screenshots in `screenshots/` are real frames rendered from the `?shot=` scenes.
