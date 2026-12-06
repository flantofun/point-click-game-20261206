// main.js — bootstrap: canvas sizing, the game loop, debug handles for the
// playtest driver, and the ?shot= staging hook for screenshots.

import { attachInput } from './input.js';
import { paint, VIEW_W, VIEW_H } from './paint.js';
import { applyShot } from './shots.js';
import { createGame, update } from './state.js';
import { slotRect } from './inventory.js';
import { SCENES } from './scenes.js';
import { playChime, playTick, startAmbience } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = createGame();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotMode = shotName !== null;

let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  scale = Math.min(w / VIEW_W, h / VIEW_H);
  offsetX = (w - VIEW_W * scale) / 2;
  offsetY = (h - VIEW_H * scale) / 2;
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
  canvas.style.left = `${offsetX}px`;
  canvas.style.top = `${offsetY}px`;
}

function toLogical(clientX, clientY) {
  return [(clientX - offsetX) / scale, (clientY - offsetY) / scale];
}

window.addEventListener('resize', resize);
resize();

if (shotMode) {
  applyShot(state, shotName);
}

attachInput(canvas, state, toLogical);
canvas.addEventListener('pointerdown', () => startAmbience(), { once: true });

// Debug + playtest handle: the driver reads hotspot positions and game state
// through this, but every action still goes through real mouse events.
window.__moonbloom = {
  state,
  version: 1,
  ready: false,
  // Centre of a hotspot in page CSS pixels (canvas offsets included).
  hotspotCenter(id) {
    const hs = SCENES[state.scene].hotspots.find((x) => x.id === id);
    if (!hs) return null;
    const [x, y, w, h] = hs.rect;
    return {
      x: offsetX + (x + w / 2) * scale,
      y: offsetY + (y + h / 2) * scale,
    };
  },
  slotCenter(index) {
    const r = slotRect(index);
    return {
      x: offsetX + (r.x + r.w / 2) * scale,
      y: offsetY + (r.y + r.h / 2) * scale,
    };
  },
  beginCenter() {
    return { x: offsetX + 640 * scale, y: offsetY + 540 * scale };
  },
  phase() {
    return state.phase;
  },
  dialogueOpen() {
    return state.dialogue !== null;
  },
};

let lastPhase = state.phase;
let lastRoof = state.flags.roofOpen;
let firstFrame = true;
let lastNow = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (shotMode) {
    // Staged screenshots: animate the scene but freeze the dawn timer.
    state.clock += dt;
  } else {
    update(state, dt);
  }
  if (state.phase === 'won' && lastPhase !== 'won') playChime();
  if (state.flags.roofOpen && !lastRoof) playTick();
  lastPhase = state.phase;
  lastRoof = state.flags.roofOpen;
  paint(ctx, state);
  if (statusEl) {
    const mm = Math.floor(state.timeLeft / 60);
    const ss = Math.floor(state.timeLeft % 60);
    statusEl.textContent = `Moonbloom: ${state.phase}, ${state.scene}, dawn in ${mm}:${String(ss).padStart(2, '0')}`;
  }
  if (firstFrame) {
    firstFrame = false;
    window.__moonbloom.ready = true;
    if (shotMode) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
