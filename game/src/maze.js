// maze.js — procedural hedge-maze generation and route finding.
// A maze is a grid of cells; each cell knows its four walls. The generator
// carves a perfect maze with a recursive backtracker, then braids in a few
// loops so a wrong turn is a detour rather than a dead stop.

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

/** Generate a maze of cols x rows cells. braid = fraction of dead ends looped. */
export function generateMaze(cols, rows, rng, braid = 0.18) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells };
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].visited;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const next = cells[cellIndex(maze, cur.x + dir.dx, cur.y + dir.dy)];
    cur.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  braidMaze(maze, rng, braid);
  return maze;
}

/** Knock through some dead-end walls to create loops and shortcuts. */
function braidMaze(maze, rng, braid) {
  for (const cell of maze.cells) {
    if (wallCount(cell) !== 3 || rng.next() > braid) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && inBounds(maze, cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const dir = rng.pick(closed);
    cell.walls[dir.wall] = false;
    maze.cells[cellIndex(maze, cell.x + dir.dx, cell.y + dir.dy)].walls[dir.opposite] = false;
  }
}

export function wallCount(cell) {
  return (cell.walls.n ? 1 : 0) + (cell.walls.e ? 1 : 0) + (cell.walls.s ? 1 : 0) + (cell.walls.w ? 1 : 0);
}

/** Open neighbours of a cell: [{x, y, dir}] through missing walls. */
export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (!cell.walls[d.wall] && inBounds(maze, x + d.dx, y + d.dy)) {
      out.push({ x: x + d.dx, y: y + d.dy, dir: d });
    }
  }
  return out;
}

/** Can the walker step from (x,y) in direction dir without crossing a hedge? */
export function canStep(maze, x, y, dir) {
  if (!inBounds(maze, x, y)) return false;
  const cell = maze.cells[cellIndex(maze, x, y)];
  return !cell.walls[dir.wall] && inBounds(maze, x + dir.dx, y + dir.dy);
}

/** Breadth-first distances from a cell; -1 where unreachable. */
export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const nb of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, nb.x, nb.y);
      if (dist[i] === -1) {
        dist[i] = dist[cellIndex(maze, cur.x, cur.y)] + 1;
        queue.push(nb);
      }
    }
  }
  return dist;
}

/** Shortest route from (sx,sy) to (tx,ty) as a list of cells, start excluded. */
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[cellIndex(maze, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const nb of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, nb.x, nb.y);
      if (prev[i] === -2) {
        prev[i] = cellIndex(maze, cur.x, cur.y);
        queue.push(nb);
      }
    }
  }
  const target = cellIndex(maze, tx, ty);
  if (prev[target] === -2) return null;
  const path = [];
  for (let at = target; at !== -1; at = prev[at]) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
  }
  path.reverse();
  path.shift();
  return path;
}

/** Dead-end cells (three walls), farthest first — good hiding spots for keys. */
export function deadEndsByDistance(maze, dist) {
  return maze.cells
    .filter((c) => wallCount(c) === 3)
    .sort((a, b) => dist[cellIndex(maze, b.x, b.y)] - dist[cellIndex(maze, a.x, a.y)]);
}

/** The cell farthest (by route) from a start cell: where the exit gate stands. */
export function farthestCell(maze, dist) {
  let best = maze.cells[0], bestD = -1;
  for (const c of maze.cells) {
    const d = dist[cellIndex(maze, c.x, c.y)];
    if (d > bestD) { bestD = d; best = c; }
  }
  return { x: best.x, y: best.y, distance: bestD };
}
