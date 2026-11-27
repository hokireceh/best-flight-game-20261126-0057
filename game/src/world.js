// The game itself: screens, scoring, fuel and damage, landings and
// crashes. It owns the plane, the course and the clock; rendering and
// input only read it and hand it controls.
import { MISSIONS, PLANE, WORLD } from './config.js';
import { makePlane, stepPlane } from './plane.js';
import { buildCourse, checkRingCrossing, nextRing } from './rings.js';
import { onRunway, runwayCentreZ } from './terrain.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_DONE = 'done';

export const EVENT_RING = 1;
export const EVENT_OVER = 2;
export const EVENT_DONE = 4;
export const EVENT_LANDED = 8;

export function makeWorld() {
  return {
    screen: SCREEN_TITLE,
    missionIndex: 0,
    mission: MISSIONS[0],
    plane: makePlane(),
    rings: [],
    score: 0,
    ringsHit: 0,
    time: 0,
    message: '',
    messageUntil: 0,
    endReason: '',
    endTitle: '',
    best: 0,
    stalled: false,
    landed: false,
    seed: MISSIONS[0].seed,
  };
}

export function startMission(world, missionIndex) {
  const mission = MISSIONS[missionIndex];
  world.missionIndex = missionIndex;
  world.mission = mission;
  world.seed = mission.seed;
  world.plane = makePlane();
  world.plane.fuel = mission.fuel;
  world.plane.y = 42;
  world.rings = buildCourse(mission);
  world.score = 0;
  world.ringsHit = 0;
  world.time = 0;
  world.message = '';
  world.endReason = '';
  world.landed = false;
  world.screen = SCREEN_PLAY;
}

export function resetToTitle(world) {
  const keep = world.best;
  const fresh = makeWorld();
  fresh.best = keep;
  fresh.missionIndex = world.missionIndex;
  Object.assign(world, fresh);
}

function say(world, text, seconds) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

function finish(world, title, reason) {
  world.screen = SCREEN_OVER;
  world.endTitle = title;
  world.endReason = reason;
  world.best = Math.max(world.best, world.score);
  try {
    const stored = Number(window.localStorage.getItem('skyline-courier-best') || 0);
    if (world.score > stored) window.localStorage.setItem('skyline-courier-best', String(world.score));
    world.best = Math.max(world.best, stored);
  } catch { /* storage unavailable: best score just lives for the session */ }
}

function complete(world, title, reason) {
  world.screen = SCREEN_DONE;
  world.endTitle = title;
  world.endReason = reason;
  world.best = Math.max(world.best, world.score);
  try {
    const stored = Number(window.localStorage.getItem('skyline-courier-best') || 0);
    if (world.score > stored) window.localStorage.setItem('skyline-courier-best', String(world.score));
    world.best = Math.max(world.best, stored);
  } catch { /* storage unavailable */ }
}

