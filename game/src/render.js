// render.js — all canvas drawing for Lentera Labirin: the dusk hedge maze,
// the lantern-bearer, the glowing exit gate, shadow sentries, the HUD with
// its timed-and-counted run, and the title / win / pause panels.

import { cellIndex } from './maze.js';
import { drawMinimap, roundRect } from './minimap.js';

export const LAYOUT = {
  width: 1280,
  height: 720,
  headerH: 66,
  mazeBox: { x: 18, y: 80, w: 916, h: 622 },
  panel: { x: 950, y: 80, w: 312, h: 622 },
  minimap: { x: 968, y: 140, w: 276, h: 196 },
};

/** Clickable panel buttons (also bound to keys H / P / M / R). */
export const BUTTONS = [
  { id: 'hint', label: 'Hint path  H  (+3s)', x: 968, y: 556, w: 132, h: 38 },
  { id: 'pause', label: 'Pause  P', x: 1112, y: 556, w: 132, h: 38 },
  { id: 'sound', label: 'Sound  M', x: 968, y: 604, w: 132, h: 38 },
  { id: 'restart', label: 'Restart  R', x: 1112, y: 604, w: 132, h: 38 },
];

export const GOLD = '#f5c566';
export const CREAM = '#fff3d6';

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/** Where the maze sits on screen for this level: origin + cell size. */
export function mazeView(state) {
  const box = LAYOUT.mazeBox;
  const cell = Math.min(box.w / state.maze.cols, box.h / state.maze.rows);
  return {
    cell,
    x: box.x + (box.w - cell * state.maze.cols) / 2,
    y: box.y + (box.h - cell * state.maze.rows) / 2,
    w: cell * state.maze.cols,
    h: cell * state.maze.rows,
  };
}

const px = (view, cx) => view.x + cx * view.cell;
const py = (view, cy) => view.y + cy * view.cell;

/** Deterministic speckle so hedges and gravel never shimmer between frames. */
function speckle(seed) {
  let h = (seed * 2654435761) >>> 0;
  h ^= h >> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawScene(ctx, state, time) {
  const view = mazeView(state);
  drawBackdrop(ctx, time);
  drawHeader(ctx, state);
  drawMazeFloor(ctx, state, view);
  drawHintPath(ctx, state, view, time);
  drawHedges(ctx, state, view);
  drawExitGate(ctx, state, view, time);
  drawPickups(ctx, state, view, time);
  for (const sentry of state.sentries) drawSentry(ctx, state, view, sentry, time);
  drawPlayer(ctx, state, view, time);
  drawLanternLight(ctx, state, view, time);
  state.particles.drawFireflies(ctx, time);
  state.particles.drawSparks(ctx);
  drawPanel(ctx, state, time);
  if (state.screen !== 'playing') drawOverlay(ctx, state, time);
  if (state.penaltyFlash > 0) drawPenalty(ctx, state);
}

function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, LAYOUT.height);
  grad.addColorStop(0, '#1b2247');
  grad.addColorStop(0.55, '#141a38');
  grad.addColorStop(1, '#0d1128');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  // Early stars over the hedge tops.
  ctx.fillStyle = '#dfe6ff';
  for (let i = 0; i < 90; i++) {
    const x = speckle(i * 3 + 1) * LAYOUT.width;
    const y = speckle(i * 7 + 2) * 300;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time * 0.8 + i));
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  // A low dusk moon, top right of the maze.
  ctx.fillStyle = '#f7e7bd';
  ctx.beginPath(); ctx.arc(968, 36, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2247';
  ctx.beginPath(); ctx.arc(960, 31, 12, 0, Math.PI * 2); ctx.fill();
}

function hudChip(ctx, x, label, value, colour = CREAM) {
  roundRect(ctx, x, 12, 104, 44, 10);
  ctx.fillStyle = 'rgba(24,30,60,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,102,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fb0e8';
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(label, x + 52, 27);
  ctx.fillStyle = colour;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText(value, x + 52, 50);
}

