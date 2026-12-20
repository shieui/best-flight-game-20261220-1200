// Chase-view renderer: aurora sky, projected fjord terrain, rings and the
// Posthorn herself, all drawn with canvas paths — no images anywhere.
import { VIEW_W, VIEW_H, clamp, lerp, hash2, PALETTE } from './config.js';
import { terrainHeight, scatterNear, CABIN_LIGHTS } from './world.js';

export function makeCamera(plane, time) {
  const back = 118, up = 34;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up - plane.pitch * 60,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * 0.55, time,
  };
}

// Project a world point into screen space; null when behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const fwd = dx * sin + dz * cos;
  const side = dx * cos - dz * sin;
  if (fwd < 8) return null;
  const f = 780;
  return {
    x: VIEW_W / 2 + (side / fwd) * f,
    y: VIEW_H * 0.52 - ((y - cam.y) / fwd) * f + cam.pitch * 260,
    depth: fwd, scale: f / fwd,
  };
}

export function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.72);
  g.addColorStop(0, '#04101f'); g.addColorStop(0.45, '#0a2a44');
  g.addColorStop(0.78, '#27556b'); g.addColorStop(1, '#7fa8b5');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars, thinning toward the dawn band.
  ctx.fillStyle = '#eaf7ff';
  for (let i = 0; i < 170; i++) {
    const sx = hash2(i, 41) * VIEW_W, sy = hash2(i, 97) * VIEW_H * 0.5;
    ctx.globalAlpha = 0.25 + hash2(i, 7) * 0.75 * (1 - sy / (VIEW_H * 0.55));
    ctx.fillRect(sx, sy, hash2(i, 3) > 0.9 ? 2.4 : 1.3, 1.3);
  }
  ctx.globalAlpha = 1;
  // Moon with a halo, fixed to the north-east sky.
  const mx = VIEW_W * 0.8 - Math.sin(cam.heading) * 120, my = 92;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  halo.addColorStop(0, 'rgba(220,240,255,.55)'); halo.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 90, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2f9ff'; ctx.beginPath(); ctx.arc(mx, my, 24, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(160,190,215,.5)';
  ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, 7); ctx.arc(mx + 7, my + 9, 4, 0, 7); ctx.fill();
  drawAurora(ctx, time);
  drawFarPeaks(ctx, cam);
}

// Three breathing aurora curtains in mint, teal and rose.
export function drawAurora(ctx, time) {
  const bands = [
    { y: 66, amp: 34, col: '125,255,206', a: 0.34, sp: 0.22 },
    { y: 118, amp: 46, col: '64,224,208', a: 0.26, sp: 0.16 },
    { y: 176, amp: 38, col: '255,125,190', a: 0.15, sp: 0.12 },
  ];
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const b of bands) {
    ctx.beginPath();
    for (let x = -40; x <= VIEW_W + 40; x += 32) {
      const y = b.y + Math.sin(x * 0.004 + time * b.sp) * b.amp
        + Math.sin(x * 0.011 - time * b.sp * 1.7) * 13;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = VIEW_W + 40; x >= -40; x -= 32) {
      const y = b.y + 120 + Math.sin(x * 0.004 + time * b.sp) * b.amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, b.y - 30, 0, b.y + 150);
    g.addColorStop(0, `rgba(${b.col},0)`);
    g.addColorStop(0.35, `rgba(${b.col},${b.a})`);
    g.addColorStop(1, `rgba(${b.col},0)`);
    ctx.fillStyle = g; ctx.fill();
  }
  ctx.restore();
}

function drawFarPeaks(ctx, cam) {
  // A smooth distant ridge line that parallaxes gently with heading.
  const shift = cam.heading * 180;
  ctx.beginPath(); ctx.moveTo(0, VIEW_H * 0.6);
  for (let x = 0; x <= VIEW_W; x += 24) {
    const u = (x + shift) * 0.006;
    const peak = Math.abs(Math.sin(u)) * 74 + Math.abs(Math.sin(u * 2.7 + 1.3)) * 42;
    ctx.lineTo(x, VIEW_H * 0.6 - 26 - peak);
  }
  ctx.lineTo(VIEW_W, VIEW_H * 0.64); ctx.lineTo(0, VIEW_H * 0.64); ctx.closePath();
  ctx.fillStyle = 'rgba(24,54,78,.62)'; ctx.fill();
}

