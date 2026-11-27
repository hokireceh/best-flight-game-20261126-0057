// Sound, synthesised live with WebAudio — no audio files to ship.
// A low engine drone tied to throttle, wind that rises with speed,
// a chime for a ring, a thud for a crash, a little fanfare for a landing.
export function makeAudio() {
  return { ctx: null, master: null, engine: null, engineGain: null, wind: null, windGain: null, muted: false, started: false };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    // Engine: a sawtooth through a low-pass, pitch follows throttle.
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 70;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0.0;
    audio.engine.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engine.start();
    // Wind: looped noise through a band-pass.
    const len = audio.ctx.sampleRate * 2;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = audio.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 600;
    band.Q.value = 0.6;
    audio.windGain = audio.ctx.createGain();
    audio.windGain.gain.value = 0.0;
    noise.connect(band);
    band.connect(audio.windGain);
    audio.windGain.connect(audio.master);
    noise.start();
    audio.wind = noise;
    audio.started = true;
    return true;
  } catch {
    return false;
  }
}

export function startAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
}

export function updateAudio(audio, plane, flying) {
  if (!audio.ctx || !audio.started) return;
  const t = audio.ctx.currentTime;
  const target = flying ? 0.05 + plane.throttle * 0.05 : 0.0;
  audio.engineGain.gain.setTargetAtTime(target, t, 0.15);
  audio.engine.frequency.setTargetAtTime(58 + plane.throttle * 62 + plane.speed * 0.35, t, 0.2);
  audio.windGain.gain.setTargetAtTime(flying ? Math.min(0.12, plane.speed * 0.0012) : 0, t, 0.2);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

function tone(audio, freq, start, dur, type = 'sine', vol = 0.25) {
  if (!audio.ctx || !audio.started) return;
  const t0 = audio.ctx.currentTime + start;
  const osc = audio.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playRing(audio) {
  tone(audio, 880, 0, 0.22);
  tone(audio, 1174.66, 0.09, 0.3);
  tone(audio, 1567.98, 0.18, 0.4);
}

export function playCrash(audio) {
  if (!audio.ctx || !audio.started) return;
  const t0 = audio.ctx.currentTime;
  const len = audio.ctx.sampleRate * 0.5;
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const gain = audio.ctx.createGain();
  gain.gain.value = 0.5;
  src.connect(gain);
  gain.connect(audio.master);
  src.start(t0);
  tone(audio, 55, 0, 0.6, 'sine', 0.5);
}

export function playFanfare(audio) {
  tone(audio, 523.25, 0, 0.25);
  tone(audio, 659.25, 0.12, 0.25);
  tone(audio, 783.99, 0.24, 0.3);
  tone(audio, 1046.5, 0.36, 0.55);
}

export function playClick(audio) {
  tone(audio, 660, 0, 0.08, 'square', 0.08);
}
