// Flight model for the NP-3 "Posthorn": lift, stall, fuel, skis and landing.
import { clamp, wrapAngle } from './config.js';
import { terrainHeight, isRunway } from './world.js';

export function newPlane(route) {
  return {
    x: 0, y: 3, z: -330, heading: 0, pitch: 0, bank: 0,
    speed: 0, vspeed: 0, throttle: 0, fuel: route.fuel, hull: 100,
    airborne: false, crashed: false, landed: false, stall: false,
    boost: false, brake: false, gust: 0, touchdown: null,
  };
}

// Advance the plane one step. input: {pitch, bank, throttle, boost, brake}
// each -1..1 (throttle is a delta rate). wind scales the crosswind gusts.
export function stepFlight(p, input, dt, wind, time, thermals) {
  if (p.crashed || p.landed) return p;
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, p.fuel > 0 ? 1 : 0);
  p.boost = input.boost && p.fuel > 0;
  p.brake = input.brake;
  const burn = (p.throttle * 0.55 + (p.boost ? 1.5 : 0)) * dt;
  p.fuel = clamp(p.fuel - burn, 0, 100);

  const targetBank = input.bank * 0.95;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 3.2);
  const targetPitch = input.pitch * 0.42;
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.6);

  const thrust = p.throttle * 21 + (p.boost ? 13 : 0);
  const drag = 0.0034 * p.speed * p.speed + (p.brake ? 9 : 0)
    + Math.abs(p.bank) * 2.2 + Math.max(0, p.pitch) * 10;
  const gravityAlong = -Math.sin(p.pitch) * 14;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlong) * dt, 0, 118);

  p.gust = Math.sin(time * 0.7) * wind * 3.2 + Math.sin(time * 2.3) * wind * 1.4;
  const turnRate = Math.tan(p.bank) * 9.8 / Math.max(28, p.speed);
  if (p.airborne) p.heading = wrapAngle(p.heading + turnRate * dt);
  else p.heading = wrapAngle(p.heading + input.bank * dt * 0.25 * clamp(p.speed / 30, 0, 1));

  const liftSpeed = 34; // m/s where the wing starts to carry her
  p.stall = p.airborne && p.speed < liftSpeed;
  let climb = Math.sin(p.pitch) * p.speed * 0.82;
  if (p.stall) climb -= (liftSpeed - p.speed) * 0.55;
  for (const t of thermals || []) {
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    if (p.airborne && d < t.r) climb += t.lift * (1 - d / t.r);
  }
  p.vspeed = p.airborne ? climb : 0;

  const vx = Math.sin(p.heading) * Math.cos(p.pitch) * p.speed + p.gust * 0.35;
  const vz = Math.cos(p.heading) * Math.cos(p.pitch) * p.speed;
  p.x += vx * dt; p.z += vz * dt;
  if (p.airborne) p.y += p.vspeed * dt;

  const ground = terrainHeight(p.x, p.z);
  if (!p.airborne) {
    p.y = ground + 3;
    if (p.speed > 46 && p.pitch > 0.07) { p.airborne = true; p.y += 2; }
    if (ground > 60 && p.speed > 25) return crash(p, 'You ran into the ridge on the roll-out.');
  } else if (p.y <= ground + 3.2) {
    return touchDown(p, ground);
  }
  if (p.y > 1500) { p.y = 1500; p.pitch = Math.min(p.pitch, 0); }
  return p;
}

function crash(p, why) {
  p.crashed = true; p.hull = Math.min(p.hull, 12); p.crashWhy = why;
  return p;
}

function touchDown(p, ground) {
  const onStrip = isRunway(p.x, p.z);
  const sink = -p.vspeed;
  const aligned = Math.abs(wrapAngle(p.heading)) < 0.35 || Math.abs(Math.abs(wrapAngle(p.heading)) - Math.PI) < 0.35;
  p.touchdown = { sink, speed: p.speed, onStrip, aligned, bank: Math.abs(p.bank) };
  if (sink > 9 || Math.abs(p.bank) > 0.55) return crash(p, 'The skis dug in and the Posthorn slewed into a snowbank.');
  if (!onStrip && ground > 26) return crash(p, 'You set her down on the mountainside.');
  p.hull = clamp(p.hull - Math.max(0, sink - 3.5) * 6 - (onStrip ? 0 : 14), 0, 100);
  if (p.hull <= 0) return crash(p, 'The airframe gave up on touchdown.');
  p.airborne = false; p.y = ground + 3; p.pitch = 0; p.bank *= 0.4;
  p.rollingOut = true;
  return p;
}

// Once rolling slowly on the strip after a delivery, the run is complete.
export function checkRollout(p, gatesDone) {
  if (p.rollingOut && p.speed < 4 && gatesDone) { p.landed = true; return true; }
  if (p.rollingOut && p.speed < 4 && !gatesDone) p.rollingOut = false;
  return false;
}

export function landingGrade(p) {
  if (!p.touchdown) return { letter: '—', note: 'No landing recorded.' };
  const t = p.touchdown;
  let score = 100 - Math.max(0, t.sink - 2) * 11 - Math.abs(t.speed - 52) * 0.5
    - t.bank * 46 - (t.onStrip ? 0 : 26) - (t.aligned ? 0 : 14);
  score = clamp(Math.round(score), 0, 100);
  const letter = score >= 88 ? 'S' : score >= 74 ? 'A' : score >= 58 ? 'B' : score >= 40 ? 'C' : 'D';
  const note = t.sink < 2.5 ? 'A feather on the ice.' : t.sink < 5 ? 'Firm, honest, home.'
    : 'The parcels felt that one.';
  return { letter, score, note };
}
