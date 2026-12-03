// render.js — everything the player sees, drawn on one canvas: the
// rice-field grass, the asphalt ribbon with kerbs and dashes, the chequered
// start line, karts with distinct silhouettes, drift sparks, item crates,
// oil slicks, and the whole HUD (lap, speed, position, item, minimap).

import { TRACK, TRACK_WIDTH, pointAt, ITEM_SPOTS } from './track.js';

const GRASS_A = '#3f9e4d';
const GRASS_B = '#35853f';
const ASPHALT = '#3d3d46';
const ASPHALT_EDGE = '#2c2c33';
const KERB_RED = '#e33e3e';
const KERB_WHITE = '#f5f5f5';

export function drawGrass(ctx, camX, camY, w, h) {
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(camX, camY, w, h);
  // Mown stripes, fixed in world space so they scroll with the camera.
  ctx.fillStyle = GRASS_B;
  const stripe = 140;
  const startX = Math.floor(camX / stripe) * stripe;
  for (let x = startX; x < camX + w; x += stripe * 2) {
    ctx.fillRect(x, camY, stripe, h);
  }
  // Scattered rice-field tufts.
  ctx.strokeStyle = 'rgba(20, 90, 30, 0.5)';
  ctx.lineWidth = 2;
  const cell = 90;
  const gx0 = Math.floor(camX / cell);
  const gy0 = Math.floor(camY / cell);
  for (let gx = gx0; gx < gx0 + w / cell + 1; gx++) {
    for (let gy = gy0; gy < gy0 + h / cell + 1; gy++) {
      const sx = gx * cell + ((gx * 37 + gy * 91) % 60);
      const sy = gy * cell + ((gx * 53 + gy * 29) % 60);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 4, sy - 9);
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 8, sy - 8);
      ctx.stroke();
    }
  }
}

function strokeCentreline(ctx, width, style) {
  const pts = TRACK.points;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function drawTrack(ctx) {
  strokeCentreline(ctx, TRACK_WIDTH + 22, KERB_RED);
  // Kerb dashes: white blocks over the red edge ring.
  const pts = TRACK.points;
  ctx.save();
  ctx.lineWidth = TRACK_WIDTH + 22;
  ctx.strokeStyle = KERB_WHITE;
  ctx.setLineDash([26, 52]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  strokeCentreline(ctx, TRACK_WIDTH, ASPHALT_EDGE);
  strokeCentreline(ctx, TRACK_WIDTH - 10, ASPHALT);
  // Centre dashes.
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 235, 120, 0.85)';
  ctx.setLineDash([30, 44]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const p = pointAt(0);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const half = TRACK_WIDTH / 2;
  const cell = 12;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < Math.floor(TRACK_WIDTH / cell); c++) {
      const off = -half + c * cell + cell / 2;
      const along = (r - rows / 2) * cell + cell / 2;
      const x = p.x + nx * off + Math.cos(p.angle) * along;
      const y = p.y + ny * off + Math.sin(p.angle) * along;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(x - cell / 2, y - cell / 2, cell, cell);
    }
  }
}

export function drawItemBox(ctx, box, now) {
  if (!box.active) return;
  const bob = Math.sin(box.bob) * 4;
  const x = box.x;
  const y = box.y + bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now * 0.001 + box.bob) * 0.12);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-15, 12, 30, 8);
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.fillRect(-15, -15, 30, 30);
  ctx.strokeRect(-15, -15, 30, 30);
  ctx.fillStyle = '#8a5a00';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