// Terrain as projected quads, far rows first, shaded by height and slope.
export function drawTerrain(ctx, cam, plane) {
  const rows = 30, cols = 34, step = 260;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    grid.push([]);
    for (let c = 0; c <= cols; c++) {
      const fwd = 60 + r * step, side = (c - cols / 2) * step;
      const wx = plane.x + sin * fwd + cos * side;
      const wz = plane.z + cos * fwd - sin * side;
      const wy = terrainHeight(wx, wz);
      grid[r].push({ wx, wz, wy, p: project(cam, wx, wy, wz) });
    }
  }
  for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) {
    const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
    if (!a.p || !b.p || !d.p || !e.p) continue;
    const h = (a.wy + b.wy + d.wy + e.wy) / 4;
    const slope = clamp(Math.abs(a.wy - d.wy) / 260, 0, 1);
    ctx.beginPath();
    ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
    ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y); ctx.closePath();
    ctx.fillStyle = terrainColour(h, slope, a.wx, a.wz);
    ctx.fill();
  }
  drawRunway(ctx, cam);
  drawScatter(ctx, cam, plane);
}

function terrainColour(h, slope, x, z) {
  if (h < 12) { // frozen lake: blue ice with pale cracks by hash
    const crack = hash2(Math.floor(x / 260), Math.floor(z / 260)) > 0.72;
    return crack ? '#9fc9dd' : '#6fa9c4';
  }
  if (h < 90) return slope > 0.4 ? '#4d7186' : '#2c5a52';       // pine shore
  if (h < 340) return slope > 0.5 ? '#57748e' : '#7d9db4';      // rock and scrub
  if (h < 640) return slope > 0.55 ? '#8fb0c6' : '#c8e2f0';     // snowfields
  return '#f2f9ff';                                            // summit snow
}

function quad(ctx, cam, pts, fill) {
  const ps = pts.map(([x, y, z]) => project(cam, x, y, z));
  if (ps.some((p) => !p)) return;
  ctx.beginPath(); ctx.moveTo(ps[0].x, ps[0].y);
  for (const p of ps.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawRunway(ctx, cam) {
  // Approach light gantry row leading in from the south, then the strip.
  ctx.fillStyle = '#ffe9b0';
  for (let z = -980; z < -470; z += 85) {
    const p = project(cam, 0, 6, z); if (!p) continue;
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3.4 * p.scale, 1, 7), 0, 7); ctx.fill();
  }
  quad(ctx, cam, [[-36, 1, -470], [36, 1, -470], [36, 1, 470], [-36, 1, 470]], '#16283a');
  quad(ctx, cam, [[-30, 1.2, -460], [30, 1.2, -460], [30, 1.2, 460], [-30, 1.2, 460]], '#2b4a63');
  quad(ctx, cam, [[-30, 1.4, -460], [-25, 1.4, -460], [-25, 1.4, 460], [-30, 1.4, 460]], '#ffd98a');
  quad(ctx, cam, [[25, 1.4, -460], [30, 1.4, -460], [30, 1.4, 460], [25, 1.4, 460]], '#ffd98a');
  for (let z = -420; z <= 420; z += 84)
    quad(ctx, cam, [[-2.4, 1.6, z], [2.4, 1.6, z], [2.4, 1.6, z + 38], [-2.4, 1.6, z + 38]], '#eaf7ff');
  // Threshold bars and edge lights.
  for (let i = -2; i <= 2; i++)
    quad(ctx, cam, [[i * 10 - 3, 1.7, -452], [i * 10 + 3, 1.7, -452], [i * 10 + 3, 1.7, -414], [i * 10 - 3, 1.7, -414]], '#ffffff');
  ctx.fillStyle = PALETTE.amber;
  for (let z = -440; z <= 440; z += 110) for (const x of [-38, 38]) {
    const p = project(cam, x, 5, z); if (!p) continue;
    const r = clamp(3.2 * p.scale, 1, 7);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  drawWindsock(ctx, cam);
}

function drawWindsock(ctx, cam) {
  const base = project(cam, 66, 0, -300), top = project(cam, 66, 34, -300);
  if (!base || !top) return;
  ctx.strokeStyle = '#dfeef7'; ctx.lineWidth = Math.max(1, 2 * top.scale);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + 34 * top.scale, top.y + 5 * top.scale);
  ctx.lineTo(top.x, top.y + 11 * top.scale); ctx.closePath(); ctx.fill();
}

