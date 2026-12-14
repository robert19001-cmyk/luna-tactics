// Pure rules: the battle state, movement ranges, targets, damage, the action
// timeline, waves, and the win/lose check. No drawing, no DOM, no I/O — the
// same functions serve the player, the cat AI and the screenshot autopilot.

import { UNITS, ABILITIES, WAVES, ALLY_SPAWNS, TERRAIN } from './config.js';
import { buildTiles, isPassable, manhattan, neighbours } from './map.js';

let nextId = 1;

function makeUnit(kind, x, y, round) {
  const base = UNITS[kind];
  return {
    id: nextId++,
    kind,
    side: base.side,
    name: base.name,
    hero: Boolean(base.hero),
    boss: Boolean(base.boss),
    hp: base.hp,
    maxHp: base.hp,
    atk: base.atk,
    def: base.def,
    mov: base.mov,
    rng: base.rng,
    spd: base.spd,
    ability: base.ability,
    cd: base.ability ? 0 : 0,
    x, y,
    alive: true,
    fearTurns: 0,
    guardRound: 0,   // an allied unit guarded through this round takes −2 damage
    actedRound: 0,   // last round this unit acted (one action per round)
    movedRound: 0,
  };
}

export function createGame(seed) {
  nextId = 1;
  const tiles = buildTiles();
  const units = [];
  for (const [kind, x, y] of ALLY_SPAWNS) units.push(makeUnit(kind, x, y, 1));
  const game = {
    seed,
    tiles,
    units,
    round: 1,
    waveIndex: 0,
    over: null, // 'win' | 'lose' | null
    log: [],
  };
  spawnWave(game);
  return game;
}

function freeSpotNear(game, x, y) {
  const taken = (tx, ty) => game.units.some((u) => u.alive && u.x === tx && u.y === ty);
  if (!taken(x, y) && isPassable(game.tiles, x, y)) return [x, y];
  for (let r = 1; r <= 4; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = x + dx, ty = y + dy;
        if (isPassable(game.tiles, tx, ty) && !taken(tx, ty)) return [tx, ty];
      }
    }
  }
  return [x, y];
}

export function spawnWave(game) {
  while (game.waveIndex < WAVES.length && WAVES[game.waveIndex].at <= game.round) {
    const wave = WAVES[game.waveIndex];
    for (const [kind, x, y] of wave.spawns) {
      const [fx, fy] = freeSpotNear(game, x, y);
      game.units.push(makeUnit(kind, fx, fy, game.round));
    }
    game.waveIndex += 1;
  }
}

