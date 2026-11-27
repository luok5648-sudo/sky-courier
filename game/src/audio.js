// Synthesised sound only: a WebAudio engine drone whose pitch follows the throttle, wind
// that rises with speed, and short chimes for rings, landings and crashes. No audio files.
export function createAudio() {
  let context = null;
  let engine = null;
  let engineGain = null;
  let wind = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      engine = context.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineFilter).connect(engineGain).connect(context.destination);
      engine.start();
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      wind = context.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      windGain = context.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter).connect(windGain).connect(context.destination);
      wind.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  /** Continuous engine and wind levels, called every frame while flying. */
  function update(throttle, speed, flying) {
    if (!ensure() || muted) return;
    const target = flying ? 0.045 + throttle * 0.075 : 0;
    engineGain.gain.setTargetAtTime(target, context.currentTime, 0.1);
    engine.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.12, context.currentTime, 0.12);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speed * 0.00045) : 0, context.currentTime, 0.2);
  }

  function blip(freq, at, dur, vol, type = 'sine') {
    if (!ensure() || muted) return;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = context.createGain();
    const t = context.currentTime + at;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(context.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function ring() {
    blip(880, 0, 0.28, 0.22);
    blip(1318, 0.09, 0.34, 0.18);
  }

  function land() {
    blip(392, 0, 0.3, 0.2);
    blip(523, 0.12, 0.4, 0.2);
    blip(659, 0.24, 0.5, 0.16);
  }

  function crash() {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const noise = context.createBufferSource();
    noise.buffer = wind ? wind.buffer : null;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    noise.connect(filter).connect(gain).connect(context.destination);
    noise.start(t);
    noise.stop(t + 0.75);
    blip(70, 0, 0.6, 0.4, 'triangle');
  }

  function warn() {
    blip(1175, 0, 0.12, 0.12, 'square');
  }

  function toggleMute() {
    muted = !muted;
    if (context && engineGain) engineGain.gain.value = 0;
    if (context && windGain) windGain.gain.value = 0;
    return muted;
  }

  return { update, ring, land, crash, warn, toggleMute, ensure };
}
