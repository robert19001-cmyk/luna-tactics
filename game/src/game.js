// Battle orchestration: screens, the turn flow, animation scheduling, popups,
// banners and the command API the input layer drives. rules.js answers "what
// may happen"; this module decides "when it happens on screen" — the AI acts
// synchronously, so every effect is queued here with a timestamp.

import { ABILITIES, BOARD_X, BOARD_Y, TILE, GRID_W, GRID_H } from './config.js';
import { inBoard } from './map.js';
import {
  createGame, startRound, nextActor, finishActor, moveRange, pathTo,
  reachableAttackTargets, applyAttack, useAbility, abilityReady,
  abilityTargets, unitAt, checkOver,
} from './rules.js';
import { catTurn, allyAuto } from './ai.js';
import { createRng } from './rng.js';

const FADE = 11;          // display-position lerp stiffness (per second)
const FLASH_DECAY = 3.2;  // hit-flash decay (per second)
const POPUP_LIFE = 1.1;   // seconds a floating number lives

function newSeed() {
  return ((Math.random() * 4294967296) >>> 0) || 1212;
}

export function createSession(seed, audio) {
  const s = {
    seed: seed ?? newSeed(),
    audio: audio ?? null,
    screen: 'title',        // 'title' | 'battle' | 'win' | 'lose'
    phase: 'idle',          // 'idle' | 'allyTurn' | 'anim' | 'over'
    game: null,
    rng: null,
    currentId: null,
    selectedId: null,
    moved: false,           // the current ally already moved this action
    attacked: false,        // the current ally already struck this action
    forceAuto: false,       // END TURN: the rest of the round plays itself
    auto: false,            // screenshot autopilot: allies play too
    speed: 1,               // staging fast-forward
    disp: new Map(),        // id -> {x, y, alpha, flash}
    popups: [],
    banner: null,
    hover: null,
    cursor: { x: 1, y: 4 },
    help: false,
    now: 0,
    lastWave: 0,
  };
  let steps = [];           // animation queue: {at, fn} ascending by `at`

  // ---------------------------------------------------------------- utils --
  const unitById = (id) => s.game?.units.find((u) => u.id === id) ?? null;
  const currentUnit = () => (s.currentId == null ? null : unitById(s.currentId));
  const snd = (name) => s.audio?.play(name);

  function schedule(at, fn) {
    steps.push({ at, fn });
  }

  function drainSteps() {
    if (!steps.length) return;
    steps.sort((a, b) => a.at - b.at);
    const due = steps.filter((st) => st.at <= s.now);
    if (!due.length) return;
    steps = steps.filter((st) => st.at > s.now);
    for (const st of due) st.fn();
  }

  function ensureDisp() {
    for (const u of s.game.units) {
      if (!s.disp.has(u.id)) s.disp.set(u.id, { x: u.x, y: u.y, alpha: u.alive ? 1 : 0, flash: 0 });
    }
  }

  function popup(unitId, text, color, size) {
    const u = unitById(unitId);
    if (!u) return;
    s.popups.push({
      px: BOARD_X + (u.x + 0.5) * TILE,
      py: BOARD_Y + u.y * TILE,
      text, color: color ?? '#ffd97a', size: size ?? 16, t0: s.now,
    });
  }

  function showBanner(text, sub) {
    s.banner = { text, sub: sub ?? '', t0: s.now };
  }

  // ------------------------------------------------------------ timeline ---
  // Turns one AI event list into scheduled effects: moves walk, blows land
  // after the walk, and `done` fires once the whole action has played out.
  function scheduleEvents(events, done) {
    let t = s.now + 0.05;
    for (const e of events) {
      if (e.type === 'move') {
        const len = Math.max(1, e.path?.length || 1);
        const dur = Math.min(0.95, 0.13 * len + 0.12);
        schedule(t, () => snd('step'));
        t += dur;
      } else if (e.type === 'skip') {
        schedule(t, () => { popup(e.unit, 'scared ✦', '#b48ae0', 14); snd('fear'); });
        t += 0.55;
      } else if (e.type === 'ability') {
        const name = e.ability === 'treat' ? 'heal' : e.ability;
        schedule(t, () => snd(name));
        t += 0.4;
      } else if (e.type === 'hit' || e.type === 'counter') {
        schedule(t + 0.12, () => {
          const victim = unitById(e.target);
          const att = unitById(e.attacker);
          if (victim) {
            const d = s.disp.get(victim.id);
            if (d) d.flash = 1;
            popup(victim.id, `-${e.dmg}`, victim.side === 'ally' ? '#ff9d8a' : '#ffe08a');
          }
          snd(att?.side === 'ally' ? 'bark' : 'meow');
          if (e.killed) schedule(s.now + 0.22, () => snd('down'));
        });
        t += 0.45;
      } else if (e.type === 'miss') {
        schedule(t + 0.12, () => { popup(e.target, 'miss', '#9aa3b2', 13); snd('miss'); });
        t += 0.35;
      } else if (e.type === 'down') {
        schedule(t + 0.08, () => {
          const u = unitById(e.unit);
          if (u && !u.deathT) u.deathT = 0.001;
          snd('down');
        });
        t += 0.3;
      } else if (e.type === 'heal') {
        schedule(t + 0.08, () => { popup(e.unit, `+${e.amount}`, '#8ce0a0'); snd('heal'); });
        t += 0.35;
      } else if (e.type === 'fear') {
        schedule(t + 0.08, () => { popup(e.unit, '✦', '#b48ae0', 14); snd('fear'); });
        t += 0.3;
      } else if (e.type === 'guard') {
        schedule(t + 0.08, () => { popup(e.unit, '🛡', '#8ab4e0', 13); snd('guard'); });
        t += 0.3;
      }
      // 'attack' carries no extra fx — applyAttack already reported the blow.
    }
    schedule(t + 0.4, done);
  }

  // ------------------------------------------------------------- turn flow -
  function beginRound() {
    startRound(s.game, s.rng);
    s.forceAuto = false;
    if (s.game.waveIndex > s.lastWave) {
      s.lastWave = s.game.waveIndex;
      showBanner('THE CATS RETURN', `wave ${s.game.waveIndex} comes over the fence`);
      snd('wave');
    }
    advance();
  }

  function advance() {
    const over = checkOver(s.game);
    if (over) { forceEnd(over); return; }
    const u = nextActor(s.game);
    if (!u) {
      s.game.round += 1;
      beginRound();
      return;
    }
    s.currentId = u.id;
    if (u.side === 'cat' || s.auto || s.forceAuto) {
      runActor(u);
    } else {
      s.phase = 'allyTurn';
      s.selectedId = u.id;
      s.moved = false;
      s.attacked = false;
      s.cursor = { x: u.x, y: u.y };
    }
  }

  function runActor(u) {
    s.phase = 'anim';
    const events = [];
    if (u.side === 'cat') catTurn(s.game, u, s.rng, events);
    else allyAuto(s.game, u, s.rng, events);
    scheduleEvents(events, () => {
      finishActor(s.game);
      advance();
    });
  }

  function forceEnd(kind) {
    s.screen = kind;         // 'win' | 'lose'
    s.phase = 'over';
    s.currentId = null;
    s.selectedId = null;
    snd(kind === 'win' ? 'win' : 'lose');
  }

  // ------------------------------------------------------------- commands --
  function cmdStart() {
    s.game = createGame(s.seed);
    s.rng = createRng(s.seed >>> 0);
    s.disp = new Map();
    s.popups = [];
    steps = [];
    s.lastWave = s.game.waveIndex;
    s.screen = 'battle';
    s.help = false;
    ensureDisp();
    showBanner('DEFEND THE GARDEN', 'the cats are coming over the fence');
    snd('wave');
    s.audio?.unlock();
    s.audio?.startMusic();
    beginRound();
  }

  function cmdRestart() {
    s.seed = newSeed();
    cmdStart();
  }

  function cmdEndTurn() {
    if (s.screen !== 'battle' || s.phase !== 'allyTurn') return;
    snd('click');
    s.forceAuto = true;
    finishActor(s.game);
    advance();
  }

  function cmdAbility() {
    if (s.screen !== 'battle' || s.phase !== 'allyTurn') return;
    const u = currentUnit();
    if (!u || !abilityReady(s.game, u) || s.attacked) { snd('click'); return; }
    const ab = ABILITIES[u.ability];
    const targets = abilityTargets(s.game, u);
    const target = ab?.kind === 'heal' ? (targets[0] ?? null) : null;
    const events = [];
    if (useAbility(s.game, u, target, s.rng, events)) {
      events.push({ type: 'ability', unit: u.id, ability: u.ability });
      s.attacked = true;
      scheduleEvents(events, () => { finishActor(s.game); advance(); });
    } else {
      snd('click');
    }
  }

  function cmdWait() {
    if (s.screen !== 'battle' || s.phase !== 'allyTurn') return;
    snd('click');
    finishActor(s.game);
    advance();
  }

  function cmdMove(tx, ty) {
    const u = currentUnit();
    if (!u || s.moved || s.phase !== 'allyTurn') return false;
    const stops = moveRange(s.game, u);
    const key = `${tx},${ty}`;
    if (!stops.has(key) || (tx === u.x && ty === u.y)) return false;
    const path = pathTo(s.game, u, tx, ty);
    if (!path || !path.length) return false;
    u.x = tx; u.y = ty;
    s.moved = true;
    const dur = Math.min(0.95, 0.13 * path.length + 0.12);
    schedule(s.now + 0.03, () => snd('step'));
    schedule(s.now + dur + 0.05, () => {});
    s.cursor = { x: tx, y: ty };
    return true;
  }

  function cmdAttack(targetId) {
    const u = currentUnit();
    if (!u || s.attacked || s.phase !== 'allyTurn') return false;
    const reach = reachableAttackTargets(s.game, u);
    const found = reach.get(targetId);
    if (!found) return false;
    const events = [];
    const [sx, sy] = found.spot;
    if (sx !== u.x || sy !== u.y) {
      const path = pathTo(s.game, u, sx, sy);
      if (path && path.length) events.push({ type: 'move', unit: u.id, path });
      u.x = sx; u.y = sy;
    }
    applyAttack(s.game, u, found.target, s.rng, events);
    s.attacked = true;
    s.moved = true;
    scheduleEvents(events, () => { finishActor(s.game); advance(); });
    return true;
  }

  function clickTile(tx, ty) {
    if (s.screen === 'title') { cmdStart(); return; }
    if (s.screen === 'win' || s.screen === 'lose') { cmdRestart(); return; }
    if (s.screen !== 'battle' || s.phase !== 'allyTurn') return;
    const u = currentUnit();
    if (!u) return;
    const clicked = unitAt(s.game, tx, ty);
    if (clicked && clicked.side === 'ally') {
      if (clicked.id === u.id) { cmdWait(); return; }
      s.selectedId = clicked.id;
      snd('select');
      return;
    }
    if (clicked && clicked.side === 'cat') {
      if (!cmdAttack(clicked.id)) snd('click');
      return;
    }
    if (!s.moved && cmdMove(tx, ty)) snd('select');
    else snd('click');
  }

  function cmdConfirm() {
    if (s.screen === 'title') { cmdStart(); return; }
    if (s.screen === 'win' || s.screen === 'lose') { cmdRestart(); return; }
    if (s.help) { s.help = false; return; }
    if (s.screen !== 'battle' || s.phase !== 'allyTurn') return;
    const u = currentUnit();
    if (!u) return;
    const { x, y } = s.cursor;
    const clicked = unitAt(s.game, x, y);
    if (clicked && clicked.side === 'cat') { if (!cmdAttack(clicked.id)) snd('click'); return; }
    if (clicked && clicked.id === u.id) { cmdWait(); return; }
    if (!s.moved && cmdMove(x, y)) snd('select');
    else snd('click');
  }

  function moveCursor(dx, dy) {
    if (s.screen !== 'battle') return;
    s.cursor = {
      x: Math.max(0, Math.min(GRID_W - 1, s.cursor.x + dx)),
      y: Math.max(0, Math.min(GRID_H - 1, s.cursor.y + dy)),
    };
  }

  function toggleHelp(value) {
    s.help = value === undefined ? !s.help : Boolean(value);
  }

  function toggleMute() {
    const muted = s.audio ? s.audio.toggleMute() : true;
    return muted;
  }

  function escapeKey() {
    if (s.help) { s.help = false; return; }
    if (s.screen === 'battle' && s.phase === 'allyTurn') cmdWait();
  }

  function setHover(tile) { s.hover = tile; }
  function setAuto(on) {
    s.auto = Boolean(on);
    if (s.auto && s.screen === 'battle' && !steps.length
      && (s.phase === 'idle' || s.phase === 'allyTurn')) advance();
  }
  function setSpeed(n) { s.speed = n > 0 ? n : 1; }
  function setSeed(n) { s.seed = n >>> 0; }

  // ---------------------------------------------------------------- update --
  function update(dt) {
    const d = Math.min(0.05, dt) * s.speed;
    s.now += d;
    drainSteps();
    // Self-heal: autopilot on but nothing scheduled means an actor never
    // started (e.g. auto switched on while the squad sat parked). Wake it.
    if (s.screen === 'battle' && !steps.length && (s.auto || s.forceAuto)
      && (s.phase === 'idle' || s.phase === 'allyTurn')) advance();
    if (!s.game) return;
    ensureDisp();
    const k = 1 - Math.exp(-d * FADE);
    for (const u of s.game.units) {
      const dp = s.disp.get(u.id);
      if (!dp) continue;
      dp.x += (u.x - dp.x) * k;
      dp.y += (u.y - dp.y) * k;
      const targetAlpha = u.alive ? 1 : 0;
      dp.alpha += (targetAlpha - dp.alpha) * Math.min(1, d * 6);
      dp.flash = Math.max(0, dp.flash - d * FLASH_DECAY);
      if (!u.alive && u.deathT != null && u.deathT < 1.5) u.deathT += d;
    }
  }

  // ------------------------------------------------------------ view state -
  function viewState() {
    const battle = s.screen === 'battle';
    const u = battle && s.phase === 'allyTurn' ? currentUnit() : null;
    const ab = u?.ability ? ABILITIES[u.ability] : null;
    return {
      time: s.now,
      screen: s.screen,
      phase: s.phase,
      game: s.game,
      muted: s.audio ? s.audio.isMuted() : false,
      help: s.help,
      hover: s.hover,
      cursor: battle ? s.cursor : null,
      selectedId: u ? u.id : null,
      currentId: s.currentId,
      moveStops: u && !s.moved ? moveRange(s.game, u) : null,
      reachTargets: u && !s.attacked ? reachableAttackTargets(s.game, u) : null,
      healTargets: u && ab?.kind === 'heal' && abilityReady(s.game, u) ? abilityTargets(s.game, u) : null,
      disp: s.disp,
      popups: s.popups.filter((p) => s.now - p.t0 < POPUP_LIFE),
      banner: s.banner && s.now - s.banner.t0 < 2.3 ? s.banner : null,
    };
  }

  return {
    state: s,
    update,
    viewState,
    cmdStart, cmdRestart, cmdEndTurn, cmdAbility, cmdWait,
    cmdMove, cmdAttack, cmdConfirm, clickTile, moveCursor,
    toggleHelp, toggleMute, escapeKey,
    setHover, setAuto, setSpeed, setSeed,
    forceEnd,
  };
}