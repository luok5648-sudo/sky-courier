// The valley the plane flies through: an analytic heightmap, so the same seed always
// builds the same hills, river and runway. Heights are feet above a datum; the runway
// sits on the valley floor. No data files, no network.
import { hash2 } from './random.js';

const WATER_LEVEL = -58;
const RIVER_HALF = 70;

/** Smooth step between 0 and 1. */
function smooth(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function createTerrain(seed, legIndex, legLength = 9500) {
  const mountainAmp = [0, 400, 130][legIndex] ?? 0;
  const phase = seed * 0.731 + legIndex * 1.93;

  function riverX(z) {
    return 620 * Math.sin(z * 0.00055 + 2.2 + phase * 0.13);
  }

  function baseHeight(x, z) {
    const rolling =
      55 * Math.sin(x * 0.0016 + 1.3) * Math.sin(z * 0.0009 + 0.4) +
      34 * Math.sin(x * 0.0042 - z * 0.0006 + 2.1) +
      22 * Math.sin(z * 0.0021 + 0.9) * Math.sin(x * 0.0008 + 0.5);
    const valley = -95 * Math.exp(-((x / 900) * (x / 900)));
    const mountain =
      mountainAmp *
      Math.pow(Math.max(0, Math.sin(z * 0.00045 + phase)), 2) *
      (0.25 + 0.75 * Math.min(1, Math.abs(x) / 1200));
    return rolling + valley + mountain;
  }

  const runwayElev = baseHeight(0, 750);

  /** Absolute terrain height at lateral x, distance z along the leg. */
  function heightAt(x, z) {
    let h = baseHeight(x, z);
    const river = riverX(z);
    if (Math.abs(x - river) < RIVER_HALF) h = Math.min(h, WATER_LEVEL - 8);
    // Flatten a shelf for the runways at both ends of the leg.
    const inStart = z > -500 && z < 2100;
    const inEnd = z > legLength - 2600 && z < legLength + 500;
    if ((inStart || inEnd) && Math.abs(x) < 200) {
      const zEdge = inStart
        ? smooth((z + 500) / 300) * smooth((2100 - z) / 300)
        : smooth((z - (legLength - 2600)) / 300) * smooth((legLength + 500 - z) / 300);
      const edge = smooth((200 - Math.abs(x)) / 80) * zEdge;
      h = h + (runwayElev - h) * Math.max(0, Math.min(1, edge));
    }
    return h;
  }

  function isRunway(x, z) {
    return ((z >= 0 && z <= 1500) || (z >= legLength - 2000 && z <= legLength)) && Math.abs(x) < 30;
  }

  function isWaterAt(x, z, h) {
    return Math.abs(x - riverX(z)) < RIVER_HALF && h < WATER_LEVEL;
  }

  function isWater(x, z) {
    return isWaterAt(x, z, heightAt(x, z));
  }

  /** The colour a ground sample shows, by height, patchwork and features. */
  function colorAt(x, z, h, palette) {
    if (isRunway(x, z)) {
      const dash = Math.floor(z / 220) % 2 === 0;
      if (Math.abs(x) < 4 && dash) return palette.runwayLine;
      if (Math.abs(x) > 24) return palette.runwayLine;
      return palette.runway;
    }
    if (isWaterAt(x, z, h)) return hash2(Math.floor(x / 90), Math.floor(z / 90)) > 0.5 ? palette.water : palette.waterDark;
    if (h > 470) return palette.snow;
    if (h > 250) return palette.rock;
    const cell = hash2(Math.floor(x / 420), Math.floor(z / 420));
    if (cell > 0.66) return palette.field[Math.floor(cell * 97) % palette.field.length];
    if (hash2(Math.floor(x / 170), Math.floor(z / 170)) > 0.62) return palette.forest;
    return palette.grass[Math.floor(cell * 61) % palette.grass.length];
  }

  /** A tree stands here (deterministic per patch), or null. */
  function treeAt(x, z) {
    const cx = Math.floor(x / 170);
    const cz = Math.floor(z / 170);
    const r = hash2(cx, cz);
    if (r < 0.62 || r > 0.9) return null;
    if (isRunway(x, z) || isWater(x, z)) return null;
    return { x: cx * 170 + 85, z: cz * 170 + 85, size: 26 + hash2(cx, cz + 7) * 30 };
  }

  return { heightAt, riverX, colorAt, treeAt, isRunway, isWater, runwayElev };
}

/** Project a world point to screen space. Returns null when behind the camera. */
export function project(x, y, z, cam, focal, horizonY) {
  const dz = z - cam.z;
  if (dz < 40) return null;
  const sx = 640 + ((x - cam.x) * focal) / dz;
  const sy = horizonY - ((y - cam.y) * focal) / dz;
  return { x: sx, y: sy, scale: focal / dz, dz };
}
