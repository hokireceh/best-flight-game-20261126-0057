// Skyline Courier: tuning numbers and the three missions.
// One clear job: every number the flight model, the course and the
// renderer agree on lives here, so a mission is one object, not magic
// numbers scattered through the game.
export const VIEW = {
  width: 1280,
  height: 800,
  focal: 720,
};

export const PLANE = {
  minSpeed: 26, // m/s: below this the wing stops flying and the nose drops
  cruiseSpeed: 62, // m/s at full throttle, level flight
  maxSpeed: 88,
  pitchRate: 0.85, // rad/s at full stick
  bankRate: 1.5, // rad/s at full stick
  maxBank: 1.1, // rad: how far the wing can roll
  maxPitch: 0.55,
  turnRate: 0.28, // heading rad/s per rad of bank, scaled by speed
  accel: 14, // m/s^2 toward the throttle's target speed
  drag: 0.35, // extra speed loss while banked hard
  fuelBurnIdle: 0.22, // %/s
  fuelBurnFull: 0.85, // %/s at full throttle
  ringFuelBonus: 5, // % of tank back per ring flown
  crashSink: 9, // m/s extra sink while stalled
};

export const WORLD = {
  courseLength: 5600, // m: home runway at z=0, destination runway at z=5200
  homeRunway: { x0: -30, x1: 30, z0: -60, z1: 420 },
  farRunway: { x0: -30, x1: 30, z0: 5080, z1: 5560 },
  ringRadius: 26,
  ringSpacing: 430,
  firstRingZ: 650,
  maxAltitude: 900,
  groundClearance: 2.2, // m above terrain before a crash counts
};

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    tagline: 'Fly the valley course. Thread all 10 rings, mind your fuel.',
    rings: 10,
    fuel: 100,
    seed: 7,
    palette: 'day',
    landing: false,
    ringScore: 250,
    timeBonus: 8,
  },
  {
    id: 'canyon-dash',
    name: 'Canyon Dash',
    tagline: 'Low, fast and tight: 14 rings through the canyon at dusk.',
    rings: 14,
    fuel: 85,
    seed: 21,
    palette: 'dusk',
    landing: false,
    ringScore: 300,
    timeBonus: 10,
  },
  {
    id: 'sunset-mail',
    name: 'Sunset Mail',
    tagline: 'Carry the evening mail across the ridge, then land it on the far strip.',
    rings: 8,
    fuel: 90,
    seed: 42,
    palette: 'sunset',
    landing: true,
    ringScore: 300,
    timeBonus: 12,
  },
];

export const PALETTES = {
  day: {
    skyTop: '#2f7fd0', skyMid: '#7db8e8', skyLow: '#cfe8f7',
    sun: '#fff3b0', sunGlow: 'rgba(255, 243, 176, 0.55)',
    haze: 'rgba(207, 232, 247, 0.55)',
    lowland: '#5da244', fieldA: '#6faf4e', fieldB: '#7fb95a', fieldC: '#4f9440',
    hill: '#3f7d33', rock: '#8a7a68', snow: '#eef3f6',
    river: '#3f8fd2', runway: '#5b6068', runwayLine: '#f2f2e8',
    ringNext: '#ffb020', ringOther: '#37c8e8', ringGlow: 'rgba(255, 176, 32, 0.35)',
    cloud: 'rgba(255, 255, 255, 0.92)',
  },
  dusk: {
    skyTop: '#2b2a55', skyMid: '#7a5a8c', skyLow: '#e08a5a',
    sun: '#ffcf8a', sunGlow: 'rgba(255, 170, 90, 0.5)',
    haze: 'rgba(224, 138, 90, 0.45)',
    lowland: '#4a7a3e', fieldA: '#557f45', fieldB: '#476b3a', fieldC: '#5d8448',
    hill: '#355c2e', rock: '#6e5a50', snow: '#d8c8c0',
    river: '#5a6fb0', runway: '#4a4d55', runwayLine: '#e8e4d8',
    ringNext: '#ffb020', ringOther: '#37c8e8', ringGlow: 'rgba(255, 176, 32, 0.35)',
    cloud: 'rgba(255, 214, 180, 0.85)',
  },
  sunset: {
    skyTop: '#3a2a63', skyMid: '#b0526b', skyLow: '#ff9e57',
    sun: '#ffd9a0', sunGlow: 'rgba(255, 160, 80, 0.6)',
    haze: 'rgba(255, 158, 87, 0.5)',
    lowland: '#55703a', fieldA: '#627a40', fieldB: '#54682f', fieldC: '#6b8446',
    hill: '#3e5a2c', rock: '#77584a', snow: '#e2cfc4',
    river: '#7a6fb8', runway: '#4e4a52', runwayLine: '#efe8d8',
    ringNext: '#ffb020', ringOther: '#37c8e8', ringGlow: 'rgba(255, 176, 32, 0.35)',
    cloud: 'rgba(255, 190, 150, 0.85)',
  },
};

export const SCORE = {
  ringBase: 250,
  landingBonus: 1500,
  perfectLandingBonus: 800,
  crashPenalty: 0,
};
