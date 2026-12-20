// The fjord: a frozen lake runway between snow ridges, pine shore and cabins.
import { clamp, hash2, smoothNoise, WORLD } from './config.js';

// Height of the ground at a world point. The lake and runway sit at y=0;
// ridges rise steeply either side of the water channel that bends north.
export function terrainHeight(x, z) {
  const bend = Math.sin(z * 0.00042) * 620 + Math.sin(z * 0.0011) * 180;
  const channel = Math.abs(x - bend);
  const shore = clamp((channel - 520) / 1500, 0, 1);
  const ridge = Math.pow(shore, 1.65) * 980;
  const detail = (smoothNoise(x * 0.0016, z * 0.0016) - 0.5) * 340 * shore
    + (smoothNoise(x * 0.006, z * 0.006) - 0.5) * 70 * shore;
  const farNorth = clamp((z - 9000) / 7000, 0, 1) * 420;
  const south = clamp((-z - 2600) / 5000, 0, 1) * 260;
  let h = ridge + detail + farNorth + south;
  // Flatten the home lake basin so take-off and landing are fair.
  const home = clamp((Math.hypot(x, z) - 900) / 1500, 0, 1);
  h *= 0.08 + 0.92 * home;
  if (Math.abs(x) < 700 && z > -1400 && z < 1400) h = Math.min(h, 4);
  return Math.max(0, h);
}

export function isRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.half && z >= r.z0 && z <= r.z1;
}
export function isLake(x, z) {
  const bend = Math.sin(z * 0.00042) * 620 + Math.sin(z * 0.0011) * 180;
  return Math.abs(x - bend) < 520 && terrainHeight(x, z) < 14;
}

// Aurora rings for a route: a climbing S-curve up the fjord and back home.
export function buildRings(route) {
  const rings = [];
  for (let i = 0; i < route.gates; i++) {
    const t = i / Math.max(1, route.gates - 1);
    const z = 1500 + i * route.spacing;
    const bend = Math.sin(z * 0.00042) * 620;
    rings.push({
      x: bend + Math.sin(i * 1.35) * route.sway,
      y: 300 + Math.sin(t * Math.PI) * route.climb + (i % 3) * 55,
      z, r: route.ringR, done: false, missed: false,
    });
  }
  return rings;
}

// Warm lift columns over dark water patches; riding one saves fuel.
export function buildThermals() {
  const cols = [];
  for (let i = 0; i < 7; i++) {
    const z = 2200 + i * 1750;
    cols.push({ x: Math.sin(z * 0.00042) * 620 + (hash2(i, 7) - 0.5) * 500, z, r: 260, lift: 7 + hash2(i, 3) * 5 });
  }
  return cols;
}

// Scatter points are generated on a coarse grid and kept only where they
// belong (pines on the shore, cabins near the lake, rocks on the ridge).
export function scatterNear(cx, cz, radius) {
  const out = [];
  const step = 190;
  const x0 = Math.floor((cx - radius) / step), x1 = Math.ceil((cx + radius) / step);
  const z0 = Math.floor((cz - radius) / step), z1 = Math.ceil((cz + radius) / step);
  for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
    const jx = (hash2(gx, gz) - 0.5) * 130, jz = (hash2(gz, gx * 3) - 0.5) * 130;
    const x = gx * step + jx, z = gz * step + jz;
    const h = terrainHeight(x, z);
    const roll = hash2(gx * 7, gz * 11);
    if (h > 18 && h < 430 && roll < 0.72) out.push({ kind: 'pine', x, z, h, s: 0.8 + roll });
    else if (h >= 430 && roll < 0.4) out.push({ kind: 'rock', x, z, h, s: 0.7 + roll });
    else if (h < 18 && Math.abs(x) > 240 && Math.abs(z) < 1500 && roll > 0.86)
      out.push({ kind: 'cabin', x, z, h: 0, s: 1 });
  }
  return out;
}

export const CABIN_LIGHTS = [[-330, -260], [360, -90], [-390, 240], [330, 430], [-300, 640], [420, 760]];
