// Skyline Courier: bootstrap and the game loop. The canvas fills the
// window, the world steps at a fixed 60 Hz, and the renderer draws the
// scene plus the HUD every frame. ?shot=start|play|ring|land stages a
// deterministic scene for screenshots instead of the title screen.
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, EVENT_DONE, EVENT_LANDED, EVENT_OVER, EVENT_RING, makeWorld, resetToTitle, startMission, stepWorld } from './world.js';
import { drawScene } from './render.js';
import { drawOverlay } from './hud.js';
import { makeAudio, playCrash, playFanfare, playRing, setMuted, startAudio, updateAudio } from './audio.js';
import { makeInput, missionFromKey, readControls, takePressed } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const world = makeWorld();
const input = makeInput(canvas);
const audio = makeAudio();

try {
  world.best = Number(window.localStorage.getItem('skyline-courier-best') || 0);
} catch { /* storage unavailable */ }

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
if (shot) {
  stageShot(shot, world);
  if (Number.isFinite(seedParam) && seedParam > 0) {
    // A screenshot URL may pin the seed; the scene itself is already
    // deterministic from the mission's own seed.
    void seedParam;
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
// Dev probe: ?fps=1 writes the mean frame rate into the document title
// after five seconds, so a headless run can read it back.
const fpsProbe = params.get('fps') === '1';
let probeFrames = 0;
let probeStart = 0;

function announce() {
  if (!status) return;
  const p = world.plane;
  status.textContent =
    world.screen === SCREEN_TITLE
      ? 'Skyline Courier. Choose a mission and press Enter to fly.'
      : `Altitude ${Math.round(p.y * 3.28)} feet, speed ${Math.round(p.speed * 1.94)} knots, ` +
        `score ${world.score}, rings ${world.ringsHit} of ${world.rings.length}.`;
}

function handleMenu(pressed) {
  if (world.screen === SCREEN_TITLE) {
    for (const code of pressed) {
      const mission = missionFromKey(code);
      if (mission >= 0) world.missionIndex = mission;
    }
    if (pressed.has('Enter') || pressed.has('NumpadEnter') || input.mouseDown) {
      startAudio(audio);
      startMission(world, world.missionIndex);
      input.mouseDown = false;
    }
    return;
  }
  if (pressed.has('KeyP')) {
    if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSED;
    else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
  }
  if (pressed.has('KeyM')) setMuted(audio, !audio.muted);
  if (pressed.has('KeyR') && world.screen !== SCREEN_TITLE) {
    startMission(world, world.missionIndex);
  }
  if (pressed.has('KeyT')) {
    resetToTitle(world);
    world.missionIndex = world.missionIndex;
  }
}

function frame(now) {
  const pressed = takePressed(input);
  handleMenu(pressed);
  if (pressed.size > 0) startAudio(audio);

  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (world.screen === SCREEN_PLAY && !shot) {
    accumulator += dt;
    while (accumulator >= STEP) {
      const events = stepWorld(world, readControls(input, window.innerWidth, window.innerHeight), STEP);
      if (events & EVENT_RING) playRing(audio);
      if (events & EVENT_OVER) playCrash(audio);
      if (events & EVENT_DONE) playFanfare(audio);
      if (events & EVENT_LANDED) playFanfare(audio);
      accumulator -= STEP;
    }
  }
  updateAudio(audio, world.plane, world.screen === SCREEN_PLAY);

  const w = window.innerWidth;
  const h = window.innerHeight;
  drawScene(ctx, world, w, h);
  drawOverlay(ctx, world, w, h);
  announce();
  if (fpsProbe) {
    if (probeFrames === 0) probeStart = now;
    probeFrames += 1;
    if (now - probeStart > 5000) {
      document.title = `fps:${(probeFrames / ((now - probeStart) / 1000)).toFixed(1)}`;
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
