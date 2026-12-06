// paint.js — every pixel of "Moonbloom", drawn with the canvas 2D API.
// No images, no fonts loaded from anywhere: system fonts only, vector art only.
// Deterministic visuals: a seeded PRNG (mulberry32) for particles; the clock
// in state drives animation, so the same state always paints the same frame.

import { DIALOGUE_RECT, TITLE_LINES, speakerColor } from './dialogue.js';
import { ITEMS, STRIP, slotRect } from './inventory.js';
import { SCENES } from './scenes.js';
import { dialogueLine } from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Seeded PRNG: the same seed always gives the same stream.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function wrapText(ctx, s, maxWidth) {
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ---- characters ---------------------------------------------------------------

function drawWren(ctx, state) {
  const p = state.player;
  const bob = p.walking ? Math.sin(p.bob) * 3 : Math.sin(state.clock * 2) * 1;
  const x = p.x;
  const y = p.y - bob;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, p.x, p.y + 16, 26, 7);
  // cloak (teal)
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 14);
  ctx.quadraticCurveTo(x - 18, y - 28, x, y - 30);
  ctx.quadraticCurveTo(x + 18, y - 28, x + 16, y + 14);
  ctx.closePath();
  ctx.fill();
  // apron
  ctx.fillStyle = '#d9c9a3';
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 20);
  ctx.lineTo(x + 9, y - 20);
  ctx.lineTo(x + 12, y + 12);
  ctx.lineTo(x - 12, y + 12);
  ctx.closePath();
  ctx.fill();
  // head + hair bun
  ctx.fillStyle = '#f2c9a0';
  ellipse(ctx, x, y - 40, 11, 12);
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(x, y - 44, 11, Math.PI, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, x, y - 54, 6, 5);
  // boots
  ctx.fillStyle = '#3a2a1a';
  const step = p.walking ? Math.sin(p.bob) * 5 : 0;
  ctx.fillRect(x - 12, y + 12, 9, 6);
  ctx.fillRect(x + 3 + step * 0.4, y + 12, 9, 6);
  // Pip rides on Wren's shoulder once befriended
  if (state.flags.pipFed && state.scene === 'glasshouse') {
    drawPip(ctx, x - 18, y - 34, state.clock, 0.7);
  }
}

function drawSorrel(ctx, x, y, t) {
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, x, y + 16, 30, 8);
  // long shawl (deep green)
  ctx.fillStyle = '#3d5a3a';
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 14);
  ctx.quadraticCurveTo(x - 26, y - 70, x, y - 74);
  ctx.quadraticCurveTo(x + 26, y - 70, x + 22, y + 14);
  ctx.closePath();
  ctx.fill();
  // apron with pocket
  ctx.fillStyle = '#c9b98a';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 52);
  ctx.lineTo(x + 12, y - 52);
  ctx.lineTo(x + 15, y + 10);
  ctx.lineTo(x - 15, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a7a52';
  ctx.fillRect(x - 8, y - 20, 16, 12);
  // head, grey bun, glasses
  ctx.fillStyle = '#e8b98f';
  ellipse(ctx, x, y - 84, 13, 14);
  ctx.fillStyle = '#cfcfcf';
  ctx.beginPath();
  ctx.arc(x, y - 90, 13, Math.PI, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, x, y - 102, 7, 6);
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x - 6, y - 84, 5, 0, Math.PI * 2);
  ctx.arc(x + 6, y - 84, 5, 0, Math.PI * 2);
  ctx.stroke();
  // gentle sway
  ctx.fillStyle = '#e8b64c';
  ellipse(ctx, x + 20, y - 30 + Math.sin(t * 1.5) * 2, 4, 4);
}

export function drawPip(ctx, x, y, t, scale = 1) {
  const flap = Math.sin(t * 6) * 0.5;
  // glow
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 34 * scale);
  glow.addColorStop(0, 'rgba(220,240,255,0.55)');
  glow.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = glow;
  ellipse(ctx, x, y, 34 * scale, 34 * scale);
  // wings (pale luna green-white)
  ctx.fillStyle = 'rgba(214,240,214,0.95)';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5 - flap * 0.3);
  ctx.beginPath();
  ctx.ellipse(-8 * scale, -6 * scale, 13 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5 + flap * 0.3);
  ctx.beginPath();
  ctx.ellipse(8 * scale, -6 * scale, 13 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // body + antennae
  ctx.fillStyle = '#f4f8ee';
  ellipse(ctx, x, y, 3.5 * scale, 7 * scale);
  ctx.strokeStyle = '#cfe0c8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 2, y - 6);
  ctx.quadraticCurveTo(x - 6, y - 12, x - 8, y - 14);
  ctx.moveTo(x + 2, y - 6);
  ctx.quadraticCurveTo(x + 6, y - 12, x + 8, y - 14);
  ctx.stroke();
}

