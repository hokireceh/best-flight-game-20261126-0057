// Seeded randomness for Skyline Courier: one tiny deterministic source
// the whole game shares, so a seed always rebuilds the same valley, the
// same rings and the same trees — and a screenshot is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A stable 0..1 hash of integer grid coordinates, for terrain and trees
// that never need a stored random table.
export function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Bilinear value noise in [-1, 1], built from hash2 so any point can be
// sampled without keeping a grid in memory.
export function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2(ix, iz, seed) * 2 - 1;
  const b = hash2(ix + 1, iz, seed) * 2 - 1;
  const c = hash2(ix, iz + 1, seed) * 2 - 1;
  const d = hash2(ix + 1, iz + 1, seed) * 2 - 1;
  const ab = a + (b - a) * fx;
  const cd = c + (d - c) * fx;
  return ab + (cd - ab) * fz;
}

// Two octaves of value noise: rolling hills with a finer ripple on top.
export function fbm(x, z, seed) {
  return valueNoise(x, z, seed) * 0.72 + valueNoise(x * 2.7 + 11.3, z * 2.7 + 7.1, seed + 5) * 0.28;
}
