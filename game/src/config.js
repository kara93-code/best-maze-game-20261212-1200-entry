// config.js — the campaign: 3 acts, 12 named vaults, 36 keys, 9 wardens.
// Every number the title promises is counted from this table.

export const GAME_TITLE = 'THREADLIGHT';
export const GAME_TAGLINE = 'every wrong turn burns thread — backtrack your gold line and it pays you back';

export const ACTS = [
  {
    name: 'ACT I · THE SALTWORKS',
    lesson: 'Keys open the way out. Dead ends tangle your thread.',
    palette: {
      ink: '#0d1512', floorA: '#1d2b26', floorB: '#24362e', wall: '#7d8b74',
      wallDark: '#4c5a48', wallTop: '#b7c4a5', accent: '#57d9a3', danger: '#ff7a59',
      paper: '#f2e7c9', dim: '#9db8a8',
    },
  },
  {
    name: 'ACT II · THE FLOODED ARCHIVE',
    lesson: 'Sluice gates slam on a timer. Wardens patrol the stacks.',
    palette: {
      ink: '#0c101e', floorA: '#1b2340', floorB: '#232e52', wall: '#9aa7d9',
      wallDark: '#5d6aa3', wallTop: '#c9d2f5', accent: '#6fd3ff', danger: '#ff6f91',
      paper: '#e9ecff', dim: '#9aa7c9',
    },
  },
  {
    name: 'ACT III · THE EMBER CISTERN',
    lesson: 'Ember floors burn double thread. Spend flares, not steps.',
    palette: {
      ink: '#170d0b', floorA: '#2e1a14', floorB: '#3b2118', wall: '#8a5a44',
      wallDark: '#5c3826', wallTop: '#c08a63', accent: '#ffb347', danger: '#ff5347',
      paper: '#ffe9d2', dim: '#c9a184',
    },
  },
];

// cols/rows grow, keys stay 3 per vault (36 total), wardens arrive in act II
// and total 9 across the campaign, sluices and embers escalate per act.
export const VAULTS = [
  { name: 'Brine Gate',        act: 0, cols: 15, rows: 11, keys: 3, wardens: 0, sluices: 0, embers: 0,  braid: 0.10, seed: 1101 },
  { name: 'Salt Pantry',       act: 0, cols: 17, rows: 11, keys: 3, wardens: 0, sluices: 0, embers: 0,  braid: 0.12, seed: 1102 },
  { name: 'The Drying Loft',   act: 0, cols: 17, rows: 13, keys: 3, wardens: 0, sluices: 2, embers: 0,  braid: 0.14, seed: 1103 },
  { name: 'Cistern Stair',     act: 0, cols: 19, rows: 13, keys: 3, wardens: 1, sluices: 2, embers: 0,  braid: 0.14, seed: 1104 },
  { name: 'Drowned Index',     act: 1, cols: 19, rows: 13, keys: 3, wardens: 1, sluices: 3, embers: 0,  braid: 0.16, seed: 2201 },
  { name: 'Paper Vault',       act: 1, cols: 21, rows: 13, keys: 3, wardens: 1, sluices: 3, embers: 4,  braid: 0.16, seed: 2202 },
  { name: 'The Reading Deep',  act: 1, cols: 21, rows: 15, keys: 3, wardens: 1, sluices: 4, embers: 4,  braid: 0.18, seed: 2203 },
  { name: 'Ink Sluice',        act: 1, cols: 23, rows: 15, keys: 3, wardens: 1, sluices: 5, embers: 6,  braid: 0.18, seed: 2204 },
  { name: 'Ember Mouth',       act: 2, cols: 23, rows: 15, keys: 3, wardens: 1, sluices: 4, embers: 10, braid: 0.20, seed: 3301 },
  { name: 'Coal Chapel',       act: 2, cols: 25, rows: 15, keys: 3, wardens: 1, sluices: 5, embers: 12, braid: 0.20, seed: 3302 },
  { name: 'The Long Burn',     act: 2, cols: 25, rows: 17, keys: 3, wardens: 1, sluices: 6, embers: 14, braid: 0.22, seed: 3303 },
  { name: 'Last Lantern',      act: 2, cols: 27, rows: 17, keys: 3, wardens: 1, sluices: 6, embers: 16, braid: 0.22, seed: 3304 },
];

export const TOTALS = {
  vaults: VAULTS.length,
  keys: VAULTS.reduce((n, v) => n + v.keys, 0),
  wardens: VAULTS.reduce((n, v) => n + v.wardens, 0),
  sluices: VAULTS.reduce((n, v) => n + v.sluices, 0),
};

export const TUNING = {
  walkCellsPerSecond: 5.2,
  dashMultiplier: 1.85,
  wardenCellsPerSecond: 2.35,
  sluicePeriodSeconds: 9,
  sluiceClosedSeconds: 3.2,
  deadEndTangleThread: 6,
  deadEndTangleSeconds: 4,
  wardenCatchSeconds: 8,
  wardenCatchThread: 10,
  flareRadius: 4,
  flareStunSeconds: 4,
  chalkDeadEndScore: 120,
};
