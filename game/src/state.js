// state.js — the pure state machine of "Moonbloom — A Midnight Greenhouse Tale".
// No DOM, no browser globals: Node tests import this file directly.
// Every rule of the puzzle chain lives here; painting and input only call in.

import { SCENES } from './scenes.js';
import { addItem, removeItem } from './inventory.js';

export const DAWN_SECONDS = 300; // five minutes until dawn
export const WALK_SPEED = 300; // logical px per second
export const TYPE_SPEED = 42; // dialogue chars per second

// Rank by what is left when the bloom opens, and how many wrong tries it took.
export function rankFor(timeLeft, mistakes) {
  if (timeLeft >= 150 && mistakes <= 1) return 'S';
  if (timeLeft >= 90 && mistakes <= 3) return 'A';
  if (timeLeft >= 30 && mistakes <= 6) return 'B';
  return 'C';
}

export function createGame() {
  return {
    phase: 'title', // title | play | won | lost
    scene: 'shed',
    timeLeft: DAWN_SECONDS,
    mistakes: 0,
    player: { x: 640, y: 620, tx: 640, ty: 620, walking: false, dir: 1, bob: 0 },
    inventory: [],
    selected: null,
    flags: {
      readJournal: false,
      drawerOpen: false,
      sugarTaken: false,
      kettleTaken: false,
      canTaken: false,
      pipFed: false,
      keyTaken: false,
      doorUnlocked: false,
      tapFixed: false,
      canFilled: false,
      soilWatered: false,
      soilWarmed: false,
      roofOpen: false,
      pollenDusted: false,
      talkedSorrel: 0,
      visitedGlasshouse: false,
    },
    dialogue: null, // { speaker, lines, index, shown }
    pendingAction: null, // { hotspotId, itemId } — runs when Wren arrives
    ending: null, // { rank, timeLeft, mistakes } once won or lost
    hover: null, // { label, verb } set by input, read by paint
    toast: null,
    stats: { steps: 0, uses: 0 },
    clock: 0, // seconds since play began (drives ambient animation)
  };
}

export function startGame(state) {
  state.phase = 'play';
  state.clock = 0;
}

export function restartGame(state) {
  const fresh = createGame();
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.phase = 'play';
}

// ---- dialogue ---------------------------------------------------------------

export function startDialogue(state, speaker, lines) {
  state.dialogue = { speaker, lines: lines.slice(), index: 0, shown: 0 };
}

// Advance the typewriter: true when the dialogue fully closed.
export function advanceDialogue(state) {
  const d = state.dialogue;
  if (!d) return true;
  const line = d.lines[d.index];
  if (d.shown < line.length) {
    d.shown = line.length;
    return false;
  }
  d.index += 1;
  d.shown = 0;
  if (d.index >= d.lines.length) {
    state.dialogue = null;
    return true;
  }
  return false;
}

export function dialogueLine(state) {
  const d = state.dialogue;
  if (!d) return null;
  return d.lines[d.index].slice(0, d.shown);
}

// ---- hotspots ---------------------------------------------------------------

// Which hotspots exist right now, in draw order (later = on top).
export function visibleHotspots(state) {
  const f = state.flags;
  const all = SCENES[state.scene].hotspots;
  return all.filter((h) => {
    if (h.id === 'key') return f.pipFed && !f.keyTaken;
    if (h.id === 'pip') return !f.pipFed;
    if (h.id === 'pipfed') return f.pipFed;
    return true;
  });
}

export function hotspotAt(state, x, y) {
  const list = visibleHotspots(state);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const h = list[i];
    const [hx, hy, hw, hh] = h.rect;
    if (x >= hx && x <= hx + hw && y >= hy && y <= hy + hh) return h;
  }
  return null;
}

// ---- walking ----------------------------------------------------------------

export function requestInteract(state, hotspotId) {
  const h = visibleHotspots(state).find((x) => x.id === hotspotId);
  if (!h) return false;
  state.pendingAction = { hotspotId, itemId: state.selected };
  state.player.tx = h.walkTo[0];
  state.player.ty = h.walkTo[1];
  state.player.walking = true;
  state.player.dir = h.walkTo[0] >= state.player.x ? 1 : -1;
  return true;
}

export function requestWalk(state, x, y) {
  state.pendingAction = null;
  state.player.tx = Math.max(40, Math.min(1240, x));
  state.player.ty = Math.max(560, Math.min(660, y));
  state.player.walking = true;
  state.player.dir = state.player.tx >= state.player.x ? 1 : -1;
}

// ---- the puzzle chain -------------------------------------------------------
// interact() performs the action at once (the browser loop calls it when Wren
// arrives; tests call it directly). It returns a short result for callers.

