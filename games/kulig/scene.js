// Świt w górach widziany z góry: droga, chaty, las i pochodnie. Malowane raz na trasę i rozmiar okna.
import { rounded, seeded } from '/core/fx.js';
import { HALF, WALL, pointAt } from './track.js';

const TAU = Math.PI * 2;
const SHADOW = 'rgba(112,118,196,.3)';

/** Ile miejsca jest od punktu do osi drogi. */
function clearance(track, x, y) {
  let best = Infinity;
  for (let i = 0; i < track.n; i += 3) best = Math.min(best, (track.x[i] - x) ** 2 + (track.y[i] - y) ** 2);
  return Math.sqrt(best);
}

/** Rozstawia chaty tam, gdzie jest najwięcej miejsca, a resztę wypełnia lasem. */
export function plan(track, cam) {
  const rand = seeded(track.n * 31 + 7);
  const inside = [];
  for (let x = 150; x <= 1210; x += 20) for (let y = 190; y <= 690; y += 20) inside.push({ x, y, room: Math.min(clearance(track, x, y), clearance(track, x, y - 62) + 6) });
  inside.sort((a, b) => b.room - a.room);
  const houses = [];
  for (const c of inside) {
    if (c.room < WALL + 52 || houses.length === 4) break;
    if (houses.every((h) => Math.hypot(h.x - c.x, (h.y - c.y) * 1.3) > 165)) houses.push({ ...c, kind: 'house', look: houses.length });
  }
  const things = [...houses];
  const free = (x, y, r) => things.every((t) => Math.hypot(t.x - x, (t.y - y) * 1.5) > (t.kind === 'house' ? 92 : t.size * 26) + r);
  const men = inside.filter((c) => c.room > WALL + 26 && free(c.x, c.y, 24));
  if (men.length) things.push({ ...men[(rand() * men.length * 0.4) | 0], kind: 'snowman', size: 1 });
  for (let k = 0; k < 2600; k++) {
    const x = cam.left - 30 + rand() * (cam.right - cam.left + 60);
    const y = cam.top + rand() * (cam.bottom - cam.top + 130);
    const size = 0.7 + rand() * 0.6;
    const out = x < 40 || x > 1320 || y < 90 || y > 790;
    if (!out && rand() < 0.55) continue; // w środku las jest rzadszy
    if (!free(x, y, size * (out ? 8 : 17))) continue;
    if (clearance(track, x, y) < WALL + 22 * size || clearance(track, x, y - 92 * size) < WALL + 14 || clearance(track, x, y - 46 * size) < WALL + 20 * size) continue;
    things.push({ x, y, size, kind: 'tree', tone: rand() });
  }
  const torches = [];
  for (let i = 14; i < track.n - 8; i += 24) {
    const side = (i / 24) % 2 < 1 ? 1 : -1;
    for (const d of [side, -side]) {
      const p = pointAt(track, i, d * (WALL + 9));
      if (clearance(track, p.x, p.y) > WALL + 4 && things.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > 20)) { torches.push(p); break; }
    }
  }
  return { things: things.sort((a, b) => a.y - b.y), torches, houses };
}

function road(g, track, from = 0, to = track.n, side = 0, wave = 0) {
  g.beginPath();
  for (let i = from; i <= to; i++) {
    const p = pointAt(track, i, side + Math.sin(i * 0.11 + side) * wave);
    g.lineTo(p.x, p.y);
  }
}

