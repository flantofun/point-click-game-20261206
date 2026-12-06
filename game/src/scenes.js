// scenes.js — pure data: the two scenes, their hotspots and walk targets.
// Coordinates are logical canvas pixels (1280 x 800). No DOM here.
// rect: [x, y, w, h] of the clickable area. walkTo: floor point Wren walks to.

export const SCENES = {
  shed: {
    name: 'The Potting Shed',
    hotspots: [
      { id: 'hearth', label: 'Hearth', verb: 'Take', cursor: 'take', rect: [48, 150, 210, 400], walkTo: [260, 620] },
      { id: 'journal', label: 'Journal', verb: 'Read', cursor: 'look', rect: [330, 380, 200, 90], walkTo: [430, 620] },
      { id: 'workbench', label: 'Watering can', verb: 'Take', cursor: 'take', rect: [330, 470, 230, 130], walkTo: [450, 620] },
      { id: 'drawer', label: 'Bench drawer', verb: 'Open', cursor: 'use', rect: [470, 500, 90, 70], walkTo: [500, 620] },
      { id: 'pantry', label: 'Pantry shelf', verb: 'Take', cursor: 'take', rect: [620, 210, 170, 390], walkTo: [700, 620] },
      { id: 'pip', label: 'Pip, the luna moth', verb: 'Look', cursor: 'talk', rect: [250, 520, 130, 110], walkTo: [330, 620] },
      { id: 'pipfed', label: 'Pip', verb: 'Look', cursor: 'talk', rect: [830, 180, 120, 110], walkTo: [880, 620] },
      { id: 'key', label: 'Brass key', verb: 'Take', cursor: 'take', rect: [250, 560, 130, 80], walkTo: [320, 620] },
      { id: 'window', label: 'Window', verb: 'Look', cursor: 'look', rect: [830, 140, 230, 280], walkTo: [940, 620] },
      { id: 'sorrel', label: 'Auntie Sorrel', verb: 'Talk', cursor: 'talk', rect: [880, 330, 130, 310], walkTo: [900, 620] },
      { id: 'door', label: 'Glasshouse door', verb: 'Open', cursor: 'use', rect: [1120, 200, 130, 440], walkTo: [1120, 620] },
    ],
  },
  glasshouse: {
    name: 'The Glasshouse',
    hotspots: [
      { id: 'barrel', label: 'Rain barrel', verb: 'Use', cursor: 'use', rect: [90, 420, 190, 220], walkTo: [260, 620] },
      { id: 'soil', label: 'Soil bed', verb: 'Use', cursor: 'use', rect: [420, 560, 460, 110], walkTo: [640, 620] },
      { id: 'orrery', label: 'Brass orrery', verb: 'Wind', cursor: 'use', rect: [380, 300, 260, 260], walkTo: [500, 620] },
      { id: 'bud', label: 'The Moonbloom', verb: 'Look', cursor: 'look', rect: [760, 120, 340, 440], walkTo: [900, 620] },
      { id: 'doorback', label: 'Back to the shed', verb: 'Go', cursor: 'use', rect: [40, 560, 140, 130], walkTo: [120, 620] },
    ],
  },
};

// The floor line Wren walks on, per scene (y range for free walking).
export const FLOOR_Y = { min: 560, max: 660 };
