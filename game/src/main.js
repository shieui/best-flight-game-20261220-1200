// Northlight Post — game state, scoring, ring checks and the main loop.
import { VIEW_W, VIEW_H, ROUTES, clamp } from './config.js';
import { buildRings, buildThermals } from './world.js';
import { newPlane, stepFlight, checkRollout, landingGrade } from './physics.js';
import { makeCamera, drawSky, drawTerrain, drawRings, drawThermals, drawPlane, drawPlaneShadow, drawSnow } from './render.js';
import { drawHud, drawTitle, drawEnd, drawPaused } from './hud.js';
import { Controls } from './input.js';
import { PostAudio } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const audio = new PostAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: 'title', routes: ROUTES, routeIdx: 0, route: ROUTES[0],
  plane: null, rings: [], thermals: buildThermals(), nextIdx: 0,
  delivered: 0, score: 0, elapsed: 0, time: 0,
  message: '', messageUntil: 0, prevRingDist: Infinity, finished: false,
};

function reset(routeIdx) {
  state.routeIdx = routeIdx;
  state.route = ROUTES[routeIdx];
  state.plane = newPlane(state.route);
  state.rings = buildRings(state.route);
  state.nextIdx = 0; state.delivered = 0; state.score = 0;
  state.elapsed = 0; state.finished = false; state.prevRingDist = Infinity;
  state.message = ''; state.messageUntil = 0;
}
reset(0);

function toast(text, secs = 2.6) {
  state.message = text; state.messageUntil = state.time + secs;
}

function startRun() {
  reset(state.routeIdx);
  state.mode = 'flying';
  audio.ensure();
  toast(`${state.route.name} — throttle up with W`, 3.2);
}

const controls = new Controls(canvas, {
  onKey(code) {
    audio.ensure();
    if (code === 'Digit1') { state.routeIdx = 0; if (state.mode === 'title') reset(0); }
    if (code === 'Digit2') { state.routeIdx = 1; if (state.mode === 'title') reset(1); }
    if (code === 'Enter' && state.mode !== 'flying') startRun();
    if (code === 'KeyR' && state.mode !== 'title') startRun();
    if (code === 'KeyP') {
      if (state.mode === 'flying') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'flying';
    }
    if (code === 'KeyM') toast(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
  },
  onPointer(e) {
    audio.ensure();
    if (state.mode === 'title') {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * VIEW_W;
      const y = (e.clientY - r.top) / r.height * VIEW_H;
      if (y > 318 && y < 450) { state.routeIdx = x < VIEW_W / 2 ? 0 : 1; reset(state.routeIdx); }
      else if (y > 540) startRun();
    } else if (state.mode === 'ended') startRun();
  },
});

// Ring threading: score by how centred the pass was; a near miss still counts
// if she crosses the ring plane inside the rim, and flying well past a ring
// marks it missed so the post can still come home.
function checkRing() {
  const ring = state.rings[state.nextIdx];
  if (!ring) return;
  const p = state.plane;
  const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  if (d < ring.r * 0.98) {
    const centred = d < ring.r * 0.38;
    ring.done = true; state.delivered++;
    const gained = centred ? 300 : 180;
    state.score += gained;
    audio.chime(centred);
    toast(centred ? `✦ Dead centre! +${gained}` : `Parcel away +${gained}`);
    state.nextIdx++; state.prevRingDist = Infinity;
    if (state.nextIdx >= state.rings.length) toast('Last parcel away — land on Home Ice', 3.6);
    return;
  }
  if (p.z > ring.z + 520 && state.prevRingDist > ring.r) {
    ring.missed = true; state.nextIdx++; state.prevRingDist = Infinity;
    toast('Ring missed — the next parcel waits', 2.8);
    return;
  }
  state.prevRingDist = Math.min(state.prevRingDist, d);
}

function finishRun() {
  if (state.finished) return;
  state.finished = true; state.mode = 'ended';
  const p = state.plane;
  if (p.crashed) { audio.thud(); state.score += state.delivered * 40; }
  else {
    const g = landingGrade(p);
    state.score += g.score * 4 + Math.round(p.fuel) * 3 + Math.round(p.hull) * 2
      + Math.max(0, 900 - Math.round(state.elapsed) * 2);
    audio.fanfare();
  }
}

function update(dt) {
  state.time += dt;
  if (state.mode !== 'flying') return;
  state.elapsed += dt;
  const p = state.plane;
  const wasAirborne = p.airborne;
  stepFlight(p, controls.snapshot(canvas), dt, state.route.wind, state.time, state.thermals);
  if (!wasAirborne && p.airborne) toast('Airborne — follow the amber ring', 2.4);
  if (p.rollingOut && !p.airborne && p.speed > 6 && state.nextIdx < state.rings.length)
    toast('Back on the ice — take off again for the remaining rings', 3);
  checkRing();
  if (checkRollout(p, state.nextIdx >= state.rings.length)) finishRun();
  if (p.crashed) finishRun();
  audio.update(p);
}

function render() {
  const p = state.plane;
  const cam = makeCamera(p, state.time);
  drawSky(ctx, cam, state.time);
  drawTerrain(ctx, cam, p);
  drawThermals(ctx, cam, state.thermals, state.time);
  drawRings(ctx, cam, state.rings, state.nextIdx, state.time);
  drawPlaneShadow(ctx, cam, p);
  drawPlane(ctx, p, state.time);
  drawSnow(ctx, p, state.time, state.route.wind);
  if (state.mode === 'title') { drawTitle(ctx, state); }
  else if (state.mode === 'ended') { drawHud(ctx, state); drawEnd(ctx, state); }
  else { drawHud(ctx, state); if (state.mode === 'paused') drawPaused(ctx); }
}

// Deterministic scenes for the entry screenshots (?shot=cover|ring|landing|title).
function poseShot(name) {
  reset(0);
  const p = state.plane;
  state.time = 14.2; state.elapsed = 96; state.score = 1240;
  if (name === 'title') { state.mode = 'title'; p.throttle = 0.25; }
  if (name === 'cover' || name === 'ring') {
    state.mode = 'flying';
    state.rings.forEach((r, i) => { if (i < 2) r.done = true; });
    state.nextIdx = 2; state.delivered = 2;
    const ring = state.rings[2];
    if (name === 'ring') { // closer, banked the other way, ring filling the view
      Object.assign(p, {
        x: ring.x + 88, y: ring.y + 34, z: ring.z - 430, heading: -0.14,
        pitch: -0.03, bank: 0.34, speed: 69, vspeed: -1.8, throttle: 0.66,
        fuel: 64, hull: 96, airborne: true,
      });
      state.score = 760; state.elapsed = 121;
      toast('Ring 3 — line her up…', 99);
    } else {
      Object.assign(p, {
        x: ring.x - 60, y: ring.y - 26, z: ring.z - 620, heading: 0.06,
        pitch: 0.05, bank: -0.22, speed: 74, vspeed: 4.2, throttle: 0.82,
        fuel: 71, hull: 96, airborne: true,
      });
      toast('✦ Dead centre! +300', 99);
    }
  }
  if (name === 'landing') {
    state.mode = 'flying';
    state.rings.forEach((r) => { r.done = true; });
    state.nextIdx = state.rings.length; state.delivered = state.rings.length;
    Object.assign(p, {
      x: -150, y: 148, z: -1080, heading: 0.09, pitch: -0.09, bank: 0.14,
      speed: 54, vspeed: -3.4, throttle: 0.24, fuel: 34, hull: 92, airborne: true,
    });
  }
  render();
}

if (shot) {
  poseShot(shot);
  window.__shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
