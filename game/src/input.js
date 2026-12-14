// Input: mouse (hover, click on tiles and panel buttons) and keyboard
// (cursor, confirm, end turn, ability, help, restart, mute). Everything ends
// up as a session command; this module owns no game state.

import { CANVAS_W, CANVAS_H, BOARD_X, BOARD_Y, TILE } from './config.js';
import { inBoard } from './map.js';

export function attachInput(canvas, session, api) {
  const { audio, renderer } = api;

  function toCanvas(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (CANVAS_W / (r.width || 1)),
      y: (ev.clientY - r.top) * (CANVAS_H / (r.height || 1)),
    };
  }

  function tileAt(p) {
    const x = Math.floor((p.x - BOARD_X) / TILE);
    const y = Math.floor((p.y - BOARD_Y) / TILE);
    return inBoard(x, y) ? { x, y } : null;
  }

  function regionAt(p) {
    const regions = renderer?.getRegions?.() ?? [];
    return regions.find(
      (rg) => p.x >= rg.x && p.x <= rg.x + rg.w && p.y >= rg.y && p.y <= rg.y + rg.h,
    ) ?? null;
  }

  const regionCommands = {
    start: () => session.cmdStart(),
    helpClose: () => session.toggleHelp(false),
    restart: () => session.cmdRestart(),
    endTurn: () => session.cmdEndTurn(),
    mute: () => session.toggleMute(),
  };

  canvas.addEventListener('pointermove', (ev) => {
    session.setHover(tileAt(toCanvas(ev)));
  });

  canvas.addEventListener('pointerleave', () => session.setHover(null));

  canvas.addEventListener('pointerdown', (ev) => {
    audio?.unlock();
    const p = toCanvas(ev);
    const rg = regionAt(p);
    if (rg && regionCommands[rg.id]) {
      regionCommands[rg.id]();
      audio?.play('click');
      return;
    }
    const t = tileAt(p);
    if (t) session.clickTile(t.x, t.y);
  });

  window.addEventListener('keydown', (ev) => {
    audio?.unlock();
    const k = ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(k)) {
      ev.preventDefault();
    }
    switch (k.length === 1 ? k.toLowerCase() : k) {
      case 'ArrowUp': case 'w': session.moveCursor(0, -1); break;
      case 'ArrowDown': case 's': session.moveCursor(0, 1); break;
      case 'ArrowLeft': case 'a': session.moveCursor(-1, 0); break;
      case 'ArrowRight': case 'd': session.moveCursor(1, 0); break;
      case 'Enter': case ' ': session.cmdConfirm(); break;
      case 'Tab': session.cmdEndTurn(); break;
      case 'z': session.cmdAbility(); break;
      case 'h': session.toggleHelp(); break;
      case 'r': session.cmdRestart(); break;
      case 'm': session.toggleMute(); break;
      case 'Escape': session.escapeKey(); break;
      default: break;
    }
  });
}