function wrongUse(state, itemId, reason) {
  state.mistakes += 1;
  state.stats.uses += 1;
  startDialogue(state, 'Wren', [reason]);
  return { ok: false, kind: 'wrong-item', reason };
}

function narrate(state, speaker, lines) {
  startDialogue(state, speaker, lines);
  return { ok: true, kind: 'dialogue' };
}

export function interact(state, hotspotId, itemId) {
  const f = state.flags;
  // A hotspot only answers in its own scene: the browser only ever offers
  // visible hotspots, and this keeps direct calls honest too.
  if (!visibleHotspots(state).some((h) => h.id === hotspotId)) {
    return { ok: false, kind: 'not-here' };
  }
  state.stats.uses += 1;
  state.selected = null;

  // --- potting shed ----------------------------------------------------------
  if (hotspotId === 'journal') {
    if (!f.readJournal) {
      f.readJournal = true;
      return narrate(state, 'Journal', [
        'Sorrel\u2019s journal, last entry: \u201cMoonbloom opens tonight. It needs three things.\u201d',
        '\u201cMoonlight on its petals, moth-pollen on its heart, and warm water at its roots. In that order, if you can. The moth knows the way.\u201d',
      ]);
    }
    return narrate(state, 'Journal', [
      'Moonlight, moth-pollen, warm water. Three things, and the night is short.',
    ]);
  }

  if (hotspotId === 'drawer') {
    if (!f.drawerOpen) {
      f.drawerOpen = true;
      addItem(state, 'wrench');
      return narrate(state, 'Wren', [
        'The drawer sticks, then gives. Inside: Sorrel\u2019s old wrench, heavy as a promise.',
      ]);
    }
    return narrate(state, 'Wren', ['Empty now, apart from twine and one bent nail.']);
  }

  if (hotspotId === 'pantry') {
    if (!f.sugarTaken) {
      f.sugarTaken = true;
      addItem(state, 'sugarwater');
      return narrate(state, 'Wren', [
        'A jar of sugar water, sweet as summer. Pip\u2019s favourite — and Pip is asleep on the glasshouse key.',
      ]);
    }
    return narrate(state, 'Wren', ['Only seed packets and a tin of biscuits now.']);
  }

  if (hotspotId === 'hearth') {
    if (itemId === 'sugarwater') {
      return wrongUse(state, itemId, 'Sugar water in the fire would only steam and stink — and Pip would never forgive me.');
    }
    if (!f.kettleTaken) {
      f.kettleTaken = true;
      addItem(state, 'kettle');
      return narrate(state, 'Wren', [
        'The kettle, warm from the hearth, steam curling from its spout. Warm water, for roots that need warming.',
      ]);
    }
    return narrate(state, 'Wren', ['The hearth mutters to itself. It has kept this shed warm for forty years.']);
  }

  if (hotspotId === 'workbench') {
    if (!f.canTaken) {
      f.canTaken = true;
      addItem(state, 'can');
      return narrate(state, 'Wren', [
        'The watering can, hanging by the bench. Empty — but the rain barrel in the glasshouse is full, if its tap will turn.',
      ]);
    }
    return narrate(state, 'Wren', ['The bench is scattered with seed trays, twine, and Sorrel\u2019s notes in a careful hand.']);
  }

  if (hotspotId === 'pip' || hotspotId === 'pipfed') {
    if (itemId === 'sugarwater') {
      removeItem(state, 'sugarwater');
      f.pipFed = true;
      return narrate(state, 'Pip', [
        'Pip wakes, wings pale as moonlight, and follows the smell of sugar to the window — leaving the brass key gleaming on the bench.',
        'The moth settles on your shoulder, glowing faintly. It remembers who brought dinner.',
      ]);
    }
    if (itemId) {
      return wrongUse(state, itemId, 'Pip opens one pale eye, decides you are not sugar water, and goes back to sleep on the key.');
    }
    if (!f.pipFed) {
      return narrate(state, 'Wren', [
        'Pip, curled tight as a knot, asleep on the brass glasshouse key. Sorrel says the moth chose that spot on purpose.',
      ]);
    }
    return narrate(state, 'Pip', ['Pip glows softly on your shoulder, wings dusted with pollen. The moth remembers you.']);
  }

  if (hotspotId === 'key') {
    if (f.pipFed && !f.keyTaken) {
      f.keyTaken = true;
      addItem(state, 'key');
      return narrate(state, 'Wren', ['The brass key, still warm from where Pip slept on it.']);
    }
    return narrate(state, 'Wren', ['The key is gone already.']);
  }

  if (hotspotId === 'sorrel') {
    f.talkedSorrel += 1;
    if (f.roofOpen) {
      return narrate(state, 'Sorrel', [
        '\u201cThe roof is open! I can feel the moonlight on my face. Now the pollen, Wren — Pip knows what to do.\u201d',
      ]);
    }
    if (f.pipFed) {
      return narrate(state, 'Sorrel', [
        '\u201cHa! You fed Pip. The moth only moves for sugar water — and for you, now, I think. It remembers a kindness.\u201d',
        '\u201cThe glasshouse is yours. Water the soil, warm it with the kettle, and wind the orrery to open the roof. Pip will do the rest.\u201d',
      ]);
    }
    if (f.readJournal) {
      return narrate(state, 'Sorrel', [
        '\u201cYou read my journal, then. Good — you know the three things. Moonlight, moth-pollen, warm water.\u201d',
        '\u201cThe rain barrel is up in the glasshouse, and its tap has been stuck since the spring rains. My wrench is in the bench drawer.\u201d',
      ]);
    }
    return narrate(state, 'Sorrel', [
      '\u201cWren. The Moonbloom opens tonight — once a year, one night — and dawn is coming. Five minutes, no more.\u201d',
      '\u201cRead my journal, on the desk. It tells you what the bloom needs. Then be quick, and be gentle.\u201d',
    ]);
  }

  if (hotspotId === 'window') {
    return narrate(state, 'Wren', [
      'Rain streaks the glass. Beyond it, the garden sleeps under the moon, every leaf holding its breath for the bloom.',
    ]);
  }

  if (hotspotId === 'door') {
    if (!f.doorUnlocked) {
      if (itemId === 'key') {
        removeItem(state, 'key');
        f.doorUnlocked = true;
        f.visitedGlasshouse = true;
        state.scene = 'glasshouse';
        state.player.x = 180;
        state.player.y = 620;
        state.player.tx = 180;
        state.player.ty = 620;
        state.player.walking = false;
        return narrate(state, 'Wren', [
          'The key turns. Cool air, rain and green growing things — the glasshouse, and the great bud waiting in the dark.',
        ]);
      }
      if (itemId) {
        return wrongUse(state, itemId, 'That won\u2019t open the glasshouse door. Only the brass key fits — the one Pip is sleeping on.');
      }
      return narrate(state, 'Wren', [
        'Locked. The glasshouse is behind this door, and the only key is under a sleeping moth.',
      ]);
    }
    state.scene = 'glasshouse';
    state.player.x = 180;
    state.player.y = 620;
    state.player.tx = 180;
    state.player.ty = 620;
    state.player.walking = false;
    return { ok: true, kind: 'scene' };
  }

  // --- glasshouse ------------------------------------------------------------
  if (hotspotId === 'barrel') {
    if (itemId === 'wrench') {
      if (!f.tapFixed) {
        f.tapFixed = true;
        return narrate(state, 'Wren', [
          'The wrench bites. With a groan like an old gardener standing up, the tap turns — rainwater, at last.',
        ]);
      }
      return narrate(state, 'Wren', ['The tap turns freely now.']);
    }
    if (itemId === 'can') {
      if (!f.tapFixed) {
        return wrongUse(state, itemId, 'The tap is rusted shut — it won\u2019t budge by hand, and the can stays empty.');
      }
      removeItem(state, 'can');
      addItem(state, 'canFull');
      f.canFilled = true;
      return narrate(state, 'Wren', [
        'Rainwater glugs into the can, cold and clear as glass. Full — enough for the soil bed.',
      ]);
    }
    if (itemId) {
      return wrongUse(state, itemId, 'The barrel wants a wrench for its tap, or an empty can for its water — nothing else.');
    }
    if (!f.tapFixed) {
      return narrate(state, 'Wren', ['The rain barrel, squat and rusted. Its tap hasn\u2019t moved since the spring rains.']);
    }
    return narrate(state, 'Wren', ['The tap is open. The barrel smells of rain and long winters.']);
  }

  if (hotspotId === 'soil') {
    if (itemId === 'canFull') {
      removeItem(state, 'canFull');
      addItem(state, 'can');
      f.soilWatered = true;
      return narrate(state, 'Wren', [
        'Water sinks into the soil, darkening it. The roots drink deep, and the bed smells of rain.',
      ]);
    }
    if (itemId === 'kettle') {
      if (!f.soilWatered) {
        return wrongUse(state, itemId, 'The soil is dry as dust — water it first, then warm it, or the warmth will only bake the roots.');
      }
      if (!f.soilWarmed) {
        f.soilWarmed = true;
        return narrate(state, 'Wren', [
          'Warm water steams into the soil. The bed sighs, soft and ready, and the bud above seems to lean toward it.',
        ]);
      }
      return narrate(state, 'Wren', ['The soil is warm already, steaming gently in the night air.']);
    }
    if (itemId === 'can') {
      return wrongUse(state, itemId, 'The can is empty — fill it at the rain barrel first, or the soil will only drink air.');
    }
    if (itemId) {
      return wrongUse(state, itemId, 'The soil needs water, then warmth — not that. Sorrel\u2019s journal was clear.');
    }
    if (!f.soilWatered) {
      return narrate(state, 'Wren', ['The soil bed, dry as dust beneath the great bud. It is thirsty.']);
    }
    if (!f.soilWarmed) {
      return narrate(state, 'Wren', ['The soil is watered and waiting. It needs warmth now — the kettle, from the hearth.']);
    }
    return narrate(state, 'Wren', ['The soil is watered and warm, steaming gently. The roots are ready.']);
  }

  if (hotspotId === 'orrery') {
    if (!f.roofOpen) {
      f.roofOpen = true;
      return narrate(state, 'Wren', [
        'Round and round — the crank turns, the brass orrery spins, and the roof panels fold back like petals. Moonlight pours in.',
      ]);
    }
    return narrate(state, 'Wren', ['The orrery turns on, steady as the moon. The roof stands open to the sky.']);
  }

  if (hotspotId === 'bud') {
    if (itemId === 'canFull') {
      return wrongUse(state, itemId, 'The bud is closed tight — it needs moonlight first, not water.');
    }
    if (itemId === 'kettle') {
      return wrongUse(state, itemId, 'Warm water is for the soil, not the bud — the petals would scald.');
    }
    if (itemId === 'sugarwater') {
      return wrongUse(state, itemId, 'Pip flutters hopefully, but the bud wants moonlight and pollen, not sugar.');
    }
    if (itemId) {
      return wrongUse(state, itemId, 'The bud wants moonlight and moth-pollen, and nothing else will open it.');
    }
    if (!f.soilWarmed) {
      return narrate(state, 'Wren', [
        'The bud is closed tight, pale as a held breath. Its roots are cold — it needs warm water first.',
      ]);
    }
    if (!f.roofOpen) {
      return narrate(state, 'Wren', [
        'The bud stirs, its petals trembling — but no moonlight reaches it. The roof panels are still shut.',
      ]);
    }
    f.pollenDusted = true;
    state.phase = 'won';
    state.ending = { rank: rankFor(state.timeLeft, state.mistakes), timeLeft: state.timeLeft, mistakes: state.mistakes };
    return { ok: true, kind: 'win' };
  }

  if (hotspotId === 'doorback') {
    state.scene = 'shed';
    state.player.x = 1150;
    state.player.y = 620;
    state.player.tx = 1150;
    state.player.ty = 620;
    state.player.walking = false;
    return { ok: true, kind: 'scene' };
  }

  return { ok: false, kind: 'unknown' };
}

