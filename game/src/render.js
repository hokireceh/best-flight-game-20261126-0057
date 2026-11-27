// The chase-view scene: sky, sun, clouds, the valley floor in
// perspective slices, the river, the runways, the trees and the rings —
// and the courier plane itself, drawn in the middle of the frame.
// No images: every pixel is canvas paths and gradients.
import { VIEW, PALETTES } from './config.js';
import { groundTint, riverX, terrainHeight, treesNear } from './terrain.js';
import { mulberry32 } from './random.js';

// Camera axes from heading and pitch; all three are orthonormal.
function cameraAxes(heading, pitch) {
  const sh = Math.sin(heading);
  const ch = Math.cos(heading);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  return {
    right: [ch, 0, -sh],
    forward: [sh * cp, sp, ch * cp],
    up: [-sh * sp, cp, -ch * sp],
  };
}

function project(px, py, pz, cam, axes, cx, cy, focal) {
  const dx = px - cam.x;
  const dy = py - cam.y;
  const dz = pz - cam.z;
  const fwd = dx * axes.forward[0] + dy * axes.forward[1] + dz * axes.forward[2];
  if (fwd < 8) return null;
  const lat = dx * axes.right[0] + dy * axes.right[1] + dz * axes.right[2];
  const up = dx * axes.up[0] + dy * axes.up[1] + dz * axes.up[2];
  return { x: cx + (lat * focal) / fwd, y: cy - (up * focal) / fwd, fwd };
}

function rollPoint(p, cx, cy, bank) {
  const cos = Math.cos(bank);
  const sin = Math.sin(bank);
  const dx = p.x - cx;
  const dy = p.y - cy;
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos, fwd: p.fwd };
}

function drawSky(ctx, w, h, palette, pitch, bank, sunX) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(0.78, palette.skyLow);
  grad.addColorStop(1, palette.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // The sun hangs low ahead, where the course runs.
  const sunY = h * 0.30 - pitch * 900;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, palette.sunGlow);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  void bank;
}

// Slice distances: dense near the plane, sparse toward the horizon.
function sliceDistances() {
  const out = [];
  let d = 26;
  while (d < 2600) {
    out.push(d);
    d *= 1.16;
  }
  out.push(2600);
  return out;
}
const SLICES = sliceDistances();

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Aerial perspective: far ground melts into the sky colour.
function hazeMix(color, sky, amount) {
  const a = hexRgb(color);
  const b = hexRgb(sky);
  const m = Math.max(0, Math.min(0.6, amount));
  const r = Math.round(a[0] + (b[0] - a[0]) * m);
  const g = Math.round(a[1] + (b[1] - a[1]) * m);
  const bl = Math.round(a[2] + (b[2] - a[2]) * m);
  return `rgb(${r}, ${g}, ${bl})`;
}

