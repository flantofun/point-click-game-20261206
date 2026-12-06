// dialogue.js — the words. Pure data + tiny helpers; the state machine in
// state.js owns the typewriter and the dialogue pointer.
// Every line is original, written for this game.

export const DIALOGUE_RECT = { x: 140, y: 592, w: 1000, h: 100 };

// The title screen's opening card, drawn by paint.js.
export const TITLE_LINES = [
  'Moonbloom — A Midnight Greenhouse Tale',
  'One night a year, the Moonbloom opens. It must bloom before dawn —',
  'or it sleeps another year. Click to begin.',
];

// Hints Wren mutters when the player clicks a hotspot with nothing selected
// and nothing happens yet — kept in state.js's narrate() calls instead.
export function speakerColor(speaker) {
  switch (speaker) {
    case 'Sorrel': return '#e8b64c';
    case 'Pip': return '#cfe8ff';
    case 'Journal': return '#d8c9a3';
    case 'Wren': return '#9fd8c9';
    default: return '#f2ead8';
  }
}