// ---- per-frame update ---------------------------------------------------------

export function update(state, dt) {
  if (state.phase !== 'play') return;
  state.clock += dt;

  // Dawn timer: runs while playing, even mid-dialogue — the bloom waits for no one.
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.phase = 'lost';
    state.ending = { rank: '—', timeLeft: 0, mistakes: state.mistakes };
    state.dialogue = null;
    state.pendingAction = null;
    return;
  }

  // Typewriter.
  const d = state.dialogue;
  if (d) {
    const line = d.lines[d.index];
    d.shown = Math.min(line.length, d.shown + TYPE_SPEED * dt);
  }

  // Walking: ease toward the target, then run the queued action.
  const p = state.player;
  if (p.walking) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);
    const step = WALK_SPEED * dt;
    if (dist <= Math.max(step, 4)) {
      p.x = p.tx;
      p.y = p.ty;
      p.walking = false;
      p.bob = 0;
      const pending = state.pendingAction;
      state.pendingAction = null;
      if (pending) interact(state, pending.hotspotId, pending.itemId);
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      p.dir = dx >= 0 ? 1 : -1;
      p.bob += dt * 10;
    }
  }
}

// A small JSON snapshot of the parts that must be deterministic.
export function snapshot(state) {
  return JSON.stringify({
    phase: state.phase,
    scene: state.scene,
    timeLeft: Math.round(state.timeLeft * 1000) / 1000,
    mistakes: state.mistakes,
    inventory: state.inventory.map((i) => i.id),
    flags: state.flags,
    dialogue: state.dialogue ? { speaker: state.dialogue.speaker, index: state.dialogue.index } : null,
  });
}
