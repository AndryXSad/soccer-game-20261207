# soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/AndryXSad/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/AndryXSad/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Harbor Cup — an original 5-a-side soccer game. The Ember Foxes take on the Tide Gulls in a three-minute match under the lights: pass into space, sprint on fresh legs, tackle to win it back, and charge your shot — the harder you hit it, the higher it rises. The crowd bounces in the stands, erupts on every goal, and the match ends at full time with scorers and stats. No licensed teams, no network, no files beyond this folder: the game is plain static files under `game/` and runs offline in a desktop browser.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Controls: WASD / arrow keys move, Shift sprint (drains stamina), X or mouse click pass toward the click, hold Space to charge a shot (aim up/down while charging), C tackle, P pause, M mute, R play again at full time. Click the difficulty pills (Amateur / Pro / Legend) or press 1 / 2 / 3 on the title screen.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/` — the playable game as static files (`index.html` + `src/*.js`, no libraries).
- `game/src/config.js` — pitch geometry, teams, match length and tuning.
- `game/src/random.js` — the seeded RNG behind replays and screenshots.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/audio.js` — procedural WebAudio sound (whistle, kicks, crowd, goal horn).
- `game/src/world.js` — players, ball physics, possession, goals and the clock.
- `game/src/ai.js` — pressing, marking, support runs and goalkeeping.
- `game/src/render.js` — stands and crowd, pitch, players, ball, scoreboard and screens.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=title|play|goal|fulltime`).
- `game/src/main.js` — boot, the fixed-step loop, screens and shot charging.

---

<sub>Entered on [make.fun](https://make.fun/?ref=anzzz&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
