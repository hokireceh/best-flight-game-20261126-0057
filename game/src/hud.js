// The instruments and the screens: HUD (altitude, speed, heading,
// fuel, hull, rings, artificial horizon), the title, pause, crash and
// mission-complete overlays. All canvas text and shapes, no images.
import { MISSIONS } from './config.js';
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, missionProgress } from './world.js';

function deg(heading) {
  const d = ((heading * 180) / Math.PI) % 360;
  return (d + 360) % 360;
}

function fmt(n, digits = 0) {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 18, 30, 0.62)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.18)') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w * Math.max(0, Math.min(1, frac)), h, h / 2);
  ctx.fill();
}

function drawCompass(ctx, w, heading) {
  const cx = w / 2;
  const y = 14;
  const tapeW = 340;
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - tapeW / 2, y, tapeW, 30);
  ctx.clip();
  const hdg = deg(heading);
  const labels = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = 0; d < 360; d += 15) {
    let rel = ((d - hdg + 540) % 360) - 180;
    const x = cx + (rel / 60) * tapeW;
    if (x < cx - tapeW / 2 - 10 || x > cx + tapeW / 2 + 10) continue;
    const major = d % 45 === 0;
    ctx.fillRect(x - 1, y + (major ? 4 : 12), 2, major ? 10 : 6);
    const label = labels.find(([v]) => v === d);
    if (label) ctx.fillText(label[1], x, y + 28);
    else if (major) ctx.fillText(String(d / 10).padStart(2, '0'), x, y + 28);
  }
  ctx.restore();
  ctx.fillStyle = '#ffb020';
  ctx.beginPath();
  ctx.moveTo(cx - 6, y - 2);
  ctx.lineTo(cx + 6, y - 2);
  ctx.lineTo(cx, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, cx, y + 48);
}

function drawHorizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * r * 1.4;
  ctx.fillStyle = '#5aa3dd';
  ctx.fillRect(-r, -r - pitchPx, r * 2, r + pitchPx);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-r, pitchPx, r * 2, r - pitchPx + 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  for (const off of [-0.35, -0.18, 0.18, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, pitchPx + off * r);
    ctx.lineTo(r * 0.3, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb020';
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x + 18, y);
  ctx.lineTo(x, y + 6);
  ctx.closePath();
  ctx.fill();
}

