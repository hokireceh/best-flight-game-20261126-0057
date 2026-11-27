// The screenshot scenes behind ?shot=start|play|ring|land: each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (bank toward the next ring, pitch
// toward its height, throttle steady), so the frame is what a real
// flight looks like and the same seed always gives the same frame.
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, startMission, stepWorld } from './world.js';
import { terrainHeight } from './terrain.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 22;
const RING_SECONDS = 38;
const LAND_SECONDS = 240;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function autopilot(world, descend) {
  const plane = world.plane;
  const ctrl = { pitch: 0, bank: 0, throttle: 0, brake: false };
  let targetX = 0;
  let targetY = 70;
  let targetZ = plane.z + 400;
  const next = world.rings.find((r) => !r.passed);
  if (next) {
    targetX = next.x;
    targetY = next.y;
    targetZ = next.z;
  } else if (descend) {
    // No rings left on a landing mission: line up on the far strip.
    targetX = 0;
    targetY = 14;
    targetZ = 5320;
  }
  // Steer by heading: bank toward the bearing of the target, so the
  // plane turns smoothly onto it instead of chasing lateral error.
  const desiredHeading = Math.atan2(targetX - plane.x, targetZ - plane.z);
  const err = wrapAngle(desiredHeading - plane.heading);
  const wantBank = Math.max(-0.7, Math.min(0.7, err * 1.4));
  ctrl.bank = Math.max(-1, Math.min(1, (wantBank - plane.bank) * 2.5));
  // Climb over the ground ahead as well as toward the ring's height —
  // but close to a ring, trust the ring: it hangs above its own ground,
  // and climbing over a ridge ahead would carry the plane over the hoop.
  const aheadX = plane.x + Math.sin(plane.heading) * 220;
  const aheadZ = plane.z + Math.cos(plane.heading) * 220;
  const safeY = terrainHeight(aheadX, aheadZ, world.seed) + 30;
  const ringDist = next ? next.z - plane.z : Infinity;
  const wantY = ringDist < 350 ? targetY : Math.max(targetY, safeY);
  const wantPitch = Math.max(-0.3, Math.min(0.32, (wantY - plane.y) * 0.012));
  ctrl.pitch = Math.max(-1, Math.min(1, (wantPitch - plane.pitch) * 2.5));
  // Throttle: hold cruise, ease off on final approach.
  const wantThrottle = descend && !next ? 0.42 : 0.68;
  ctrl.throttle = plane.throttle < wantThrottle ? 1 : plane.throttle > wantThrottle + 0.05 ? -1 : 0;
  return ctrl;
}

// Set `world` to the named scene and return the screen to draw over it.
export function stageShot(name, world) {
  const missionIndex = name === 'land' ? 2 : name === 'ring' ? 1 : 0;
  startMission(world, missionIndex);
  if (name === 'start') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, autopilot(world, false), STEP);
      if (world.screen === SCREEN_OVER || world.screen === SCREEN_DONE) break;
    }
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  const seconds = name === 'ring' ? RING_SECONDS : name === 'land' ? LAND_SECONDS : PLAY_SECONDS;
  const descend = name === 'land';
  for (let i = 0; i < seconds / STEP; i += 1) {
    stepWorld(world, autopilot(world, descend), STEP);
    if (world.screen === SCREEN_OVER || world.screen === SCREEN_DONE) break;
    // On the landing scene, stop on short final: runway filling the view.
    if (descend && world.rings.every((r) => r.passed) && world.plane.z > 5050 && world.plane.y < 45) break;
  }
  return { screen: world.screen };
}

export function shotScreen(name) {
  return name === 'start' ? SCREEN_TITLE : SCREEN_PLAY;
}
