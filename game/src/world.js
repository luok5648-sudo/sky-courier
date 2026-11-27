// The game's rules and state, with no drawing and no browser in it: the plane, the three
// legs, rings, fuel, takeoffs, landings and crashes. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound.
import { FIELD, KT_TO_FPS, LEGS, LIVES, PLANE, SCORE, STEP } from './config.js';
import { createSeededRandom } from './random.js';
import { createTerrain } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_LAND = 4;
export const EVENT_LEG = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_FUEL_LOW = 64;
export const EVENT_STALL = 128;

export const PHASE_TITLE = 'title';
export const PHASE_TAKEOFF = 'takeoff';
export const PHASE_FLY = 'fly';
export const PHASE_ROLLOUT = 'rollout';
export const PHASE_LEGDONE = 'legdone';
export const PHASE_CRASHED = 'crashed';
export const PHASE_OVER = 'over';
export const PHASE_WIN = 'win';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createWorld(seed) {
  const rng = createSeededRandom(seed);
  const state = {
    seed,
    leg: 0,
    phase: PHASE_TITLE,
    x: 0,
    z: 0,
    alt: 0,
    heading: 0,
    pitch: 0,
    bank: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
    score: 0,
    lives: LIVES,
    rings: [],
    ringsPassed: 0,
    elapsed: 0,
    legTime: 0,
    message: '',
    messageTimer: 0,
    crashCause: '',
    fuelWarned: false,
    stallWarned: false,
    terrain: null,
    legStartZ: 0,
    best: 0,
  };

  function legDef() {
    return LEGS[state.leg];
  }

  function groundAt(x, z) {
    return state.terrain.heightAt(x, z);
  }

  function buildRings() {
    const leg = legDef();
    const rings = [];
    let x = 0;
    const firstZ = 1600;
    const lastZ = leg.length - 2600;
    const span = (lastZ - firstZ) / Math.max(1, leg.rings - 1);
    for (let i = 0; i < leg.rings; i += 1) {
      const z = firstZ + span * i + (rng() - 0.5) * span * 0.4;
      x = clamp(x + (rng() - 0.5) * 900, -650, 650);
      const ground = groundAt(x, z);
      const prevY = rings.length ? rings[rings.length - 1].y : ground + 220;
      const y = clamp(ground + 150 + rng() * 260, prevY - 170, prevY + 170);
      rings.push({ x, y: Math.max(y, ground + 120), z, passed: false, missed: false });
    }
    return rings;
  }

  function startLeg(legIndex) {
    state.leg = legIndex;
    const leg = legDef();
    state.terrain = createTerrain(seed + legIndex * 977, legIndex, leg.length);
    state.rings = buildRings();
    state.ringsPassed = 0;
    state.x = 0;
    state.z = 0;
    state.alt = state.terrain.runwayElev;
    state.heading = 0;
    state.pitch = 0;
    state.bank = 0;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = leg.fuel;
    state.legTime = 0;
    state.phase = PHASE_TAKEOFF;
    state.message = legIndex === 0 ? 'Throttle up — hold ↑ to rotate at 58 kt' : 'Throttle up — hold ↑ to rotate at 58 kt';
    state.messageTimer = 5;
    state.fuelWarned = false;
    state.stallWarned = false;
    state.crashCause = '';
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.elapsed = 0;
    startLeg(0);
    state.phase = PHASE_TITLE;
  }

  function crash(cause) {
    state.phase = PHASE_CRASHED;
    state.crashCause = cause;
    state.lives -= 1;
    state.speed = 0;
    return state.lives <= 0 ? EVENT_CRASH | EVENT_OVER : EVENT_CRASH;
  }

  function completeLeg() {
    const leg = legDef();
    const par = leg.length / (100 * KT_TO_FPS);
    const timeBonus = Math.max(0, Math.round((par - state.legTime) * SCORE.timeBonus));
    const fuelBonus = Math.round(state.fuel * SCORE.fuelBonus);
    state.score += SCORE.landing + timeBonus + fuelBonus;
    state.phase = PHASE_LEGDONE;
    state.message = `Landed! +${SCORE.landing} landing · +${timeBonus} time · +${fuelBonus} fuel`;
    return EVENT_LAND | EVENT_LEG;
  }

  /**
   * One fixed step. `input` is { pitch, roll, throttleUp, throttleDown } in [-1, 1].
   * With `harmless` set (the title screen's backdrop) nothing crashes, scores or runs dry.
   */
  function step(dt, input, harmless = false) {
    const leg = legDef();
    state.elapsed += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.phase === PHASE_TITLE || state.phase === PHASE_LEGDONE || state.phase === PHASE_CRASHED) {
      return 0;
    }

    let events = 0;
    const engineOut = state.fuel <= 0;
    if (state.phase === PHASE_ROLLOUT) state.throttle = 0;
    if (input.throttleUp && !engineOut) state.throttle = clamp(state.throttle + 0.6 * dt, 0, 1);
    if (input.throttleDown) state.throttle = clamp(state.throttle - 0.8 * dt, 0, 1);
    if (engineOut) state.throttle = 0;

    const pitchTarget = input.pitch * (input.pitch > 0 ? PLANE.maxPitchUp : -PLANE.maxPitchDown);
    const bankTarget = input.roll * PLANE.maxBank;
    const pitchRate = PLANE.pitchRate * dt;
    const bankRate = PLANE.bankRate * dt;
    state.pitch += clamp(pitchTarget - state.pitch, -pitchRate, pitchRate);
    state.bank += clamp(bankTarget - state.bank, -bankRate, bankRate);

    const pitchRad = (state.pitch * Math.PI) / 180;
    const targetSpeed = 30 + state.throttle * 135;
    state.speed += (targetSpeed - state.speed) * (1 - Math.exp(-0.45 * dt));
    state.speed -= Math.sin(pitchRad) * 26 * dt;
    state.speed = clamp(state.speed, 0, PLANE.maxSpeed);

    // Turning follows the bank; the valley gently pulls a stray pilot back.
    state.heading += state.bank * PLANE.turnRate * dt * (0.5 + state.speed / 150);
    if (Math.abs(state.x) > 2200) state.heading += (state.x > 0 ? -1 : 1) * 14 * dt;
    state.heading = clamp(state.heading, -38, 38);

    const speedFps = state.speed * KT_TO_FPS;
    const headingRad = (state.heading * Math.PI) / 180;
    state.z += Math.cos(headingRad) * speedFps * dt;
    state.x += Math.sin(headingRad) * speedFps * dt;
    if (leg.gust > 0 && state.phase === PHASE_FLY) {
      state.x += Math.sin(state.elapsed * 0.9 + state.z * 0.001) * leg.gust * dt * 0.4;
    }

    const ground = groundAt(state.x, state.z);
    const runwayHere = state.terrain.isRunway(state.x, state.z);

    if (state.phase === PHASE_TAKEOFF) {
      state.alt = ground;
      if (state.speed >= PLANE.rotateSpeed && input.pitch > 0.25) {
        state.phase = PHASE_FLY;
        state.message = 'Airborne — fly the rings!';
        state.messageTimer = 3;
      } else if (state.z > 1450) {
        if (!harmless) return crash('Ran off the end of the runway');
      }
    } else if (state.phase === PHASE_FLY) {
      state.legTime += dt;
      let vspeed = speedFps * Math.sin(pitchRad);
      if (state.speed < PLANE.stallSpeed) {
        vspeed -= (PLANE.stallSpeed - state.speed) * 1.1;
        if (!state.stallWarned && !harmless) {
          state.stallWarned = true;
          events |= EVENT_STALL;
        }
      }
      state.alt += vspeed * dt;
      const agl = state.alt - ground;
      if (!harmless) {
        state.fuel = Math.max(0, state.fuel - state.throttle * PLANE.fuelDrain * dt);
        if (state.fuel < 20 && !state.fuelWarned) {
          state.fuelWarned = true;
          events |= EVENT_FUEL_LOW;
        }
      }
      // Rings.
      for (const ring of state.rings) {
        if (ring.passed || ring.missed || state.z < ring.z) continue;
        const dx = state.x - ring.x;
        const dy = state.alt - ring.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < PLANE.ringRadius * 1.15) {
          ring.passed = true;
          state.ringsPassed += 1;
          const centre = Math.max(0, Math.round(SCORE.ringCentre * (1 - dist / (PLANE.ringRadius * 1.15))));
          if (!harmless) {
            state.score += SCORE.ring + centre;
            state.fuel = Math.min(100, state.fuel + PLANE.fuelPerRing);
          }
          state.message = centre > 30 ? `Ring! +${SCORE.ring + centre} — dead centre` : `Ring! +${SCORE.ring + centre}`;
          state.messageTimer = 2;
          events |= EVENT_RING;
        } else {
          ring.missed = true;
        }
      }
      // Landing: on the far runway, low and slow and gentle.
      const landingZone = state.z >= leg.length - 2000 && state.z <= leg.length;
      if (landingZone && runwayHere && agl < 14 && vspeed > -13 && state.speed < 105) {
        state.phase = PHASE_ROLLOUT;
        state.alt = ground;
        state.pitch = 0;
        state.bank = 0;
        state.message = 'Touchdown!';
        state.messageTimer = 2;
        events |= EVENT_LAND;
      } else if (agl <= 0) {
        if (harmless) {
          state.alt = ground + 120;
        } else if (landingZone && runwayHere) {
          return crash('Hard landing — come down slower');
        } else {
          return crash('Terrain strike — keep clear of the ground');
        }
      }
    } else if (state.phase === PHASE_ROLLOUT) {
      state.speed = Math.max(0, state.speed - 14 * dt);
      state.z += state.speed * KT_TO_FPS * dt;
      // Stop at the runway end instead of rolling off into the dip beyond it,
      // so the plane ends parked on the runway (altimeter reads 0, not negative).
      if (state.z >= leg.length) {
        state.z = leg.length;
        state.speed = 0;
      }
      state.alt = groundAt(state.x, state.z);
      if (state.speed <= 4) {
        if (harmless) {
          startLeg(state.leg);
          return events;
        }
        events |= completeLeg();
      }
    }

    if (state.phase === PHASE_FLY && state.z > leg.length + 400 && !harmless) {
      return crash('Overshot the airfield — turn back sooner');
    }
    return events;
  }

  /** After a crash with lives left, or after a leg, start the leg over / move on. */
  function advance() {
    if (state.phase === PHASE_CRASHED) {
      if (state.lives <= 0) {
        state.phase = PHASE_OVER;
        return;
      }
      startLeg(state.leg);
      return;
    }
    if (state.phase === PHASE_LEGDONE) {
      if (state.leg >= LEGS.length - 1) {
        state.phase = PHASE_WIN;
        return;
      }
      startLeg(state.leg + 1);
    }
  }

  reset();
  return { state, reset, startLeg, step, advance, groundAt };
}

export { FIELD, STEP };
