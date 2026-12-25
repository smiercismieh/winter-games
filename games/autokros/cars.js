// Autokros: auta widziane z góry. Rysowane przodem w prawo, wokół środka, w jednostkach trasy (ok. 44 długości).

const TAU = Math.PI * 2;

/** Miesza dwa kolory #rrggbb. */
export function blend(a, b, k) {
  const v = [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k));
  return `#${v.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * len i wid: połowa długości i szerokości, front i back: jak szeroki jest przód i tył, round: zaokrąglenie,
 * cabin: [tył, przód] kabiny, roof: ile kabiny zajmuje dach. extra dorysowuje to, po czym auto się poznaje.
 */
const MODELS = [
  { len: 16.5, wid: 8.6, front: 0.9, back: 0.96, round: 5, cabin: [-11, 7], extra: (g, c) => { vents(g, -14.5, c); rack(g, -5, 0); gift(g, -4.6, -3, '#c8324a', '#ffe08a'); gift(g, -4, 3.2, '#2f7f64', '#fff3d4'); } },
  { len: 18.5, wid: 8.8, front: 0.86, back: 0.86, round: 5.5, cabin: [-10, 6], roof: '#f3ead8', extra: (g, c) => { fins(g, -17, c); bumper(g, 18.6, 7); } },
  { len: 20.5, wid: 9.4, front: 0.97, back: 0.97, round: 2.6, cabin: [-11, 5], extra: (g) => { bumper(g, 20.4, 8.4); bumper(g, -20.4, 8.4); wreath(g, 13, 0); } },
  { len: 22, wid: 10, front: 0.92, back: 1, round: 3, cabin: [-1, 11], extra: (g, c) => { bed(g, c); sapling(g); } },
  { len: 20.5, wid: 9.8, front: 0.88, back: 0.97, round: 5, cabin: [-13, 6], extra: (g) => { stripe(g, 0, 4.4, '#f4f1ea', 20); stripe(g, -4.6, 1.8, '#23222b', 20); stripe(g, 4.6, 1.8, '#23222b', 20); } },
  { len: 21, wid: 10, front: 0.8, back: 1, round: 1.8, cabin: [-10, 4], extra: (g, c) => { slats(g, -15, c); popups(g); } },
  { len: 20.5, wid: 10.4, front: 0.9, back: 0.98, round: 4, cabin: [-12, 5], roof: '#f7f4ee', extra: (g, c) => { scoop(g, c); wing(g, -20, 10.5, c); number(g); } },
  { len: 22.5, wid: 10, front: 0.84, back: 0.92, round: 6, cabin: [-12, 3], extra: (g) => { stripe(g, -2.4, 2.2, '#fff6e2', 22); stripe(g, 2.4, 2.2, '#fff6e2', 22); wing(g, -21, 8.5, '#39404f'); } },
  { len: 22, wid: 11, front: 0.8, back: 1, round: 7, cabin: [-7, 7], extra: (g, c) => { engine(g); wing(g, -21, 11, c); intakes(g); } },
  { len: 22, wid: 10.8, front: 0.78, back: 1, round: 7, cabin: [-10, 5], extra: (g, c) => { wing(g, -20.5, 10, c); stripe(g, 0, 2, '#ffd257', 21); antlers(g); nose(g); } },
];
export const MODEL_COUNT = MODELS.length;
export const BOX = [-34, -26, 40, 26];

/** Kolory tłumu: przygaszone, żeby auta graczy rzucały się w oczy. */
export const PAINTS = ['#e8e4da', '#8d97a8', '#35507d', '#7a5a44', '#5d6b4a', '#c9b48c', '#47495a', '#9fb7c9', '#a68a6d', '#d9d0c0', '#6b7f8c', '#4d3b4a'];

function shell(g, m) {
  const { len, wid, round: r } = m;
  const [f, b] = [wid * m.front, wid * m.back];
  g.beginPath();
  g.moveTo(-len + r, -b);
  g.lineTo(len * 0.2, -wid);
  g.lineTo(len - r * 1.2, -f);
  g.quadraticCurveTo(len, -f, len, -f + r);
  g.lineTo(len, f - r);
  g.quadraticCurveTo(len, f, len - r * 1.2, f);
  g.lineTo(len * 0.2, wid);
  g.lineTo(-len + r, b);
  g.quadraticCurveTo(-len, b, -len, b - r);
  g.lineTo(-len, -b + r);
  g.quadraticCurveTo(-len, -b, -len + r, -b);
  g.closePath();
}

export function paintCar(g, index, color) {
  const m = MODELS[index];
  const { len, wid, cabin: [cb, cf] } = m;
  const dark = blend(color, '#0d1024', 0.52);
  const light = blend(color, '#ffffff', 0.42);
  g.lineJoin = g.lineCap = 'round';
  // Koła
  g.fillStyle = '#15161f';
  for (const x of [-len * 0.6, len * 0.62]) for (const s of [-1, 1]) { g.beginPath(); g.roundRect(x - 4.4, s * (wid - 0.4) - 2.1, 8.8, 4.2, 1.4); g.fill(); }
  // Karoseria: światło pada z lewej góry
  shell(g, m);
  const paint = g.createLinearGradient(0, -wid, 0, wid);
  paint.addColorStop(0, light);
  paint.addColorStop(0.3, color);
  paint.addColorStop(0.72, color);
  paint.addColorStop(1, dark);
  g.fillStyle = paint;
  g.fill();
  g.save();
  g.clip();
  // Maska i bagażnik z lekkim połyskiem
  const gloss = g.createLinearGradient(-len, 0, len, 0);
  gloss.addColorStop(0, 'rgba(10,12,34,.32)');
  gloss.addColorStop(0.22, 'rgba(10,12,34,0)');
  gloss.addColorStop(0.7, 'rgba(255,255,255,.1)');
  gloss.addColorStop(0.93, 'rgba(255,255,255,.26)');
  gloss.addColorStop(1, 'rgba(10,12,34,.2)');
  g.fillStyle = gloss;
  g.fillRect(-len, -wid, len * 2, wid * 2);
  g.strokeStyle = 'rgba(12,14,36,.36)';
  g.lineWidth = 0.7;
  g.beginPath(); g.moveTo(cf + 3, -wid * 0.62); g.lineTo(len - 2, -wid * 0.5); g.moveTo(cf + 3, wid * 0.62); g.lineTo(len - 2, wid * 0.5); g.stroke();
  g.restore();
  if (m.extra.length < 2) m.extra(g);
  // Szyby: przednia, tylna i boczne
  const w = wid * 0.82;
  g.fillStyle = '#1c2740';
  g.beginPath();
  g.moveTo(cb + 1.4, -w * 0.94); g.lineTo(cf - 2.4, -w); g.quadraticCurveTo(cf + 3.4, -w * 0.86, cf + 3.6, 0); g.quadraticCurveTo(cf + 3.4, w * 0.86, cf - 2.4, w);
  g.lineTo(cb + 1.4, w * 0.94); g.quadraticCurveTo(cb - 1.6, w * 0.7, cb - 1.6, 0); g.quadraticCurveTo(cb - 1.6, -w * 0.7, cb + 1.4, -w * 0.94);
  g.fill();
  g.fillStyle = 'rgba(170,214,255,.55)';
  g.beginPath(); g.moveTo(cf - 0.4, -w * 0.82); g.quadraticCurveTo(cf + 2.7, -w * 0.66, cf + 2.9, -1); g.lineTo(cf + 0.6, -1.6); g.quadraticCurveTo(cf + 0.2, -w * 0.6, cf - 1.6, -w * 0.8); g.fill();
  // Dach
  const top = m.roof ?? color;
  const roof = g.createLinearGradient(0, -w, 0, w);
  roof.addColorStop(0, blend(top, '#ffffff', 0.5));
  roof.addColorStop(0.5, blend(top, '#ffffff', 0.12));
  roof.addColorStop(1, blend(top, '#0d1024', 0.28));
  g.fillStyle = roof;
  g.beginPath(); g.roundRect(cb + 2, -w * 0.74, cf - cb - 5, w * 1.48, 2.6); g.fill();
  if (m.extra.length >= 2) m.extra(g, color);
  // Światła
  g.fillStyle = '#fff3c4';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(len - 1.9, s * wid * m.front * 0.66, 1.5, 2.3, 0, 0, TAU); g.fill(); }
  g.fillStyle = '#e8313f';
  for (const s of [-1, 1]) { g.beginPath(); g.roundRect(-len + 0.2, s * wid * m.back * 0.66 - 2, 1.9, 4, 0.8); g.fill(); }
  shell(g, m);
  g.strokeStyle = blend(color, '#070a1c', 0.76);
  g.lineWidth = 1.25;
  g.stroke();
}

export const lengthOf = (index) => MODELS[index].len;

// ---------- detale ----------

function stripe(g, y, w, color, len) { g.fillStyle = color; g.fillRect(-len + 1.2, y - w / 2, len * 2 - 2.6, w); }
function bumper(g, x, w) { g.strokeStyle = '#d5dae4'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, -w); g.lineTo(x, w); g.stroke(); }
function vents(g, x, c) { g.strokeStyle = blend(c, '#0d1024', 0.6); g.lineWidth = 0.9; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, i * 2.1); g.lineTo(x + 2.6, i * 2.1); g.stroke(); } }
function slats(g, x, c) { g.strokeStyle = blend(c, '#0d1024', 0.7); g.lineWidth = 1.1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + i * 1.9, -6); g.lineTo(x + i * 1.9, 6); g.stroke(); } }
function fins(g, x, c) { g.fillStyle = blend(c, '#0d1024', 0.4); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x - 1.5, s * 7.6); g.lineTo(x + 7, s * 6.8); g.lineTo(x + 7, s * 8); g.fill(); } }
function rack(g, x, y) { g.strokeStyle = '#6b4a2c'; g.lineWidth = 1; for (const s of [-5, 0, 5]) { g.beginPath(); g.moveTo(x - 4, y + s); g.lineTo(x + 6, y + s); g.stroke(); } }
function gift(g, x, y, c, bow) {
  g.fillStyle = c; g.beginPath(); g.roundRect(x - 2.6, y - 2.4, 5.2, 4.8, 0.8); g.fill();
  g.strokeStyle = bow; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 2.6, y); g.lineTo(x + 2.6, y); g.moveTo(x, y - 2.4); g.lineTo(x, y + 2.4); g.stroke();
}
function wreath(g, x, y) {
  g.strokeStyle = '#2c6b45'; g.lineWidth = 2.3; g.beginPath(); g.arc(x, y, 3.6, 0, TAU); g.stroke();
  g.fillStyle = '#e2384c'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.05) * 3.6, y + Math.sin(i * 1.05) * 3.6, 0.75, 0, TAU); g.fill(); }
}
function bed(g, c) { g.fillStyle = blend(c, '#0d1024', 0.62); g.beginPath(); g.roundRect(-20, -8, 17.5, 16, 1.4); g.fill(); }
function sapling(g) {
  // Choinka na pace, czubkiem do tyłu
  for (const [x, w, col] of [[-6, 7.4, '#1f5a40'], [-12, 6.4, '#2a7150'], [-18, 5, '#378862'], [-23.5, 3.4, '#46a075']]) { g.fillStyle = col; g.beginPath(); g.moveTo(x + 5, -w); g.lineTo(x + 3, 0); g.lineTo(x + 5, w); g.lineTo(x - 6, 0); g.fill(); }
  g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(-30, 0, 1.7, 0, TAU); g.fill();
  g.strokeStyle = '#e8d8b4'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-9, -8); g.lineTo(-9, 8); g.moveTo(-16, -8); g.lineTo(-16, 8); g.stroke();
}
function popups(g) { g.fillStyle = '#2a2f3f'; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(13.4, s * 5.4 - 1.6, 3, 3.2, 0.6); g.fill(); } }
function scoop(g, c) { g.fillStyle = blend(c, '#0d1024', 0.55); g.beginPath(); g.roundRect(9.5, -2.6, 5, 5.2, 1.4); g.fill(); g.fillStyle = '#14161f'; g.fillRect(13, -2, 1.3, 4); }
function wing(g, x, w, c) {
  g.fillStyle = blend(c, '#0d1024', 0.3); g.beginPath(); g.roundRect(x - 2.2, -w, 4.2, w * 2, 1.2); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - 1.8, -w + 0.8, 1, w * 2 - 1.6);
  g.strokeStyle = 'rgba(10,12,30,.7)'; g.lineWidth = 0.8; g.beginPath(); g.roundRect(x - 2.2, -w, 4.2, w * 2, 1.2); g.stroke();
}
function number(g) { g.fillStyle = '#23304e'; g.beginPath(); g.arc(-4, 0, 3.7, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '900 5.6px Grandstander, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(-4, 0); g.rotate(Math.PI / 2); g.fillText('24', 0, 0.5); g.restore(); }
function engine(g) { g.fillStyle = '#20222d'; g.beginPath(); g.roundRect(-17, -5.4, 9, 10.8, 1.6); g.fill(); g.strokeStyle = '#8b93a6'; g.lineWidth = 0.9; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-15.8 + i * 2.2, -4); g.lineTo(-15.8 + i * 2.2, 4); g.stroke(); } }
function intakes(g) { g.fillStyle = '#14161f'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-9, s * 10.6); g.lineTo(-1, s * 9.4); g.lineTo(-9, s * 8); g.fill(); } }
function antlers(g) {
  g.strokeStyle = '#7b5231'; g.lineWidth = 1.9;
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(-1, s * 3); g.quadraticCurveTo(-1, s * 9, -7, s * 14.5); g.moveTo(-1.6, s * 7.4); g.lineTo(3.4, s * 10.6); g.moveTo(-3.6, s * 11); g.lineTo(1.4, s * 14.6); g.stroke();
  }
}
function nose(g) { g.fillStyle = '#ff3b45'; g.beginPath(); g.arc(20.6, 0, 3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(20, -1, 0.9, 0, TAU); g.fill(); }
