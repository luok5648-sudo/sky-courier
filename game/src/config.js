// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Distances are feet, speeds are knots, altitudes are feet above the valley floor.
export const FIELD = { width: 1280, height: 720, horizonY: 296 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Knots to feet per second. */
export const KT_TO_FPS = 1.68781;

/** How far ahead the terrain renderer draws, in feet. */
export const VIEW_DIST = 6500;

/** Perspective focal length, in pixels times feet. */
export const FOCAL = 520;

export const PLANE = {
  stallSpeed: 48,
  rotateSpeed: 58,
  maxSpeed: 165,
  cruiseThrottle: 0.72,
  climbRate: 9,
  bankRate: 55,
  pitchRate: 22,
  maxBank: 55,
  maxPitchUp: 16,
  maxPitchDown: -13,
  turnRate: 0.42,
  fuelDrain: 0.85,
  fuelPerRing: 4,
  ringRadius: 55,
};

export const LIVES = 3;

/** One sortie: name, sky, leg length, rings, fuel at start, wind. */
export const LEGS = [
  {
    name: 'LEG 1 · GREEN VALLEY',
    sub: 'Morning mail run — ten rings down the valley',
    sky: 'day',
    length: 9500,
    rings: 10,
    fuel: 100,
    gust: 0,
    runway: { z0: 0, z1: 1500, elev: 0 },
  },
  {
    name: 'LEG 2 · HIGH PASS',
    sub: 'Dusk crossing — twelve rings over the ridge, watch the gusts',
    sky: 'dusk',
    length: 11500,
    rings: 12,
    fuel: 100,
    gust: 26,
    runway: { z0: 0, z1: 1500, elev: 0 },
  },
  {
    name: 'LEG 3 · NIGHT MAIL',
    sub: 'Night landing — eight rings, then put her down on the lit runway',
    sky: 'night',
    length: 10500,
    rings: 8,
    fuel: 100,
    gust: 10,
    runway: { z0: 0, z1: 1500, elev: 0 },
  },
];

export const SCORE = { ring: 100, ringCentre: 50, landing: 250, fuelBonus: 2, timeBonus: 1 };

export const PALETTES = {
  day: {
    skyTop: '#2f6fd0', skyMid: '#7fb2e8', skyLow: '#cfe6f7',
    sun: '#fff3b0', sunGlow: 'rgba(255, 240, 170, 0.55)',
    cloud: 'rgba(255,255,255,0.92)', cloudShade: 'rgba(210,228,246,0.85)',
    far: '#8fa8c8', mid: '#6f8fb5',
    grass: ['#5da244', '#54963e', '#67ad4e', '#4e8f3a'],
    field: ['#c9a94f', '#b3913f', '#d8c06a', '#a8a04a'],
    forest: '#2f6b2e', rock: '#8a7f72', snow: '#eef3f7',
    water: '#3f8fd2', waterDark: '#2f6fb0',
    runway: '#4a4d52', runwayLine: '#f5f5e8',
    ring: '#ffcf3d', ringGlow: 'rgba(255, 207, 61, 0.5)',
    panel: '#14181f', panelEdge: '#2c3442', lit: '#7dffb0', amber: '#ffb347', red: '#ff5d5d',
    text: '#eef1f5', muted: '#9aa5b5',
  },
  dusk: {
    skyTop: '#2a2350', skyMid: '#b85c6e', skyLow: '#ff9e5e',
    sun: '#ffcf7d', sunGlow: 'rgba(255, 150, 80, 0.6)',
    cloud: 'rgba(255,190,160,0.9)', cloudShade: 'rgba(160,90,110,0.85)',
    far: '#6b5578', mid: '#54486a',
    grass: ['#4d7a3a', '#466f35', '#557f40', '#3f6530'],
    field: ['#a8863f', '#96742f', '#b5964a', '#8a6f35'],
    forest: '#244d24', rock: '#6e5f58', snow: '#d8d5e2',
    water: '#4a5a9e', waterDark: '#38477e',
    runway: '#3c3f45', runwayLine: '#f5f5e8',
    ring: '#ffcf3d', ringGlow: 'rgba(255, 207, 61, 0.5)',
    panel: '#14181f', panelEdge: '#2c3442', lit: '#7dffb0', amber: '#ffb347', red: '#ff5d5d',
    text: '#eef1f5', muted: '#9aa5b5',
  },
  night: {
    skyTop: '#060a18', skyMid: '#0d1730', skyLow: '#1c2c4e',
    sun: '#e8eefc', sunGlow: 'rgba(200, 215, 255, 0.35)',
    cloud: 'rgba(140,160,200,0.55)', cloudShade: 'rgba(90,105,140,0.5)',
    far: '#232c44', mid: '#1b2338',
    grass: ['#2c4a28', '#274322', '#31522c', '#223d1f'],
    field: ['#5c4f2a', '#51451f', '#665835', '#483d1c'],
    forest: '#162e16', rock: '#453f3c', snow: '#8d93a8',
    water: '#1d2c50', waterDark: '#16223e',
    runway: '#2e3138', runwayLine: '#ffe9a8',
    ring: '#ffcf3d', ringGlow: 'rgba(255, 207, 61, 0.55)',
    panel: '#10131a', panelEdge: '#2c3442', lit: '#7dffb0', amber: '#ffb347', red: '#ff5d5d',
    text: '#eef1f5', muted: '#9aa5b5',
  },
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sky-courier.best';