// ---- item icons -----------------------------------------------------------------

export function drawItemIcon(ctx, id, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 2;
  if (id === 'sugarwater') {
    ctx.fillStyle = '#d8a24a';
    roundRect(ctx, -11, -8, 22, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#f2d38a';
    ctx.fillRect(-11, -8, 22, 8);
    ctx.strokeStyle = '#8a6a2a';
    ctx.strokeRect(-11, -8, 22, 24);
  } else if (id === 'can' || id === 'canFull') {
    ctx.fillStyle = '#7a8a99';
    roundRect(ctx, -12, -10, 24, 22, 5);
    ctx.fill();
    ctx.strokeStyle = '#3a4a58';
    ctx.beginPath();
    ctx.moveTo(12, -4);
    ctx.quadraticCurveTo(24, -2, 22, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.quadraticCurveTo(-20, -14, -14, -18);
    ctx.stroke();
    if (id === 'canFull') {
      ctx.fillStyle = '#5aa8d8';
      ctx.fillRect(-9, -7, 18, 5);
    }
  } else if (id === 'wrench') {
    ctx.strokeStyle = '#9aa4ae';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(8, -8);
    ctx.stroke();
    ctx.fillStyle = '#9aa4ae';
    ctx.beginPath();
    ctx.arc(12, -12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c2a33';
    ctx.beginPath();
    ctx.arc(14, -14, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'key') {
    ctx.strokeStyle = '#d8a24a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(10, -10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-12, 10, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -10);
    ctx.lineTo(14, -4);
    ctx.moveTo(6, -6);
    ctx.lineTo(10, 0);
    ctx.stroke();
  } else if (id === 'kettle') {
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.arc(0, 2, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-12, 2, 24, 8);
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.quadraticCurveTo(22, -4, 20, -12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -10, 8, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ellipse(ctx, -3, -16, 2, 4);
  }
  ctx.restore();
}

// ---- the two scenes ---------------------------------------------------------------

function drawRainOnWindow(ctx, x, y, w, h, t, seed) {
  const rnd = mulberry32(seed);
  ctx.strokeStyle = 'rgba(200,220,255,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 26; i += 1) {
    const rx = x + rnd() * w;
    const speed = 60 + rnd() * 80;
    const ry = y + ((rnd() * h + t * speed) % h);
    const len = 10 + rnd() * 14;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 2, ry + len);
    ctx.stroke();
  }
}

function drawShed(ctx, state) {
  const t = state.clock;
  const f = state.flags;
  // wall + floor
  const wall = ctx.createLinearGradient(0, 54, 0, 692);
  wall.addColorStop(0, '#1e3328');
  wall.addColorStop(1, '#2c4a34');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 54, 1280, 638);
  ctx.fillStyle = '#4a3a26';
  ctx.fillRect(0, 600, 1280, 92);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 12; i += 1) ctx.fillRect(0, 612 + i * 7, 1280, 2);
  // rug
  ctx.fillStyle = '#6a3a3a';
  ellipse(ctx, 640, 648, 300, 26);
  ctx.fillStyle = '#8a5a4a';
  ellipse(ctx, 640, 648, 240, 19);

  // hearth (left): stone arch + fire
  ctx.fillStyle = '#5a564e';
  ctx.fillRect(48, 150, 210, 400);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(48, 190 + i * 60, 210, 3);
  ctx.fillStyle = '#6a6058';
  ctx.fillRect(40, 140, 226, 14); // mantel shelf
  ctx.fillStyle = '#3a3630';
  ctx.beginPath();
  ctx.moveTo(78, 550);
  ctx.lineTo(78, 340);
  ctx.quadraticCurveTo(153, 260, 228, 340);
  ctx.lineTo(228, 550);
  ctx.closePath();
  ctx.fill();
  const flick = 0.75 + Math.sin(t * 7) * 0.1 + Math.sin(t * 13) * 0.06;
  const fire = ctx.createRadialGradient(153, 480, 8, 153, 480, 90);
  fire.addColorStop(0, `rgba(255,190,80,${0.85 * flick})`);
  fire.addColorStop(0.5, `rgba(230,110,40,${0.5 * flick})`);
  fire.addColorStop(1, 'rgba(230,110,40,0)');
  ctx.fillStyle = fire;
  ellipse(ctx, 153, 480, 90, 90);
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.moveTo(153, 520);
  ctx.quadraticCurveTo(133, 470 - Math.sin(t * 9) * 8, 153, 430);
  ctx.quadraticCurveTo(173, 470 + Math.sin(t * 8) * 8, 153, 520);
  ctx.fill();
  ctx.fillStyle = '#2a2118';
  ctx.fillRect(118, 512, 70, 10);
  // kettle on the hearth hook
  if (!f.kettleTaken) {
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(153, 330);
    ctx.lineTo(153, 356);
    ctx.stroke();
    drawItemIcon(ctx, 'kettle', 153, 380, 1.4);
  }

  // workbench + journal + drawer + watering can
  ctx.fillStyle = '#6a4a2a';
  ctx.fillRect(330, 470, 230, 130);
  ctx.fillStyle = '#7d5a34';
  ctx.fillRect(330, 470, 230, 16);
  ctx.fillStyle = '#5a3a20';
  ctx.fillRect(330, 560, 230, 8);
  // open journal on the bench
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(360, 470);
  ctx.quadraticCurveTo(400, 448, 440, 470);
  ctx.quadraticCurveTo(480, 448, 520, 470);
  ctx.lineTo(520, 486);
  ctx.quadraticCurveTo(480, 466, 440, 486);
  ctx.quadraticCurveTo(400, 466, 360, 486);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(372, 462 + i * 6);
    ctx.lineTo(428, 462 + i * 6);
    ctx.moveTo(452, 462 + i * 6);
    ctx.lineTo(508, 462 + i * 6);
    ctx.stroke();
  }
  // drawer front
  ctx.fillStyle = f.drawerOpen ? '#4a3018' : '#5a3a20';
  ctx.fillRect(470, 500, 90, 70);
  ctx.fillStyle = '#d8a24a';
  ellipse(ctx, 515, 535, 8, 5);
  // watering can hanging on the bench
  if (!f.canTaken) drawItemIcon(ctx, 'can', 360, 540, 1.6);

  // pantry shelf
  ctx.fillStyle = '#5a4028';
  ctx.fillRect(620, 210, 170, 390);
  ctx.fillStyle = '#6a4c30';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(628, 300 + i * 90, 154, 10);
  const jarColors = ['#b08a4a', '#7a9a5a', '#a05a5a', '#5a7a9a'];
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = jarColors[i];
    roundRect(ctx, 640 + i * 36, 252 + (i % 2) * 4, 26, 44, 5);
    ctx.fill();
  }
  if (!f.sugarTaken) {
    ctx.fillStyle = '#f2d38a';
    roundRect(ctx, 648, 340, 30, 46, 5);
    ctx.fill();
    const sg = ctx.createRadialGradient(663, 363, 2, 663, 363, 40);
    sg.addColorStop(0, 'rgba(242,211,138,0.5)');
    sg.addColorStop(1, 'rgba(242,211,138,0)');
    ctx.fillStyle = sg;
    ellipse(ctx, 663, 363, 40, 40);
  }
  // seed packets below
  ctx.fillStyle = '#c9b98a';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(640 + i * 46, 480, 38, 52);

  // window: moonlit garden + rain
  ctx.fillStyle = '#0e1e33';
  ctx.fillRect(830, 140, 230, 280);
  const moon = ctx.createRadialGradient(990, 190, 4, 990, 190, 60);
  moon.addColorStop(0, 'rgba(240,244,255,0.95)');
  moon.addColorStop(0.25, 'rgba(220,230,255,0.5)');
  moon.addColorStop(1, 'rgba(220,230,255,0)');
  ctx.fillStyle = moon;
  ellipse(ctx, 990, 190, 60, 60);
  ctx.fillStyle = '#f2f6ff';
  ellipse(ctx, 990, 190, 22, 22);
  ctx.fillStyle = '#1e3a2a';
  ctx.beginPath();
  ctx.moveTo(830, 420);
  ctx.quadraticCurveTo(900, 340, 945, 420);
  ctx.quadraticCurveTo(1000, 350, 1060, 420);
  ctx.closePath();
  ctx.fill();
  drawRainOnWindow(ctx, 830, 140, 230, 280, t, 7);
  ctx.strokeStyle = '#4a3a26';
  ctx.lineWidth = 6;
  ctx.strokeRect(830, 140, 230, 280);
  ctx.beginPath();
  ctx.moveTo(945, 140);
  ctx.lineTo(945, 420);
  ctx.moveTo(830, 280);
  ctx.lineTo(1060, 280);
  ctx.stroke();

  // Sorrel by the window
  drawSorrel(ctx, 945, 640, t);

  // Pip asleep on the key, on a cushion by the hearth
  if (!f.pipFed) {
    ctx.fillStyle = '#7a5a7a';
    ellipse(ctx, 315, 585, 62, 16);
    drawPip(ctx, 315, 568, t, 1);
  } else {
    drawPip(ctx, 880, 220 + Math.sin(t * 2) * 6, t, 1);
  }
  // the brass key, revealed once Pip leaves
  if (f.pipFed && !f.keyTaken) {
    const kg = ctx.createRadialGradient(315, 578, 2, 315, 578, 30);
    kg.addColorStop(0, 'rgba(255,220,120,0.7)');
    kg.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = kg;
    ellipse(ctx, 315, 578, 30, 30);
    drawItemIcon(ctx, 'key', 315, 578, 1.5);
  }

  // door to the glasshouse
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(1120, 200, 130, 440);
  ctx.fillStyle = '#5a3c20';
  ctx.fillRect(1132, 212, 106, 416);
  ctx.fillStyle = '#2a1e10';
  ctx.beginPath();
  ctx.arc(1185, 300, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9ab8d8';
  ctx.beginPath();
  ctx.arc(1185, 300, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8a24a';
  ellipse(ctx, 1232, 430, 7, 7);

  // hanging herbs
  ctx.strokeStyle = '#7a9a5a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const hx = 600 + i * 30;
    ctx.beginPath();
    ctx.moveTo(hx, 120);
    ctx.lineTo(hx, 160);
    ctx.stroke();
    ctx.fillStyle = '#5a7a4a';
    ellipse(ctx, hx, 168, 8, 14);
  }
}

