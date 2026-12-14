// Everything that paints: the garden, the dogs, the cats, the side panel with
// the turn timeline, and the title / help / victory / defeat screens. Pure
// canvas 2D — every image is drawn from shapes at runtime, no files loaded.

import {
  GRID_W, GRID_H, TILE, CANVAS_W, CANVAS_H, BOARD_X, BOARD_Y, PANEL_X, PANEL_W,
  COLORS, TERRAIN, UNITS, ABILITIES,
} from './config.js';
import { manhattan } from './map.js';
import { livingUnits } from './rules.js';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (h ^ (h >>> 16)) >>> 0;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight, family) {
  ctx.font = `${weight || 'bold'} ${size}px ${family || "'Trebuchet MS', 'Segoe UI', sans-serif"}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- terrain ---

function drawTile(ctx, view, x, y) {
  const t = view.game.tiles[y][x];
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const h = hash2(x, y);
  const time = view.time;

  if (t === 'water') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, COLORS.water);
    g.addColorStop(1, COLORS.waterDeep);
    ctx.fillStyle = g;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190, 225, 245, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i += 1) {
      const wy = py + 18 + i * 22 + Math.sin(time * 1.6 + x * 1.1 + y * 0.7 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy + 5 * Math.sin(time * 2 + i + x), px + TILE - 8, wy);
      ctx.stroke();
    }
    return;
  }

  // ground
  const shade = (h % 3);
  ctx.fillStyle = t === 'dirt' ? COLORS.dirt : t === 'rock' ? COLORS.rock : COLORS.grass[shade];
  ctx.fillRect(px, py, TILE, TILE);

  if (t === 'grass' || t === 'flower' || t === 'dirt') {
    // grass speckles / dirt grains
    ctx.fillStyle = t === 'dirt' ? 'rgba(60,42,26,0.35)' : 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 5; i += 1) {
      const gx = px + ((h >> (i * 3)) % (TILE - 8)) + 4;
      const gy = py + ((h >> (i * 5 + 2)) % (TILE - 8)) + 4;
      ctx.fillRect(gx, gy, 2, 2);
    }
  }
  if (t === 'flower') {
    for (let i = 0; i < 4; i += 1) {
      const fx = px + 10 + ((h >> (i * 4)) % (TILE - 20));
      const fy = py + 10 + ((h >> (i * 6 + 1)) % (TILE - 20));
      const petal = ['#e86a8a', '#f2c14e', '#9a7ae0', '#f2f2f2'][(h + i) % 4];
      ctx.fillStyle = petal;
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2 + (h % 10) / 10;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 3.4, fy + Math.sin(a) * 3.4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f7d774';
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (t === 'rock') {
    ctx.fillStyle = '#57525f';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE / 2 + 4, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#847e8d';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2 - 4, py + TILE / 2 - 2, 18, 13, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,26,36,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 20, py + 30);
    ctx.lineTo(px + 30, py + 38);
    ctx.lineTo(px + 26, py + 46);
    ctx.stroke();
  }
  if (t === 'bush') {
    const sway = Math.sin(time * 1.3 + x * 2 + y) * 1.6;
    ctx.fillStyle = COLORS.bush;
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2 + sway * 0.4, py + TILE / 2 + 8, 26, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f6b36';
    for (let i = 0; i < 5; i += 1) {
      const bx = px + 12 + ((h >> (i * 3)) % (TILE - 24));
      const by = py + 14 + ((h >> (i * 5)) % 22);
      ctx.beginPath();
      ctx.arc(bx + sway * (0.3 + i * 0.1), by, 8 - (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#598a49';
    ctx.beginPath();
    ctx.arc(px + 22 + sway, py + 24, 6, 0, Math.PI * 2);
    ctx.arc(px + 40 - sway, py + 30, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // tile seams
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ------------------------------------------------------------------ units ---

function shadow(ctx, cx, cy, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, w, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Every creature is drawn facing `dir` (+1 right for the dogs, −1 left for the
// cats) from ellipses and arcs; the bob animation is baked into `lift`.
function drawCreature(ctx, unit, cx, cy, time, opts) {
  const dir = unit.side === 'ally' ? 1 : -1;
  const k = unit.kind;
  const flash = opts.flash ?? 0;
  const alpha = opts.alpha ?? 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy + (opts.lift ?? 0));

  const body = k === 'westie' || k === 'bichon' ? '#f4efe4'
    : k === 'mastiff' ? '#8a6f52'
    : k === 'tomcat' ? '#7d7787'
    : k === 'alley' ? '#c98d4e'
    : '#443e52'; // coon
  const dark = k === 'westie' || k === 'bichon' ? '#d8d0bd'
    : k === 'mastiff' ? '#6d563e'
    : k === 'tomcat' ? '#5d5768'
    : k === 'alley' ? '#a5713a'
    : '#2e2939';
  const big = k === 'mastiff' ? 1.18 : k === 'coon' ? 1.3 : k === 'alley' ? 0.86 : 1;

  shadow(ctx, 0, 0, 17 * big);

  // tail
  ctx.strokeStyle = dark;
  ctx.lineWidth = 5 * big;
  ctx.lineCap = 'round';
  const wag = Math.sin(time * (k === 'alley' ? 9 : 5) + unit.id) * 0.5;
  ctx.beginPath();
  ctx.moveTo(-14 * dir * big, 6 * big);
  ctx.quadraticCurveTo(-24 * dir * big, (k === 'coon' ? -8 : -2) * big + wag * 6, (-26 * dir * big) + (k === 'westie' || k === 'bichon' ? 4 * dir : 0), (-14 + wag * 8) * big);
  ctx.stroke();
  if (k === 'westie') { // plume tail tip
    ctx.fillStyle = '#f4efe4';
    ctx.beginPath();
    ctx.arc(-25 * dir * big, -13 * big + wag * 6, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // body
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 6 * big, 15 * big, 12 * big, 0, 0, Math.PI * 2);
  ctx.fill();
  if (k === 'westie' || k === 'bichon') { // fluffy skirt
    ctx.beginPath();
    ctx.ellipse(-2 * dir, 12 * big, 14 * big, 7 * big, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (k === 'mastiff') { // wrinkle
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 2); ctx.quadraticCurveTo(0, 6, 7, 2);
    ctx.stroke();
  }
  if (k === 'tomcat') { // tabby stripes
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-6 + i * 6, -2);
      ctx.quadraticCurveTo(-4 + i * 6, 4, -7 + i * 6, 10);
      ctx.stroke();
    }
  }

  // head
  const hx = 10 * dir * big;
  const hy = -8 * big;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(hx, hy, 11 * big, 0, Math.PI * 2);
  ctx.fill();
  // muzzle
  ctx.fillStyle = k === 'mastiff' ? '#5d4a35' : dark;
  ctx.beginPath();
  ctx.ellipse(hx + 7 * dir * big, hy + 4 * big, 6 * big, 4.6 * big, 0, 0, Math.PI * 2);
  ctx.fill();
  // nose
  ctx.fillStyle = k === 'mastiff' ? '#33261a' : '#2c2430';
  ctx.beginPath();
  ctx.arc(hx + 11 * dir * big, hy + 3 * big, 2.3 * big, 0, Math.PI * 2);
  ctx.fill();

  // ears
  ctx.fillStyle = dark;
  if (k === 'westie' || k === 'bichon') {
    // pointy pricked ears (westie) / floppy (bichon)
    if (k === 'westie') {
      ctx.beginPath();
      ctx.moveTo(hx - 7 * big, hy - 7 * big);
      ctx.lineTo(hx - 3 * big, hy - 16 * big);
      ctx.lineTo(hx + 1 * big, hy - 8 * big);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx + 3 * big, hy - 8 * big);
      ctx.lineTo(hx + 7 * big, hy - 16 * big);
      ctx.lineTo(hx + 10 * big, hy - 6 * big);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(hx - 8 * big, hy - 2 * big, 4.5 * big, 8 * big, 0.5 * dir, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(hx + 6 * big, hy - 6 * big, 4 * big, 7 * big, -0.4 * dir, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // cat ears: triangles
    ctx.beginPath();
    ctx.moveTo(hx - 8 * big, hy - 5 * big);
    ctx.lineTo(hx - 6 * big, hy - 15 * big);
    ctx.lineTo(hx - 1 * big, hy - 8 * big);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + 2 * big, hy - 8 * big);
    ctx.lineTo(hx + 7 * big, hy - 15 * big);
    ctx.lineTo(hx + 9 * big, hy - 4 * big);
    ctx.closePath(); ctx.fill();
    if (k === 'coon') { // lynx tips
      ctx.strokeStyle = '#d9d2e4';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hx - 6 * big, hy - 14 * big); ctx.lineTo(hx - 7 * big, hy - 19 * big);
      ctx.moveTo(hx + 7 * big, hy - 14 * big); ctx.lineTo(hx + 8 * big, hy - 19 * big);
      ctx.stroke();
    }
  }

  // eye
  const blink = (Math.sin(time * 1.7 + unit.id * 3) > 0.985) ? 0.2 : 1;
  ctx.fillStyle = k === 'coon' ? '#e8c34a' : unit.side === 'ally' ? '#31283a' : '#d8e86a';
  ctx.beginPath();
  ctx.ellipse(hx + 4 * dir * big, hy - 1 * big, 2.6 * big, 2.6 * big * blink, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191320';
  ctx.beginPath();
  ctx.ellipse(hx + 4.6 * dir * big, hy - 1 * big, 1.2 * big, 1.6 * big * blink, 0, 0, Math.PI * 2);
  ctx.fill();
  if (unit.side === 'cat') { // angry brow
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx + 1 * dir * big, hy - 5 * big);
    ctx.lineTo(hx + 7 * dir * big, hy - 3.4 * big);
    ctx.stroke();
  }

  // whiskers
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(hx + 9 * dir * big, hy + 4 * big + i * 2);
    ctx.lineTo(hx + 18 * dir * big, hy + 3 * big + i * 3.4);
    ctx.stroke();
  }

  // props
  if (k === 'bichon') { // medic satchel
    ctx.fillStyle = '#b3564f';
    rr(ctx, -10 * big, 2 * big, 12 * big, 9 * big, 3);
    ctx.fill();
    ctx.fillStyle = '#f2e9d8';
    ctx.fillRect(-6 * big, 4.6 * big, 4 * big, 1.6 * big);
    ctx.fillRect(-4.8 * big, 3.4 * big, 1.6 * big, 4 * big);
  }
  if (unit.hero) { // Luna's flower crown
    const cols = ['#e86a8a', '#f2c14e', '#9a7ae0'];
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.arc(hx - 6 * big + i * 5 * big * dir, hy - 10 * big + (i === 1 ? -1.5 : 0), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (unit.boss) { // Big Whiskers' collar of bells
    ctx.fillStyle = '#c9a24a';
    ctx.beginPath();
    ctx.arc(hx - 2 * dir, hy + 10 * big, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (flash > 0) {
    ctx.globalAlpha = alpha * flash * 0.85;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(2 * dir, 0, 22 * big, 20 * big, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function hpBar(ctx, unit, cx, cy) {
  const w = 40;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = COLORS.hpBack;
  rr(ctx, cx - w / 2, cy, w, 6, 3);
  ctx.fill();
  ctx.fillStyle = unit.side === 'ally' ? COLORS.hp : COLORS.enemyHp;
  if (frac > 0) {
    rr(ctx, cx - w / 2 + 1, cy + 1, (w - 2) * frac, 4, 2);
    ctx.fill();
  }
}

// ------------------------------------------------------------------ panel ---

function drawPanel(ctx, view) {
  const g = view.game;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, PANEL_X, BOARD_Y, PANEL_W, GRID_H * TILE, 10);
  ctx.fill();

  let y = BOARD_Y + 18;
  text(ctx, `ROUND ${g.round}`, PANEL_X + PANEL_W / 2, y, 20, COLORS.gold, 'center');
  y += 22;
  const catsLeft = livingUnits(g, 'cat').length;
  const waveTxt = g.waveIndex >= 2 ? 'final wave' : `wave ${g.waveIndex + 1} of 2`;
  text(ctx, `${catsLeft} cats left — ${waveTxt}`, PANEL_X + PANEL_W / 2, y, 12, COLORS.panelDim, 'center');
  y += 26;

  // turn timeline
  text(ctx, 'TURN ORDER', PANEL_X + 12, y, 11, COLORS.panelDim);
  y += 14;
  const order = (g.order ?? []).slice(g.orderIndex ?? 0, (g.orderIndex ?? 0) + 6);
  let tx = PANEL_X + 12;
  order.forEach((id, i) => {
    const u = g.units.find((x) => x.id === id);
    if (!u || !u.alive) return;
    const r = i === 0 ? 13 : 10;
    ctx.fillStyle = i === 0 ? COLORS.select : (u.side === 'ally' ? COLORS.ally : COLORS.cat);
    ctx.beginPath();
    ctx.arc(tx + r, y + r, r, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, u.name[0], tx + r, y + r + 1, i === 0 ? 14 : 11, '#241f2e', 'center');
    tx += r * 2 + 8;
  });
  y += 40;

  // selected unit card
  const sel = view.selectedId ? g.units.find((u) => u.id === view.selectedId) : null;
  if (sel) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(ctx, PANEL_X + 10, y, PANEL_W - 20, 118, 8);
    ctx.fill();
    text(ctx, sel.name.toUpperCase(), PANEL_X + 20, y + 16, 14, sel.side === 'ally' ? COLORS.ally : COLORS.cat);
    // hp bar
    const frac = Math.max(0, sel.hp / sel.maxHp);
    ctx.fillStyle = COLORS.hpBack;
    rr(ctx, PANEL_X + 20, y + 26, PANEL_W - 40, 8, 4); ctx.fill();
    ctx.fillStyle = sel.side === 'ally' ? COLORS.hp : COLORS.enemyHp;
    rr(ctx, PANEL_X + 21, y + 27, (PANEL_W - 42) * frac, 6, 3); ctx.fill();
    text(ctx, `${sel.hp}/${sel.maxHp} HP`, PANEL_X + PANEL_W - 20, y + 42, 10, COLORS.panelDim, 'right');
    const tile = g.tiles[sel.y][sel.x];
    text(ctx, `terrain: ${tile}`, PANEL_X + 20, y + 44, 10, COLORS.panelDim);
    text(ctx, `ATK ${sel.atk}   DEF ${sel.def}`, PANEL_X + 20, y + 60, 11, COLORS.panelText);
    text(ctx, `MOV ${sel.mov}   RNG ${sel.rng}   SPD ${sel.spd}`, PANEL_X + 20, y + 76, 11, COLORS.panelText);
    if (sel.ability) {
      const ab = ABILITIES[sel.ability];
      const ready = sel.cd === 0;
      text(ctx, `[${sel.side === 'ally' ? '1' : ''}] ${ab.name}${ready ? '' : ` (cd ${sel.cd})`}`, PANEL_X + 20, y + 96, 11, ready ? COLORS.good : COLORS.panelDim);
      text(ctx, ab.desc.slice(0, 34), PANEL_X + 20, y + 110, 9, COLORS.panelDim);
    }
    y += 130;
  } else {
    y += 8;
  }

  // end turn button
  const canEnd = view.phase === 'allyTurn';
  const bt = { x: PANEL_X + 14, y: BOARD_Y + GRID_H * TILE - 46, w: PANEL_W - 28, h: 34 };
  ctx.fillStyle = canEnd ? '#3d5a80' : '#2c2836';
  rr(ctx, bt.x, bt.y, bt.w, bt.h, 8);
  ctx.fill();
  text(ctx, 'END TURN  [Tab]', bt.x + bt.w / 2, bt.y + bt.h / 2, 13, canEnd ? '#dce8f5' : COLORS.panelDim, 'center');
  view.regions.push({ id: 'endTurn', ...bt });

  // hints + mute
  text(ctx, view.muted ? 'muted [M]' : 'sound [M]', PANEL_X + PANEL_W / 2, bt.y - 12, 10, COLORS.panelDim, 'center');
  view.regions.push({ id: 'mute', x: PANEL_X + PANEL_W / 2 - 40, y: bt.y - 20, w: 80, h: 16 });

  text(ctx, 'H help · R restart', PANEL_X + PANEL_W / 2, BOARD_Y + GRID_H * TILE + 16, 10, COLORS.panelDim, 'center');
}

// ----------------------------------------------------------------- screens ---

function drawTitle(ctx, view) {
  const time = view.time;
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#191430');
  sky.addColorStop(0.6, '#2c2140');
  sky.addColorStop(1, '#3a2c46');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // stars
  for (let i = 0; i < 90; i += 1) {
    const h = hash2(i, 7);
    const sx = (h % CANVAS_W);
    const sy = ((h >> 8) % (CANVAS_H * 0.6));
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.4 + i));
    ctx.fillStyle = `rgba(255,250,220,${0.25 + tw * 0.5})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  // moon
  ctx.fillStyle = '#f4ecc8';
  ctx.beginPath();
  ctx.arc(830, 120, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(210,200,160,0.5)';
  ctx.beginPath();
  ctx.arc(812, 104, 10, 0, Math.PI * 2);
  ctx.arc(848, 138, 7, 0, Math.PI * 2);
  ctx.fill();

  // fence
  ctx.fillStyle = '#241d30';
  ctx.fillRect(0, 470, CANVAS_W, 170);
  for (let i = 0; i < 14; i += 1) {
    const fx = 20 + i * 74;
    ctx.fillStyle = '#2e2540';
    ctx.fillRect(fx, 400, 26, 120);
    ctx.beginPath();
    ctx.moveTo(fx, 400); ctx.lineTo(fx + 13, 384); ctx.lineTo(fx + 26, 400);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#241d30';
  ctx.fillRect(0, 430, CANVAS_W, 10);
  ctx.fillRect(0, 470, CANVAS_W, 8);

  // cat eyes glowing behind the fence
  const eyes = [[120, 452], [300, 448], [560, 455], [720, 450], [940, 452]];
  eyes.forEach(([ex, ey], i) => {
    const blink = Math.sin(time * 1.1 + i * 2.2) > -0.85 ? 1 : 0.15;
    ctx.fillStyle = `rgba(216,232,106,${0.75 * blink})`;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 5, 3.4 * blink, 0, 0, Math.PI * 2);
    ctx.ellipse(ex + 16, ey, 5, 3.4 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Luna howling on the fence post
  const luna = { id: 0, kind: 'westie', side: 'ally', hero: true };
  ctx.save();
  ctx.translate(430, 372);
  ctx.scale(2.4, 2.4);
  ctx.rotate(-0.25);
  drawCreature(ctx, luna, 0, 0, time, { lift: Math.sin(time * 2) * 1.5 });
  // howl note music
  ctx.restore();
  for (let i = 0; i < 3; i += 1) {
    const ny = 250 - i * 34 - (time * 26 % 34);
    ctx.fillStyle = `rgba(255,235,170,${0.6 - i * 0.16})`;
    text(ctx, '♪', 470 + i * 26, ny, 18 + i * 3, `rgba(255,235,170,${0.6 - i * 0.16})`);
  }

  text(ctx, "LUNA'S LAST STAND", CANVAS_W / 2, 120, 54, COLORS.gold, 'center', 'bold', "Georgia, 'Times New Roman', serif");
  text(ctx, 'a garden tactics skirmish', CANVAS_W / 2, 168, 18, '#cfc6e0', 'center', 'normal');
  text(ctx, 'The cats are coming over the fence. Three dogs. One garden.', CANVAS_W / 2, 200, 14, COLORS.panelDim, 'center', 'normal');

  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  text(ctx, 'press ENTER or click to defend the garden', CANVAS_W / 2, 560, 17, `rgba(255,215,106,${pulse})`, 'center');
  text(ctx, 'mouse: select · move · attack      keyboard: WASD/arrows · Enter · Tab · Z · H', CANVAS_W / 2, 596, 12, COLORS.panelDim, 'center', 'normal');
  view.regions.push({ id: 'start', x: 0, y: 0, w: CANVAS_W, h: CANVAS_H });
}

function drawHelp(ctx, view) {
  ctx.fillStyle = 'rgba(10,8,16,0.86)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  let y = 84;
  text(ctx, 'HOW TO HOLD THE GARDEN', cx, y, 26, COLORS.gold, 'center');
  y += 40;
  const lines = [
    'Your dogs act in turn order (speed decides). When a dog’s icon lights up,',
    'it is your move. Click the dog, click a blue tile to walk, then click a red-ringed',
    'cat to bite — or press 1 for its special ability. Tab ends the turn early.',
    '',
    'LUNA — howl [1]: every cat within 2 tiles loses its next action (3-turn cooldown).',
    'BISKUP — guard [1]: allies next to him take −2 damage until his next turn.',
    'PIEROGI — treat [1]: heals the most wounded ally within 2 tiles for 7.',
    '',
    'Bushes give +2 defence and 20% dodge — park someone in one. Water and rocks',
    'block the way. If Luna goes down, the garden falls. Clear every cat to win.',
    '',
    'Mouse: click to select / move / attack.   Z: undo a move.   N: next dog.',
    'M: sound.   H or Esc: close this.   R: restart the battle.',
  ];
  for (const l of lines) { text(ctx, l, cx, y, 14, COLORS.panelText, 'center', 'normal'); y += 24; }
  view.regions.push({ id: 'helpClose', x: 0, y: 0, w: CANVAS_W, h: CANVAS_H });
}

function drawEndOverlay(ctx, view) {
  ctx.fillStyle = 'rgba(10,8,16,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  const win = view.screen === 'win';
  text(ctx, win ? 'THE GARDEN IS SAFE' : 'LUNA HAS FALLEN', cx, 220, 46, win ? COLORS.gold : '#e2705c', 'center', 'bold', "Georgia, serif");
  text(ctx, win ? 'The cats retreat over the fence, tails high but dignity higher.' : 'The cats pour through the gate. The roses will not forgive you.', cx, 272, 15, COLORS.panelText, 'center', 'normal');
  const catsDown = view.stats?.catsDown ?? 0;
  text(ctx, `cats sent packing: ${catsDown}   ·   rounds: ${view.game?.round ?? 1}`, cx, 320, 14, COLORS.panelDim, 'center', 'normal');
  const pulse = 0.6 + 0.4 * Math.sin(view.time * 3);
  text(ctx, 'press R to fight again', cx, 380, 17, `rgba(255,215,106,${pulse})`, 'center');
  view.regions.push({ id: 'restart', x: 0, y: 0, w: CANVAS_W, h: CANVAS_H });
}

function drawBanner(ctx, view) {
  if (!view.banner) return;
  const b = view.banner;
  const t = (view.time - b.t0);
  if (t > 2.2) { view.banner = null; return; }
  const slide = Math.min(1, t * 5);
  const a = t > 1.7 ? Math.max(0, 1 - (t - 1.7) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(20,14,30,0.88)';
  const bw = 560 * slide;
  ctx.fillRect(BOARD_X + (GRID_W * TILE) / 2 - bw / 2, 250, bw, 74);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(BOARD_X + (GRID_W * TILE) / 2 - bw / 2, 250, bw, 74);
  text(ctx, b.text, BOARD_X + (GRID_W * TILE) / 2, 276, 24, COLORS.gold, 'center');
  text(ctx, b.sub, BOARD_X + (GRID_W * TILE) / 2, 304, 13, COLORS.panelText, 'center', 'normal');
  ctx.restore();
}

function drawPopups(ctx, view) {
  for (const p of view.popups ?? []) {
    const t = (view.time - p.t0) / 1.1;
    if (t > 1) continue;
    const y = p.py - 26 - t * 30;
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    text(ctx, p.text, p.px, y, p.size ?? 16, p.color, 'center');
    ctx.restore();
  }
  const ps = view.popups ?? [];
  for (let i = ps.length - 1; i >= 0; i -= 1) {
    if ((view.time - ps[i].t0) >= 1.1) ps.splice(i, 1);
  }
  view.popups = ps;
}

// ------------------------------------------------------------------- main ---

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { regions: [] };

  function draw(v) {
    view.regions = [];
    view.time = v.time ?? performance.now() / 1000;
    view.phase = v.phase ?? view.phase;
    view.muted = Boolean(v.muted);
    if (v.popups) view.popups = v.popups;
    if (v.banner) view.banner = v.banner;
    view.game = v.game ?? view.game;
    view.screen = v.screen ?? view.screen;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (v.screen === 'title') {
      drawTitle(ctx, view);
      return;
    }

    // board frame
    ctx.fillStyle = COLORS.boardFrame;
    rr(ctx, BOARD_X - 6, BOARD_Y - 6, GRID_W * TILE + 12, GRID_H * TILE + 12, 10);
    ctx.fill();

    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) drawTile(ctx, v, x, y);
    }

    // movement / attack tints
    if (v.moveStops) {
      ctx.fillStyle = COLORS.moveTint;
      for (const key of v.moveStops.keys()) {
        const [x, y] = key.split(',').map(Number);
        ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (v.reachTargets) {
      for (const id of v.reachTargets.keys()) {
        const u = v.game.units.find((x) => x.id === id);
        if (!u || !u.alive) continue;
        ctx.strokeStyle = COLORS.attackTint;
        ctx.lineWidth = 3;
        ctx.strokeRect(BOARD_X + u.x * TILE + 3, BOARD_Y + u.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
    if (v.healTargets) {
      for (const u of v.healTargets) {
        ctx.strokeStyle = COLORS.healTint;
        ctx.lineWidth = 3;
        ctx.strokeRect(BOARD_X + u.x * TILE + 3, BOARD_Y + u.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
    // hover tile
    if (v.hover && v.screen === 'battle') {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(BOARD_X + v.hover.x * TILE + 1, BOARD_Y + v.hover.y * TILE + 1, TILE - 2, TILE - 2);
    }
    // keyboard cursor
    if (v.cursor && v.screen === 'battle') {
      ctx.strokeStyle = COLORS.cursor;
      ctx.lineWidth = 3;
      const px = BOARD_X + v.cursor.x * TILE;
      const py = BOARD_Y + v.cursor.y * TILE;
      const c = 12;
      ctx.beginPath();
      ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
      ctx.moveTo(px + TILE - 3 - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + c);
      ctx.moveTo(px + TILE - 3, py + TILE - 3 - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - c, py + TILE - 3);
      ctx.moveTo(px + 3 + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - c);
      ctx.stroke();
    }

    // units (painter's order by y)
    const drawn = v.game.units.filter((u) => u.alive || (u.deathT ?? 9) < 1);
    drawn.sort((a, b) => a.y - b.y);
    for (const u of drawn) {
      const d = v.disp?.get(u.id) ?? { x: u.x, y: u.y, alpha: u.alive ? 1 : 0, flash: 0 };
      const bob = Math.sin(view.time * 2.4 + u.id * 1.7) * 1.6;
      const cx = BOARD_X + (d.x + 0.5) * TILE;
      const cy = BOARD_Y + (d.y + 0.5) * TILE;
      // selection ring + current actor arrow
      if (v.selectedId === u.id) {
        ctx.strokeStyle = COLORS.select;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(BOARD_X + u.x * TILE + 3, BOARD_Y + u.y * TILE + 3, TILE - 6, TILE - 6);
        ctx.setLineDash([]);
      }
      if (v.currentId === u.id && v.screen === 'battle') {
        const ay = BOARD_Y + u.y * TILE - 10 + Math.sin(view.time * 5) * 3;
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.moveTo(cx, ay + 8);
        ctx.lineTo(cx - 7, ay);
        ctx.lineTo(cx + 7, ay);
        ctx.closePath();
        ctx.fill();
      }
      drawCreature(ctx, u, cx, cy, view.time, { lift: bob, flash: d.flash ?? 0, alpha: d.alpha ?? 1 });
      if ((d.alpha ?? 1) > 0.5) {
        hpBar(ctx, u, cx, BOARD_Y + u.y * TILE - 2);
        // status icons
        let ix = cx - 14;
        if (u.fearTurns > 0) { text(ctx, '✦', ix, cy - 24, 12, '#b48ae0', 'center'); ix += 14; }
        if (u.guardRound >= v.game.round) { text(ctx, '🛡', ix, cy - 24, 11, '#8ab4e0', 'center'); }
      }
    }

    drawPopups(ctx, view);
    drawBanner(ctx, view);
    drawPanel(ctx, view);

    if (v.help) drawHelp(ctx, view);
    if (v.screen === 'win' || v.screen === 'lose') drawEndOverlay(ctx, view);
  }

  return { draw, getRegions: () => view.regions };
}