// The cats' brain and the autopilot that stages screenshots. Both read the same
// rules.js answers; nothing here draws or touches the DOM.

import { ABILITIES } from './config.js';
import { manhattan, neighbours } from './map.js';
import {
  moveRange, reachableAttackTargets, enemiesInRange, livingUnits,
  pathTo, applyAttack, useAbility, abilityReady, abilityTargets,
} from './rules.js';

function scoreTarget(unit, t, rng) {
  let s = 0;
  if (t.hp <= unit.atk) s += 100;            // a kill is worth crossing the garden
  if (t.hero) s += 30;                       // Luna matters
  if (t.kind === 'pierogi') s += 18;         // the medic too
  s += (1 - t.hp / t.maxHp) * 24;            // finish the wounded
  s -= manhattan(unit.x, unit.y, t.x, t.y) * 1.5;
  return s + rng.next() * 0.5;               // seeded tie-break
}

function bestSpot(game, unit, goal, rng) {
  const stops = moveRange(game, unit);
  let best = null;
  let bestScore = Infinity;
  for (const key of stops.keys()) {
    const [x, y] = key.split(',').map(Number);
    const d = manhattan(x, y, goal.x, goal.y);
    const s = d + rng.next() * 0.4;
    if (s < bestScore) { bestScore = s; best = { x, y, key }; }
  }
  return best;
}

function actWithUnit(game, unit, rng, events) {
  // Attack from here if anything is in range; otherwise close the distance first.
  let reach = reachableAttackTargets(game, unit);
  if (reach.size === 0) {
    const foes = livingUnits(game, unit.side === 'ally' ? 'cat' : 'ally');
    if (foes.length) {
      foes.sort((a, b) => scoreTarget(unit, b, rng) - scoreTarget(unit, a, rng));
      const goal = foes[0];
      const spot = bestSpot(game, unit, goal, rng);
      if (spot && (spot.x !== unit.x || spot.y !== unit.y)) {
        const path = pathTo(game, unit, spot.x, spot.y);
        if (path && path.length) {
          unit.x = spot.x;
          unit.y = spot.y;
          events.push({ type: 'move', unit: unit.id, path });
        }
      }
      reach = reachableAttackTargets(game, unit);
    }
  }
  if (reach.size > 0) {
    let best = null;
    let bestScore = -Infinity;
    for (const { target, spot } of reach.values()) {
      const s = scoreTarget(unit, target, rng);
      if (s > bestScore) { bestScore = s; best = { target, spot }; }
    }
    if (best) {
      if (best.spot[0] !== unit.x || best.spot[1] !== unit.y) {
        unit.x = best.spot[0];
        unit.y = best.spot[1];
        events.push({ type: 'move', unit: unit.id, path: [] });
      }
      applyAttack(game, unit, best.target, rng, events);
      events.push({ type: 'attack', unit: unit.id, target: best.target.id });
    }
  }
}

export function catTurn(game, unit, rng, events) {
  if (unit.fearTurns > 0) {
    unit.fearTurns -= 1;
    events.push({ type: 'skip', unit: unit.id, why: 'fear' });
    return;
  }
  actWithUnit(game, unit, rng, events);
}

// The autopilot: drives the allied units when staging a screenshot, so the
// staged frame is a real battle a few turns in — and the same seed always
// stages the same frame.
export function allyAuto(game, unit, rng, events) {
  if (unit.fearTurns > 0) {
    unit.fearTurns -= 1;
    events.push({ type: 'skip', unit: unit.id, why: 'fear' });
    return;
  }
  const ab = unit.ability ? ABILITIES[unit.ability] : null;
  if (ab && abilityReady(game, unit)) {
    if (ab.kind === 'fear') {
      const near = abilityTargets(game, unit);
      if (near.length >= 2 && useAbility(game, unit, null, rng, events)) {
        events.push({ type: 'ability', unit: unit.id, ability: 'howl' });
        return;
      }
    } else if (ab.kind === 'guard') {
      const near = neighbours(unit.x, unit.y).filter(([nx, ny]) =>
        livingUnits(game, 'ally').some((a) => a.x === nx && a.y === ny));
      if (near.length >= 1 && useAbility(game, unit, null, rng, events)) {
        events.push({ type: 'ability', unit: unit.id, ability: 'guard' });
        return;
      }
    } else if (ab.kind === 'heal') {
      const hurt = abilityTargets(game, unit);
      if (hurt.length && useAbility(game, unit, hurt[0], rng, events)) {
        events.push({ type: 'ability', unit: unit.id, ability: 'treat' });
        return;
      }
    }
  }
  actWithUnit(game, unit, rng, events);
}

export function autoTurn(game, unit, rng, events) {
  if (unit.side === 'ally') allyAuto(game, unit, rng, events);
  else catTurn(game, unit, rng, events);
}