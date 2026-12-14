// Bootstrap: canvas, renderer, synthesised audio, the battle session and the
// rAF loop — plus the __luna hooks the screenshot staging drives.

import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createSession } from './game.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const audio = createAudio();
const session = createSession(null, audio);

attachInput(canvas, session, { audio, renderer });

let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  session.update(dt);
  renderer.draw(session.viewState());
  requestAnimationFrame(frame);
}
// Paint one frame immediately: if rAF is throttled (background/occluded tab),
// the canvas must not stay black.
session.update(0);
renderer.draw(session.viewState());
requestAnimationFrame(frame);

// Staging hooks: deterministic seeds, autopilot and fast-forward so the
// screenshots capture a real battle instead of an empty board.
window.__luna = {
  session,
  renderer,
  audio,
  start(seed) {
    if (seed != null) session.setSeed(seed);
    session.cmdStart();
  },
  auto(on) { session.setAuto(Boolean(on)); },
  fast(n) { session.setSpeed(n || 1); },
  end(kind) { session.forceEnd(kind === 'lose' ? 'lose' : 'win'); },
};