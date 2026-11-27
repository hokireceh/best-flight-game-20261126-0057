// The ring course: where each glowing hoop hangs, and whether the plane
// just flew through it. Rings are laid along the valley with a seeded
// wobble, so every mission's course is fixed but different.
import { WORLD } from './config.js';
import { fbm } from './random.js';
import { terrainHeight } from './terrain.js';

export function buildCourse(mission) {
  const rings = [];
  for (let i = 0; i < mission.rings; i += 1) {
    const z = WORLD.firstRingZ + i * WORLD.ringSpacing;
    // The course wobbles gently: consecutive rings stay close enough
    // that a pilot can turn from one to the next without whipsawing.
    const wobble = fbm(i * 0.45, mission.seed, mission.seed + 3);
    const x = wobble * 100;
    const ground = terrainHeight(x, z, mission.seed);
    const y = Math.max(ground + 34, 52 + fbm(i * 0.65 + 40, mission.seed, mission.seed + 4) * 40);
    rings.push({ index: i, x, y, z, r: WORLD.ringRadius, passed: false });
  }
  return rings;
}

// Returns the ring the plane just crossed (or null). Crossing means the
// plane's z passed the ring's z this step; a clean pass is inside the
// hoop, a graze clips the rim for damage.
export function checkRingCrossing(ring, prevZ, plane) {
  if (ring.passed || prevZ >= ring.z || plane.z < ring.z) return null;
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dist = Math.hypot(dx, dy);
  ring.passed = true;
  if (dist <= ring.r) return { ring, clean: true, dist };
  if (dist <= ring.r + 6) return { ring, clean: false, dist };
  return { ring, clean: false, missed: true, dist };
}

export function nextRing(rings) {
  for (const ring of rings) if (!ring.passed) return ring;
  return null;
}
