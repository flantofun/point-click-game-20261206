// shots.js — staged states for the four screenshots.
// Each stage builds a real, playable game state (no fake pixels): the cover
// shows the shed with Wren, hotspots, a dialogue line and two inventory
// objects; the others show the story mid-flight and the S-rank dawn ending.
// The driver loads ?shot=<name> and waits for window.__shotReady.

import { SCENES } from './scenes.js';
import { startDialogue } from './state.js';

function setInventory(state, ids) {
  state.inventory = ids.map((id) => ({ id }));
  state.selected = null;
}

function fullDialogue(state, speaker, lines) {
  startDialogue(state, speaker, lines);
  state.dialogue.shown = state.dialogue.lines[0].length;
}

export function applyShot(state, name) {
  state.phase = 'play';
  state.clock = 12; // mid-animation: fire flickers, pollen drifts, moth glows
  state.timeLeft = 287;
  state.mistakes = 0;

  if (name === '1-shed') {
    state.scene = 'shed';
    // Wren stands clear of the dialogue panel, in front of the hearth,
    // so the cover shows the character whole.
    state.player.x = 95;
    state.player.y = 620;
    state.player.tx = 95;
    state.player.ty = 620;
    setInventory(state, ['sugarwater', 'can']);
    fullDialogue(state, 'Sorrel', [
      '\u201cWren. The Moonbloom opens tonight — once a year, one night — and dawn is coming. Five minutes, no more.\u201d',
    ]);
    const journal = SCENES.shed.hotspots.find((h) => h.id === 'journal');
    state.hover = { hotspot: journal, x: 430, y: 420 };
    return true;
  }

  if (name === '2-dialogue') {
    state.scene = 'shed';
    state.flags.readJournal = true;
    state.player.x = 860;
    state.player.y = 620;
    state.player.tx = 860;
    state.player.ty = 620;
    setInventory(state, ['sugarwater', 'can', 'wrench']);
    fullDialogue(state, 'Sorrel', [
      '\u201cYou read my journal, then. Good — you know the three things. Moonlight, moth-pollen, warm water.\u201d',
    ]);
    return true;
  }

  if (name === '3-glasshouse') {
    state.scene = 'glasshouse';
    state.flags.pipFed = true;
    state.flags.doorUnlocked = true;
    state.flags.visitedGlasshouse = true;
    state.flags.tapFixed = true;
    state.flags.canFilled = true;
    state.flags.soilWatered = true;
    state.flags.soilWarmed = true;
    state.flags.roofOpen = true;
    state.timeLeft = 143;
    state.player.x = 520;
    state.player.y = 620;
    state.player.tx = 520;
    state.player.ty = 620;
    setInventory(state, ['can', 'kettle']);
    fullDialogue(state, 'Wren', [
      'The roof is open — moonlight pours in! Now the pollen, Pip. Now!',
    ]);
    return true;
  }

  if (name === '4-ending') {
    state.scene = 'glasshouse';
    state.flags.pipFed = true;
    state.flags.soilWatered = true;
    state.flags.soilWarmed = true;
    state.flags.roofOpen = true;
    state.flags.pollenDusted = true;
    state.phase = 'won';
    state.ending = { rank: 'S', timeLeft: 163, mistakes: 0 };
    state.timeLeft = 163;
    return true;
  }

  return false;
}
