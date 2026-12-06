// audio.js — synthesized ambience, no audio files: rain, night crickets,
// glasshouse drips, and a soft chime when something goes right.
// Everything is built with the Web Audio API at first interaction; every
// call is guarded so a missing AudioContext never breaks the game.

let ctx = null;
let master = null;
let started = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

function noiseBuffer(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Seeded-looking but harmless: a fixed shuffle-free ramp of pseudo-noise.
  let s = 1234567;
  for (let i = 0; i < len; i += 1) {
    s = (s * 16807) % 2147483647;
    data[i] = (s / 1073741823.5) - 1;
  }
  return buf;
}

export function startAmbience() {
  const ac = ensureContext();
  if (!ac || started) return;
  started = true;
  try {
    if (ac.state === 'suspended') ac.resume();
    // Rain: looped noise through a low-pass filter, quiet.
    const rain = ac.createBufferSource();
    rain.buffer = noiseBuffer(3);
    rain.loop = true;
    const rainFilter = ac.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 900;
    const rainGain = ac.createGain();
    rainGain.gain.value = 0.05;
    rain.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rain.start();
    // Crickets: a soft high chirp every few seconds.
    const chirp = () => {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      for (let i = 0; i < 3; i += 1) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = 4200;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t0 + i * 0.12);
        g.gain.linearRampToValueAtTime(0.02, t0 + i * 0.12 + 0.02);
        g.gain.linearRampToValueAtTime(0, t0 + i * 0.12 + 0.1);
        o.connect(g);
        g.connect(master);
        o.start(t0 + i * 0.12);
        o.stop(t0 + i * 0.12 + 0.12);
      }
      window.setTimeout(chirp, 4000 + Math.floor(Math.random() * 3000));
    };
    window.setTimeout(chirp, 1500);
  } catch {
    // Ambience is decoration; silence is always acceptable.
  }
}

export function playChime() {
  const ac = ensureContext();
  if (!ac) return;
  try {
    const t0 = ac.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t0 + i * 0.09);
      g.gain.linearRampToValueAtTime(0.08, t0 + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 1.2);
      o.connect(g);
      g.connect(master);
      o.start(t0 + i * 0.09);
      o.stop(t0 + i * 0.09 + 1.3);
    });
  } catch {
    // ignore
  }
}

export function playTick() {
  const ac = ensureContext();
  if (!ac) return;
  try {
    const t0 = ac.currentTime;
    const o = ac.createOscillator();
    o.type = 'square';
    o.frequency.value = 1800;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.03, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + 0.06);
  } catch {
    // ignore
  }
}