export function paintScene(g, cam, track, { things, torches }) {
  const { left, right, top, bottom } = cam;
  const rand = seeded(track.n);
  const base = g.createLinearGradient(left, top, right, bottom);
  base.addColorStop(0, cam.film ? '#d9d8ee' : '#fff0e2');
  base.addColorStop(0.45, cam.film ? '#cbcfea' : '#f7e3ee');
  base.addColorStop(1, cam.film ? '#b9c2e8' : '#cfd4f4');
  g.fillStyle = base;
  g.fillRect(left, top, right - left, bottom - top);
  // Fałdy śniegu: jasny grzbiet i fioletowy cień pod nim
  for (let i = 0; i < 46; i++) {
    const [x, y, w] = [left + rand() * (right - left), top + rand() * (bottom - top), 70 + rand() * 130];
    g.fillStyle = 'rgba(150,152,214,.15)';
    g.beginPath(); g.ellipse(x + 6, y + 9, w, w * 0.26, -0.12, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,250,244,.55)';
    g.beginPath(); g.ellipse(x, y, w, w * 0.22, -0.12, 0, TAU); g.fill();
  }

  // Droga między zaspami
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const layers = [
    [WALL * 2 + 14, 'rgba(120,124,198,.34)', 7, 10], [WALL * 2 + 12, '#fffaf4', 0, 0], [WALL * 2 - 8, cam.film ? '#ccd0ee' : '#e6def2', 0, 0],
    [HALF * 2 + 16, cam.film ? '#6f77bd' : '#b4b6e2', -3, -4], [HALF * 2 + 6, cam.film ? '#99a2d6' : '#d9dbf3', 0, 0], [HALF * 2 - 24, cam.film ? '#a6afde' : '#e4e4f8', 0, 0],
  ];
  for (const [width, color, dx, dy] of layers) {
    g.save();
    g.translate(dx, dy);
    g.strokeStyle = color;
    g.lineWidth = width;
    road(g, track);
    g.closePath();
    g.stroke();
    g.restore();
  }
  // Grudki na skraju zasp
  for (let i = 0; i < track.n; i += 2) {
    for (const d of [-1, 1]) {
      const p = pointAt(track, i, d * (HALF + 7 + rand() * 9));
      const r = 3 + rand() * 6;
      if (clearance(track, p.x, p.y) < HALF + 3) continue;
      g.fillStyle = 'rgba(128,132,204,.38)';
      g.beginPath(); g.arc(p.x + 2, p.y + 3, r, 0, TAU); g.fill();
      g.fillStyle = '#fffaf6';
      g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
    }
  }
  // Koleiny
  g.lineWidth = 3;
  for (const [side, wave, color] of [[-31, 5, .3], [-22, 6, .22], [-8, 7, .34], [2, 7, .26], [14, 6, .32], [25, 5, .24], [34, 3, .3]]) {
    g.strokeStyle = cam.film ? `rgba(98,106,182,${color + 0.08})` : `rgba(150,155,214,${color})`;
    road(g, track, 0, track.n, side, wave);
    g.stroke();
  }
  for (const [a, b] of track.ice) paintIce(g, track, a, b, rand);
  paintStart(g, track);

  for (const t of torches) paintTorch(g, t);
  for (const t of things) {
    if (t.kind === 'tree') paintTree(g, t);
    else if (t.kind === 'house') paintHouse(g, t);
    else paintSnowman(g, t);
  }
  if (cam.film) return;
  const sun = g.createRadialGradient(left, top, 0, left, top, (right - left) * 0.8);
  sun.addColorStop(0, 'rgba(255,190,120,.42)');
  sun.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = sun;
  g.fillRect(left, top, right - left, bottom - top);
}

function paintIce(g, track, a, b, rand) {
  g.save();
  g.lineCap = 'butt';
  for (const [w, color] of [[HALF * 2 + 4, '#4f9fd4'], [HALF * 2 - 4, '#7ccdf0'], [HALF * 1.1, 'rgba(178,236,255,.6)'], [HALF * 0.5, 'rgba(231,250,255,.5)']]) {
    g.strokeStyle = color;
    g.lineWidth = w;
    road(g, track, a, b);
    g.stroke();
  }
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.95)';
  for (let i = a + 1; i < b - 3; i += 2) {
    const side = (rand() - 0.5) * 78;
    g.lineWidth = 1.5 + rand() * 2.5;
    const [p, q] = [pointAt(track, i, side), pointAt(track, i + 1.5 + rand() * 2, side + 5)];
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  }
  g.restore();
}

function paintStart(g, track) {
  const p = pointAt(track, 0);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(Math.atan2(track.dy[0], track.dx[0]));
  const cell = (HALF * 2) / 10;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = (i + j) % 2 ? '#fffdf8' : '#c2324a';
    g.fillRect((j - 1) * cell, -HALF + i * cell, cell, cell);
  }
  g.restore();
}

function paintTorch(g, { x, y }) {
  g.fillStyle = SHADOW;
  g.beginPath(); g.ellipse(x + 12, y + 6, 15, 3, 0.45, 0, TAU); g.fill();
  g.strokeStyle = '#5b3622';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 22); g.stroke();
  g.fillStyle = '#8a5633';
  rounded(g, x - 5, y - 27, 10, 9, 3);
  g.fill();
  g.fillStyle = '#fffaf4';
  g.beginPath(); g.ellipse(x, y + 1, 9, 4, 0, 0, TAU); g.fill();
}

function paintTree(g, { x, y, size, tone }) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.fillStyle = SHADOW;
  g.beginPath(); g.moveTo(-14, -2); g.lineTo(88, 50); g.lineTo(18, 8); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(6, 1, 27, 8, 0.1, 0, TAU); g.fill();
  g.fillStyle = '#5b3a2c';
  g.fillRect(-4, -12, 8, 13);
  const dark = tone > 0.5 ? '#1f5a5c' : '#276352';
  const light = tone > 0.5 ? '#4b8f86' : '#5a9a78';
  g.lineJoin = 'round';
  [[27, -8, -46], [22, -30, -66], [16, -52, -90]].forEach(([w, y0, y1], i) => {
    const green = g.createLinearGradient(-w, 0, w, 0);
    green.addColorStop(0, light);
    green.addColorStop(0.65, dark);
    g.fillStyle = green;
    g.beginPath();
    g.moveTo(0, y1);
    g.quadraticCurveTo(w * 0.5, y0 - 12, w, y0);
    g.quadraticCurveTo(w * 0.5, y0 + 6, 0, y0 + 5);
    g.quadraticCurveTo(-w * 0.5, y0 + 6, -w, y0);
    g.quadraticCurveTo(-w * 0.5, y0 - 12, 0, y1);
    g.fill();
    // Czapa śniegu, z lewej ogrzana słońcem
    g.fillStyle = i === 2 ? '#fff6ea' : '#fbeef0';
    g.beginPath();
    g.moveTo(0, y1 - 1);
    g.quadraticCurveTo(w * 0.42, y0 - 15, w * 0.8, y0 - 5);
    g.quadraticCurveTo(w * 0.4, y0 - 11, w * 0.2, y0 - 5);
    g.quadraticCurveTo(-w * 0.1, y0 - 13, -w * 0.34, y0 - 4);
    g.quadraticCurveTo(-w * 0.6, y0 - 9, -w * 0.9, y0 - 2);
    g.quadraticCurveTo(-w * 0.46, y0 - 14, 0, y1 - 1);
    g.fill();
  });
  g.restore();
}

