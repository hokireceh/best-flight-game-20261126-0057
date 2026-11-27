// The valley Skyline Courier flies over: terrain height, the river that
// winds through it, the two runways, and where the trees stand.
// Everything is a pure function of (x, z, seed) — no stored heightmap.
import { fbm, hash2, valueNoise } from './random.js';
import { WORLD } from './config.js';

const HILL_SCALE = 1 / 420;
const RIDGE_SCALE = 1 / 150;

// The river meanders east-west as it runs north along the course.
export function riverX(z) {
  return Math.sin(z * 0.00042) * 260 + Math.sin(z * 0.0011 + 2.0) * 90 - 120;
}

function runwayAt(x, z) {
  const h = WORLD.homeRunway;
  if (x >= h.x0 && x <= h.x1 && z >= h.z0 && z <= h.z1) return true;
  const f = WORLD.farRunway;
  return x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1;
}

function runwayBlend(x, z) {
  // 0 on the strip, 1 a short walk away: the ground flattens onto it.
  const strips = [WORLD.homeRunway, WORLD.farRunway];
  let best = 1;
  for (const r of strips) {
    const dx = Math.max(r.x0 - x, 0, x - r.x1);
    const dz = Math.max(r.z0 - z, 0, z - r.z1);
    const d = Math.hypot(dx, dz);
    best = Math.min(best, Math.min(1, d / 90));
  }
  return best;
}

export function terrainHeight(x, z, seed) {
  const blend = runwayBlend(x, z);
  if (blend === 0) return 0;
  // Rolling hills that grow into a ridge either side of the valley. The
  // valley floor follows the course centreline (x = 0) as well as the
  // river, so the ring course itself stays flyable.
  const valley = Math.min(1, Math.min(Math.abs(x - riverX(z)), Math.abs(x) + 60) / 520);
  const hills = fbm(x * HILL_SCALE, z * HILL_SCALE, seed) * 46 * (0.25 + valley);
  const ridge = Math.max(0, valueNoise(x * RIDGE_SCALE, z * RIDGE_SCALE, seed + 9)) * 150 * valley * valley;
  let h = 14 + hills + ridge;
  // The river carves a channel down to the water.
  const riverD = Math.abs(x - riverX(z));
  const carve = Math.max(0, 1 - riverD / 70);
  h = h * (1 - carve * 0.85) + 1.5 * carve;
  // A few flat farm fields near the valley floor.
  const field = hash2(Math.floor(x / 260), Math.floor(z / 260), seed + 31);
  if (field < 0.45 && valley < 0.55 && h < 40) h = h * 0.55 + 6;
  return h * blend;
}

export function isWater(x, z, seed) {
  return Math.abs(x - riverX(z)) < 16 && terrainHeight(x, z, seed) < 6;
}

export function onRunway(x, z) {
  return runwayAt(x, z);
}

export function runwayCentreZ(which) {
  const r = which === 'far' ? WORLD.farRunway : WORLD.homeRunway;
  return (r.z0 + r.z1) / 2;
}

// Which ground tint a point gets: fields patchwork, hills, rock, snow.
export function groundTint(x, z, seed, palette) {
  const h = terrainHeight(x, z, seed);
  if (onRunway(x, z)) return 'runway';
  if (isWater(x, z, seed)) return 'river';
  if (h > 150) return 'snow';
  if (h > 95) return 'rock';
  if (h > 55) return 'hill';
  const cell = hash2(Math.floor(x / 260), Math.floor(z / 260), seed + 31);
  if (cell < 0.22) return 'fieldA';
  if (cell < 0.44) return 'fieldB';
  if (cell < 0.6) return 'fieldC';
  return 'lowland';
}

// Trees stand on the valley floor and lower slopes, never on a runway,
// a river or a field the farmer mows. Deterministic per grid cell.
export function treesNear(x, z, radius, seed) {
  const out = [];
  const cell = 90;
  const cx0 = Math.floor((x - radius) / cell);
  const cx1 = Math.floor((x + radius) / cell);
  const cz0 = Math.floor((z - radius) / cell);
  const cz1 = Math.floor((z + radius) / cell);
  for (let cx = cx0; cx <= cx1; cx += 1) {
    for (let cz = cz0; cz <= cz1; cz += 1) {
      const roll = hash2(cx, cz, seed + 77);
      if (roll > 0.42) continue;
      const tx = cx * cell + hash2(cx, cz, seed + 78) * cell;
      const tz = cz * cell + hash2(cx, cz, seed + 79) * cell;
      if (Math.abs(tx - x) > radius || Math.abs(tz - z) > radius) continue;
      if (onRunway(tx, tz) || isWater(tx, tz, seed)) continue;
      const h = terrainHeight(tx, tz, seed);
      if (h > 80) continue;
      out.push({ x: tx, z: tz, y: h, size: 7 + hash2(cx, cz, seed + 80) * 7 });
    }
  }
  return out;
}
