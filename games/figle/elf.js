// Elf z warsztatu. Wszystkie wyglądają tak samo; dopiero zdemaskowany dostaje czapkę w kolorze gracza.
const TAU = Math.PI * 2;
export const INK = '#2a1a33';
export const GREEN = '#4c9f4a';
const DARK = '#2f7238';
const CREAM = '#fff1d6';
const SKIN = '#ffd3ae';
const HAIR = '#b5542a';

function blob(g, fill, width = 5) {
  g.strokeStyle = INK;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}

const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };

/**
 * Elf stojący stopami w (0, 0), patrzy w prawo. Wzrost z czapką to ok. 104 jednostki.
 * stride: faza kroku, go: 0 stoi, 1 idzie, back: tyłem, pull: 0-1 jak głęboko naciągnięta czapka,
 * pose: walk, cheer, laugh, grope, shrug, mood: -1 smutny, 1 roześmiany, sway: wychylenie czapki
 */
export function drawElf(g, { stride = 0, go = 0, back = false, cap = GREEN, pull = 0, sway = 0, blink = 0, mood = 0, pose = 'walk', time = 0, breath = 0 } = {}) {
  const swing = Math.sin(stride) * go;
  const rise = Math.abs(Math.cos(stride)) * 3.4 * go;
  g.save();
  g.lineCap = 'round';
  // Nogi w pasiastych rajstopach i buty z zawiniętym noskiem
  for (const side of [-1, 1]) {
    const x = side * 7.5 + swing * side * 8;
    const lift = Math.max(0, Math.cos(stride) * side) * 6 * go;
    g.beginPath(); g.moveTo(side * 7, -24); g.lineTo(x, -7 - lift);
    g.strokeStyle = INK; g.lineWidth = 13; g.stroke();
    g.strokeStyle = CREAM; g.lineWidth = 8.5; g.stroke();
    g.setLineDash([3.4, 4]); g.lineCap = 'butt'; g.strokeStyle = '#d4576a'; g.stroke(); g.setLineDash([]); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - 7, -lift); g.quadraticCurveTo(x - 9, -11 - lift, x + 1, -10 - lift);
    g.quadraticCurveTo(x + 13, -9 - lift, x + 15, -13 - lift); g.quadraticCurveTo(x + 19, -3 - lift, x + 9, -lift);
    g.closePath();
    blob(g, '#8a4b2c', 4.5);
    circle(g, x + 15.5, -13.5 - lift, 2.8); blob(g, '#ffd257', 3);
  }
  g.translate(0, -rise - breath);
  if (back) arms(g, pose, swing, time, 0);
  // Kaftan z ząbkowanym dołem
  g.beginPath();
  g.moveTo(-11, -50); g.quadraticCurveTo(-18, -34, -21, -20);
  for (let k = 0; k < 6; k++) g.lineTo(-21 + (k + 0.5) * 7, k % 2 ? -21 : -13);
  g.lineTo(21, -20); g.quadraticCurveTo(18, -34, 11, -50);
  g.closePath();
  blob(g, GREEN);
  g.fillStyle = DARK;
  g.beginPath(); g.moveTo(-11, -50); g.quadraticCurveTo(-18, -34, -21, -20); g.lineTo(-15, -16); g.quadraticCurveTo(-11, -34, -5, -50); g.fill();
  g.fillStyle = INK;
  g.beginPath(); g.moveTo(-17.5, -34); g.quadraticCurveTo(0, -29, 17.5, -34); g.lineTo(18.6, -28); g.quadraticCurveTo(0, -23, -18.6, -28); g.fill();
  if (!back) { g.fillStyle = '#ffd257'; g.fillRect(1, -33, 9, 8); g.fillStyle = INK; g.fillRect(3.6, -30.6, 3.8, 3.2); }
  if (!back) arms(g, pose, swing, time, 1);

  // Głowa
  g.translate(back ? 0 : 1.5, 0);
  for (const side of [-1, 1]) {
    g.beginPath(); g.moveTo(side * 15, -66); g.quadraticCurveTo(side * 27, -74, side * 33, -71); g.quadraticCurveTo(side * 27, -60, side * 15, -57); g.closePath();
    blob(g, SKIN, 4.5);
    g.fillStyle = '#f0a283';
    g.beginPath(); g.moveTo(side * 18, -65); g.quadraticCurveTo(side * 25, -70, side * 29, -69.6); g.quadraticCurveTo(side * 24, -62, side * 18, -61); g.fill();
  }
  g.beginPath(); g.ellipse(0, -63, 20, 18.5, 0, 0, TAU);
  blob(g, back ? HAIR : SKIN);
  if (back) {
    g.strokeStyle = '#8d3c1e'; g.lineWidth = 2;
    for (const x of [-9, 0, 9]) { g.beginPath(); g.moveTo(x, -70); g.quadraticCurveTo(x * 1.2, -58, x * 0.9, -48); g.stroke(); }
  } else face(g, pull, blink, mood);
  hat(g, cap, pull, sway, back);
  g.restore();
}

