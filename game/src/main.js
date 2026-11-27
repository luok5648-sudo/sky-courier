// Boot and the main loop: fixed-step simulation, screens, pause and mute, the title
// screen's demo flight, and the ?shot= staging used for screenshots.
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { autopilotInput, stageShot } from './shots.js';
import { PHASE_CRASHED, PHASE_LEGDONE, PHASE_OVER, PHASE_WIN, createWorld } from './world.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);
const state = world.state;

renderer.seedSky(seed);
try {
  state.best = Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  state.best = 0;
}

let paused = false;
let demoActive = false;
let time = 0;

function saveBest() {
  if (state.score > state.best) {
    state.best = state.score;
    try {
      localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Private mode: the best score just does not persist.
    }
  }
}

function announce() {
  if (!statusLine) return;
  statusLine.textContent = `Sky Courier: score ${state.score}, altitude ${Math.round(state.alt)} feet, speed ${Math.round(state.speed)} knots, fuel ${Math.round(state.fuel)} percent.`;
}

/** Advance one screen on Enter / click, depending on where the game is. */
function advance() {
  audio.ensure();
  if (state.phase === 'title') {
    world.startLeg(0);
    return;
  }
  if (state.phase === PHASE_CRASHED) {
    world.advance();
    return;
  }
  if (state.phase === PHASE_LEGDONE) {
    world.advance();
    return;
  }
  if (state.phase === PHASE_OVER || state.phase === PHASE_WIN) {
    saveBest();
    world.reset();
    world.startLeg(0);
  }
}

function onKey() {
  if (input.wasPressed('Enter', 'NumpadEnter', 'Space')) advance();
  if (input.wasPressed('KeyP')) {
    if (state.phase === 'fly' || state.phase === 'takeoff' || state.phase === 'rollout' || paused) {
      paused = !paused;
    }
  }
  if (input.wasPressed('KeyM')) {
    const muted = audio.toggleMute();
    state.message = muted ? 'Sound off' : 'Sound on';
    state.messageTimer = 1.5;
  }
  if (input.wasPressed('KeyR')) {
    if (state.phase !== 'title') world.startLeg(state.leg);
  }
}

canvas.addEventListener('pointerdown', () => {
  if (state.phase === 'title' || state.phase === PHASE_CRASHED || state.phase === PHASE_LEGDONE || state.phase === PHASE_OVER || state.phase === PHASE_WIN) {
    advance();
  }
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (frame.last ?? now)) / 1000);
  frame.last = now;
  time += dt;
  input.poll();
  onKey();

  if (!paused) {
    let acc = (frame.acc ?? 0) + dt;
    while (acc >= STEP) {
      if (state.phase === 'title') {
        if (!demoActive) {
          world.startLeg(0);
          state.phase = 'fly';
          state.alt = state.terrain.heightAt(0, 0) + 320;
          state.speed = 96;
          state.throttle = 0.72;
          state.z = 1200;
          demoActive = true;
        }
        world.step(STEP, autopilotInput(state), true);
        if (state.z > 7000) demoActive = false;
      } else if (state.phase === 'fly' || state.phase === 'takeoff' || state.phase === 'rollout') {
        const events = world.step(STEP, input.state, false);
        if (events & 1) audio.ring();
        if (events & 2) {
          audio.crash();
          saveBest();
        }
        if (events & 4) audio.land();
        if (events & 8) saveBest();
      }
      acc -= STEP;
    }
    frame.acc = acc;
  }

  const flying = state.phase === 'fly' || state.phase === 'takeoff' || state.phase === 'rollout';
  audio.update(state.throttle, state.speed, flying && !paused);
  const screen = paused ? 'paused' : state.phase;
  renderer.draw({ ...state, phase: screen }, time);
  announce();
  input.endFrame();
}

function boot() {
  renderer.resize();
  window.addEventListener('resize', () => renderer.resize());
  if (shot) {
    const ended = stageShot(world, shot);
    void ended;
    renderer.draw(state, 5);
    window.__shotReady = true;
    return;
  }
  window.__shotReady = true;
  requestAnimationFrame(frame);
}

boot();
