// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh leg for a fixed number of steps, steered by a simple autopilot,
// so the frame is what real play looks like and the same seed always gives the same frame.
import { LEGS, PLANE } from './config.js';

const SAMPLE = 1 / 60;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Steer the plane: throttle to cruise, bank toward the next ring, pitch toward its
 * altitude; on the final approach, aim at the runway centreline and come down gentle.
 */
export function autopilotInput(state) {
  const leg = LEGS[state.leg];
  const input = { pitch: 0, roll: 0, throttleUp: false, throttleDown: false };
  if (state.phase === 'takeoff') {
    input.throttleUp = state.throttle < 1;
    input.pitch = state.speed >= PLANE.rotateSpeed ? 0.7 : 0;
    return input;
  }
  if (state.phase === 'rollout') return input;
  const next = state.rings.find((r) => !r.passed && !r.missed && r.z > state.z + 40);
  const approach = state.z >= leg.length - 3200;
  const landingZone = state.z >= leg.length - 1700;
  let targetX = 0;
  let targetAlt = state.alt;
  let cruise = 0.72;
  if (next && !approach) {
    targetX = next.x;
    targetAlt = next.y;
  } else if (approach) {
    // Join the glidepath early so the descent is shallow and the speed stays low.
    targetX = 0;
    targetAlt = state.terrain.runwayElev + Math.max(0, (leg.length - state.z) * 0.075) + 6;
    cruise = state.z > leg.length - 900 ? 0.28 : 0.4;
  } else {
    targetX = 0;
    targetAlt = state.terrain.heightAt(state.x, state.z) + 260;
  }
  const dz = Math.max(120, (next ? next.z : leg.length) - state.z);
  const desiredHeading = (Math.atan2(targetX - state.x, dz) * 180) / Math.PI;
  input.roll = clamp((desiredHeading - state.heading) / 22, -1, 1);
  if (approach) {
    // Feed-forward: hold the glidepath's own descent (-4.2 deg) and correct the error
    // on top, so the plane tracks the slope instead of trailing 35 ft above it.
    input.pitch = clamp(-0.32 + (targetAlt - state.alt) / 60, -0.7, 1);
  } else {
    input.pitch = clamp((targetAlt - state.alt) / 110, -1, 1);
  }
  if (landingZone) {
    // Flare only in the last stretch, once truly low: soften the descent to a kiss.
    const agl = state.alt - state.terrain.heightAt(state.x, state.z);
    if (agl < 25 && state.z > leg.length - 500) input.pitch = clamp(input.pitch, -0.2, 0.4);
  }
  input.throttleUp = state.throttle < cruise - 0.02;
  input.throttleDown = state.throttle > cruise + 0.02;
  return input;
}

/** Play a leg forward with the autopilot until it ends or the step cap is hit. */
export function flyLeg(world, maxSeconds) {
  const state = world.state;
  const steps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, autopilotInput(state), false);
    void events;
    if (state.phase === 'legdone' || state.phase === 'win' || state.phase === 'crashed' || state.phase === 'over') {
      return state.phase;
    }
  }
  return state.phase;
}

/**
 * Stage one screenshot scene on a fresh world. Returns the phase the scene ends in.
 * 'start': title backdrop, five seconds of demo flight. 'play': 26 seconds into leg 1.
 * 'end': leg 3 flown to its landing (retried up to three times if the autopilot bins it).
 */
export function stageShot(world, shot) {
  const state = world.state;
  if (shot === 'start') {
    world.reset();
    world.startLeg(0);
    state.phase = 'fly';
    state.alt = state.terrain.heightAt(0, 0) + 320;
    state.speed = 96;
    state.throttle = 0.72;
    state.z = 1200;
    for (let i = 0; i < 300; i += 1) world.step(SAMPLE, autopilotInput(state), true);
    state.phase = 'title';
    return 'title';
  }
  if (shot === 'play') {
    world.startLeg(0);
    let phase = flyLeg(world, 26);
    if (phase === 'crashed') {
      world.startLeg(0);
      phase = flyLeg(world, 26);
    }
    return phase;
  }
  // end: the night landing.
  world.startLeg(2);
  let phase = flyLeg(world, 240);
  let tries = 1;
  while (phase === 'crashed' && tries < 3) {
    tries += 1;
    world.startLeg(2);
    phase = flyLeg(world, 240);
  }
  return phase;
}
