// Luna's Last Stand — shared constants: the board, the canvas, terrain, the roster, the waves.
// Everything here is plain data; behaviour lives in rules.js, ai.js, render.js, game.js.

export const GRID_W = 12;
export const GRID_H = 9;
export const TILE = 64;

// Canvas layout: the board sits at (BOARD_X, BOARD_Y); the side panel holds the turn
// timeline, the selected unit's card and the ability buttons.
export const CANVAS_W = 1024;
export const CANVAS_H = 640;
export const BOARD_X = 16;
export const BOARD_Y = 40;
export const PANEL_X = BOARD_X + GRID_W * TILE + 24; // 808
export const PANEL_W = CANVAS_W - PANEL_X - 16;      // 200

export const COLORS = {
  bg: '#14121a',
  boardFrame: '#2a2438',
  panel: '#1d1926',
  panelText: '#e8e2d8',
  panelDim: '#9a92a8',
  grass: ['#4c7a3d', '#548443', '#476f39'],
  flower: '#6d9a4a',
  bush: '#33552c',
  water: '#2c5d7c',
  waterDeep: '#244d68',
  rock: '#6f6a77',
  dirt: '#8a6d4b',
  ally: '#f2ede2',
  allyDark: '#c9c0ae',
  cat: '#8d8794',
  catDark: '#5d5766',
  boss: '#3f3a4a',
  hp: '#79c05c',
  hpBack: '#332c3c',
  enemyHp: '#d06a5a',
  select: '#ffd76a',
  moveTint: 'rgba(96, 170, 255, 0.34)',
  attackTint: 'rgba(232, 96, 84, 0.34)',
  healTint: 'rgba(120, 220, 140, 0.36)',
  cursor: '#ffd76a',
  text: '#efe9dd',
  dim: '#a79fb4',
  good: '#8fd66f',
  bad: '#e2705c',
  gold: '#ffd76a',
};

// Terrain: passable, defence bonus, evasion chance, and whether it hides a unit
// (bushes do — a unit standing in a bush is harder to hit and shows a leaf icon).
export const TERRAIN = {
  grass:  { passable: true,  def: 0, evade: 0.00, hides: false },
  flower: { passable: true,  def: 0, evade: 0.00, hides: false },
  dirt:   { passable: true,  def: 0, evade: 0.00, hides: false },
  bush:   { passable: true,  def: 2, evade: 0.20, hides: true  },
  water:  { passable: false, def: 0, evade: 0.00, hides: false },
  rock:   { passable: false, def: 0, evade: 0.00, hides: false },
};

// The roster. `kind` drives the drawing; stats drive rules.js. Speed breaks ties
// in the action order — faster units act first each round.
export const UNITS = {
  luna: {
    name: 'Luna', kind: 'westie', side: 'ally', hero: true,
    hp: 30, atk: 7, def: 2, mov: 8, rng: 1, spd: 9,
    ability: 'howl', blurb: 'A Westie of infinite courage. Her howl rattles every cat within two tiles.',
  },
  biskup: {
    name: 'Biskup', kind: 'mastiff', side: 'ally',
    hp: 32, atk: 5, def: 3, mov: 5, rng: 1, spd: 5,
    ability: 'guard', blurb: 'An old mastiff who has napped through worse sieges. Guards adjacent allies.',
  },
  pierogi: {
    name: 'Pierogi', kind: 'bichon', side: 'ally',
    hp: 16, atk: 3, def: 1, mov: 6, rng: 2, spd: 7,
    ability: 'treat', blurb: 'A bichon frisé medic. Throws treats that stick. Heals at range two.',
  },
  tomcat: {
    name: 'Tomcat', kind: 'tomcat', side: 'cat',
    hp: 14, atk: 6, def: 1, mov: 6, rng: 1, spd: 6,
    ability: null, blurb: 'A fence-owning tomcat with something to prove.',
  },
  alley: {
    name: 'Alley cat', kind: 'alley', side: 'cat',
    hp: 10, atk: 4, def: 0, mov: 8, rng: 1, spd: 8,
    ability: null, blurb: 'Quick, loud, and here without permission.',
  },
  whiskers: {
    name: 'Big Whiskers', kind: 'coon', side: 'cat', boss: true,
    hp: 28, atk: 6, def: 2, mov: 5, rng: 1, spd: 4,
    ability: null, blurb: 'The maine coon behind the siege. Enormous. Unimpressed.',
  },
};

export const ABILITIES = {
  howl:  { name: 'Howl',  cd: 3, kind: 'fear',  radius: 2, desc: 'Cats within 2 tiles skip their next action.' },
  guard: { name: 'Guard', cd: 3, kind: 'guard', radius: 1, desc: 'Adjacent allies take −2 damage until Biskup’s next turn.' },
  treat: { name: 'Treat', cd: 2, kind: 'heal',  radius: 2, amount: 9, desc: 'Heal an ally within 2 tiles for 7.' },
};

// Waves: at the start of round 1 the first cat party is on the board; the
// reinforcement wave arrives when round `at` begins, at the listed tiles.
export const WAVES = [
  { at: 1, spawns: [ ['tomcat', 10, 2], ['tomcat', 10, 6], ['alley', 11, 3], ['alley', 11, 5] ] },
  { at: 3, spawns: [ ['whiskers', 11, 4], ['alley', 9, 0], ['alley', 9, 8] ] },
];

export const ALLY_SPAWNS = [ ['luna', 1, 4], ['biskup', 1, 3], ['pierogi', 1, 5] ];

// Hand-authored garden map (12 × 9). `.` grass, `f` flowers, `b` bush,
// `~` water, `r` rock, `,` dirt. Two ponds split the garden; the middle is
// open, rocks and bushes make the flanks worth fighting over.
export const MAP_ROWS = [
  'r..b..~~..r.',
  '.f....~~.b..',
  '..,,,.....,b',
  'b.,r......f.',
  '..,,b,r,..,,',
  '.b,r......f.',
  '..,,,..~.b..',
  'r.b..~~...r.',
  '...f..~~.f..',
];