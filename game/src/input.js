// input.js — keyboard and mouse. WASD / arrows steer the lantern-bearer,
// clicking a corridor pathfinds there, and the panel buttons mirror the
// H / P / M / R keys. The game object receives plain intent callbacks.

import { DIRS } from './maze.js';
import { BUTTONS, mazeView } from './render.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function bindInput(canvas, game) {
  const held = new Set();

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      held.add(event.code);
      game.steer(KEY_DIRS[event.code]);
      game.wakeAudio();
      return;
    }
    switch (event.code) {
      case 'ShiftLeft': case 'ShiftRight': game.setDash(true); break;
      case 'Enter': case 'Space': event.preventDefault(); game.confirm(); break;
      case 'KeyH': game.useHint(); break;
      case 'KeyP': case 'Escape': game.togglePause(); break;
      case 'KeyM': game.toggleSound(); break;
      case 'KeyR': game.restartLevel(); break;
      default: break;
    }
    game.wakeAudio();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') game.setDash(false);
    if (KEY_DIRS[event.code]) {
      held.delete(event.code);
      // Fall back to any direction still held, else stop steering.
      const still = [...held].pop();
      game.steer(still ? KEY_DIRS[still] : null);
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    game.wakeAudio();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    for (const btn of BUTTONS) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        game.pressButton(btn.id);
        return;
      }
    }
    if (game.state.screen !== 'playing') { game.confirm(); return; }
    const view = mazeView(game.state);
    const cellX = Math.floor((x - view.x) / view.cell);
    const cellY = Math.floor((y - view.y) / view.cell);
    if (cellX >= 0 && cellY >= 0 && cellX < game.state.maze.cols && cellY < game.state.maze.rows) {
      game.walkTo(cellX, cellY);
    }
  });
}