function face(g, pull, blink, mood) {
  // Grzywka
  g.fillStyle = HAIR;
  g.beginPath(); g.moveTo(-19, -66); g.quadraticCurveTo(-18, -78, 0, -80); g.quadraticCurveTo(17, -79, 19, -67); g.quadraticCurveTo(12, -74, 6, -71); g.quadraticCurveTo(-2, -75, -8, -70); g.quadraticCurveTo(-14, -71, -19, -62); g.fill();
  g.fillStyle = 'rgba(240,110,100,.5)';
  for (const x of [-10, 15]) { g.beginPath(); g.ellipse(x, -55.5, 4.6, 3.2, 0, 0, TAU); g.fill(); }
  if (pull < 0.6) {
    for (const x of [-4.5, 10]) {
      if (blink > 0.5 || mood > 0.8) {
        g.strokeStyle = INK; g.lineWidth = 2.6;
        g.beginPath(); g.arc(x, mood > 0.8 ? -58 : -61, 4, Math.PI * (mood > 0.8 ? 1.12 : 0.12), Math.PI * (mood > 0.8 ? 1.88 : 0.88)); g.stroke();
      } else {
        g.fillStyle = INK; g.beginPath(); g.ellipse(x, -60.5, 3.3, 4.8, 0, 0, TAU); g.fill();
        g.fillStyle = '#fff'; circle(g, x + 1.2, -62.4, 1.4); g.fill();
      }
    }
  }
  circle(g, 5, -54.5, 3.4); g.fillStyle = '#f39a7f'; g.fill();
  g.strokeStyle = INK; g.lineWidth = 2.4;
  g.beginPath();
  if (mood > 0.8) { g.fillStyle = '#7c2436'; g.moveTo(-3, -52); g.quadraticCurveTo(4, -41, 11, -52); g.closePath(); g.fill(); g.stroke(); }
  else if (mood < -0.3) { g.ellipse(4, -48.5, 3.4, 3.8, 0, 0, TAU); g.fillStyle = '#7c2436'; g.fill(); g.stroke(); }
  else { g.arc(4, -54, 5.5, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
}

/** Czapka: naciągnięta zjeżdża na oczy razem z obszyciem. */
function hat(g, cap, pull, sway, back) {
  const own = cap !== GREEN;
  g.save();
  g.translate(0, pull * 19 - 4.5);
  g.scale(1 + pull * 0.1, 1 - pull * 0.04);
  const tip = [-20 - sway * 9, -103 + Math.abs(sway) * 4];
  g.beginPath();
  g.moveTo(-20, -73);
  g.bezierCurveTo(-18, -92, -10, -104, -1, -108);
  g.bezierCurveTo(-8 - sway * 3, -112, -17 - sway * 6, -110, ...tip);
  g.bezierCurveTo(-8 - sway * 4, -104, 4, -101, 9, -96);
  g.bezierCurveTo(16, -90, 19, -82, 20, -73);
  g.closePath();
  blob(g, cap);
  g.fillStyle = 'rgba(30,14,50,.22)';
  g.beginPath(); g.moveTo(-20, -74); g.bezierCurveTo(-18, -92, -10, -104, -1, -107); g.bezierCurveTo(-8, -98, -10, -88, -9, -74); g.fill();
  g.beginPath(); g.moveTo(-21.5, -77); g.quadraticCurveTo(0, back ? -73 : -70, 21.5, -77); g.quadraticCurveTo(24, -71, 21, -67.5); g.quadraticCurveTo(0, back ? -63 : -60.5, -21, -67.5); g.quadraticCurveTo(-24, -71, -21.5, -77); g.closePath();
  blob(g, own ? '#ffffff' : CREAM, 4.5);
  circle(g, tip[0] - 2, tip[1] + 3, 5.4); blob(g, '#ffd257', 4);
  g.restore();
}

function arms(g, pose, swing, time, front) {
  const at = {
    walk: [[-20 - swing * 5, -27 + Math.abs(swing) * 2], [20 - swing * 5, -27 + Math.abs(swing) * 2]],
    cheer: [[-25, -70 + Math.sin(time * 11) * 4], [25, -70 + Math.cos(time * 11) * 4]],
    laugh: [[-9, -30 + Math.sin(time * 16) * 1.5], [10, -31 + Math.sin(time * 16) * 1.5]],
    grope: [[25 + Math.sin(time * 5) * 4, -46 + Math.cos(time * 5) * 5], [31 + Math.cos(time * 4.3) * 4, -38 + Math.sin(time * 4.3) * 6]],
    shrug: [[-26, -42], [26, -42]],
  }[pose];
  at.forEach(([x, y], i) => {
    const s = i ? 1 : -1;
    g.beginPath(); g.moveTo(s * 11, -45); g.quadraticCurveTo(s * 21, (y - 45) / 2 + 2, x, y);
    g.strokeStyle = INK; g.lineWidth = 12.5; g.stroke();
    g.strokeStyle = i === front ? GREEN : DARK; g.lineWidth = 8; g.stroke();
    circle(g, x, y, 5.4); blob(g, CREAM, 4);
  });
}
