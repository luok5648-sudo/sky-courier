// Keyboard and mouse, reduced to one small object per frame: pitch and roll in [-1, 1],
// throttle nudges, and edge-triggered keys (start, pause, mute, restart).
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0,
    roll: 0,
    throttleUp: false,
    throttleDown: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: new Set(),
  };

  function code(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) state.pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (event.clientX - rect.left) / rect.width;
    state.mouseY = (event.clientY - rect.top) / rect.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    state.mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (event.clientX - rect.left) / rect.width;
    state.mouseY = (event.clientY - rect.top) / rect.height;
    canvas.focus?.();
  });
  window.addEventListener('pointerup', () => {
    state.mouseDown = false;
  });

  /** Recompute the held controls for this frame. Mouse steers only while held down. */
  function poll() {
    let pitch = 0;
    let roll = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (state.mouseDown) {
      roll += Math.max(-1, Math.min(1, (state.mouseX - 0.5) * 2.4));
      pitch += Math.max(-1, Math.min(1, (0.5 - state.mouseY) * 2.0));
    }
    state.pitch = Math.max(-1, Math.min(1, pitch));
    state.roll = Math.max(-1, Math.min(1, roll));
    state.throttleUp = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') || keys.has('NumpadAdd');
    state.throttleDown = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus') || keys.has('NumpadSubtract');
    return state;
  }

  /** True once for a key pressed since the last call. */
  function wasPressed(...codes) {
    for (const c of codes) {
      if (state.pressed.has(c)) {
        state.pressed.delete(c);
        return true;
      }
    }
    return false;
  }

  function endFrame() {
    state.pressed.clear();
  }

  return { state, poll, wasPressed, endFrame, code };
}
