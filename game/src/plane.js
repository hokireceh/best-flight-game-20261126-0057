// The flight model: an arcade plane with a stall, a bank-to-turn and a
// throttle that answers. Pure state in, pure state out — no drawing,
// no input, so the autopilot and the player fly the same physics.
import { PLANE } from './config.js';
import { terrainHeight } from './terrain.js';

export function makePlane() {
  return {
    x: 0, y: 42, z: 60,
    heading: 0, pitch: 0.02, bank: 0,
    speed: 34, throttle: 0.55,
    fuel: 100, damage: 0,
  };
}

// ctrl: { pitch: -1..1 (up positive), bank: -1..1 (right positive),
//         throttle: -1..1 (up positive), brake: boolean }
export function stepPlane(p, ctrl, dt, seed) {
  p.throttle = clamp(p.throttle + ctrl.throttle * dt * 0.55, 0, 1);
  p.pitch = clamp(p.pitch + ctrl.pitch * PLANE.pitchRate * dt, -PLANE.maxPitch, PLANE.maxPitch);
  p.bank = clamp(p.bank + ctrl.bank * PLANE.bankRate * dt, -PLANE.maxBank, PLANE.maxBank);
  // The wing wants to level itself when the stick is centred.
  if (ctrl.bank === 0) p.bank *= Math.max(0, 1 - dt * 1.4);
  if (ctrl.pitch === 0) p.pitch *= Math.max(0, 1 - dt * 0.9);

  // Speed chases the throttle's target; a hard bank scrubs speed off.
  const target = PLANE.minSpeed + p.throttle * (PLANE.cruiseSpeed - PLANE.minSpeed);
  let speed = p.speed + clamp(target - p.speed, -PLANE.accel * dt, PLANE.accel * dt);
  speed -= Math.abs(p.bank) * PLANE.drag * dt * speed * 0.06;
  if (ctrl.brake) speed -= 22 * dt;
  p.speed = clamp(speed, 0, PLANE.maxSpeed);

  // Banking turns the nose: bank right and the heading grows, bank left
  // and it shrinks, at a rate that grows with speed.
  p.heading += p.bank * PLANE.turnRate * (p.speed / PLANE.cruiseSpeed) * dt;
  const stalled = p.speed < PLANE.minSpeed;
  let vy = p.speed * Math.sin(p.pitch);
  if (stalled) vy -= PLANE.crashSink * (1 - p.speed / PLANE.minSpeed);
  vy -= Math.abs(p.bank) * 1.6;
  p.y += vy * dt;
  p.x += p.speed * Math.sin(p.heading) * dt;
  p.z += p.speed * Math.cos(p.heading) * dt;
  if (p.z < -80) p.z = -80;

  const burn = (PLANE.fuelBurnIdle + p.throttle * PLANE.fuelBurnFull) * dt;
  p.fuel = Math.max(0, p.fuel - burn);
  return { stalled, ground: terrainHeight(p.x, p.z, seed) };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