function drawScatter(ctx, cam, plane) {
  const items = scatterNear(plane.x, plane.z, 4200)
    .map((it) => ({ it, p: project(cam, it.x, it.h, it.z) }))
    .filter((o) => o.p && o.p.depth < 6200)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { it, p } of items) {
    const s = p.scale;
    if (it.kind === 'pine') {
      const hgt = 46 * it.s * s, wid = 15 * it.s * s;
      if (hgt < 3) continue;
      ctx.fillStyle = '#0f352b';
      for (let tier = 0; tier < 3; tier++) {
        const ty = p.y - hgt * (0.32 + tier * 0.26), tw = wid * (1 - tier * 0.26);
        ctx.beginPath(); ctx.moveTo(p.x - tw, ty); ctx.lineTo(p.x + tw, ty);
        ctx.lineTo(p.x, ty - hgt * 0.42); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(234,247,255,.85)';
      ctx.beginPath(); ctx.moveTo(p.x - wid * 0.34, p.y - hgt * 0.86);
      ctx.lineTo(p.x + wid * 0.34, p.y - hgt * 0.86); ctx.lineTo(p.x, p.y - hgt * 1.08);
      ctx.closePath(); ctx.fill();
    } else if (it.kind === 'rock') {
      const w = 30 * it.s * s, h = 20 * it.s * s; if (w < 3) continue;
      ctx.fillStyle = '#5d7c94';
      ctx.beginPath(); ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x - w * 0.3, p.y - h);
      ctx.lineTo(p.x + w * 0.55, p.y - h * 0.7); ctx.lineTo(p.x + w, p.y); ctx.closePath(); ctx.fill();
    } else { // cabin with a lit window
      const w = 44 * s, h = 26 * s; if (w < 4) continue;
      ctx.fillStyle = '#4a3226'; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#eaf7ff';
      ctx.beginPath(); ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x + w * 0.62, p.y - h);
      ctx.lineTo(p.x, p.y - h * 1.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffc857'; ctx.fillRect(p.x - w * 0.14, p.y - h * 0.68, w * 0.28, h * 0.36);
    }
  }
  for (const [x, z] of CABIN_LIGHTS) {
    const p = project(cam, x, 16, z); if (!p) continue;
    ctx.fillStyle = 'rgba(255,200,87,.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.scale, 1, 6), 0, 7); ctx.fill();
  }
}

