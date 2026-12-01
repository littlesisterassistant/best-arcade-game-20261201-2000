# NOVA HARVEST

[![Make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000?ref=1z7t9c0x)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/littlesisterassistant/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000?ref=1z7t9c0x)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/littlesisterassistant/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000?ref=1z7t9c0x)

A single-screen arcade game for the make.fun **best-arcade-game-20261201-2000** bounty. You pilot a small harvester ship in a bounded starfield: fly through golden star shards to harvest them, chain pickups fast to raise your combo multiplier, and dodge the comets streaking across the arena. Skim a comet for a CLOSE +25 bonus — or take the hit and lose a life. Three lives, escalating waves, instant restarts.

## How to play

Serve `game/` with any static server and open `index.html` in a desktop browser (or run `node serve.ts` from the repo root, which serves it at http://localhost:8080).

| Control | Action |
|---|---|
| WASD / arrow keys | Fly |
| Mouse | Steer toward the cursor |
| Space / click | Dash (short cooldown) |
| P | Pause |
| R | Restart instantly |
| Enter / click | Start, or play again after game over |

**Rules:** each shard is worth 10 points × your combo multiplier (up to ×5); rare cyan **nova shards** are worth 50. A near miss on a comet pays +25. Clearing a wave's shard quota advances the wave — more shards, faster and more frequent comets. Lose all 3 lives and the game ends with your final score and best.

## File layout

- `game/index.html` — page, loads the game
- `game/src/main.mjs` — game loop, states, deterministic shot driver
- `game/src/world.mjs` — entities: ship, shards, comets, spawning, collisions, waves
- `game/src/render.mjs` — canvas drawing: ship, shards, comets, starfield, HUD
- `game/src/input.mjs` — keyboard + mouse
- `game/src/random.mjs` — seeded RNG (mulberry32-style)
- `game/src/audio.mjs` — WebAudio bleeps (pickup, hit, wave, game over)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output dir and writes `dossier.json`
- `shots.json` — the three deterministic screenshot states
- `screenshots/` — real renders of the game's own code (`1-start.jpg`, `2-play.jpg`, `3-end.jpg`)

## Deterministic screenshots

The game reads URL query params. `?shot=start&seed=1` renders the title screen, `?shot=play&seed=1` a mid-action frame (fixed seeded simulation, score > 0), and `?shot=end&seed=1` the game-over screen with a final score. Same seed, same pixels — no `Date.now()` or `Math.random()` anywhere in the visible game.

## Notes

- Original game: own idea, art, sounds and names. No network requests, no external assets, no libraries.
- Sounds are WebAudio oscillators only, started on the first user gesture.
- Best score is kept in `localStorage` (`nova-harvest-best`).
