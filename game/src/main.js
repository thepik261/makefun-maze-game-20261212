// main.js — Lentera Labirin game state and loop: level setup, smooth
// lantern-bearer movement (keys or click-to-walk), shadow sentries that
// patrol and chase, brass keys, stars, lantern oil, and the timed,
// step-counted run that ends at the glowing exit gate.

import { generateMaze, distanceField, findPath, deadEndsByDistance, farthestCell, canStep, cellIndex } from './maze.js';
import { makeRng, freshSeedWord } from './rng.js';
import { LanternAudio } from './audio.js';
import { ParticleField } from './particles.js';
import { drawScene, mazeView, LAYOUT } from './render.js';
import { bindInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const toastEl = document.getElementById('toast');
let toastTimer = 0;

/** Best time per level, kept across visits (guarded: storage may be off). */
function loadBest() {
  try {
    return JSON.parse(localStorage.getItem('lentera-best') || '{}') || {};
  } catch {
    return {};
  }
}

function saveBest(best) {
  try {
    localStorage.setItem('lentera-best', JSON.stringify(best));
  } catch {
    /* private mode: best times simply do not persist */
  }
}

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

/** How a level grows: bigger maze, more keys, more sentries, longer night. */
export function levelConfig(level) {
  return {
    cols: Math.min(35, 19 + (level - 1) * 2),
    rows: Math.min(23, 13 + (level - 1)),
    keys: level >= 4 ? 3 : level >= 2 ? 2 : 1,
    sentries: Math.min(5, Math.max(0, level - 1)),
    stars: 5 + level,
    oils: 2 + Math.floor(level / 2),
    braid: Math.min(0.3, 0.14 + level * 0.02),
    sentrySpeed: 2.5 + Math.min(1.1, level * 0.12),
  };
}

class LanternMaze {
  constructor() {
    const params = new URLSearchParams(location.search);
    this.audio = new LanternAudio();
    this.state = {
      screen: 'title',
      level: Math.max(1, parseInt(params.get('level') || '1', 10) || 1),
      seedWord: params.get('seed') || freshSeedWord(makeRng(String(Date.now()))),
      clock: 0,
      best: loadBest(),
      particles: new ParticleField(LAYOUT.width, LAYOUT.height),
      muted: false,
    };
    this.setupLevel(this.state.level);
    bindInput(canvas, this);
    // Exposed for play-testing in the browser console.
    window.Lentera = { state: this.state, game: this };
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Build a fresh maze for a level and reset the run counters. */
  setupLevel(level) {
    const s = this.state;
    const cfg = levelConfig(level);
    const rng = makeRng(`${s.seedWord}-level-${level}`);
    s.level = level;
    s.maze = generateMaze(cfg.cols, cfg.rows, rng, cfg.braid);
    s.start = { x: 0, y: s.maze.rows - 1 };
    const dist = distanceField(s.maze, s.start.x, s.start.y);
    s.exit = farthestCell(s.maze, dist);

    // Keys hide in far dead ends, spread apart; stars and oil fill the rest.
    const deadEnds = deadEndsByDistance(s.maze, dist)
      .filter((c) => !(c.x === s.exit.x && c.y === s.exit.y) && dist[cellIndex(s.maze, c.x, c.y)] > 6);
    const taken = new Set([cellIndex(s.maze, s.start.x, s.start.y), cellIndex(s.maze, s.exit.x, s.exit.y)]);
    const place = (candidates) => {
      for (const c of candidates) {
        const i = cellIndex(s.maze, c.x, c.y);
        if (!taken.has(i)) { taken.add(i); return { x: c.x, y: c.y, taken: false }; }
      }
      return null;
    };
    s.keys = [];
    const keySpots = deadEnds.filter((_, i) => i % Math.max(1, Math.floor(deadEnds.length / (cfg.keys + 1))) === 0);
    for (let k = 0; k < cfg.keys; k++) {
      const key = place([...keySpots.slice(k), ...deadEnds]);
      if (key) s.keys.push(key);
    }
    const shuffled = rng.shuffle([...s.maze.cells].filter((c) => dist[cellIndex(s.maze, c.x, c.y)] > 4));
    s.stars = Array.from({ length: cfg.stars }, () => place([...deadEnds, ...shuffled])).filter(Boolean);
    s.oils = Array.from({ length: cfg.oils }, () => place(shuffled)).filter(Boolean);

    s.player = {
      cx: s.start.x, cy: s.start.y,
      px: s.start.x + 0.5, py: s.start.y + 0.5,
      next: null, dir: null, wantDir: null, path: [], facing: 1, moving: false,
    };
    s.checkpoint = { ...s.start };
    s.sentries = [];
    for (let i = 0; i < cfg.sentries; i++) {
      const spot = shuffled.find((c) => dist[cellIndex(s.maze, c.x, c.y)] > cfg.cols * 0.7 &&
        !s.sentries.some((o) => Math.abs(o.cx - c.x) + Math.abs(o.cy - c.y) < 6)) || s.exit;
      s.sentries.push({
        cx: spot.x, cy: spot.y, px: spot.x + 0.5, py: spot.y + 0.5,
        next: null, path: [], speed: cfg.sentrySpeed * (0.9 + rng.next() * 0.25),
        phase: rng.range(0, Math.PI * 2), repath: 0,
      });
    }
    s.explored = new Set();
    s.time = 0;
    s.steps = 0;
    s.hearts = 3;
    s.oil = 100;
    s.stamina = 100;
    s.dashing = false;
    s.keysHeld = 0;
    s.starsGot = 0;
    s.score = 0;
    s.rating = 0;
    s.hintPath = null;
    s.hintUntil = 0;
    s.clickTarget = null;
    s.penaltyFlash = 0;
    s.penaltyText = '';
    s.invulnUntil = 0;
    s.lockedToastAt = -9;
    s.par = this.parTime();
    this.updateLantern();
    this.explore();
  }

  /** Par time from the shortest key-collecting route, at a brisk walk. */
  parTime() {
    const s = this.state;
    let at = s.start, route = 0;
    const remaining = [...s.keys];
    while (remaining.length > 0) {
      let best = null, bestLen = Infinity;
      for (const key of remaining) {
        const path = findPath(s.maze, at.x, at.y, key.x, key.y);
        if (path && path.length < bestLen) { best = key; bestLen = path.length; }
      }
      if (!best) break;
      route += bestLen;
      at = best;
      remaining.splice(remaining.indexOf(best), 1);
    }
    const toExit = findPath(s.maze, at.x, at.y, s.exit.x, s.exit.y);
    route += toExit ? toExit.length : 0;
    return Math.max(18, route / 4.4 + 6);
  }

  updateLantern() {
    const s = this.state;
    s.lanternRadius = 1.9 + (s.oil / 100) * 1.9;
  }

  /** The map fills: every cell inside the lantern's reach is explored. */
  explore() {
    const s = this.state;
    const r = s.lanternRadius;
    const cx = Math.floor(s.player.px), cy = Math.floor(s.player.py);
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        if (x < 0 || y < 0 || x >= s.maze.cols || y >= s.maze.rows) continue;
        if (Math.hypot(x + 0.5 - s.player.px, y + 0.5 - s.player.py) <= r + 0.4) {
          s.explored.add(cellIndex(s.maze, x, y));
        }
      }
    }
  }

  // ---- intent callbacks from input.js -------------------------------------
  wakeAudio() { this.audio.wake(); }
  steer(dir) {
    const p = this.state.player;
    p.wantDir = dir;
    if (dir) { p.path = []; this.state.clickTarget = null; }
  }
  setDash(on) { this.state.dashing = on; }
  walkTo(x, y) {
    const s = this.state;
    const path = findPath(s.maze, s.player.cx, s.player.cy, x, y);
    if (path) {
      s.player.path = path;
      s.player.wantDir = null;
      s.clickTarget = { x, y };
    }
  }
  confirm() {
    const s = this.state;
    this.wakeAudio();
    if (s.screen === 'title') { s.screen = 'playing'; toast(`Level ${s.level}: find the brass key${s.keys.length > 1 ? 's' : ''}!`); }
    else if (s.screen === 'won') { this.setupLevel(s.level + 1); s.screen = 'playing'; }
    else if (s.screen === 'lost') { this.setupLevel(s.level); s.screen = 'playing'; }
    else if (s.screen === 'paused') s.screen = 'playing';
  }
  togglePause() {
    const s = this.state;
    if (s.screen === 'playing') s.screen = 'paused';
    else if (s.screen === 'paused') s.screen = 'playing';
  }
  toggleSound() {
    this.wakeAudio();
    this.state.muted = this.audio.toggleMute();
    toast(this.state.muted ? 'Sound off' : 'Sound on');
  }
  restartLevel() {
    if (this.state.screen === 'title') return;
    this.setupLevel(this.state.level);
    this.state.screen = 'playing';
    toast('Back to the start of the maze.');
  }
  pressButton(id) {
    if (id === 'hint') this.useHint();
    else if (id === 'pause') this.togglePause();
    else if (id === 'sound') this.toggleSound();
    else if (id === 'restart') this.restartLevel();
  }

  /** A firefly trail to the nearest key (or the gate) — costs 3 seconds. */
  useHint() {
    const s = this.state;
    if (s.screen !== 'playing') return;
    const targets = s.keys.filter((k) => !k.taken);
    const goal = targets.length > 0
      ? targets.sort((a, b) =>
          (findPath(s.maze, s.player.cx, s.player.cy, a.x, a.y)?.length ?? 1e9) -
          (findPath(s.maze, s.player.cx, s.player.cy, b.x, b.y)?.length ?? 1e9))[0]
      : s.exit;
    s.hintPath = findPath(s.maze, s.player.cx, s.player.cy, goal.x, goal.y);
    s.hintUntil = s.clock + 3.6;
    s.time += 3;
    s.penaltyText = '+3s  hint';
    s.penaltyFlash = 1;
    this.audio.hint();
  }

  // ---- simulation ----------------------------------------------------------
  frame(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const s = this.state;
    s.clock += dt;
    if (s.screen === 'playing') this.update(dt);
    s.particles.update(dt, s.clock);
    if (s.penaltyFlash > 0) s.penaltyFlash = Math.max(0, s.penaltyFlash - dt * 0.7);
    drawScene(ctx, s, s.clock);
    requestAnimationFrame((t) => this.frame(t));
  }

  update(dt) {
    const s = this.state;
    s.time += dt;
    s.oil = Math.max(0, s.oil - dt * (100 / 150));
    this.updateLantern();
    this.movePlayer(dt);
    for (const sentry of s.sentries) this.moveSentry(sentry, dt);
    this.explore();
    this.checkSentryTouch();
  }

  playerSpeed() {
    const s = this.state;
    let speed = 6.4;
    if (s.oil <= 0) speed *= 0.68;
    if (s.dashing && s.stamina > 1 && s.player.moving) speed *= 1.5;
    return speed;
  }

  movePlayer(dt) {
    const s = this.state;
    const p = s.player;
    if (s.dashing && p.moving && s.stamina > 0) s.stamina = Math.max(0, s.stamina - dt * 34);
    else s.stamina = Math.min(100, s.stamina + dt * 24);

    if (!p.next) p.next = this.nextPlayerCell();
    p.moving = Boolean(p.next);
    if (!p.next) return;
    const tx = p.next.x + 0.5, ty = p.next.y + 0.5;
    const dx = tx - p.px, dy = ty - p.py;
    const dist = Math.hypot(dx, dy);
    const step = this.playerSpeed() * dt;
    if (dx !== 0) p.facing = Math.sign(dx);
    if (step >= dist) {
      p.px = tx; p.py = ty;
      p.cx = p.next.x; p.cy = p.next.y;
      p.next = null;
      s.steps++;
      this.audio.step();
      this.onEnterCell(p.cx, p.cy);
      p.next = this.nextPlayerCell();
      p.moving = Boolean(p.next);
    } else {
      p.px += (dx / dist) * step;
      p.py += (dy / dist) * step;
    }
  }

  /** Decide the next cell: click-path first, then steering, then momentum. */
  nextPlayerCell() {
    const s = this.state;
    const p = s.player;
    while (p.path.length > 0) {
      const head = p.path[0];
      if (head.x === p.cx && head.y === p.cy) { p.path.shift(); continue; }
      if (Math.abs(head.x - p.cx) + Math.abs(head.y - p.cy) === 1) {
        p.path.shift();
        if (p.path.length === 0) s.clickTarget = null;
        return head;
      }
      p.path = findPath(s.maze, p.cx, p.cy, s.clickTarget?.x ?? head.x, s.clickTarget?.y ?? head.y) || [];
      if (p.path.length === 0) break;
    }
    if (p.wantDir && canStep(s.maze, p.cx, p.cy, p.wantDir)) {
      p.dir = p.wantDir;
      return { x: p.cx + p.wantDir.dx, y: p.cy + p.wantDir.dy };
    }
    if (p.wantDir && p.dir !== p.wantDir && !canStep(s.maze, p.cx, p.cy, p.wantDir)) {
      if (s.clock - (s.bumpAt || 0) > 0.45) { s.bumpAt = s.clock; this.audio.bump(); }
    }
    if (p.dir && p.wantDir && canStep(s.maze, p.cx, p.cy, p.dir)) {
      return { x: p.cx + p.dir.dx, y: p.cy + p.dir.dy };
    }
    return null;
  }

  onEnterCell(x, y) {
    const s = this.state;
    const view = mazeView(s);
    const burstAt = (colour, count = 20) => s.particles.burst(
      view.x + (x + 0.5) * view.cell, view.y + (y + 0.5) * view.cell, { colour, count });
    for (const key of s.keys) {
      if (!key.taken && key.x === x && key.y === y) {
        key.taken = true;
        s.keysHeld++;
        s.checkpoint = { x, y };
        burstAt('#ffd166', 30);
        this.audio.key();
        if (s.keysHeld >= s.keys.length) {
          toast('The EXIT gate swings open!');
          this.audio.unlock();
        } else {
          toast(`Brass key ${s.keysHeld} of ${s.keys.length} — checkpoint set.`);
        }
      }
    }
    for (const star of s.stars) {
      if (!star.taken && star.x === x && star.y === y) {
        star.taken = true;
        s.starsGot++;
        burstAt('#ffe08a', 16);
        this.audio.star();
      }
    }
    for (const flask of s.oils) {
      if (!flask.taken && flask.x === x && flask.y === y) {
        flask.taken = true;
        s.oil = Math.min(100, s.oil + 45);
        burstAt('#7ff0dd', 18);
        this.audio.oil();
        toast('Lantern oil topped up.');
      }
    }
    if (x === s.exit.x && y === s.exit.y) {
      if (s.keysHeld >= s.keys.length) this.winLevel();
      else if (s.clock - s.lockedToastAt > 3) {
        s.lockedToastAt = s.clock;
        toast(`Locked — the gate wants ${s.keys.length - s.keysHeld} more brass key(s).`);
        this.audio.bump();
      }
    }
  }

  winLevel() {
    const s = this.state;
    s.screen = 'won';
    const timeBonus = Math.max(0, Math.round((s.par * 1.6 - s.time) * 12));
    s.score = s.starsGot * 150 + s.hearts * 200 + timeBonus + s.level * 100;
    s.rating = s.time <= s.par ? 3 : s.time <= s.par * 1.45 ? 2 : 1;
    const best = s.best[s.level];
    s.newBest = !best || s.time < best.time;
    if (s.newBest) {
      s.best[s.level] = { time: s.time, steps: s.steps };
      saveBest(s.best);
    }
    const view = mazeView(s);
    s.particles.burst(view.x + (s.exit.x + 0.5) * view.cell, view.y + (s.exit.y + 0.5) * view.cell,
      { colour: '#ffd98a', count: 70, speed: 210, life: 1.3, size: 3.2 });
    this.audio.win();
  }

  moveSentry(sentry, dt) {
    const s = this.state;
    if (!sentry.next) {
      sentry.repath -= dt;
      const distToPlayer = Math.abs(sentry.cx - s.player.cx) + Math.abs(sentry.cy - s.player.cy);
      if (sentry.path.length === 0 || (distToPlayer <= 6 && sentry.repath <= 0)) {
        sentry.repath = 0.8;
        const goal = distToPlayer <= 6
          ? { x: s.player.cx, y: s.player.cy }
          : { x: Math.floor(Math.random() * s.maze.cols), y: Math.floor(Math.random() * s.maze.rows) };
        sentry.path = findPath(s.maze, sentry.cx, sentry.cy, goal.x, goal.y) || [];
      }
      sentry.next = sentry.path.shift() || null;
      if (!sentry.next) return;
    }
    const tx = sentry.next.x + 0.5, ty = sentry.next.y + 0.5;
    const dx = tx - sentry.px, dy = ty - sentry.py;
    const dist = Math.hypot(dx, dy);
    const step = sentry.speed * dt;
    if (step >= dist) {
      sentry.px = tx; sentry.py = ty;
      sentry.cx = sentry.next.x; sentry.cy = sentry.next.y;
      sentry.next = null;
    } else {
      sentry.px += (dx / dist) * step;
      sentry.py += (dy / dist) * step;
    }
  }

  checkSentryTouch() {
    const s = this.state;
    if (s.clock < s.invulnUntil) return;
    for (const sentry of s.sentries) {
      if (Math.hypot(sentry.px - s.player.px, sentry.py - s.player.py) < 0.48) {
        s.hearts--;
        s.time += 5;
        s.penaltyText = '+5s  shadow touch!';
        s.penaltyFlash = 1;
        s.invulnUntil = s.clock + 2.5;
        this.audio.sting();
        const view = mazeView(s);
        s.particles.burst(view.x + s.player.px * view.cell, view.y + s.player.py * view.cell,
          { colour: '#ff7b8a', count: 26 });
        if (s.hearts <= 0) {
          s.screen = 'lost';
          this.audio.lose();
          return;
        }
        toast('A shadow sentry caught you — back to your checkpoint!');
        s.player.cx = s.checkpoint.x;
        s.player.cy = s.checkpoint.y;
        s.player.px = s.checkpoint.x + 0.5;
        s.player.py = s.checkpoint.y + 0.5;
        s.player.next = null;
        s.player.path = [];
        s.clickTarget = null;
        sentry.path = [];
        sentry.next = null;
        this.explore();
        return;
      }
    }
  }
}

new LanternMaze();