// Aurora rings: glowing ellipses with a beacon column and a number badge.
export function drawRings(ctx, cam, rings, nextIdx, time) {
  const sorted = rings.map((r, i) => ({ r, i, p: project(cam, r.x, r.y, r.z) }))
    .filter((o) => o.p).sort((a, b) => b.p.depth - a.p.depth);
  for (const { r, i, p } of sorted) {
    const rad = r.r * p.scale;
    if (rad < 4) continue;
    const isNext = i === nextIdx;
    const col = r.done ? '125,255,206' : isNext ? '255,200,87' : '125,220,255';
    // Beacon column to the ice so the target reads from far off.
    const foot = project(cam, r.x, terrainHeight(r.x, r.z), r.z);
    if (foot && isNext) {
      const g = ctx.createLinearGradient(0, p.y, 0, foot.y);
      g.addColorStop(0, `rgba(${col},.5)`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - Math.max(2, rad * 0.05), p.y, Math.max(4, rad * 0.1), foot.y - p.y);
    }
    ctx.save();
    ctx.shadowColor = `rgba(${col},.95)`; ctx.shadowBlur = isNext ? 26 : 12;
    ctx.strokeStyle = `rgba(${col},${r.done ? 0.45 : 0.95})`;
    ctx.lineWidth = clamp(rad * 0.07, 2, 11);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rad, rad * 0.82, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = clamp(rad * 0.022, 1, 3.4);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rad * 0.93, rad * 0.76, 0, 0, 7); ctx.stroke();
    // Sparkles travelling around the next ring.
    if (isNext) for (let k = 0; k < 8; k++) {
      const a = time * 1.6 + k * Math.PI / 4;
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * rad, p.y + Math.sin(a) * rad * 0.82, clamp(rad * 0.035, 1.4, 5), 0, 7);
      ctx.fill();
    }
    ctx.restore();
    if (rad > 26) {
      ctx.fillStyle = 'rgba(6,24,38,.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y - rad * 0.82, 15, 0, 7); ctx.fill();
      ctx.strokeStyle = `rgba(${col},1)`; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), p.x, p.y - rad * 0.82 + 5.5);
    }
  }
}

// Thermal columns: soft rising chevrons over the dark water patches.
export function drawThermals(ctx, cam, thermals, time) {
  for (const t of thermals) {
    const base = project(cam, t.x, 0, t.z);
    if (!base || base.depth > 5200) continue;
    const w = clamp(t.r * base.scale * 0.34, 0, 90);
    if (w < 16) continue;
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const rise = ((time * 0.14 + k / 4) % 1);
      const p = project(cam, t.x, 40 + rise * 480, t.z);
      if (!p) continue;
      ctx.strokeStyle = `rgba(160,240,255,${0.34 * (1 - rise)})`;
      ctx.beginPath();
      ctx.moveTo(p.x - w * (1 - rise * 0.35), p.y + w * 0.3);
      ctx.lineTo(p.x, p.y - w * 0.22);
      ctx.lineTo(p.x + w * (1 - rise * 0.35), p.y + w * 0.3);
      ctx.stroke();
    }
  }
}