export function drawOilSlick(ctx, slick) {
  const pulse = 1 + Math.sin(slick.age * 4) * 0.06;
  ctx.save();
  ctx.translate(slick.x, slick.y);
  ctx.scale(pulse, pulse * 0.7);
  ctx.fillStyle = 'rgba(20, 10, 40, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 15, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 80, 200, 0.5)';
  ctx.beginPath();
  ctx.ellipse(-5, -3, 10, 5, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, kart, isPlayer) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-14, -8, 34, 24);
  // Wheels.
  ctx.fillStyle = '#161616';
  ctx.fillRect(-13, -13, 9, 6);
  ctx.fillRect(-13, 7, 9, 6);
  ctx.fillRect(8, -13, 9, 6);
  ctx.fillRect(8, 7, 9, 6);
  // Body: nose, cockpit, rear wing — silhouette differs per kart colour.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(12, -10);
  ctx.lineTo(-14, -10);
  ctx.lineTo(-18, -6);
  ctx.lineTo(-18, 6);
  ctx.lineTo(-14, 10);
  ctx.lineTo(12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-4, -7, 10, 14); // cockpit
  ctx.fillStyle = '#222';
  ctx.fillRect(-1, -5, 6, 10);
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-20, -12, 5, 24); // rear wing
  // Number plate for the player.
  if (isPlayer) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 7, 0);
  }
  ctx.restore();
  // Shield ring.
  if (kart.shield > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(80, 200, 255, ${0.5 + 0.3 * Math.sin(Date.now() * 0.01)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(kart.x, kart.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Drift sparks.
  if (kart.sparks > 0) {
    ctx.save();
    ctx.fillStyle = '#ffcf3f';
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 10;
      ctx.fillRect(kart.x + Math.cos(a) * r - 2, kart.y + Math.sin(a) * r - 2, 4, 4);
    }
    ctx.restore();
  }
  // Boost flame.
  if (kart.boost > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.angle);
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-20, -6);
    ctx.lineTo(-32 - Math.random() * 10, 0);
    ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD (screen space) ----

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 20, 12, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function bigText(ctx, text, x, y, size, color, align) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(text, x + 3, y + 3);
  ctx.fillStyle = color || '#fff';
  ctx.fillText(text, x, y);
}

const PLACE_WORDS = ['1st', '2nd', '3rd', '4th'];
const ITEM_LABELS = { boost: 'TURBO', oil: 'OIL', shield: 'SHIELD' };
const ITEM_COLORS = { boost: '#ff9d00', oil: '#7b4fd0', shield: '#38b6ff' };

export function drawHud(ctx, w, h, state) {
  const { karts, player, raceTime, message, messageUntil, countdown } = state;
  // Lap counter.
  panel(ctx, 16, 16, 190, 74);
  bigText(ctx, `LAP ${Math.min(player.lap, 3)}/3`, 30, 26, 30);
  bigText(ctx, `PLACE ${PLACE_WORDS[player.place - 1] || '4th'}`, 30, 58, 20, '#ffd23e');
  // Speed readout.
  panel(ctx, w - 206, 16, 190, 74);
  bigText(ctx, `${player.speedKmh}`, w - 30, 22, 40, '#fff', 'right');
  bigText(ctx, 'km/h', w - 30, 64, 16, '#cfe8d2', 'right');
  // Item slot.
  panel(ctx, 16, h - 96, 190, 80);
  bigText(ctx, 'ITEM  [SPACE]', 30, h - 88, 14, '#cfe8d2');
  if (player.item) {
    ctx.fillStyle = ITEM_COLORS[player.item];
    ctx.fillRect(30, h - 62, 52, 40);
    ctx.fillStyle = '#111';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_LABELS[player.item], 56, h - 48);
  } else {
    bigText(ctx, '— empty —', 30, h - 56, 16, '#8fae94');
  }
  // Timer.
  panel(ctx, w / 2 - 90, 16, 180, 44);
  bigText(ctx, formatTime(raceTime), w / 2, 24, 24, '#fff', 'center');
  // Minimap.
  drawMinimap(ctx, w - 206, h - 186, 190, 170, karts, player);
  // Floating message.
  if (message && Date.now() < messageUntil) {
    bigText(ctx, message, w / 2, h - 190, 30, '#ffd23e', 'center');
  }
  // Wrong way.
  if (player.wrongWay) {
    bigText(ctx, 'WRONG WAY!', w / 2, 120, 34, '#ff5252', 'center');
  }
  // Countdown.
  if (countdown > 0) {
    const label = countdown > 1 ? String(Math.ceil(countdown)) : 'GO!';
    bigText(ctx, label, w / 2, h / 2 - 90, 96, countdown > 1 ? '#fff' : '#7CFC00', 'center');
  }
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const cs = Math.floor((t % 1) * 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function drawMinimap(ctx, x, y, w, h, karts, player) {
  panel(ctx, x, y, w, h);
  const pts = TRACK.points;
  const sx = (w - 16) / 1760;
  const sy = (h - 16) / 1120;
  const s = Math.min(sx, sy);
  const ox = x + 8 + (w - 16 - 1760 * s) / 2;
  const oy = y + 8 + (h - 16 - 1120 * s) / 2;
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = ox + p[0] * s;
    const py = oy + p[1] * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const sp = pts[0];
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(ox + sp[0] * s - 4, oy + sp[1] * s - 4, 8, 8);
  for (const k of karts) {
    ctx.fillStyle = k.isPlayer ? '#fff' : k.color;
    ctx.beginPath();
    ctx.arc(ox + k.x * s, oy + k.y * s, k.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (k.isPlayer) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

export function drawTitle(ctx, w, h) {
  ctx.fillStyle = 'rgba(8, 24, 10, 0.82)';
  ctx.fillRect(0, 0, w, h);
  bigText(ctx, 'KILAT KART', w / 2, 130, 92, '#ffd23e', 'center');
  bigText(ctx, 'Power-Up Kart Racer  •  Sawah Sprint Circuit', w / 2, 240, 28, '#fff', 'center');
  bigText(ctx, '3 laps against 3 rival karts. Grab the ? crates:', w / 2, 320, 22, '#cfe8d2', 'center');
  bigText(ctx, 'TURBO boost  •  OIL slick  •  SHIELD block', w / 2, 356, 22, '#ffd23e', 'center');
  bigText(ctx, '↑ / W accelerate    ↓ / S brake    ← → steer', w / 2, 420, 22, '#fff', 'center');
  bigText(ctx, 'SHIFT drift (release for a boost)    SPACE use item', w / 2, 452, 22, '#fff', 'center');
  bigText(ctx, 'Press ENTER or click to race', w / 2, 540, 30, '#7CFC00', 'center');
  bigText(ctx, 'First across the line after lap 3 wins.', w / 2, 600, 18, '#8fae94', 'center');
}

export function drawResults(ctx, w, h, standings, player, bestLap) {
  ctx.fillStyle = 'rgba(8, 24, 10, 0.85)';
  ctx.fillRect(0, 0, w, h);
  const won = standings[0] === player;
  bigText(ctx, won ? 'YOU WIN!' : 'RACE OVER', w / 2, 110, 72, won ? '#ffd23e' : '#fff', 'center');
  bigText(ctx, `You finished ${PLACE_WORDS[player.place - 1]}  •  Total ${formatTime(player.finishTime)}`, w / 2, 200, 24, '#cfe8d2', 'center');
  if (bestLap) bigText(ctx, `Best lap ${formatTime(bestLap)}`, w / 2, 236, 20, '#cfe8d2', 'center');
  let y = 300;
  standings.forEach((k, i) => {
    const line = `${PLACE_WORDS[i]}   ${k.name}   ${k.finished ? formatTime(k.finishTime) : 'DNF'}`;
    bigText(ctx, line, w / 2, y, 26, k.isPlayer ? '#ffd23e' : '#fff', 'center');
    y += 44;
  });
  bigText(ctx, 'Press R to race again', w / 2, y + 30, 24, '#7CFC00', 'center');
}
