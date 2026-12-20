// Instruments, compass tape, minimap and the title / debrief screens.
import { VIEW_W, VIEW_H, clamp, deg, fmt, PALETTE } from './config.js';
import { landingGrade } from './physics.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
}
function label(ctx, text, x, y, size = 13, col = '#9fd4e8', align = 'center') {
  ctx.fillStyle = col; ctx.font = `600 ${size}px system-ui`; ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

// One round gauge with a needle, coloured arc and digital readout.
export function drawGauge(ctx, cx, cy, r, value, min, max, title, unit, warnBelow) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = 'rgba(8,30,46,.92)'; ctx.fill();
  ctx.strokeStyle = '#3d93a8'; ctx.lineWidth = 2.4; ctx.stroke();
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  ctx.strokeStyle = 'rgba(159,212,232,.35)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 9, a0, a1); ctx.stroke();
  if (warnBelow !== undefined) {
    const wa = a0 + (clamp(warnBelow, min, max) - min) / (max - min) * (a1 - a0);
    ctx.strokeStyle = '#ff7d9c'; ctx.beginPath(); ctx.arc(cx, cy, r - 9, a0, wa); ctx.stroke();
  }
  ctx.fillStyle = '#cfeaf7'; ctx.font = '600 10px system-ui'; ctx.textAlign = 'center';
  for (let i = 1; i < 4; i++) { // interior ticks only; extremes crowd the title
    const v = min + (max - min) * i / 4, a = a0 + (a1 - a0) * i / 4;
    ctx.fillText(fmt(v), cx + Math.cos(a) * (r - 21), cy + Math.sin(a) * (r - 21) + 3);
  }
  const a = a0 + clamp((value - min) / (max - min), 0, 1) * (a1 - a0);
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14)); ctx.stroke();
  ctx.fillStyle = '#eaf7ff'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  label(ctx, title, cx, cy + r * 0.44, 10.5);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`${fmt(value)}${unit}`, cx, cy + r * 0.44 + 20);
}

// Artificial horizon: sky/ice split that rolls and pitches with the plane.
export function drawAttitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.bank);
  const off = plane.pitch * r * 1.5;
  ctx.fillStyle = '#1d5f7a'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#d9eef8'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, off); ctx.lineTo(r * 1.6, off); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.6;
  for (const d of [-0.45, 0.45]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.34, off + d * r); ctx.lineTo(r * 0.34, off + d * r); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.strokeStyle = '#3d93a8'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 16, 11);
}

export function drawCompass(ctx, plane, targetBearing) {
  const w = 460, x = VIEW_W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 44, 12);
  const hdg = deg(plane.heading);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 36, 9); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const bearing = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const px = VIEW_W / 2 + (bearing - hdg + (Math.abs(bearing - hdg) > 180 ? (bearing > hdg ? -360 : 360) : 0)) * 3.4;
    const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    ctx.fillStyle = names[bearing] ? PALETTE.amber : '#9fd4e8';
    ctx.font = names[bearing] ? 'bold 19px system-ui' : '600 13px system-ui';
    ctx.fillText(names[bearing] || String(Math.round(bearing / 10)).padStart(2, '0'), px, y + 29);
  }
  if (targetBearing !== null) {
    let rel = deg(targetBearing) - hdg;
    if (rel > 180) rel -= 360; if (rel < -180) rel += 360;
    const px = VIEW_W / 2 + clamp(rel, -62, 62) * 3.4;
    ctx.fillStyle = PALETTE.mint;
    ctx.beginPath(); ctx.moveTo(px, y + 38); ctx.lineTo(px - 7, y + 27); ctx.lineTo(px + 7, y + 27);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.beginPath();
  ctx.moveTo(VIEW_W / 2, y + 46); ctx.lineTo(VIEW_W / 2 - 8, y + 34); ctx.lineTo(VIEW_W / 2 + 8, y + 34);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 + w / 2 + 8, y + 4, 62, 36, 10);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.4; ctx.stroke();
  label(ctx, `${fmt(hdg).padStart(3, '0')}°`, VIEW_W / 2 + w / 2 + 39, y + 29, 16, '#fff');
}

