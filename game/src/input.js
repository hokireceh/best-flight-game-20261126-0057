// Keyboard and mouse: the stick, the throttle and the menus.
// Reads the keys and the pointer, hands the world one control object
// per frame, and reports the menu keys the main loop acts on.
import { MISSIONS } from './config.js';

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: null,
    mouseY: null,
    mouseActive: false,
    mouseDown: false,
    pressed: new Set(),
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseActive = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseActive = true;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });
  return input;
}

// Keys pressed since the last call (edge-triggered menu keys).
export function takePressed(input) {
  const out = new Set(input.pressed);
  input.pressed.clear();
  return out;
}

export function readControls(input, canvasW, canvasH) {
  const k = input.keys;
  const ctrl = { pitch: 0, bank: 0, throttle: 0, brake: false };
  if (k.has('ArrowUp')) ctrl.pitch += 1;
  if (k.has('ArrowDown')) ctrl.pitch -= 1;
  if (k.has('ArrowLeft')) ctrl.bank -= 1;
  if (k.has('ArrowRight')) ctrl.bank += 1;
  if (k.has('KeyW')) ctrl.throttle += 1;
  if (k.has('KeyS')) ctrl.throttle -= 1;
  if (k.has('ShiftLeft') || k.has('ShiftRight')) ctrl.throttle += 1;
  if (k.has('ControlLeft') || k.has('ControlRight')) ctrl.throttle -= 1;
  if (k.has('Space')) ctrl.brake = true;
  // The mouse steers when it has moved and no arrow key is held: point
  // left or right of centre to bank, above or below to pitch.
  if (input.mouseActive && input.mouseX !== null && ctrl.bank === 0 && ctrl.pitch === 0) {
    const dx = (input.mouseX - canvasW / 2) / (canvasW / 2);
    const dy = (input.mouseY - canvasH / 2) / (canvasH / 2);
    if (Math.abs(dx) > 0.08) ctrl.bank = Math.max(-1, Math.min(1, dx * 1.4));
    if (Math.abs(dy) > 0.12) ctrl.pitch = Math.max(-1, Math.min(1, -dy * 1.2));
  }
  return ctrl;
}

export function missionFromKey(code) {
  if (code === 'Digit1') return 0;
  if (code === 'Digit2') return 1;
  if (code === 'Digit3') return 2;
  return -1;
}

export function missionCount() {
  return MISSIONS.length;
}