function paintHouse(g, { x, y, look }) {
  const [wall, dark, door] = [['#a5653f', '#7d4529', '#2f7d6d'], ['#b98350', '#8d5d33', '#a8324a'], ['#8f5a41', '#693b28', '#c98a2c'], ['#ad7048', '#80492c', '#39639b']][look % 4];
  g.save();
  g.translate(x, y);
  g.fillStyle = SHADOW;
  g.beginPath(); g.moveTo(-46, 2); g.lineTo(52, 2); g.lineTo(128, 42); g.lineTo(66, 40); g.closePath(); g.fill();
  g.fillStyle = dark;
  g.fillRect(-46, -46, 92, 48);
  g.fillStyle = wall;
  g.fillRect(-46, -46, 60, 48);
  g.strokeStyle = 'rgba(66,32,16,.4)';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 1; i < 6; i++) { g.moveTo(-46, -46 + i * 8); g.lineTo(46, -46 + i * 8); }
  g.moveTo(14, -46); g.lineTo(14, 2);
  g.stroke();
  // Okna, drzwi i komin
  for (const wx of [-38, 24]) {
    g.fillStyle = '#ffd97a';
    g.fillRect(wx, -33, 15, 16);
    g.strokeStyle = '#fff6e6';
    g.lineWidth = 2.6;
    g.strokeRect(wx, -33, 15, 16);
    g.beginPath(); g.moveTo(wx + 7.5, -33); g.lineTo(wx + 7.5, -17); g.moveTo(wx, -25); g.lineTo(wx + 15, -25); g.stroke();
  }
  g.fillStyle = door;
  rounded(g, -14, -30, 18, 32, 4);
  g.fill();
  g.fillStyle = '#7d5a50';
  g.fillRect(22, -96, 14, 30);
  g.fillStyle = '#fffaf4';
  rounded(g, 19, -101, 20, 9, 4);
  g.fill();
  // Dach pod grubym śniegiem
  g.fillStyle = '#8a4a34';
  g.beginPath(); g.moveTo(-58, -40); g.lineTo(-36, -88); g.lineTo(38, -88); g.lineTo(58, -40); g.closePath(); g.fill();
  const roof = g.createLinearGradient(-50, -90, 50, -40);
  roof.addColorStop(0, '#fff4e6');
  roof.addColorStop(1, '#ccd0f1');
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(-60, -45);
  g.lineTo(-38, -92);
  g.quadraticCurveTo(0, -99, 40, -92);
  g.lineTo(60, -45);
  g.quadraticCurveTo(48, -36, 38, -44);
  g.quadraticCurveTo(24, -34, 10, -43);
  g.quadraticCurveTo(-6, -33, -20, -44);
  g.quadraticCurveTo(-36, -35, -46, -44);
  g.quadraticCurveTo(-54, -38, -60, -45);
  g.fill();
  g.fillStyle = '#fffaf4';
  g.beginPath(); g.ellipse(0, 4, 62, 7, 0, 0, TAU); g.fill();
  g.restore();
}

function paintSnowman(g, { x, y }) {
  g.save();
  g.translate(x, y);
  g.fillStyle = SHADOW;
  g.beginPath(); g.ellipse(26, 14, 40, 9, 0.45, 0, TAU); g.fill();
  for (const [cy, r] of [[-13, 19], [-38, 14], [-58, 10]]) {
    const c = g.createRadialGradient(-6, cy - 5, 2, 0, cy, r);
    c.addColorStop(0, '#fffaf2');
    c.addColorStop(1, '#cdd0f0');
    g.fillStyle = c;
    g.beginPath(); g.arc(0, cy, r, 0, TAU); g.fill();
  }
  g.fillStyle = '#2c2540';
  for (const [a, b] of [[-3.6, -60], [3.6, -60], [0, -42], [0, -34]]) { g.beginPath(); g.arc(a, b, 1.7, 0, TAU); g.fill(); }
  g.fillStyle = '#ef7d2a';
  g.beginPath(); g.moveTo(0, -58); g.lineTo(11, -55); g.lineTo(0, -54); g.fill();
  g.fillStyle = '#4a3b63';
  rounded(g, -11, -70, 22, 4, 2); g.fill();
  rounded(g, -7, -82, 14, 13, 2); g.fill();
  g.strokeStyle = '#c2324a';
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(-9, -49); g.quadraticCurveTo(0, -45, 9, -49); g.stroke();
  g.restore();
}