function drawGlasshouse(ctx, state) {
  const t = state.clock;
  const f = state.flags;
  // night sky through glass
  const sky = ctx.createLinearGradient(0, 54, 0, 692);
  sky.addColorStop(0, '#0c1a33');
  sky.addColorStop(0.6, '#16283f');
  sky.addColorStop(1, '#1e3328');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 54, 1280, 638);
  // stars
  const rnd = mulberry32(21);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 60; i += 1) {
    const sx = rnd() * 1280;
    const sy = 60 + rnd() * 300;
    ctx.globalAlpha = 0.3 + rnd() * 0.6;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  const moon = ctx.createRadialGradient(930, 130, 6, 930, 130, 90);
  moon.addColorStop(0, 'rgba(244,248,255,0.95)');
  moon.addColorStop(0.3, 'rgba(220,232,255,0.4)');
  moon.addColorStop(1, 'rgba(220,232,255,0)');
  ctx.fillStyle = moon;
  ellipse(ctx, 930, 130, 90, 90);
  ctx.fillStyle = '#f2f6ff';
  ellipse(ctx, 930, 130, 30, 30);
  // glass frame arches
  ctx.strokeStyle = 'rgba(180,200,210,0.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i <= 4; i += 1) {
    const x = 160 + i * 240;
    ctx.beginPath();
    ctx.moveTo(x, 692);
    ctx.quadraticCurveTo(x, 120, 640, 90);
    ctx.quadraticCurveTo(1280 - x, 120, 1280 - x, 692);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 200);
  ctx.lineTo(1280, 200);
  ctx.moveTo(0, 380);
  ctx.lineTo(1280, 380);
  ctx.stroke();

  // floor
  ctx.fillStyle = '#3a2f22';
  ctx.fillRect(0, 600, 1280, 92);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let i = 0; i < 12; i += 1) ctx.fillRect(0, 612 + i * 7, 1280, 2);

  // moonbeams once the roof is open
  if (f.roofOpen) {
    ctx.save();
    ctx.globalAlpha = 0.16 + Math.sin(t * 0.8) * 0.03;
    ctx.fillStyle = '#dfeaff';
    ctx.beginPath();
    ctx.moveTo(760, 90);
    ctx.lineTo(900, 90);
    ctx.lineTo(1080, 692);
    ctx.lineTo(860, 692);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(920, 90);
    ctx.lineTo(1010, 90);
    ctx.lineTo(1200, 692);
    ctx.lineTo(1080, 692);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // open roof panels: folded back, glass catching the moonlight
    ctx.fillStyle = 'rgba(150,180,210,0.35)';
    ctx.beginPath();
    ctx.moveTo(640, 92);
    ctx.lineTo(770, 58);
    ctx.lineTo(920, 72);
    ctx.lineTo(770, 112);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(150,180,210,0.25)';
    ctx.beginPath();
    ctx.moveTo(640, 92);
    ctx.lineTo(510, 58);
    ctx.lineTo(360, 72);
    ctx.lineTo(510, 112);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // rain barrel (left)
  ctx.fillStyle = '#6a4a2a';
  ctx.beginPath();
  ctx.moveTo(110, 420);
  ctx.lineTo(260, 420);
  ctx.lineTo(270, 640);
  ctx.lineTo(100, 640);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(100, 470, 170, 10);
  ctx.fillRect(100, 560, 170, 10);
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(248, 500, 26, 14);
  if (!f.tapFixed) {
    ctx.fillStyle = '#a05a3a';
    ellipse(ctx, 262, 522, 5, 5);
  }

  // brass orrery (centre-left)
  ctx.fillStyle = '#3a2f22';
  ctx.fillRect(495, 520, 14, 80);
  ctx.fillStyle = '#2a2118';
  ellipse(ctx, 502, 606, 46, 10);
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = 4;
  const spin = f.roofOpen ? t * 0.6 : 0;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(502, 420, 60 + i * 18, 22 + i * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8c25a';
  ellipse(ctx, 502, 420, 14, 14);
  const px = 502 + Math.cos(spin) * 60;
  const py = 420 + Math.sin(spin) * 22;
  ctx.fillStyle = '#7ab8d8';
  ellipse(ctx, px, py, 7, 7);
  const px2 = 502 + Math.cos(spin + 2.1) * 78;
  const py2 = 420 + Math.sin(spin + 2.1) * 29;
  ctx.fillStyle = '#d88a7a';
  ellipse(ctx, px2, py2, 5, 5);
  // crank handle
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(560, 480);
  ctx.lineTo(596, 480 + Math.sin(spin * 2) * 14);
  ctx.stroke();
  ctx.fillStyle = '#c9a24a';
  ellipse(ctx, 600, 480 + Math.sin(spin * 2) * 14, 7, 7);

  // soil bed under the bud
  ctx.fillStyle = f.soilWarmed ? '#4a3220' : f.soilWatered ? '#3a2a1a' : '#5a4630';
  ctx.beginPath();
  ctx.moveTo(420, 660);
  ctx.quadraticCurveTo(650, 560, 880, 660);
  ctx.closePath();
  ctx.fill();
  if (f.soilWarmed) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 5; i += 1) {
      const wx = 480 + i * 80;
      const wy = 610 - Math.sin(t * 1.2 + i) * 4;
      ellipse(ctx, wx, wy, 3, 8);
    }
  }
  if (f.soilWatered) {
    ctx.fillStyle = '#2a4a2a';
    for (let i = 0; i < 6; i += 1) {
      const gx = 470 + i * 70;
      ctx.beginPath();
      ctx.moveTo(gx, 640);
      ctx.quadraticCurveTo(gx - 6, 600, gx, 580);
      ctx.quadraticCurveTo(gx + 6, 600, gx, 640);
      ctx.fill();
    }
  }

  // the Moonbloom bud (right centre)
  const bx = 930;
  const by = 560;
  ctx.strokeStyle = '#3d6a3a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo(bx - 20, 420, bx, 330);
  ctx.stroke();
  ctx.fillStyle = '#3d6a3a';
  ctx.beginPath();
  ctx.moveTo(bx, 470);
  ctx.quadraticCurveTo(bx - 70, 450, bx - 90, 400);
  ctx.quadraticCurveTo(bx - 30, 420, bx, 470);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx, 440);
  ctx.quadraticCurveTo(bx + 70, 420, bx + 90, 370);
  ctx.quadraticCurveTo(bx + 30, 390, bx, 440);
  ctx.fill();
  if (state.phase === 'won' || f.pollenDusted) {
    // open bloom: white-violet petals + glow
    const glow = ctx.createRadialGradient(bx, 300, 10, bx, 300, 190);
    glow.addColorStop(0, 'rgba(240,230,255,0.9)');
    glow.addColorStop(0.5, 'rgba(200,180,255,0.35)');
    glow.addColorStop(1, 'rgba(200,180,255,0)');
    ctx.fillStyle = glow;
    ellipse(ctx, bx, 300, 190, 190);
    ctx.fillStyle = '#f2eaff';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(bx, 300);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -58, 26, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#e8c25a';
    ellipse(ctx, bx, 300, 22, 22);
    ctx.fillStyle = '#fff8d8';
    ellipse(ctx, bx, 300, 12, 12);
  } else {
    // closed bud: pale, furled, faint shimmer when ready
    const ready = f.soilWarmed && f.roofOpen;
    if (ready) {
      const shimmer = ctx.createRadialGradient(bx, 280, 4, bx, 280, 80);
      shimmer.addColorStop(0, 'rgba(220,230,255,0.5)');
      shimmer.addColorStop(1, 'rgba(220,230,255,0)');
      ctx.fillStyle = shimmer;
      ellipse(ctx, bx, 280, 80, 80);
    }
    ctx.fillStyle = '#e8e4f2';
    ctx.beginPath();
    ctx.moveTo(bx, 330);
    ctx.quadraticCurveTo(bx - 52, 260, bx - 8, 190);
    ctx.quadraticCurveTo(bx, 170, bx + 8, 190);
    ctx.quadraticCurveTo(bx + 52, 260, bx, 330);
    ctx.fill();
    ctx.strokeStyle = '#b8a8d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, 330);
    ctx.quadraticCurveTo(bx - 20, 260, bx, 196);
    ctx.moveTo(bx, 330);
    ctx.quadraticCurveTo(bx + 20, 260, bx, 196);
    ctx.stroke();
  }

  // pollen motes drifting in the moonlight
  const prnd = mulberry32(99);
  ctx.fillStyle = 'rgba(255,244,200,0.85)';
  for (let i = 0; i < 24; i += 1) {
    const mx = 500 + prnd() * 700;
    const my = 120 + prnd() * 480;
    const drift = Math.sin(t * 0.7 + i * 1.7) * 12;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.9 + i));
    ctx.beginPath();
    ctx.arc(mx + drift, my + Math.sin(t * 0.5 + i * 2.3) * 8, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // back door to the shed
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(40, 560, 140, 130);
  ctx.fillStyle = '#5a3c20';
  ctx.fillRect(50, 570, 120, 120);
  ctx.fillStyle = '#d8a24a';
  ellipse(ctx, 160, 625, 6, 6);

  // Pip glowing near Wren
  if (f.pipFed) drawPip(ctx, state.player.x - 30, state.player.y - 60, t, 0.8);
}

