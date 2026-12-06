// inventory.js — the inventory model: item catalog, add/remove/select,
// and the shared layout of the inventory strip (paint and input both use it).

export const ITEMS = {
  sugarwater: { name: 'Sugar water', blurb: 'Sweet as summer. Pip\u2019s favourite.' },
  can: { name: 'Watering can', blurb: 'Empty. It smells faintly of rain.' },
  canFull: { name: 'Watering can', blurb: 'Full of rainwater, cold and clear.' },
  wrench: { name: 'Wrench', blurb: 'Heavy, honest, rust-flecked.' },
  key: { name: 'Brass key', blurb: 'Warm from where Pip slept on it.' },
  kettle: { name: 'Kettle', blurb: 'Warm from the hearth, steam curling.' },
};

export const STRIP = { x: 0, y: 692, w: 1280, h: 108 };
export const SLOT = { size: 76, gap: 14, y: 706 };

export function slotRect(index) {
  return {
    x: 40 + index * (SLOT.size + SLOT.gap),
    y: SLOT.y,
    w: SLOT.size,
    h: SLOT.size,
  };
}

export function slotAt(state, x, y) {
  for (let i = 0; i < state.inventory.length; i += 1) {
    const r = slotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

export function hasItem(state, id) {
  return state.inventory.some((item) => item.id === id);
}

export function addItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push({ id });
}

export function removeItem(state, id) {
  const i = state.inventory.findIndex((item) => item.id === id);
  if (i >= 0) state.inventory.splice(i, 1);
  if (state.selected === id) state.selected = null;
}

export function selectItem(state, id) {
  state.selected = state.selected === id ? null : id;
}