// One fixed step of the simulation. Returns an event bitmask.
export function stepWorld(world, ctrl, dt) {
  if (world.screen !== SCREEN_PLAY) return 0;
  world.time += dt;
  const plane = world.plane;
  const prevZ = plane.z;
  const { stalled, ground } = stepPlane(plane, ctrl, dt, world.seed);
  world.stalled = stalled;
  let events = 0;

  // Rings: crossing a hoop scores, refuels a little and speeds the clock.
  for (const ring of world.rings) {
    const hit = checkRingCrossing(ring, prevZ, plane);
    if (!hit) continue;
    if (hit.clean) {
      world.ringsHit += 1;
      const bonus = world.mission.ringScore + Math.round(world.mission.timeBonus * Math.max(0, 60 - world.time / 10));
      world.score += bonus;
      plane.fuel = Math.min(100, plane.fuel + PLANE.ringFuelBonus);
      say(world, `RING ${world.ringsHit}/${world.rings.length}  +${bonus}`, 2.2);
      events |= EVENT_RING;
    } else if (hit.missed) {
      say(world, 'RING MISSED', 1.6);
    } else {
      plane.damage += 12;
      say(world, 'CLIPPED THE RIM  −12 HULL', 1.8);
    }
  }

  // Out of fuel: the engine quits and the plane glides down.
  if (plane.fuel <= 0 && plane.throttle > 0) {
    plane.throttle = 0;
    say(world, 'FUEL EMPTY — GLIDING', 2.5);
  }
  if (plane.damage >= 100) {
    finish(world, 'AIRFRAME FAILURE', 'The courier broke apart in the air.');
    return events | EVENT_OVER;
  }

  // The ground: a gentle touchdown on a runway is a landing, anything
  // else at speed is a crash.
  if (plane.y <= ground + WORLD.groundClearance) {
    const verticalSpeed = Math.abs(plane.speed * Math.sin(plane.pitch));
    const gentle = verticalSpeed < 6 && plane.speed < 58 && Math.abs(plane.bank) < 0.3;
    if (onRunway(plane.x, plane.z) && gentle) {
      plane.y = ground + 0.4;
      world.landed = true;
      events |= EVENT_LANDED;
      const landingScore = 1500 + (plane.speed < 45 ? 800 : 0);
      if (world.mission.landing && world.ringsHit >= world.rings.length) {
        world.score += landingScore;
        complete(world, 'MAIL DELIVERED', `Landed on the far strip with ${world.ringsHit}/${world.rings.length} rings. +${landingScore} landing bonus.`);
        return events | EVENT_DONE;
      }
      if (world.ringsHit >= world.rings.length) {
        world.score += landingScore;
        complete(world, 'COURSE COMPLETE', `All rings flown — and a clean landing to finish. +${landingScore} landing bonus.`);
        return events | EVENT_DONE;
      }
      say(world, 'TOUCHDOWN — BACK IN THE AIR', 2.0);
      plane.y = ground + 6;
      plane.pitch = 0.12;
      plane.speed = Math.max(plane.speed, 40);
      plane.throttle = Math.max(plane.throttle, 0.6);
    } else {
      const why = stalled
        ? 'Stalled into the hillside — keep your speed above 26 m/s.'
        : ground < 20
          ? 'Flew into the valley floor. Watch the terrain ahead.'
          : 'Flew into the terrain. Climb earlier, turn gentler.';
      finish(world, 'CRASHED', why);
      return events | EVENT_OVER;
    }
  }

  // All rings flown on a no-landing mission: the course is done.
  if (world.ringsHit >= world.rings.length && !world.mission.landing) {
    complete(world, 'COURSE COMPLETE', `All ${world.rings.length} rings flown in ${world.time.toFixed(1)}s. Score ${world.score}.`);
    return events | EVENT_DONE;
  }

  // Flying past the far runway without landing ends a landing mission.
  if (world.mission.landing && world.ringsHit >= world.rings.length && plane.z > WORLD.farRunway.z1 + 300) {
    finish(world, 'OVERSHOT THE STRIP', 'Flew past the far runway. Turn back or land sooner next time.');
    return events | EVENT_OVER;
  }

  // Ceiling and wandering off the map cost nothing but a nudge back.
  if (plane.y > 880) {
    plane.y = 880;
    plane.pitch = Math.min(plane.pitch, 0);
  }
  if (Math.abs(plane.x) > 1500) {
    say(world, 'TURN BACK — LEAVING THE VALLEY', 1.5);
  }
  if (world.time > 600) {
    finish(world, 'OUT OF TIME', 'Ten minutes in the air is enough for one sortie.');
    return events | EVENT_OVER;
  }
  return events;
}

export function missionProgress(world) {
  return { hit: world.ringsHit, total: world.rings.length, next: nextRing(world.rings) };
}

export function farRunwayTarget(world) {
  return { x: 0, z: runwayCentreZ('far') };
}
