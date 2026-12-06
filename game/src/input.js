// input.js — mouse + keyboard for the canvas game.
// Converts client pixels to logical canvas pixels, picks hotspots, walks Wren
// to them, selects inventory items, and advances dialogue. No game rules here:
// every action funnels into state.js (requestInteract / interact / advance).

import { advanceDialogue, hotspotAt, requestInteract, requestWalk, startGame, restartGame } from './state.js';
import { selectItem, slotAt } from './inventory.js';
import { STRIP } from './inventory.js';

export function attachInput(canvas, state, toLogical) {
  const pos = (event) => {
    const r = canvas.getBoundingClientRect();
    return toLogical(event.clientX - r.left, event.clientY - r.top);
  };

  canvas.addEventListener('mousemove', (event) => {
    const [x, y] = pos(event);
    if (state.phase !== 'play') {
      state.hover = null;
      canvas.style.cursor = 'pointer';
      return;
    }
    if (state.dialogue) {
      state.hover = null;
      canvas.style.cursor = 'pointer';
      return;
    }
    if (y >= STRIP.y) {
      const slot = slotAt(state, x, y);
      state.hover = slot >= 0 ? { hotspot: null, label: state.inventory[slot].id, x, y } : null;
      canvas.style.cursor = slot >= 0 ? 'pointer' : 'default';
      return;
    }
    const h = hotspotAt(state, x, y);
    state.hover = h ? { hotspot: h, x, y } : null;
    canvas.style.cursor = h ? cursorFor(h.cursor) : 'default';
  });

  canvas.addEventListener('click', (event) => {
    const [x, y] = pos(event);
    if (state.phase === 'title') {
      startGame(state);
      return;
    }
    if (state.phase === 'won' || state.phase === 'lost') {
      restartGame(state);
      return;
    }
    if (state.dialogue) {
      advanceDialogue(state);
      return;
    }
    if (y >= STRIP.y) {
      const slot = slotAt(state, x, y);
      if (slot >= 0) selectItem(state, state.inventory[slot].id);
      return;
    }
    const h = hotspotAt(state, x, y);
    if (h) {
      requestInteract(state, h.id);
    } else {
      requestWalk(state, x, y);
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      if (state.phase === 'title') {
        startGame(state);
        event.preventDefault();
        return;
      }
      if (state.phase === 'won' || state.phase === 'lost') {
        restartGame(state);
        event.preventDefault();
        return;
      }
      if (state.dialogue) {
        advanceDialogue(state);
        event.preventDefault();
      }
      return;
    }
    if (event.code === 'Escape') {
      state.selected = null;
      return;
    }
    const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(event.code);
    if (digit >= 0 && state.inventory[digit]) {
      selectItem(state, state.inventory[digit].id);
    }
  });
}

function cursorFor(kind) {
  switch (kind) {
    case 'look': return 'zoom-in';
    case 'talk': return 'pointer';
    case 'take': return 'grab';
    default: return 'pointer';
  }
}