// The Posthorn from behind: high wing, skis, parcel crate, nav lights.
export function drawPlane(ctx, plane, time) {
  const cx = VIEW_W / 2, cy = VIEW_H * 0.63 - plane.pitch * 90;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.bank * 0.82);
  const bob = Math.sin(time * 7) * (plane.airborne ? 1.6 : 0.4);
  ctx.translate(0, bob);
  // Soft shadow blob is drawn in world space by the caller; here the airframe.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, '#b33a4b'); wing.addColorStop(0.5, '#e4572e'); wing.addColorStop(1, '#b33a4b');
  ctx.fillStyle = wing;
  ctx.beginPath(); // main wing with rounded tips
  ctx.moveTo(-218, -16); ctx.quadraticCurveTo(-226, -34, -196, -38);
  ctx.lineTo(-40, -30); ctx.lineTo(40, -30); ctx.lineTo(196, -38);
  ctx.quadraticCurveTo(226, -34, 218, -16); ctx.lineTo(60, -6); ctx.lineTo(-60, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3e0'; // wing stripes
  ctx.fillRect(-196, -34, 44, 9); ctx.fillRect(152, -34, 44, 9);
  // Struts
  ctx.strokeStyle = '#5b2a20'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-34, 26); ctx.lineTo(-128, -14);
  ctx.moveTo(34, 26); ctx.lineTo(128, -14); ctx.stroke();
  // Fuselage
  const body = ctx.createLinearGradient(0, -46, 0, 74);
  body.addColorStop(0, '#ff8c42'); body.addColorStop(0.55, '#e4572e'); body.addColorStop(1, '#9c3324');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 8, 47, 66, 0, 0, 7); ctx.fill();
  // Canopy glass with aurora reflection
  const glass = ctx.createLinearGradient(-30, -52, 30, 6);
  glass.addColorStop(0, '#bdf3ff'); glass.addColorStop(0.5, '#2e7f8f'); glass.addColorStop(1, '#123c4d');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -24, 33, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(125,255,206,.5)';
  ctx.beginPath(); ctx.ellipse(-11, -36, 15, 8, -0.5, 0, 7); ctx.fill();
  // Tail fin and tailplane
  ctx.fillStyle = '#c73e2e';
  ctx.beginPath(); ctx.moveTo(-7, 52); ctx.lineTo(0, 6); ctx.lineTo(9, 52);
  ctx.lineTo(96, 66); ctx.lineTo(98, 80); ctx.lineTo(8, 76); ctx.lineTo(-8, 76);
  ctx.lineTo(-98, 80); ctx.lineTo(-96, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3e0'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('NP-3', 0, 44);
  // Parcel crate strapped behind the cabin
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-24, 48, 48, 30);
  ctx.strokeStyle = '#5f3c20'; ctx.lineWidth = 3; ctx.strokeRect(-24, 48, 48, 30);
  ctx.beginPath(); ctx.moveTo(-24, 63); ctx.lineTo(24, 63); ctx.moveTo(0, 48); ctx.lineTo(0, 78); ctx.stroke();
  ctx.fillStyle = '#ffc857'; ctx.beginPath(); ctx.arc(0, 63, 6, 0, 7); ctx.fill();
  // Skis and legs
  ctx.strokeStyle = '#33475b'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-26, 58); ctx.lineTo(-52, 104); ctx.moveTo(26, 58); ctx.lineTo(52, 104); ctx.stroke();
  ctx.strokeStyle = '#d7e9f5'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-84, 112); ctx.quadraticCurveTo(-52, 104, -22, 110);
  ctx.moveTo(22, 110); ctx.quadraticCurveTo(52, 104, 84, 112); ctx.stroke();
  // Propeller blur at the nose (seen edge-on from behind as a shimmering arc)
  if (plane.throttle > 0.03 || plane.speed > 4) {
    ctx.strokeStyle = `rgba(230,245,255,${0.16 + plane.throttle * 0.3})`;
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(0, -34, 86, 30, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  }
  // Nav lights: red port, green starboard, white tail strobe
  const blink = (time % 1.2) < 0.12;
  ctx.fillStyle = '#ff4d5e'; ctx.beginPath(); ctx.arc(-216, -22, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#3dff8e'; ctx.beginPath(); ctx.arc(216, -22, 6, 0, 7); ctx.fill();
  if (blink) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 78, 7, 0, 7); ctx.fill(); }
  ctx.restore();
}

export function drawPlaneShadow(ctx, cam, plane) {
  const g = terrainHeight(plane.x, plane.z);
  const p = project(cam, plane.x, g + 1, plane.z);
  if (!p) return;
  const hgt = clamp(plane.y - g, 0, 700);
  ctx.fillStyle = `rgba(4,20,34,${clamp(0.42 - hgt / 1600, 0.05, 0.42)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, clamp(70 * p.scale * (1 + hgt / 900), 8, 150),
    clamp(16 * p.scale, 3, 34), 0, 0, 7);
  ctx.fill();
}

// Falling snow streaks sell the speed; density follows the route wind.
export function drawSnow(ctx, plane, time, wind) {
  if (plane.speed < 12) return;
  ctx.strokeStyle = 'rgba(240,250,255,.55)'; ctx.lineWidth = 1.6;
  const n = Math.floor(26 + wind * 40);
  for (let i = 0; i < n; i++) {
    const seed = hash2(i, Math.floor(time * 2));
    const x = seed * VIEW_W;
    const y = ((hash2(i, 31) + time * (0.35 + plane.speed / 160)) % 1) * VIEW_H;
    const len = 6 + plane.speed * 0.16;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - plane.bank * 22, y + len); ctx.stroke();
  }
}
