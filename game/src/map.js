// The garden map: parse MAP_ROWS into a tile grid and answer the questions
// rules.js asks of it (passable, terrain at, neighbours).

import { GRID_W, GRID_H, MAP_ROWS, TERRAIN } from './config.js';

export function buildTiles() {
  const tiles = [];
  for (let y = 0; y < GRID_H; y += 1) {
    const row = MAP_ROWS[y] ?? '............';
    const line = [];
    for (let x = 0; x < GRID_W; x += 1) {
      const ch = row[x] ?? '.';
      line.push(ch === '.' ? 'grass' : ch === 'f' ? 'flower' : ch === ',' ? 'dirt' : ch === 'b' ? 'bush' : ch === '~' ? 'water' : ch === 'r' ? 'rock' : 'grass');
    }
    tiles.push(line);
  }
  return tiles;
}

export function terrainAt(tiles, x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return 'rock';
  return tiles[y][x];
}

export function isPassable(tiles, x, y) {
  const t = terrainAt(tiles, x, y);
  return Boolean(TERRAIN[t] && TERRAIN[t].passable);
}

export function inBoard(x, y) {
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
}

export function neighbours(x, y) {
  return [ [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1] ].filter(([nx, ny]) => inBoard(nx, ny));
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}