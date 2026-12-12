// minimap.js — the parchment map in the side panel. It starts blank and
// fills in cell by cell as the lantern-bearer explores, so a screenshot
// mid-run shows exactly how much of the maze has been walked.

import { cellIndex } from './maze.js';

/** Draw the explored-so-far map inside box {x, y, w, h}. */
export function drawMinimap(ctx, state, box, time) {
  const { maze, explored } = state;
  ctx.save();
  // Parchment card.
  roundRect(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 16, 12);
  ctx.fillStyle = '#20264a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,102,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#12172f';
  ctx.fillRect(box.x, box.y, box.w, box.h);

  const cw = box.w / maze.cols;
  const ch = box.h / maze.rows;
  const total = maze.cols * maze.rows;

  // Explored corridors glow warm; the rest stays night-blue and blank.
  for (const cell of maze.cells) {
    if (!explored.has(cellIndex(maze, cell.x, cell.y))) continue;
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? '#4a4070' : '#53487c';
    ctx.fillRect(box.x + cell.x * cw, box.y + cell.y * ch, cw + 0.5, ch + 0.5);
  }
  // Hedge lines on the explored part.
  ctx.strokeStyle = '#7fd6a4';
  ctx.lineWidth = Math.max(1.4, cw * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const cell of maze.cells) {
    if (!explored.has(cellIndex(maze, cell.x, cell.y))) continue;
    const x0 = box.x + cell.x * cw, y0 = box.y + cell.y * ch;
    if (cell.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw, y0); }
    if (cell.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + ch); }
    if (cell.x === maze.cols - 1 && cell.walls.e) { ctx.moveTo(x0 + cw, y0); ctx.lineTo(x0 + cw, y0 + ch); }
    if (cell.y === maze.rows - 1 && cell.walls.s) { ctx.moveTo(x0, y0 + ch); ctx.lineTo(x0 + cw, y0 + ch); }
  }
  ctx.stroke();

  const dot = (cx, cy, r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(box.x + (cx + 0.5) * cw, box.y + (cy + 0.5) * ch, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // The exit is always marked — a way out worth finding.
  const pulse = 3.4 + Math.sin(time * 4) * 0.9;
  dot(state.exit.x, state.exit.y, pulse + 3.2, 'rgba(255,209,102,0.35)');
  dot(state.exit.x, state.exit.y, pulse, '#ffd166');
  // Keys appear once their corner of the maze has been seen.
  for (const key of state.keys) {
    if (!key.taken && explored.has(cellIndex(maze, key.x, key.y))) dot(key.x, key.y, 3, '#ffe9a8');
  }
  for (const sentry of state.sentries) {
    if (explored.has(cellIndex(maze, Math.floor(sentry.px), Math.floor(sentry.py)))) {
      dot(sentry.px - 0.5, sentry.py - 0.5, 2.8, '#ff7b8a');
    }
  }
  // You, with a soft lantern halo.
  dot(state.player.px - 0.5, state.player.py - 0.5, 7, 'rgba(255,183,71,0.4)');
  dot(state.player.px - 0.5, state.player.py - 0.5, 3.6, '#ffb747');
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(box.x + state.player.px * cw, box.y + state.player.py * ch, 3.6, 0, Math.PI * 2);
  ctx.stroke();

  // Explored percentage, so the filling map is counted too.
  const pct = Math.round((explored.size / total) * 100);
  ctx.fillStyle = '#cdd6ff';
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}% explored`, box.x + box.w, box.y + box.h + 26);
  ctx.restore();
  return pct;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