function drawHud(ctx, world, w, h) {
  const plane = world.plane;
  const prog = missionProgress(world);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Left: the three flight numbers, big and lit.
  panel(ctx, 14, 14, 218, 108);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('ALTITUDE', 28, 36);
  ctx.fillText('AIRSPEED', 28, 66);
  ctx.fillText('HEADING', 28, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${fmt(plane.y * 3.28084)} ft`, 118, 38);
  ctx.fillText(`${fmt(plane.speed * 1.94384)} kt`, 118, 68);
  ctx.fillText(`${String(Math.round(deg(plane.heading))).padStart(3, '0')}°`, 118, 98);

  drawCompass(ctx, w, plane.heading);

  // Right: score, rings, fuel, hull.
  panel(ctx, w - 232, 14, 218, 108);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SCORE', w - 218, 36);
  ctx.fillText('RINGS', w - 218, 66);
  ctx.fillText('FUEL', w - 218, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(fmt(world.score), w - 148, 38);
  ctx.fillText(`${prog.hit} / ${prog.total}`, w - 148, 68);
  const fuelColor = plane.fuel < 20 ? '#ff5a4a' : plane.fuel < 45 ? '#ffb020' : '#5ad07a';
  bar(ctx, w - 148, 84, 110, 12, plane.fuel / 100, fuelColor);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(plane.fuel)}%`, w - 32, 96);

  // Bottom centre: artificial horizon, throttle, vertical speed.
  drawHorizon(ctx, w / 2, h - 78, 52, plane);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', w / 2 - 92, h - 28);
  bar(ctx, w / 2 - 104, h - 118, 12, 84, plane.throttle, '#ffb020');
  ctx.fillText('VSI', w / 2 + 92, h - 28);
  const vsi = plane.speed * Math.sin(plane.pitch);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${vsi >= 0 ? '+' : ''}${fmt(vsi * 196.85)}`, w / 2 + 92, h - 46);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#9fd4ff';
  ctx.fillText('ft/min', w / 2 + 92, h - 32);

  // Next-ring distance under the reticle.
  if (prog.next) {
    const d = Math.max(0, prog.next.z - plane.z);
    ctx.fillStyle = 'rgba(8, 18, 30, 0.62)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 90, h * 0.30, 180, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`RING ${prog.next.index + 1} · ${fmt(d)} m`, w / 2, h * 0.30 + 21);
  }

  // Warnings.
  if (world.stalled && world.screen === SCREEN_PLAY) {
    const blink = Math.floor(world.time * 4) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ff5a4a';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('STALL — NOSE DOWN, THROTTLE UP', w / 2, h * 0.22);
    }
  } else if (plane.fuel < 20 && plane.fuel > 0 && world.screen === SCREEN_PLAY) {
    const blink = Math.floor(world.time * 3) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffb020';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('LOW FUEL — FLY A RING TO REFUEL', w / 2, h * 0.22);
    }
  }

  // Transient message.
  if (world.message && world.time < world.messageUntil) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(world.message, w / 2, h * 0.16);
    ctx.shadowBlur = 0;
  }

  // Timer, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const mm = Math.floor(world.time / 60);
  const ss = Math.floor(world.time % 60).toString().padStart(2, '0');
  ctx.fillText(`TIME ${mm}:${ss}`, 18, h - 18);
  ctx.fillText(world.mission.name.toUpperCase(), 18, h - 40);
}

function drawTitle(ctx, world, w, h) {
  ctx.fillStyle = 'rgba(6, 14, 28, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 16;
  ctx.fillText('SKYLINE COURIER', w / 2, h * 0.24);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('A little propeller plane, a long valley, and the mail that must get through.', w / 2, h * 0.24 + 36);

  const cardW = 300;
  const cardH = 150;
  const gap = 24;
  const totalW = cardW * 3 + gap * 2;
  const x0 = (w - totalW) / 2;
  const y0 = h * 0.40;
  MISSIONS.forEach((m, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = world.missionIndex === i;
    ctx.fillStyle = selected ? 'rgba(255, 176, 32, 0.22)' : 'rgba(8, 18, 30, 0.66)';
    ctx.strokeStyle = selected ? '#ffb020' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.beginPath();
    ctx.roundRect(x, y0, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${i + 1}]  ${m.name.toUpperCase()}`, w / 2 + (x + cardW / 2 - w / 2), y0 + 30);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    wrapText(ctx, m.tagline, x + cardW / 2, y0 + 58, cardW - 28, 22);
    ctx.fillStyle = '#9fd4ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${m.rings} rings · fuel ${m.fuel}%${m.landing ? ' · land to finish' : ''}`, x + cardW / 2, y0 + cardH - 18);
  });

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('ENTER or CLICK to fly — 1 / 2 / 3 picks a mission', w / 2, y0 + cardH + 52);
  ctx.fillStyle = '#cfe4f5';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('↑ ↓ pitch · ← → bank & turn · W / S throttle · SPACE airbrake · mouse steers too', w / 2, y0 + cardH + 84);
  ctx.fillText('P pause · M sound · R restart', w / 2, y0 + cardH + 108);
  if (world.best > 0) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`Best score: ${fmt(world.best)}`, w / 2, y0 + cardH + 138);
  }
}

function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
}

function drawEnd(ctx, world, w, h, done) {
  ctx.fillStyle = done ? 'rgba(10, 26, 12, 0.62)' : 'rgba(26, 8, 8, 0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = done ? '#8fe6a0' : '#ff8a7a';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(world.endTitle, w / 2, h * 0.36);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  wrapText(ctx, world.endReason, w / 2, h * 0.36 + 44, 720, 28);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`Score ${fmt(world.score)}   ·   Rings ${world.ringsHit}/${world.rings.length}   ·   Time ${world.time.toFixed(1)}s`, w / 2, h * 0.52);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`Best ${fmt(world.best)}`, w / 2, h * 0.52 + 36);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('R — fly again      T — missions', w / 2, h * 0.52 + 84);
}

export function drawOverlay(ctx, world, w, h) {
  if (world.screen === SCREEN_TITLE) {
    drawTitle(ctx, world, w, h);
    return;
  }
  drawHud(ctx, world, w, h);
  if (world.screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(6, 14, 28, 0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', w / 2, h / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P to resume · R to restart · T for missions', w / 2, h / 2 + 30);
  } else if (world.screen === SCREEN_OVER) {
    drawEnd(ctx, world, w, h, false);
  } else if (world.screen === SCREEN_DONE) {
    drawEnd(ctx, world, w, h, true);
  }
}