function drawHeader(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('LENTERA LABIRIN', 20, 38);
  ctx.fillStyle = '#aebcf2';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('carry the lantern through the dusk hedge maze', 21, 58);
  const chips = [
    ['LEVEL', String(state.level)],
    ['TIME', formatTime(state.time)],
    ['STEPS', String(state.steps)],
    ['KEYS', `${state.keysHeld} / ${state.keys.length}`],
    ['STARS', `${state.starsGot} / ${state.stars.length}`],
  ];
  chips.forEach(([label, value], i) => hudChip(ctx, 372 + i * 112, label, value,
    label === 'KEYS' && state.keysHeld === state.keys.length ? '#8ff0b3' : CREAM));
  // Hearts, top right.
  ctx.font = '24px Georgia, serif';
  ctx.textAlign = 'right';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < state.hearts ? '#ff7b8a' : 'rgba(255,123,138,0.22)';
    ctx.fillText('♥', 1258 - i * 30, 46);
  }
}

function drawMazeFloor(ctx, state, view) {
  const { maze, explored } = state;
  roundRect(ctx, view.x - 10, view.y - 10, view.w + 20, view.h + 20, 16);
  ctx.fillStyle = '#0e1330';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,102,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const cell of maze.cells) {
    const seen = explored.has(cellIndex(maze, cell.x, cell.y));
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = seen ? (checker ? '#453a68' : '#4e4274') : (checker ? '#1a2044' : '#1e2549');
    ctx.fillRect(px(view, cell.x), py(view, cell.y), view.cell + 0.5, view.cell + 0.5);
    if (seen) {
      ctx.fillStyle = 'rgba(255,227,163,0.16)';
      for (let k = 0; k < 3; k++) {
        const sx = px(view, cell.x) + speckle(cell.x * 91 + cell.y * 57 + k) * view.cell;
        const sy = py(view, cell.y) + speckle(cell.x * 31 + cell.y * 113 + k) * view.cell;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
  // Start clearing, marked with a small stone ring.
  ctx.strokeStyle = 'rgba(255,243,214,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px(view, state.start.x + 0.5), py(view, state.start.y + 0.5), view.cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHedges(ctx, state, view) {
  const { maze, explored } = state;
  const segments = [];
  for (const cell of maze.cells) {
    const seenHere = explored.has(cellIndex(maze, cell.x, cell.y));
    const seen = (nx, ny) => seenHere ||
      (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows && explored.has(cellIndex(maze, nx, ny)));
    if (cell.walls.n) segments.push([cell.x, cell.y, cell.x + 1, cell.y, seen(cell.x, cell.y - 1)]);
    if (cell.walls.w) segments.push([cell.x, cell.y, cell.x, cell.y + 1, seen(cell.x - 1, cell.y)]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segments.push([cell.x + 1, cell.y, cell.x + 1, cell.y + 1, seenHere]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segments.push([cell.x, cell.y + 1, cell.x + 1, cell.y + 1, seenHere]);
  }
  const thick = Math.max(5, view.cell * 0.24);
  ctx.lineCap = 'round';
  // Shadow pass, then the hedge body, then a lit crest.
  for (const [pass, colour, width, dy] of [
    [0, 'rgba(5,8,20,0.55)', thick + 3, 3],
    [1, null, thick, 0],
    [2, null, thick * 0.42, -thick * 0.22],
  ]) {
    for (const [x1, y1, x2, y2, seen] of segments) {
      ctx.strokeStyle = colour ?? (pass === 1
        ? (seen ? '#256b4c' : '#2a3468')
        : (seen ? '#4fae7c' : '#39457e'));
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(px(view, x1), py(view, y1) + dy);
      ctx.lineTo(px(view, x2), py(view, y2) + dy);
      ctx.stroke();
    }
  }
  // Leaf speckles on the explored hedges.
  ctx.fillStyle = 'rgba(190,255,205,0.5)';
  for (const [x1, y1, x2, y2, seen] of segments) {
    if (!seen) continue;
    for (let k = 0; k < 3; k++) {
      const t = speckle((x1 * 131 + y1 * 71 + x2 * 17 + y2 * 37 + k * 13) | 0);
      const lx = px(view, x1 + (x2 - x1) * t) + (speckle(k + x1) - 0.5) * thick * 0.7;
      const ly = py(view, y1 + (y2 - y1) * t) + (speckle(k + y1) - 0.5) * thick * 0.7;
      ctx.beginPath(); ctx.arc(lx, ly, 1.7, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawExitGate(ctx, state, view, time) {
  const cx = px(view, state.exit.x + 0.5);
  const cy = py(view, state.exit.y + 0.5);
  const c = view.cell;
  const unlocked = state.keysHeld >= state.keys.length;
  // Beacon of light so the way out is findable through the dusk.
  const beam = ctx.createLinearGradient(cx, cy - c * 2.6, cx, cy);
  beam.addColorStop(0, 'rgba(255,209,102,0)');
  beam.addColorStop(1, unlocked ? 'rgba(255,209,102,0.5)' : 'rgba(255,209,102,0.28)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - c * 0.34, cy - c * 2.6, c * 0.68, c * 2.6);
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, c * 1.5);
  halo.addColorStop(0, unlocked ? 'rgba(255,224,150,0.85)' : 'rgba(255,209,102,0.45)');
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, c * 1.5, 0, Math.PI * 2); ctx.fill();
  // Stone arch with a glowing doorway.
  ctx.fillStyle = '#5b4a7a';
  roundRect(ctx, cx - c * 0.42, cy - c * 0.52, c * 0.84, c * 1.04, c * 0.34);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  const door = ctx.createLinearGradient(cx, cy - c * 0.44, cx, cy + c * 0.5);
  door.addColorStop(0, unlocked ? '#fff6d8' : '#8a6d3b');
  door.addColorStop(1, unlocked ? '#ffb747' : '#5f4a26');
  ctx.fillStyle = door;
  roundRect(ctx, cx - c * 0.3, cy - c * 0.4, c * 0.6, c * 0.92, c * 0.26);
  ctx.fill();
  if (!unlocked) {
    // Padlock: the gate wants its brass keys first.
    ctx.strokeStyle = '#2b2140';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy - c * 0.08, c * 0.13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#2b2140';
    roundRect(ctx, cx - c * 0.16, cy - c * 0.08, c * 0.32, c * 0.3, 3);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(cx, cy + c * 0.07, c * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  // EXIT sign, bobbing gently.
  const bob = Math.sin(time * 2.4) * 2;
  ctx.font = `700 ${Math.max(13, c * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(14,17,40,0.85)';
  const label = unlocked ? 'EXIT →' : 'EXIT 🔒';
  const w = ctx.measureText(label).width + 16;
  roundRect(ctx, cx - w / 2, cy - c * 1.06 + bob, w, Math.max(20, c * 0.58), 8);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffe3a3';
  ctx.fillText(label, cx, cy - c * 1.06 + bob + Math.max(15, c * 0.43));
}

function starPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPickups(ctx, state, view, time) {
  const c = view.cell;
  for (const star of state.stars) {
    if (star.taken) continue;
    const cx = px(view, star.x + 0.5), cy = py(view, star.y + 0.5) + Math.sin(time * 3 + star.x) * 2;
    ctx.fillStyle = 'rgba(255,224,138,0.3)';
    ctx.beginPath(); ctx.arc(cx, cy, c * 0.34, 0, Math.PI * 2); ctx.fill();
    starPath(ctx, cx, cy, c * 0.27);
    ctx.fillStyle = '#ffe08a';
    ctx.fill();
    ctx.strokeStyle = '#c98f2d';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (const flask of state.oils) {
    if (flask.taken) continue;
    const cx = px(view, flask.x + 0.5), cy = py(view, flask.y + 0.5);
    ctx.fillStyle = '#2ec4b6';
    roundRect(ctx, cx - c * 0.15, cy - c * 0.2, c * 0.3, c * 0.44, c * 0.1);
    ctx.fill();
    ctx.fillStyle = '#b8fff4';
    ctx.fillRect(cx - c * 0.15, cy - c * 0.02, c * 0.3, c * 0.1);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(cx - c * 0.08, cy - c * 0.32, c * 0.16, c * 0.13);
  }
  for (const key of state.keys) {
    if (key.taken) continue;
    const cx = px(view, key.x + 0.5), cy = py(view, key.y + 0.5) + Math.sin(time * 2.6 + key.y) * 2.4;
    ctx.fillStyle = 'rgba(255,209,102,0.35)';
    ctx.beginPath(); ctx.arc(cx, cy, c * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(3, c * 0.1);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - c * 0.14, cy - c * 0.1, c * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - c * 0.04, cy);
    ctx.lineTo(cx + c * 0.3, cy + c * 0.26);
    ctx.moveTo(cx + c * 0.18, cy + c * 0.15);
    ctx.lineTo(cx + c * 0.3, cy + c * 0.06);
    ctx.moveTo(cx + c * 0.28, cy + c * 0.24);
    ctx.lineTo(cx + c * 0.4, cy + c * 0.15);
    ctx.stroke();
  }
}

function drawHintPath(ctx, state, view, time) {
  if (!state.hintPath || time > state.hintUntil) return;
  ctx.save();
  ctx.fillStyle = '#8ff0b3';
  state.hintPath.forEach((cell, i) => {
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * 5 - i * 0.55));
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(px(view, cell.x + 0.5), py(view, cell.y + 0.5), Math.max(3, view.cell * 0.13), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  if (state.clickTarget) {
    ctx.strokeStyle = '#8ff0b3';
    ctx.lineWidth = 2;
    const cx = px(view, state.clickTarget.x + 0.5), cy = py(view, state.clickTarget.y + 0.5);
    ctx.beginPath(); ctx.arc(cx, cy, view.cell * 0.3, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawSentry(ctx, state, view, sentry, time) {
  const cx = px(view, sentry.px);
  const cy = py(view, sentry.py) + Math.sin(time * 3.2 + sentry.phase) * 2.5;
  const c = view.cell;
  const seen = state.explored.has(cellIndex(state.maze, Math.floor(sentry.px), Math.floor(sentry.py)));
  ctx.save();
  ctx.globalAlpha = seen ? 1 : 0.35;
  const body = ctx.createRadialGradient(cx, cy - c * 0.1, 2, cx, cy, c * 0.5);
  body.addColorStop(0, '#4a3a6e');
  body.addColorStop(1, 'rgba(24,18,46,0.92)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - c * 0.34, cy + c * 0.42);
  ctx.quadraticCurveTo(cx - c * 0.42, cy - c * 0.34, cx, cy - c * 0.46);
  ctx.quadraticCurveTo(cx + c * 0.42, cy - c * 0.34, cx + c * 0.34, cy + c * 0.42);
  for (let i = 0; i < 4; i++) {
    const wx = cx + c * 0.34 - (i + 0.5) * c * 0.17;
    ctx.quadraticCurveTo(wx, cy + c * (0.28 + 0.12 * Math.sin(time * 6 + sentry.phase + i)), wx - c * 0.085, cy + c * 0.42);
  }
  ctx.closePath();
  ctx.fill();
  // Two ember eyes that track the lantern.
  const look = Math.sign(state.player.px - sentry.px) * c * 0.04;
  ctx.fillStyle = '#ff8fa0';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * c * 0.14 + look, cy - c * 0.12, Math.max(2.4, c * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, state, view, time) {
  const p = state.player;
  const cx = px(view, p.px);
  const cy = py(view, p.py);
  const c = view.cell;
  const bob = p.moving ? Math.abs(Math.sin(time * 13)) * c * 0.06 : Math.sin(time * 2.2) * c * 0.02;
  ctx.save();
  if (state.invulnUntil > time && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Soft shadow.
  ctx.fillStyle = 'rgba(5,8,20,0.45)';
  ctx.beginPath(); ctx.ellipse(cx, cy + c * 0.42, c * 0.3, c * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(cx, cy - c * 0.5, cx, cy + c * 0.45);
  cloak.addColorStop(0, '#e4572e');
  cloak.addColorStop(1, '#a83a1f');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - c * 0.52 - bob);
  ctx.quadraticCurveTo(cx + c * 0.36, cy - c * 0.1 - bob, cx + c * 0.3, cy + c * 0.42);
  ctx.quadraticCurveTo(cx, cy + c * 0.3, cx - c * 0.3, cy + c * 0.42);
  ctx.quadraticCurveTo(cx - c * 0.36, cy - c * 0.1 - bob, cx, cy - c * 0.52 - bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,227,163,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#7c2d18';
  ctx.beginPath(); ctx.arc(cx, cy - c * 0.34 - bob, c * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath(); ctx.arc(cx + p.facing * c * 0.04, cy - c * 0.32 - bob, c * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33241c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + p.facing * c * 0.04 + side * c * 0.065, cy - c * 0.34 - bob, Math.max(1.6, c * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
  // Scarf tail trailing behind.
  ctx.strokeStyle = '#f5c566';
  ctx.lineWidth = Math.max(3, c * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - p.facing * c * 0.1, cy - c * 0.16 - bob);
  ctx.quadraticCurveTo(cx - p.facing * c * 0.42, cy - c * 0.05 + Math.sin(time * 6) * 2,
    cx - p.facing * c * 0.5, cy + c * 0.14);
  ctx.stroke();
  // The lantern, held out front.
  const lx = cx + p.facing * c * 0.42;
  const ly = cy + c * 0.08 - bob + Math.sin(time * 5) * 1.6;
  ctx.strokeStyle = '#5b4632';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(cx + p.facing * c * 0.16, cy - c * 0.02 - bob); ctx.lineTo(lx, ly - c * 0.2); ctx.stroke();
  ctx.fillStyle = '#3a2c1c';
  roundRect(ctx, lx - c * 0.13, ly - c * 0.2, c * 0.26, c * 0.38, 4);
  ctx.fill();
  const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, c * 0.16);
  flame.addColorStop(0, '#fff6d8');
  flame.addColorStop(0.55, '#ffb747');
  flame.addColorStop(1, 'rgba(255,140,40,0.15)');
  ctx.fillStyle = flame;
  roundRect(ctx, lx - c * 0.09, ly - c * 0.14, c * 0.18, c * 0.26, 3);
  ctx.fill();
  ctx.restore();
}

function drawLanternLight(ctx, state, view, time) {
  const cx = px(view, state.player.px);
  const cy = py(view, state.player.py);
  const radius = view.cell * state.lanternRadius * (1 + Math.sin(time * 7) * 0.02);
  ctx.save();
  roundRect(ctx, view.x - 10, view.y - 10, view.w + 20, view.h + 20, 16);
  ctx.clip();
  // Warm pool of light around the bearer.
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
  warm.addColorStop(0, 'rgba(255,190,90,0.34)');
  warm.addColorStop(0.6, 'rgba(255,160,70,0.13)');
  warm.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(view.x - 10, view.y - 10, view.w + 20, view.h + 20);
  ctx.globalCompositeOperation = 'source-over';
  // Dusk closes in beyond the light.
  const dusk = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 2.5);
  dusk.addColorStop(0, 'rgba(8,10,28,0)');
  dusk.addColorStop(1, 'rgba(8,10,28,0.42)');
  ctx.fillStyle = dusk;
  ctx.fillRect(view.x - 10, view.y - 10, view.w + 20, view.h + 20);
  ctx.restore();
}

function drawPanel(ctx, state, time) {
  const panel = LAYOUT.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fillStyle = 'rgba(22,27,56,0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,102,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('MAP — PETA', 968, 112);
  ctx.fillStyle = '#aebcf2';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('the map fills as you explore', 968, 132);
  drawMinimap(ctx, state, LAYOUT.minimap, time);

  // Objective, in plain words.
  const need = state.keys.length - state.keysHeld;
  ctx.fillStyle = CREAM;
  ctx.font = '600 17px Georgia, serif';
  const objective = need > 0
    ? `Find ${need} brass key${need > 1 ? 's' : ''}, then reach the EXIT gate.`
    : 'The gate is open — run for the EXIT!';
  wrapText(ctx, objective, 968, 392, 276, 22);

  // Lantern oil + dash stamina bars.
  bar(ctx, 968, 430, 276, 'LANTERN OIL', state.oil / 100, state.oil < 25 ? '#ff7b8a' : '#ffb747');
  bar(ctx, 968, 466, 276, 'DASH  (hold Shift)', state.stamina / 100, '#7fd6a4');

  // Legend.
  ctx.font = '15px Georgia, serif';
  const legend = [
    ['#ffd166', 'exit gate — the way out'],
    ['#ffe9a8', 'brass key   ★ star   flask = oil'],
    ['#ff7b8a', 'shadow sentry — avoid! (+5s)'],
  ];
  legend.forEach(([colour, text], i) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(976, 504 + i * 20 - 5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cdd6ff';
    ctx.fillText(text, 990, 504 + i * 20);
  });

  for (const btn of BUTTONS) {
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10);
    ctx.fillStyle = 'rgba(42,50,96,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,197,102,0.45)';
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.font = '600 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(btn.id === 'sound' && state.muted ? 'Sound off  M' : btn.label, btn.x + btn.w / 2, btn.y + 24);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#8d9bd8';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`seed “${state.seedWord}” · WASD / arrows / click to walk`, 968, 668);
  if (state.best[state.level]) {
    ctx.fillText(`best level ${state.level}: ${formatTime(state.best[state.level].time)} · ${state.best[state.level].steps} steps`, 968, 688);
  }
}

function bar(ctx, x, y, w, label, fraction, colour) {
  ctx.fillStyle = '#9fb0e8';
  ctx.font = '700 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  roundRect(ctx, x, y + 6, w, 13, 7);
  ctx.fillStyle = 'rgba(10,13,32,0.9)';
  ctx.fill();
  if (fraction > 0.01) {
    roundRect(ctx, x + 2, y + 8, (w - 4) * Math.min(1, fraction), 9, 5);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawPenalty(ctx, state) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.penaltyFlash);
  ctx.fillStyle = '#ff7b8a';
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.penaltyText, LAYOUT.mazeBox.x + LAYOUT.mazeBox.w / 2, 150);
  ctx.restore();
}

function panelCard(ctx, w, h) {
  const x = (LAYOUT.mazeBox.x + LAYOUT.mazeBox.w / 2) - w / 2;
  const y = (LAYOUT.mazeBox.y + LAYOUT.mazeBox.h / 2) - h / 2;
  ctx.fillStyle = 'rgba(7,9,24,0.55)';
  ctx.fillRect(LAYOUT.mazeBox.x, LAYOUT.mazeBox.y, LAYOUT.mazeBox.w, LAYOUT.mazeBox.h);
  roundRect(ctx, x, y, w, h, 20);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#262e5c');
  grad.addColorStop(1, '#171d40');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y, w, h, cx: x + w / 2 };
}

function drawOverlay(ctx, state, time) {
  ctx.save();
  ctx.textAlign = 'center';
  if (state.screen === 'title') {
    const card = panelCard(ctx, 680, 530);
    ctx.fillStyle = GOLD;
    ctx.font = '700 52px Georgia, serif';
    ctx.fillText('LENTERA LABIRIN', card.cx, card.y + 78);
    ctx.fillStyle = '#cdd6ff';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText('the lantern maze — find the keys, outrun the shadows, reach the gate', card.cx, card.y + 112);
    ctx.fillStyle = CREAM;
    ctx.font = '19px Georgia, serif';
    const lines = [
      '🗝  Brass keys unlock the glowing EXIT gate.',
      '🗺  Your map fills in as you explore — watch it grow.',
      '⏱  Every run is timed and every step counted.',
      '👁  Shadow sentries patrol; a touch costs a heart and +5s.',
      '★  Stars and oil flasks hide in the dead ends.',
      '🏮  Endless seeded levels: mazes grow to 35×23, keys to three,',
      '      sentries to five — and the lantern oil runs thinner.',
      '🏅  Beat par for a gold lantern; best times are kept per level.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, card.cx, card.y + 158 + i * 32));
    ctx.fillStyle = '#aebcf2';
    ctx.font = '17px Georgia, serif';
    ctx.fillText('Move: WASD / arrow keys, or click a corridor to walk there', card.cx, card.y + 428);
    ctx.fillText('Shift dash · H hint (+3s) · P pause · M sound · R restart', card.cx, card.y + 454);
    const pulse = 0.75 + 0.25 * Math.sin(time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#8ff0b3';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText('Press ENTER or click to light the lantern', card.cx, card.y + 498);
  } else if (state.screen === 'won') {
    const card = panelCard(ctx, 620, 470);
    ctx.fillStyle = GOLD;
    ctx.font = '700 46px Georgia, serif';
    ctx.fillText(`LEVEL ${state.level} CLEAR!`, card.cx, card.y + 70);
    ctx.font = '44px Georgia, serif';
    ctx.fillText('★'.repeat(state.rating) + '☆'.repeat(3 - state.rating), card.cx, card.y + 124);
    const medal = state.rating === 3 ? '🏅 Gold lantern — under par!'
      : state.rating === 2 ? '🥈 Silver lantern' : '🥉 Bronze lantern';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'italic 21px Georgia, serif';
    ctx.fillText(medal, card.cx, card.y + 160);
    ctx.fillStyle = CREAM;
    ctx.font = '22px Georgia, serif';
    const best = state.best[state.level];
    const rows = [
      `Time  ${formatTime(state.time)}   (par ${formatTime(state.par)})`,
      `Steps  ${state.steps}      Stars  ${state.starsGot} / ${state.stars.length}`,
      `Map explored  ${Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100)}%`,
      `Score  ${state.score}`,
      best ? `Best on level ${state.level}  ${formatTime(best.time)}${state.newBest ? '  — new best!' : ''}` : '',
    ];
    rows.forEach((row, i) => ctx.fillText(row, card.cx, card.y + 206 + i * 37));
    ctx.fillStyle = '#8ff0b3';
    ctx.font = '700 25px Georgia, serif';
    ctx.fillText(`Press ENTER for level ${state.level + 1} — a bigger maze`, card.cx, card.y + 428);
  } else if (state.screen === 'lost') {
    const card = panelCard(ctx, 560, 360);
    ctx.fillStyle = '#ff7b8a';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('THE LANTERN WENT OUT', card.cx, card.y + 80);
    ctx.fillStyle = CREAM;
    ctx.font = '21px Georgia, serif';
    ctx.fillText(`Level ${state.level} · ${formatTime(state.time)} · ${state.steps} steps`, card.cx, card.y + 140);
    ctx.fillText('The shadows keep this maze tonight.', card.cx, card.y + 182);
    ctx.fillStyle = '#8ff0b3';
    ctx.font = '700 25px Georgia, serif';
    ctx.fillText('Press ENTER to try again', card.cx, card.y + 282);
  } else if (state.screen === 'paused') {
    const card = panelCard(ctx, 440, 250);
    ctx.fillStyle = GOLD;
    ctx.font = '700 42px Georgia, serif';
    ctx.fillText('PAUSED', card.cx, card.y + 84);
    ctx.fillStyle = CREAM;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(`${formatTime(state.time)} · ${state.steps} steps · level ${state.level}`, card.cx, card.y + 134);
    ctx.fillStyle = '#8ff0b3';
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('Press P or click to keep walking', card.cx, card.y + 196);
  }
  ctx.restore();
}