function drawTerrain(ctx, world, palette, cam, axes, cx, cy, focal, w, h) {
  const seed = world.seed;
  const heading = world.plane.heading;
  const sh = Math.sin(heading);
  const ch = Math.cos(heading);
  const samples = 18;
  // Projected points per slice, far to near. Each slice is one row of the
  // ground; the ground is drawn cell by cell — one quad per (slice,
  // segment) — so a runway, a river or a field is a shape of its own
  // instead of one colour for a whole row.
  let prev = null;
  for (let s = SLICES.length - 1; s >= 0; s -= 1) {
    const d = SLICES[s];
    const spread = d * 1.3 + 40;
    const row = [];
    for (let i = 0; i <= samples; i += 1) {
      const lat = -spread + (2 * spread * i) / samples;
      const wx = cam.x + ch * lat + sh * d;
      const wz = cam.z - sh * lat + ch * d;
      const wy = terrainHeight(wx, wz, seed);
      const p = project(wx, wy, wz, cam, axes, cx, cy, focal);
      row.push({ p: p ? rollPoint(p, cx, cy, -world.plane.bank) : null, wx, wz });
    }
    if (prev) {
      const haze = Math.pow(d / 2600, 1.4) * 0.75;
      for (let i = 0; i < samples; i += 1) {
        const a = row[i];
        const b = row[i + 1];
        const c = prev[i + 1];
        const e = prev[i];
        if (!a.p || !b.p || !c.p || !e.p) continue;
        const mx = (a.wx + b.wx + c.wx + e.wx) / 4;
        const mz = (a.wz + b.wz + c.wz + e.wz) / 4;
        let tint = groundTint(mx, mz, seed, palette);
        if (tint === 'river') tint = 'lowland'; // the river is its own ribbon below
        const color = hazeMix(palette[tint] || palette.lowland, palette.skyLow, haze);
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y);
        ctx.lineTo(b.p.x, b.p.y);
        ctx.lineTo(c.p.x, c.p.y);
        ctx.lineTo(e.p.x, e.p.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    prev = row;
  }
  drawRiver(ctx, world, palette, cam, axes, cx, cy, focal);
}

// The river as one winding ribbon on top of the ground: its centre follows
// riverX(z), 16 m either side, so it reads as water, not a blue slab.
function drawRiver(ctx, world, palette, cam, axes, cx, cy, focal) {
  const seed = world.seed;
  const heading = world.plane.heading;
  const sh = Math.sin(heading);
  const ch = Math.cos(heading);
  const bank = -world.plane.bank;
  let prevLeft = null;
  let prevRight = null;
  let prevD = 0;
  for (let s = SLICES.length - 1; s >= 0; s -= 1) {
    const d = SLICES[s];
    const wz = cam.z + ch * d;
    const rx = riverX(wz);
    const left = project(rx - 16, 2.5, wz, cam, axes, cx, cy, focal);
    const right = project(rx + 16, 2.5, wz, cam, axes, cx, cy, focal);
    const l = left ? rollPoint(left, cx, cy, bank) : null;
    const r = right ? rollPoint(right, cx, cy, bank) : null;
    if (prevLeft && prevRight && l && r) {
      const haze = Math.pow(d / 2600, 1.4) * 0.75;
      ctx.fillStyle = hazeMix(palette.river, palette.skyLow, haze);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.lineTo(prevRight.x, prevRight.y);
      ctx.lineTo(prevLeft.x, prevLeft.y);
      ctx.closePath();
      ctx.fill();
    }
    prevLeft = l;
    prevRight = r;
    prevD = d;
  }
  void prevD;
  void seed;
  void sh;
}

function drawClouds(ctx, world, palette, cam, axes, cx, cy, focal) {
  const rng = mulberry32(world.seed + 500);
  const bank = world.plane.bank;
  for (let i = 0; i < 16; i += 1) {
    const x = (rng() - 0.5) * 2600;
    const y = 480 + rng() * 320;
    const z = rng() * 5600;
    const p = project(x, y, z, cam, axes, cx, cy, focal);
    if (!p || p.fwd < 40) continue;
    const q = rollPoint(p, cx, cy, -bank);
    const s = Math.min(160, (focal / p.fwd) * 90);
    if (s < 4) continue;
    ctx.fillStyle = palette.cloud;
    ctx.globalAlpha = Math.min(0.9, 300 / p.fwd + 0.25);
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, s, s * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(q.x - s * 0.55, q.y + s * 0.08, s * 0.6, s * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(q.x + s * 0.55, q.y + s * 0.08, s * 0.6, s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawTrees(ctx, world, palette, cam, axes, cx, cy, focal) {
  const plane = world.plane;
  const trees = treesNear(plane.x, plane.z + 260, 620, world.seed);
  const bank = plane.bank;
  for (const t of trees) {
    const p = project(t.x, t.y, t.z, cam, axes, cx, cy, focal);
    if (!p || p.fwd < 30 || p.fwd > 620) continue;
    const q = rollPoint(p, cx, cy, -bank);
    const s = (t.size * focal) / p.fwd;
    if (s < 1.5 || q.x < -20 || q.x > VIEW.width + 20 || q.y < -20 || q.y > VIEW.height + 20) continue;
    ctx.fillStyle = '#2c5a24';
    ctx.beginPath();
    ctx.moveTo(q.x, q.y - s * 1.5);
    ctx.lineTo(q.x - s * 0.55, q.y);
    ctx.lineTo(q.x + s * 0.55, q.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(q.x - s * 0.08, q.y, s * 0.16, s * 0.4);
  }
  void palette;
}

function drawRings(ctx, world, palette, cam, axes, cx, cy, focal) {
  const plane = world.plane;
  const bank = plane.bank;
  const sorted = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const p = project(ring.x, ring.y, ring.z, cam, axes, cx, cy, focal);
    if (!p || p.fwd < 25) continue;
    const q = rollPoint(p, cx, cy, -bank);
    const r = (ring.r * focal) / p.fwd;
    if (r < 2) continue;
    const isNext = world.rings.find((n) => !n.passed) === ring;
    ctx.save();
    if (isNext) {
      ctx.shadowColor = palette.ringNext;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = palette.ringNext;
      ctx.lineWidth = Math.max(3, r * 0.14);
    } else if (ring.passed) {
      ctx.strokeStyle = 'rgba(120, 220, 140, 0.55)';
      ctx.lineWidth = Math.max(2, r * 0.1);
    } else {
      ctx.strokeStyle = palette.ringOther;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = Math.max(2, r * 0.1);
    }
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, r, r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext) {
      ctx.fillStyle = palette.ringGlow;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, r * 0.92, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.max(11, Math.min(20, r * 0.5))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(p.fwd)} m`, q.x, q.y - r - 8);
    }
  }
}

// The courier plane, seen from behind and above: cream fuselage, red
// courier stripes, wide wings and a spinning prop at the nose.
export function drawPlane(ctx, world, w, h) {
  const plane = world.plane;
  const cx = w / 2;
  const cy = h * 0.62 + plane.pitch * 60;
  const s = Math.min(w, h) / 620;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.9);
  ctx.scale(s, s * (1 - Math.abs(plane.pitch) * 0.25));
  // Wings.
  ctx.fillStyle = '#e9dcbd';
  ctx.beginPath();
  ctx.moveTo(-118, 6);
  ctx.quadraticCurveTo(-70, -14, -18, -4);
  ctx.lineTo(18, -4);
  ctx.quadraticCurveTo(70, -14, 118, 6);
  ctx.quadraticCurveTo(70, 14, 18, 10);
  ctx.lineTo(-18, 10);
  ctx.quadraticCurveTo(-70, 14, -118, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c23b2e';
  ctx.fillRect(-118, 2, 16, 7);
  ctx.fillRect(102, 2, 16, 7);
  // Tailplane and fin.
  ctx.fillStyle = '#d8c9a4';
  ctx.beginPath();
  ctx.moveTo(-34, 52);
  ctx.lineTo(34, 52);
  ctx.lineTo(22, 38);
  ctx.lineTo(-22, 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.moveTo(-6, 56);
  ctx.lineTo(6, 56);
  ctx.lineTo(4, 26);
  ctx.lineTo(-4, 26);
  ctx.closePath();
  ctx.fill();
  // Fuselage, nose away from the viewer.
  const body = ctx.createLinearGradient(-14, -70, 14, 60);
  body.addColorStop(0, '#f6ecd2');
  body.addColorStop(0.6, '#efe0b8');
  body.addColorStop(1, '#d9c48f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(15, -50, 14, -6);
  ctx.quadraticCurveTo(13, 34, 8, 56);
  ctx.lineTo(-8, 56);
  ctx.quadraticCurveTo(-13, 34, -14, -6);
  ctx.quadraticCurveTo(-15, -50, 0, -78);
  ctx.closePath();
  ctx.fill();
  // Courier stripe and cockpit glass.
  ctx.fillStyle = '#c23b2e';
  ctx.fillRect(-14, -18, 28, 6);
  ctx.fillStyle = '#274b73';
  ctx.beginPath();
  ctx.ellipse(0, -46, 8, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-3, -50, 3, 5, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Propeller blur at the nose.
  ctx.fillStyle = 'rgba(60, 60, 60, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -80, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.arc(0, -80, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, world, w, h) {
  const palette = PALETTES[world.mission.palette];
  const plane = world.plane;
  const cam = { x: plane.x, y: plane.y + 2, z: plane.z };
  const axes = cameraAxes(plane.heading, plane.pitch);
  const cx = w / 2;
  const cy = h * 0.52;
  const focal = (h / VIEW.height) * VIEW.focal;
  drawSky(ctx, w, h, palette, plane.pitch, plane.bank, w * 0.62);
  drawClouds(ctx, world, palette, cam, axes, cx, cy, focal);
  drawTerrain(ctx, world, palette, cam, axes, cx, cy, focal, w, h);
  drawTrees(ctx, world, palette, cam, axes, cx, cy, focal);
  drawRings(ctx, world, palette, cam, axes, cx, cy, focal);
  drawPlane(ctx, world, w, h);
}