export function drawMinimap(ctx, plane, rings, nextIdx) {
  const w = 188, h = 252, x = VIEW_W - w - 18, y = 76;
  panel(ctx, x, y, w, h, 14);
  label(ctx, 'FJORD CHART', x + w / 2, y + 22, 12);
  const mapX = (wx) => x + w / 2 + wx * 0.016;
  const mapY = (wz) => y + h - 26 - (wz + 900) * 0.0145;
  // The water channel as a pale ribbon.
  ctx.strokeStyle = 'rgba(125,220,255,.5)'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let z = -900; z <= 13500; z += 600) {
    const bend = Math.sin(z * 0.00042) * 620;
    z === -900 ? ctx.moveTo(mapX(bend), mapY(z)) : ctx.lineTo(mapX(bend), mapY(z));
  }
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(mapX(0) - 3, mapY(420), 6, mapY(-420) - mapY(420));
  rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(mapX(r.x), mapY(r.z), i === nextIdx ? 8 : 5.5, 0, 7);
    ctx.fillStyle = r.done ? PALETTE.mint : i === nextIdx ? PALETTE.amber : '#7ddcff';
    ctx.fill(); ctx.strokeStyle = '#06202f'; ctx.lineWidth = 1.6; ctx.stroke();
  });
  ctx.save(); ctx.translate(mapX(plane.x), mapY(plane.z)); ctx.rotate(plane.heading);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.restore();
  label(ctx, 'HOME ICE', x + w / 2, y + h - 8, 10);
}

function bar(ctx, x, y, w, frac, col, title, text) {
  label(ctx, title, x, y - 6, 11, '#9fd4e8', 'left');
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
  label(ctx, text, x + w + 10, y + 11, 13, '#fff', 'left');
}

export function drawHud(ctx, state) {
  const p = state.plane;
  const ring = state.rings[state.nextIdx];
  const bearing = ring ? Math.atan2(ring.x - p.x, ring.z - p.z)
    : (state.nextIdx >= state.rings.length ? Math.atan2(-p.x, -p.z) : null);
  drawCompass(ctx, p, bearing);
  drawMinimap(ctx, p, state.rings, state.nextIdx);
  // Objective banner, top-left.
  panel(ctx, 18, 16, 330, 92, 14);
  label(ctx, state.route.name.toUpperCase(), 36, 42, 13, PALETTE.amber, 'left');
  ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'left';
  const objective = !p.airborne && state.nextIdx === 0 && !p.rollingOut
    ? 'Throttle up (W), rotate at 165 km/h'
    : ring ? `Ring ${state.nextIdx + 1} of ${state.rings.length} — ${fmt(Math.hypot(ring.x - p.x, ring.z - p.z))} m`
    : 'All parcels away — land home';
  ctx.font = ctx.measureText(objective).width > 296 ? 'bold 18px system-ui' : 'bold 21px system-ui';
  ctx.fillText(objective, 36, 70);
  label(ctx, `Score ${fmt(state.score)}   ·   ${fmt(state.elapsed)} s   ·   parcels ${state.delivered}/${state.rings.length}`,
    36, 94, 14, '#cfeaf7', 'left');
  // Bottom instrument cluster.
  panel(ctx, VIEW_W / 2 - 430, VIEW_H - 158, 860, 146, 18);
  drawGauge(ctx, VIEW_W / 2 - 330, VIEW_H - 92, 58, p.speed * 3.6, 0, 420, 'AIRSPEED', '', 122);
  drawAttitude(ctx, VIEW_W / 2 - 168, VIEW_H - 96, 52, p);
  drawGauge(ctx, VIEW_W / 2 - 8, VIEW_H - 92, 58, p.y, 0, 1500, 'ALTITUDE m', '');
  drawGauge(ctx, VIEW_W / 2 + 152, VIEW_H - 92, 58, p.vspeed, -20, 20, 'CLIMB m/s', '');
  bar(ctx, VIEW_W / 2 + 238, VIEW_H - 128, 128, p.throttle, PALETTE.amber, 'THROTTLE', `${fmt(p.throttle * 100)}%`);
  bar(ctx, VIEW_W / 2 + 238, VIEW_H - 88, 128, p.fuel / 100, p.fuel < 22 ? '#ff7d9c' : PALETTE.mint, 'FUEL', `${fmt(p.fuel)}%`);
  bar(ctx, VIEW_W / 2 + 238, VIEW_H - 48, 128, p.hull / 100, p.hull < 45 ? '#ff7d9c' : '#7ddcff', 'HULL', `${fmt(p.hull)}%`);
  if (p.stall) warning(ctx, 'STALL — nose down, add power');
  else if (p.fuel < 18 && p.airborne) warning(ctx, 'LOW FUEL — ride a thermal, head home');
  else if (p.airborne && p.y < 130 && state.nextIdx < state.rings.length) warning(ctx, 'TERRAIN — climb');
  if (state.message && state.time < state.messageUntil) toast(ctx, state.message);
}