// ---- HUD, inventory, dialogue -------------------------------------------------

function drawHUD(ctx, state) {
  ctx.fillStyle = 'rgba(10,20,16,0.85)';
  ctx.fillRect(0, 0, 1280, 54);
  // moon icon + dawn timer
  ctx.fillStyle = '#f2f6ff';
  ctx.beginPath();
  ctx.arc(36, 27, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c1a33';
  ctx.beginPath();
  ctx.arc(41, 24, 11, 0, Math.PI * 2);
  ctx.fill();
  const mm = Math.floor(state.timeLeft / 60);
  const ss = Math.floor(state.timeLeft % 60);
  const low = state.timeLeft < 60;
  text(ctx, `Dawn in ${mm}:${String(ss).padStart(2, '0')}`, 60, 35, 'bold 22px Georgia, serif', low ? '#ff9a7a' : '#f2ead8');
  text(ctx, SCENES[state.scene].name, 640, 35, '22px Georgia, serif', '#c9d8c9', 'center');
  text(ctx, state.flags.pipFed ? 'Pip follows you' : 'The Moonbloom waits', 1240, 35, '18px Georgia, serif', '#9fb8a8', 'right');
}

function drawInventory(ctx, state) {
  ctx.fillStyle = 'rgba(12,22,17,0.92)';
  ctx.fillRect(STRIP.x, STRIP.y, STRIP.w, STRIP.h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(STRIP.x, STRIP.y, STRIP.w, 2);
  state.inventory.forEach((item, i) => {
    const r = slotRect(i);
    const selected = state.selected === item.id;
    ctx.fillStyle = selected ? '#3a2f1a' : '#223028';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e8c25a' : '#5a6a5a';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    drawItemIcon(ctx, item.id, r.x + r.w / 2, r.y + r.h / 2 - 4, 1.5);
    text(ctx, ITEMS[item.id].name, r.x + r.w / 2, r.y + r.h - 8, '11px Georgia, serif', '#d8d0b8', 'center');
  });
  const hint = state.selected
    ? `${ITEMS[state.selected].name} — click something to use it`
    : 'Click an object, then click where to use it';
  text(ctx, hint, 1240, STRIP.y + 96, '15px Georgia, serif', '#8aa08a', 'right');
}

function drawDialogue(ctx, state) {
  const d = state.dialogue;
  if (!d) return;
  const r = DIALOGUE_RECT;
  ctx.fillStyle = 'rgba(8,16,12,0.92)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 2;
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.stroke();
  text(ctx, d.speaker, r.x + 28, r.y + 27, 'bold 18px Georgia, serif', speakerColor(d.speaker));
  const done = d.shown >= d.lines[d.index].length;
  text(ctx, done ? 'click to continue ▼' : '…', r.x + r.w - 28, r.y + 27, '15px Georgia, serif', '#8aa08a', 'right');
  ctx.font = '18px Georgia, serif';
  const lines = wrapText(ctx, dialogueLine(state) || '', r.w - 56);
  lines.forEach((line, i) => {
    text(ctx, line, r.x + 28, r.y + 54 + i * 25, '18px Georgia, serif', '#f2ead8');
  });
}

function drawHotspotHints(ctx, state) {
  // Gentle sparkles on the main interactables, so the scene reads as usable.
  const t = state.clock;
  const sparkle = (x, y, i) => {
    const a = 0.45 + 0.35 * Math.sin(t * 2.4 + i * 1.3);
    ctx.fillStyle = `rgba(255,230,150,${a})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2.5, -7, 5, 14);
    ctx.fillRect(-7, -2.5, 14, 5);
    ctx.restore();
  };
  const spots = state.scene === 'shed'
    ? [[440, 420, 0], [700, 300, 1], [153, 300, 2], [1185, 300, 3], [945, 400, 4]]
    : [[185, 460, 0], [650, 600, 1], [502, 380, 2], [930, 220, 3]];
  spots.forEach(([x, y, i]) => sparkle(x, y, i));
  // Hovered hotspot: outline + label tag near the cursor.
  if (state.hover && state.hover.hotspot) {
    const [hx, hy, hw, hh] = state.hover.hotspot.rect;
    ctx.strokeStyle = 'rgba(255,230,150,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    roundRect(ctx, hx, hy, hw, hh, 10);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = `${state.hover.hotspot.verb} — ${state.hover.hotspot.label}`;
    ctx.font = '16px Georgia, serif';
    const tw = ctx.measureText(label).width + 20;
    const lx = Math.min(Math.max(state.hover.x + 14, 8), 1280 - tw - 8);
    const ly = Math.max(state.hover.y - 34, 60);
    ctx.fillStyle = 'rgba(8,16,12,0.92)';
    roundRect(ctx, lx, ly, tw, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#8a7a52';
    ctx.lineWidth = 1;
    roundRect(ctx, lx, ly, tw, 28, 6);
    ctx.stroke();
    text(ctx, label, lx + 10, ly + 20, '16px Georgia, serif', '#f2e8c9');
  }
}

// ---- title + endings ------------------------------------------------------------

function drawTitle(ctx, state) {
  // Paint the glasshouse at night behind the title card.
  const ghost = { ...state, phase: 'play', scene: 'glasshouse', clock: state.clock };
  drawGlasshouse(ctx, ghost);
  ctx.fillStyle = 'rgba(6,12,10,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  text(ctx, 'Moonbloom', 640, 300, 'bold 64px Georgia, serif', '#f2eaff', 'center');
  text(ctx, 'A Midnight Greenhouse Tale', 640, 352, 'italic 28px Georgia, serif', '#c9b8e8', 'center');
  text(ctx, TITLE_LINES[1], 640, 420, '21px Georgia, serif', '#e8e0c9', 'center');
  text(ctx, TITLE_LINES[2], 640, 452, '21px Georgia, serif', '#e8e0c9', 'center');
  const pulse = 0.6 + 0.4 * Math.sin(state.clock * 3);
  text(ctx, 'Click to begin', 640, 540, `bold 26px Georgia, serif`, `rgba(232,194,90,${pulse})`, 'center');
  text(ctx, 'Click to walk · click an object, then click where to use it · Space advances dialogue', 640, 590, '17px Georgia, serif', '#9fb8a8', 'center');
}

function drawEnding(ctx, state) {
  const won = state.phase === 'won';
  // dawn sky
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  if (won) {
    sky.addColorStop(0, '#2a3a6a');
    sky.addColorStop(0.5, '#c98a6a');
    sky.addColorStop(1, '#f2c98a');
  } else {
    sky.addColorStop(0, '#0c1420');
    sky.addColorStop(1, '#1e2a22');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 800);
  if (won) {
    // sun rising + open bloom silhouette
    const sun = ctx.createRadialGradient(640, 640, 10, 640, 640, 260);
    sun.addColorStop(0, 'rgba(255,230,160,0.95)');
    sun.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = sun;
    ellipse(ctx, 640, 640, 260, 260);
    ctx.fillStyle = '#fff2c9';
    ellipse(ctx, 640, 640, 64, 64);
    // rays
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + state.clock * 0.05;
      ctx.save();
      ctx.translate(640, 640);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(420, -26);
      ctx.lineTo(420, 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // the bloom, open and glowing
    const bloomState = { ...state, flags: { ...state.flags, pollenDusted: true, roofOpen: true, soilWarmed: true } };
    ctx.save();
    ctx.translate(0, 60);
    drawGlasshouseBloomOnly(ctx, bloomState);
    ctx.restore();
    text(ctx, 'The Moonbloom opens', 640, 180, 'bold 46px Georgia, serif', '#fff8e0', 'center');
    text(ctx, 'Moonlight, moth-pollen, warm water — and dawn, just in time.', 640, 224, '21px Georgia, serif', '#f2e8c9', 'center');
    const e = state.ending;
    text(ctx, `Rank ${e.rank}`, 640, 330, 'bold 84px Georgia, serif', '#e8c25a', 'center');
    text(ctx, `${Math.floor(e.timeLeft / 60)}:${String(Math.floor(e.timeLeft % 60)).padStart(2, '0')} to spare · ${e.mistakes} wrong ${e.mistakes === 1 ? 'try' : 'tries'}`, 640, 380, '20px Georgia, serif', '#f2e8c9', 'center');
    text(ctx, 'Pip glows on your shoulder. Sorrel is already writing it down.', 640, 420, '19px Georgia, serif', '#d8cdb2', 'center');
  } else {
    text(ctx, 'Dawn came', 640, 300, 'bold 52px Georgia, serif', '#c9d8e8', 'center');
    text(ctx, 'The Moonbloom folded its petals and slept — for another year.', 640, 360, '22px Georgia, serif', '#9fb8a8', 'center');
    text(ctx, 'But the night is young, and Sorrel keeps the kettle on.', 640, 398, '20px Georgia, serif', '#8aa08a', 'center');
  }
  const pulse = 0.6 + 0.4 * Math.sin(state.clock * 3);
  ctx.fillStyle = 'rgba(8,16,12,0.75)';
  roundRect(ctx, 520, 748, 240, 40, 20);
  ctx.fill();
  text(ctx, 'Click to try again', 640, 775, `bold 22px Georgia, serif`, `rgba(232,194,90,${pulse})`, 'center');
}

// The open bloom alone, reused on the ending screen.
function drawGlasshouseBloomOnly(ctx, state) {
  const bx = 640;
  const glow = ctx.createRadialGradient(bx, 520, 10, bx, 520, 200);
  glow.addColorStop(0, 'rgba(240,230,255,0.9)');
  glow.addColorStop(0.5, 'rgba(200,180,255,0.35)');
  glow.addColorStop(1, 'rgba(200,180,255,0)');
  ctx.fillStyle = glow;
  ellipse(ctx, bx, 520, 200, 200);
  ctx.strokeStyle = '#3d6a3a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(bx, 700);
  ctx.quadraticCurveTo(bx - 16, 620, bx, 570);
  ctx.stroke();
  ctx.fillStyle = '#f2eaff';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(bx, 520);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -58, 26, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e8c25a';
  ellipse(ctx, bx, 520, 22, 22);
}

// ---- main entry ------------------------------------------------------------------

export function paint(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.phase === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    drawEnding(ctx, state);
    return;
  }
  if (state.scene === 'shed') drawShed(ctx, state);
  else drawGlasshouse(ctx, state);
  drawWren(ctx, state);
  drawHotspotHints(ctx, state);
  drawHUD(ctx, state);
  drawDialogue(ctx, state);
  drawInventory(ctx, state);
}