export function livingUnits(game, side) {
  return game.units.filter((u) => u.alive && (!side || u.side === side));
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

// Breadth-first movement range. Allies pass through each other but only stop on
// free tiles; enemies block completely. Returns Map "x,y" -> steps.
export function moveRange(game, unit) {
  const reach = new Map();
  const start = `${unit.x},${unit.y}`;
  reach.set(start, 0);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    const [cx, cy, cost] = queue.shift();
    if (cost >= unit.mov) continue;
    for (const [nx, ny] of neighbours(cx, cy)) {
      const key = `${nx},${ny}`;
      if (reach.has(key)) continue;
      if (!isPassable(game.tiles, nx, ny)) continue;
      const occupant = unitAt(game, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      reach.set(key, cost + 1);
      queue.push([nx, ny, cost + 1]);
    }
  }
  // Tiles only passable-through drop out of the stop set.
  const stops = new Map();
  for (const [key, cost] of reach) {
    const [x, y] = key.split(',').map(Number);
    const occupant = unitAt(game, x, y);
    if (!occupant || occupant.id === unit.id) stops.set(key, cost);
  }
  return stops;
}

export function pathTo(game, unit, tx, ty) {
  // BFS shortest path storing parents (for the move animation).
  const start = `${unit.x},${unit.y}`;
  const target = `${tx},${ty}`;
  if (start === target) return [];
  const prev = new Map([[start, null]]);
  const queue = [[unit.x, unit.y]];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    for (const [nx, ny] of neighbours(cx, cy)) {
      const key = `${nx},${ny}`;
      if (prev.has(key)) continue;
      if (!isPassable(game.tiles, nx, ny)) continue;
      const occupant = unitAt(game, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      prev.set(key, `${cx},${cy}`);
      if (key === target) {
        const path = [];
        let k = key;
        while (k && k !== start) {
          const [px, py] = k.split(',').map(Number);
          path.unshift({ x: px, y: py });
          k = prev.get(k);
        }
        return path;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

export function enemiesInRange(game, unit, fromX, fromY) {
  const range = unit.rng;
  return livingUnits(game, unit.side === 'ally' ? 'cat' : 'ally').filter((t) =>
    manhattan(fromX, fromY, t.x, t.y) <= range);
}

export function attackTargets(game, unit) {
  return enemiesInRange(game, unit, unit.x, unit.y);
}

export function reachableAttackTargets(game, unit) {
  const stops = moveRange(game, unit);
  const found = new Map();
  const spots = [[unit.x, unit.y, null], ...[...stops.keys()].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return [x, y, k];
  })];
  for (const [x, y] of spots) {
    for (const t of enemiesInRange(game, unit, x, y)) {
      if (!found.has(t.id)) found.set(t.id, { target: t, spot: [x, y] });
    }
  }
  return found;
}

export function guardActive(game, unit) {
  return unit.guardRound >= game.round;
}

export function damageOf(game, attacker, defender, rng) {
  const tile = game.tiles[defender.y][defender.x];
  const terrain = TERRAIN[tile];
  let raw = attacker.atk - defender.def - terrain.def;
  raw += rng.int(-1, 1);
  if (guardActive(game, defender)) raw -= 2;
  // Adjacent ally of Luna: the Westie's bark-up bonus.
  if (attacker.side === 'ally' && livingUnits(game, 'ally').some((a) => a.id !== attacker.id && a.hero && manhattan(a.x, a.y, attacker.x, attacker.y) === 1)) raw += 1;
  const dodge = terrain.evade + (defender.kind === 'alley' ? 0.05 : 0);
  const hit = rng.next() >= dodge;
  return { hit, dmg: Math.max(1, raw), terrain };
}

export function applyAttack(game, attacker, defender, rng, events) {
  const roll = damageOf(game, attacker, defender, rng);
  if (!roll.hit) {
    events.push({ type: 'miss', attacker: attacker.id, target: defender.id });
    return 0;
  }
  defender.hp -= roll.dmg;
  events.push({ type: 'hit', attacker: attacker.id, target: defender.id, dmg: roll.dmg, killed: defender.hp <= 0 });
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    events.push({ type: 'down', unit: defender.id });
  } else if (manhattan(attacker.x, attacker.y, defender.x, defender.y) <= defender.rng) {
    const back = damageOf(game, defender, attacker, rng);
    if (back.hit) {
      attacker.hp -= Math.max(1, Math.floor(back.dmg * 0.6));
      events.push({ type: 'counter', attacker: defender.id, target: attacker.id, dmg: Math.max(1, Math.floor(back.dmg * 0.6)) });
      if (attacker.hp <= 0) {
        attacker.hp = 0;
        attacker.alive = false;
        events.push({ type: 'down', unit: attacker.id });
      }
    }
  }
  return roll.dmg;
}

export function useAbility(game, unit, target, rng, events) {
  const ab = ABILITIES[unit.ability];
  if (!ab || unit.cd > 0) return false;
  if (ab.kind === 'fear') {
    for (const c of livingUnits(game, 'cat')) {
      if (manhattan(unit.x, unit.y, c.x, c.y) <= ab.radius) {
        c.fearTurns = Math.max(c.fearTurns, 1);
        events.push({ type: 'fear', unit: c.id });
      }
    }
  } else if (ab.kind === 'guard') {
    for (const a of livingUnits(game, 'ally')) {
      if (manhattan(unit.x, unit.y, a.x, a.y) <= ab.radius) {
        a.guardRound = game.round + 1;
        events.push({ type: 'guard', unit: a.id });
      }
    }
  } else if (ab.kind === 'heal') {
    const t = target ?? weakestWithin(game, unit, ab.radius);
    if (t && t.hp < t.maxHp) {
      const healed = Math.min(ab.amount, t.maxHp - t.hp);
      t.hp += healed;
      events.push({ type: 'heal', unit: t.id, amount: healed });
    }
  }
  unit.cd = ab.cd;
  return true;
}

export function weakestWithin(game, unit, radius) {
  const hurt = livingUnits(game, unit.side).filter((a) => a.hp < a.maxHp && manhattan(unit.x, unit.y, a.x, a.y) <= radius);
  hurt.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
  return hurt[0] ?? null;
}

export function abilityReady(game, unit) {
  return Boolean(unit.ability) && unit.cd === 0;
}

export function abilityTargets(game, unit) {
  const ab = ABILITIES[unit.ability];
  if (!ab) return [];
  if (ab.kind === 'heal') {
    return livingUnits(game, unit.side).filter((a) => a.hp < a.maxHp && manhattan(unit.x, unit.y, a.x, a.y) <= ab.radius);
  }
  if (ab.kind === 'fear') {
    return livingUnits(game, 'cat').filter((c) => manhattan(unit.x, unit.y, c.x, c.y) <= ab.radius);
  }
  return [];
}

// The round's action order: speed first, ties and everything seeded.
export function actionOrder(game, rng) {
  const act = livingUnits(game).map((u) => ({ u, jitter: rng.next() }));
  act.sort((a, b) => (b.u.spd - a.u.spd) || (a.jitter - b.jitter));
  return act.map((e) => e.u.id);
}

export function startRound(game, rng) {
  spawnWave(game);
  for (const u of game.units) {
    if (!u.alive) continue;
    if (u.ability && u.cd > 0) u.cd -= 1;
  }
  game.order = actionOrder(game, rng);
  game.orderIndex = 0;
}

export function nextActor(game) {
  while (game.orderIndex < game.order.length) {
    const u = game.units.find((x) => x.id === game.order[game.orderIndex]);
    if (u && u.alive) return u;
    game.orderIndex += 1;
  }
  return null;
}

export function finishActor(game) {
  game.orderIndex += 1;
}

export function checkOver(game) {
  const cats = livingUnits(game, 'cat').length;
  const luna = game.units.find((u) => u.kind === 'luna');
  if (luna && !luna.alive) return 'lose';
  if (cats === 0 && game.waveIndex >= WAVES.length) return 'win';
  return null;
}