function warning(ctx, text) {
  const w = 430;
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, 76, w, 40, 12);
  ctx.fillStyle = 'rgba(120,18,36,.88)'; ctx.fill();
  ctx.strokeStyle = '#ff7d9c'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, text, VIEW_W / 2, 102, 17, '#ffe3ea');
}
function toast(ctx, text) {
  ctx.font = 'bold 24px system-ui';
  const w = ctx.measureText(text).width + 56;
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, 132, w, 46, 14);
  ctx.fillStyle = 'rgba(6,40,34,.9)'; ctx.fill();
  ctx.strokeStyle = PALETTE.mint; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, text, VIEW_W / 2, 163, 24, '#eafff5');
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3,14,24,.42)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 400, 86, 800, 520, 24);
  label(ctx, '✦  THE ARCTIC POSTAL SERVICE PRESENTS  ✦', VIEW_W / 2, 138, 14, PALETTE.mint);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 76px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Northlight Post', VIEW_W / 2, 216);
  label(ctx, 'Fly the NP-3 Posthorn up a frozen fjord, thread every aurora ring,', VIEW_W / 2, 256, 19, '#cfeaf7');
  label(ctx, 'then bring her home to the ice before the fuel — or the dawn — runs out.', VIEW_W / 2, 284, 19, '#cfeaf7');
  state.routes.forEach((r, i) => {
    const x = VIEW_W / 2 - 360 + i * 370, y = 318, sel = state.routeIdx === i;
    ctx.beginPath(); ctx.roundRect(x, y, 350, 132, 16);
    ctx.fillStyle = sel ? 'rgba(255,200,87,.18)' : 'rgba(255,255,255,.05)'; ctx.fill();
    ctx.strokeStyle = sel ? PALETTE.amber : PALETTE.panelEdge; ctx.lineWidth = sel ? 3 : 1.6; ctx.stroke();
    label(ctx, `${i + 1} · ${r.name}`, x + 175, y + 38, 23, sel ? PALETTE.amber : '#fff');
    wrapText(ctx, r.blurb, x + 175, y + 70, 310, 16, '#cfeaf7');
  });
  label(ctx, 'W/S throttle · ↑↓ pitch · ←→ bank · Shift boost · C brake · drag mouse to steer', VIEW_W / 2, 500, 16, '#9fd4e8');
  label(ctx, 'P pause · M mute · R restart      Press ENTER or click TAKE OFF', VIEW_W / 2, 530, 16, '#9fd4e8');
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 130, 548, 260, 48, 14);
  ctx.fillStyle = PALETTE.amber; ctx.fill();
  label(ctx, '✈  TAKE OFF', VIEW_W / 2, 580, 22, '#3a2403');
}

function wrapText(ctx, text, cx, y, maxW, size, col) {
  ctx.font = `600 ${size}px system-ui`; ctx.fillStyle = col; ctx.textAlign = 'center';
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW) { ctx.fillText(line, cx, yy); line = ''; yy += size + 5; }
    line += w + ' ';
  }
  ctx.fillText(line, cx, yy);
}

export function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(3,14,24,.5)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 350, 118, 700, 470, 24);
  const p = state.plane;
  if (p.crashed) {
    label(ctx, 'THE POST IS LATE', VIEW_W / 2, 190, 16, PALETTE.rose);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Down in the snow', VIEW_W / 2, 252);
    wrapText(ctx, p.crashWhy || 'The fjord keeps another secret.', VIEW_W / 2, 300, 580, 19, '#cfeaf7');
  } else {
    const g = landingGrade(p);
    label(ctx, 'DELIVERY COMPLETE', VIEW_W / 2, 182, 16, PALETTE.mint);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Home before dawn', VIEW_W / 2, 244);
    ctx.beginPath(); ctx.arc(VIEW_W / 2, 348, 62, 0, 7);
    ctx.fillStyle = 'rgba(255,200,87,.16)'; ctx.fill();
    ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.fillStyle = PALETTE.amber; ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText(g.letter, VIEW_W / 2, 374);
    label(ctx, `Landing ${g.score}/100 — ${g.note}`, VIEW_W / 2, 448, 18, '#cfeaf7');
  }
  label(ctx, `Parcels ${state.delivered}/${state.rings.length}   ·   Score ${fmt(state.score)}   ·   Time ${fmt(state.elapsed)} s   ·   Fuel left ${fmt(p.fuel)}%`,
    VIEW_W / 2, 500, 19, '#fff');
  label(ctx, 'Press R or ENTER to fly the post again', VIEW_W / 2, 544, 17, PALETTE.amber);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3,14,24,.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 240, VIEW_H / 2 - 110, 480, 220, 20);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Holding pattern', VIEW_W / 2, VIEW_H / 2 - 26);
  label(ctx, 'P resume · R restart · M mute', VIEW_W / 2, VIEW_H / 2 + 22, 18, '#cfeaf7');
  label(ctx, 'W/S throttle · arrows fly · Shift boost · C brake', VIEW_W / 2, VIEW_H / 2 + 56, 16, '#9fd4e8');
}
