# Lentera Labirin — endless seeded hedge mazes: brass keys, a filling map, shadow sentries, a dying lantern

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/thepik261/makefun-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/thepik261/makefun-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entered in the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

A complete, original maze game that plays offline in a desktop browser.
You are the lantern-bearer in a dusk hedge maze: find the brass keys hidden
in the dead ends, watch your map fill in as you explore, dodge the shadow
sentries, and reach the glowing EXIT gate before your lantern oil runs low.
Every run is timed and every step is counted.

- **Endless seeded levels** — mazes grow from 19×13 to 35×23 cells, brass
  keys from one to three, shadow sentries from none to five, and the
  lantern oil runs thinner every level. Share any maze with
  `?seed=kunang-731&level=2`.
- **A map that fills as you explore**, with explored percentage, a live
  objective line, and a legend for every marker.
- **Pressure from three sides** — draining lantern oil (top it up with
  flasks in the dead ends), patrolling sentries that chase when you are
  close (a touch costs a heart and +5s), and a par time to beat.
- **Gold / silver / bronze lantern medals** per level, score, star
  collecting, dash with stamina, a hint path that costs +3s, and best
  times kept per level between visits.
- Click-to-walk pathfinding or WASD/arrows, pause, synthesized WebAudio
  sound, particles — all art drawn on canvas, no network requests, no
  build step.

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
