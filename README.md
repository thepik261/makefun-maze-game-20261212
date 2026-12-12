# Lentera Labirin — the Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/thepik261/makefun-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/thepik261/makefun-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entered in the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

A complete, original maze game that plays offline in a desktop browser.
You are the lantern-bearer in a dusk hedge maze: find the brass keys hidden
in the dead ends, watch your map fill in as you explore, dodge the shadow
sentries, and reach the glowing EXIT gate before your lantern oil runs low.
Every run is timed and every step is counted.

## Play

Serve the `game/` folder with any static file server and open it in Chrome:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

- **Move:** WASD / arrow keys, or click a corridor to walk there (pathfinding)
- **Shift:** dash (stamina) · **H:** hint path (+3s) · **P:** pause · **M:** sound · **R:** restart
- Levels grow: bigger mazes, more keys, more sentries. Mazes are seeded —
  add `?seed=kunang-731&level=2` to replay or share one.
- All art is drawn on canvas and all sound is synthesized with WebAudio;
  there are no network requests and no build step.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/` modules:
  `maze.js` generation + routes, `render.js` drawing, `minimap.js` the
  filling map, `input.js`, `audio.js`, `particles.js`, `rng.js`, `main.js`)
- `screenshots/` — real browser renders of the game
- `main.ts` — Node 22 standard-library hand-in program: copies `game/` and
  `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
  `dossier.json` via `vendor/makefun-game.ts`

## License

MIT — see [LICENSE](LICENSE).
