// Northlight Post — routes, palette and small shared helpers.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD = { lakeY: 0, runway: { x: 0, z0: -420, z1: 420, half: 26 } };

export const PALETTE = {
  ink: '#07131f', panel: 'rgba(6,24,38,.82)', panelEdge: '#2e7f8f',
  amber: '#ffc857', mint: '#7dffce', rose: '#ff7d9c', ice: '#dff6ff',
  snow: '#eaf7ff', pine: '#123c33', rock: '#39536b', water: '#0d3d5c',
};

export const ROUTES = [
  {
    id: 'dawn', name: 'Aurora Dawn', gates: 8, fuel: 100, wind: 0.35,
    blurb: '8 wide aurora rings over the frozen fjord. A gentle first post run.',
    ringR: 95, spacing: 1250, sway: 520, climb: 210,
  },
  {
    id: 'storm', name: 'Whiteout Post', gates: 12, fuel: 78, wind: 1.15,
    blurb: '12 tight rings, gusting crosswind, less fuel. For steady hands.',
    ringR: 72, spacing: 1080, sway: 760, climb: 300,
  },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const deg = (rad) => ((rad * 180 / Math.PI) % 360 + 360) % 360;
export const fmt = (v, n = 0) => Number(v).toFixed(n);

// Deterministic hash noise so every pilot flies the same fjord.
export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(
    lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
    lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
