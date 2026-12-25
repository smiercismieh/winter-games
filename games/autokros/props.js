// Autokros: to, co stoi przy drodze, widziane z góry. Każda rzecz rysuje się wokół (0, 0) w jednostkach trasy.
import { seeded } from '/core/fx.js';
import { blend } from './cars.js';

const TAU = Math.PI * 2;
const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const box = (g, x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const line = (g, color, w, ...pts) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

/** Świerk z góry: gwiaździste piętra, na każdym czapa śniegu od strony światła. */
function fir(g, seed, { needles = ['#143a37', '#1d5147', '#2b6b58', '#3d8469'], snow = 0.8, lights = false } = {}) {
  const rand = seeded(seed);
  const spin = rand() * TAU;
  [58, 45, 32, 18].forEach((r, i) => {
    const n = 11 - i;
    const star = (grow, dx, dy) => {
      g.beginPath();
      for (let j = 0; j < n * 2; j++) {
        const a = spin + i * 0.5 + (j / (n * 2)) * TAU;
        const q = (j % 2 ? r * 0.68 : r * (0.93 + ((j * 7 + i * 3) % 5) * 0.03)) * grow;
        g.lineTo(Math.cos(a) * q + dx, Math.sin(a) * q + dy);
      }
      g.closePath();
    };
    g.fillStyle = needles[i]; star(1, 0, 0); g.fill();
    if (snow > 0) { g.globalAlpha = Math.min(1, snow * (0.86 + i * 0.12)); g.fillStyle = i > 1 ? '#ffffff' : '#d3e0f8'; star(0.8, -r * 0.08, -r * 0.09); g.fill(); g.globalAlpha = 1; }
    g.fillStyle = needles[Math.min(3, i + 1)]; g.globalAlpha = 0.55; star(0.4, r * 0.05, r * 0.06); g.fill(); g.globalAlpha = 1;
  });
  if (lights) for (let i = 0; i < 26; i++) { const a = rand() * TAU; const r = 8 + rand() * 46; dot(g, Math.cos(a) * r, Math.sin(a) * r, 2.5, ['#ffd257', '#ff6a78', '#7fe3ff', '#fff3cf'][i % 4]); }
  if (lights) { g.fillStyle = '#ffe07a'; g.beginPath(); for (let j = 0; j < 10; j++) { const a = -1.57 + (j / 10) * TAU; const r = j % 2 ? 5 : 13; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
}

/** Korona drzewa liściastego: dużo zachodzących na siebie kęp, jaśniejszych od strony światła. */
function crown(g, seed, colors, size = 56) {
  const rand = seeded(seed);
  for (let layer = 0; layer < 4; layer++) {
    const n = 26 - layer * 5;
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * size * (0.86 - layer * 0.17);
      const q = size * (0.2 - layer * 0.022) * (0.8 + rand() * 0.5);
      g.fillStyle = colors[Math.min(colors.length - 1, layer + (rand() < 0.3 ? 1 : 0))];
      g.beginPath(); g.ellipse(Math.cos(a) * r - layer * 2.6, Math.sin(a) * r - layer * 3, q, q * 0.72, rand() * TAU, 0, TAU); g.fill();
    }
  }
}

/** Bezlistne drzewo oszronione na końcach gałęzi. */
function bare(g, seed) {
  const rand = seeded(seed);
  const branch = (x, y, a, len, w) => {
    const [x2, y2] = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    line(g, w > 2 ? '#4d3d43' : '#6d5b62', w, [x, y], [x2, y2]);
    if (w < 1.3) { dot(g, x2, y2, 2.4, 'rgba(240,246,255,.8)'); return; }
    for (const s of [-1, 1]) branch(x2, y2, a + s * (0.35 + rand() * 0.4), len * (0.62 + rand() * 0.16), w * 0.62);
  };
  for (let i = 0; i < 6; i++) branch(0, 0, (i / 6) * TAU + rand() * 0.6, 19 + rand() * 6, 5);
  dot(g, 0, 0, 5, '#3a2c33');
}

function palm(g, seed) {
  const rand = seeded(seed);
  for (const [col, len, off] of [['#1d4a35', 62, 0.2], ['#2f6b45', 58, 0], ['#4c8b52', 47, 0.32]]) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + off + rand() * 0.18;
      const [ex, ey] = [Math.cos(a) * len, Math.sin(a) * len];
      const [bx, by] = [Math.cos(a + 0.34) * len * 0.6, Math.sin(a + 0.34) * len * 0.6];
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(bx, by, ex, ey); g.quadraticCurveTo(Math.cos(a - 0.12) * len * 0.62, Math.sin(a - 0.12) * len * 0.62, 0, 0); g.fill();
      g.strokeStyle = 'rgba(235,244,190,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(bx * 0.86, by * 0.86, ex, ey); g.stroke();
    }
  }
  for (let i = 0; i < 5; i++) dot(g, Math.cos(i * 1.3) * 6, Math.sin(i * 1.3) * 6, 3.6, '#a8632c');
}

/** Dach dwuspadowy z kominem. cap: śnieg na dachu. */
function house(g, seed, { roof = ['#8d3f3a', '#6b4b3a', '#4d5a72', '#7a5a34'][seed % 4], cap = true } = {}) {
  const rand = seeded(seed);
  const [w, h] = [112 + rand() * 40, 84 + rand() * 20];
  box(g, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 4, '#6d5a52');
  // Światło z okien na śniegu
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { g.fillStyle = 'rgba(255,190,96,.6)'; g.beginPath(); g.moveTo(i * w * 0.27 - 8, s * h * 0.46); g.lineTo(i * w * 0.27 + 8, s * h * 0.46); g.lineTo(i * w * 0.27 + 13, s * (h * 0.46 + 16)); g.lineTo(i * w * 0.27 - 13, s * (h * 0.46 + 16)); g.fill(); }
  box(g, -w / 2, -h / 2, w, h / 2, 3, blend(roof, '#ffffff', 0.18));
  box(g, -w / 2, 0, w, h / 2, 3, blend(roof, '#0d1024', 0.22));
  g.strokeStyle = 'rgba(16,14,36,.24)'; g.lineWidth = 1.2;
  for (let y = -h / 2 + 7; y < h / 2; y += 8) { g.beginPath(); g.moveTo(-w / 2 + 2, y); g.lineTo(w / 2 - 2, y); g.stroke(); }
  if (cap) {
    g.fillStyle = '#f4f7ff'; g.beginPath(); g.moveTo(-w / 2 - 2, -h / 2 - 2);
    for (let i = 0; i <= 8; i++) g.quadraticCurveTo(-w / 2 + ((i - 0.5) / 8) * w, -h * 0.2 + rand() * 12, -w / 2 + (i / 8) * w, -h * 0.24 + rand() * 14);
    g.lineTo(w / 2 + 2, -h / 2 - 2); g.fill();
    g.fillStyle = 'rgba(214,223,247,.92)'; g.beginPath(); g.moveTo(-w / 2 - 2, h / 2 + 2);
    for (let i = 0; i <= 7; i++) g.quadraticCurveTo(-w / 2 + ((i - 0.5) / 7) * w, h * 0.24 + rand() * 9, -w / 2 + (i / 7) * w, h * 0.3 + rand() * 10);
    g.lineTo(w / 2 + 2, h / 2 + 2); g.fill();
  }
  line(g, cap ? '#dfe6fa' : blend(roof, '#ffffff', 0.4), 3.6, [-w / 2, 0], [w / 2, 0]);
  box(g, w * 0.2, -h * 0.3, 15, 15, 2, '#5b3b36'); box(g, w * 0.2 + 3, -h * 0.3 + 3, 9, 9, 2, '#1d1a26');
}

/** Dom z Betlejem: płaski dach z murkiem, schody i kosz. */
function clay(g, seed) {
  const rand = seeded(seed);
  const [w, h] = [96 + rand() * 40, 78 + rand() * 26];
  const wall = ['#d9b98a', '#cda873', '#e2c79c'][seed % 3];
  box(g, -w / 2, -h / 2, w, h, 4, blend(wall, '#4a2f2a', 0.3));
  box(g, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 3, wall);
  box(g, -w / 2 + 5, -h / 2 + 5, w - 10, 7, 2, 'rgba(70,40,40,.25)');
  box(g, -w * 0.32, -h * 0.2, 30, 24, 3, blend(wall, '#ffffff', 0.2));
  box(g, w * 0.14, h * 0.02, 22, 16, 2, '#4b3027');
  for (let i = 0; i < 4; i++) box(g, w / 2 + i * 5, h * 0.1, 5, 20, 1, blend(wall, '#4a2f2a', 0.12 + i * 0.1));
  for (let i = 0; i < 3; i++) dot(g, -w * 0.3 + i * 15, h * 0.28, 4.4, ['#a65332', '#c67a3a', '#8a4030'][i]);
}

function person(g, seed) {
  const c = ['#d9455a', '#2f8f83', '#e8a53a', '#5f74c9', '#8b5a9e', '#4b8a52'];
  g.fillStyle = c[seed % 6]; g.beginPath(); g.ellipse(0, 0, 8.6, 6.2, 0, 0, TAU); g.fill();
  line(g, c[seed % 6], 3.6, [-6, -1], [-10, -8]); line(g, c[seed % 6], 3.6, [6, -1], [10, -8]);
  dot(g, 0, -0.6, 4.9, c[(seed * 3 + 1) % 6]); dot(g, -0.6, -1.4, 2.1, '#fdfaf2');
}

function snowman(g) { dot(g, 0, 4, 15, '#dbe4fa'); dot(g, -1, 2, 12, '#ffffff'); dot(g, 1, -2, 9, '#eef3ff'); dot(g, 0, -4, 7.4, '#23263a'); dot(g, 0, -4, 4.4, '#363a55'); line(g, '#ff8a2b', 2.6, [4, 1], [12, 5]); line(g, '#5a4032', 2, [-13, 4], [-22, -4]); line(g, '#5a4032', 2, [13, 4], [23, 0]); }
function hay(g) { box(g, -17, -13, 34, 26, 6, '#d5a34a'); g.strokeStyle = 'rgba(110,70,20,.45)'; g.lineWidth = 1.3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-15, i * 7); g.lineTo(15, i * 7); g.stroke(); } line(g, '#a33b3b', 2, [-6, -13], [-6, 13]); line(g, '#a33b3b', 2, [7, -13], [7, 13]); }
function logs(g) { for (let i = 0; i < 6; i++) { box(g, -52, -30 + i * 10.4, 104, 9.6, 4.6, ['#8a5a36', '#7a4c2c', '#9b6a42'][i % 3]); dot(g, 49, -25 + i * 10.4, 4.6, '#e0b983'); dot(g, 49, -25 + i * 10.4, 2, '#b98652'); } g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(-12, -16, 34, 11, 0.06, 0, TAU); g.fill(); }
function stump(g) { dot(g, 0, 0, 12, '#5c3d2a'); dot(g, 0, 0, 9.6, '#d2a672'); for (const r of [3, 6]) { g.strokeStyle = '#a5774a'; g.lineWidth = 1; g.beginPath(); g.arc(0.5, 0, r, 0, TAU); g.stroke(); } }
function rock(g, seed, colors) {
  const rand = seeded(seed);
  const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; const r = 24 + rand() * 12; return [Math.cos(a) * r, Math.sin(a) * r * 0.8]; });
  g.fillStyle = colors[0]; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.fill();
  g.fillStyle = colors[1]; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x * 0.72 - 4, y * 0.7 - 5)); g.fill();
  g.fillStyle = colors[2]; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x * 0.4 - 7, y * 0.36 - 8)); g.fill();
}

/** Drewniana wieża wiertnicza z góry: kwadratowe piętra coraz mniejsze ku szczytowi. */
function derrick(g) {
  for (const [r, w, c] of [[58, 7, '#4a3222'], [42, 6, '#614430'], [27, 5, '#7a583d'], [13, 4, '#97704e']]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.strokeRect(-r, -r, r * 2, r * 2); }
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line(g, '#5a3f2b', 6, [x * 58, y * 58], [x * 11, y * 11]);
  for (const r of [50, 34]) for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * TAU) / 4); line(g, 'rgba(60,40,28,.9)', 2.6, [-r, -r], [r * 0.7, -r * 0.8]); g.restore(); }
  box(g, -11, -11, 22, 22, 3, '#2a1c16'); dot(g, 0, 0, 6, '#b98d5f');
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-60, -62, 60, 5); g.fillRect(-62, -60, 5, 52);
}
function barrel(g, seed) { const c = ['#3f5f8a', '#9b3c36', '#44614c'][seed % 3]; dot(g, 0, 0, 10, blend(c, '#0d1024', 0.4)); dot(g, 0, 0, 7.6, c); dot(g, 2.4, -2, 1.8, '#14151f'); }
function lamp(g) { dot(g, 0, 0, 5.4, '#1d1b28'); line(g, '#2c2836', 3.4, [0, 0], [15, 0]); box(g, 10, -7, 15, 14, 3.4, '#2c2836'); box(g, 12.4, -4.6, 10, 9.2, 2.4, '#ffdf9a'); dot(g, 17.4, 0, 2.6, '#fffbe8'); }
function camel(g, seed) {
  const c = ['#c08a50', '#a8743f', '#d3a368'][seed % 3];
  g.fillStyle = 'rgba(0,0,0,.001)'; g.fillRect(-40, -20, 80, 40);
  g.fillStyle = blend(c, '#2a1a1a', 0.35); for (const x of [-14, 13]) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x, s * 10, 4.6, 3, 0, 0, TAU); g.fill(); }
  g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 24, 11, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(31, 0, 11, 4.2, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(41, 0, 7, 4.6, 0, 0, TAU); g.fill();
  dot(g, -1, 0, 8, blend(c, '#ffffff', 0.2));
  box(g, -9, -11.4, 17, 22.8, 3, ['#a5324a', '#3e5da8', '#4c8a5d'][seed % 3]); g.strokeStyle = '#ffd257'; g.lineWidth = 1.5; g.strokeRect(-7, -9.6, 13, 19.2);
  dot(g, 0, 0, 5.4, ['#f0e6d2', '#ffd98a', '#e8c5d0'][seed % 3]); dot(g, 0.6, 0, 3, '#7a4a32');
  line(g, blend(c, '#2a1a1a', 0.3), 2, [-24, 0], [-31, 3]);
}
function sheep(g) { for (let i = 0; i < 8; i++) dot(g, Math.cos(i * 0.785) * 8, Math.sin(i * 0.785) * 5.4, 5, '#ece6da'); dot(g, -1, -1, 7, '#fffdf6'); g.fillStyle = '#3a2f36'; g.beginPath(); g.ellipse(14, 0, 5, 3.6, 0, 0, TAU); g.fill(); }
function tent(g, seed) { const c = ['#c65a43', '#3f6f93', '#d99a3c'][seed % 3]; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c : '#f2e3c6'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos((i / 8) * TAU) * 46, Math.sin((i / 8) * TAU) * 46); g.lineTo(Math.cos(((i + 1) / 8) * TAU) * 46, Math.sin(((i + 1) / 8) * TAU) * 46); g.fill(); } g.fillStyle = 'rgba(50,20,40,.2)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 45, 0.2, 2.6); g.fill(); dot(g, 0, 0, 5, '#ffd257'); }
/** Stajenka: słomiany dach, a w niej ciepłe światło. */
function stable(g) {
  box(g, -72, -52, 144, 104, 5, '#5a3a26');
  for (let i = 0; i < 22; i++) { g.strokeStyle = ['#c99b52', '#b5843e', '#dcb46c'][i % 3]; g.lineWidth = 6.4; g.beginPath(); g.moveTo(-70 + i * 6.7, -50); g.lineTo(-70 + i * 6.7, 6); g.stroke(); }
  line(g, '#7a5230', 6, [-72, 8], [72, 8]);
  const glow = g.createRadialGradient(0, 40, 4, 0, 40, 74); glow.addColorStop(0, 'rgba(255,214,120,1)'); glow.addColorStop(0.5, 'rgba(255,176,80,.55)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = glow; g.fillRect(-72, 10, 144, 70);
  box(g, -11, 28, 22, 13, 3, '#8a5a30'); box(g, -8, 30, 16, 9, 3, '#fff6da'); dot(g, 0, 34, 3, '#f0bf95');
  for (const [x, c] of [[-26, '#3d62b0'], [25, '#8a5a34']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, 36, 9, 7, 0, 0, TAU); g.fill(); dot(g, x, 35, 5, blend(c, '#ffffff', 0.35)); }
}
function stall(g, seed) { const c = ['#c8324a', '#2f7f64', '#c98a2c'][seed % 3]; for (let i = 0; i < 8; i++) box(g, -42 + i * 10.5, -26, 10.5, 40, 0, i % 2 ? '#fdf6e6' : c); box(g, -44, 14, 88, 12, 3, '#7a5232'); for (let i = 0; i < 7; i++) dot(g, -34 + i * 11.5, 20, 3.8, ['#ffd257', '#e8566a', '#fff1d0', '#6ac0a0'][i % 4]); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-44, -30, 88, 9); }
function fisher(g, seed) { dot(g, 26, 0, 13, '#a9cbe6'); dot(g, 26, 0, 10, '#17324f'); line(g, '#6b4a2c', 2, [6, -2], [25, 0]); box(g, -12, -8, 14, 16, 3, '#7a5232'); person(g, seed); }
function reeds(g, seed) { const rand = seeded(seed); for (let i = 0; i < 22; i++) { const a = rand() * TAU; const r = rand() * 26; const [x, y] = [Math.cos(a) * r, Math.sin(a) * r]; line(g, i % 2 ? '#b08c4e' : '#8d6b3a', 1.6, [x, y], [x + (rand() - 0.5) * 20, y - 14 - rand() * 12]); } }
function boat(g) { g.fillStyle = '#5a3a28'; g.beginPath(); g.moveTo(-42, -12); g.quadraticCurveTo(10, -22, 46, 0); g.quadraticCurveTo(10, 22, -42, 12); g.fill(); g.fillStyle = '#eef3ff'; g.beginPath(); g.moveTo(-36, -8); g.quadraticCurveTo(8, -15, 36, 0); g.quadraticCurveTo(8, 15, -36, 8); g.fill(); line(g, '#8a5a38', 4, [-14, -11], [-14, 11]); line(g, '#8a5a38', 4, [10, -11], [10, 11]); }
function bush(g, seed) { crown(g, seed, ['#8a6a34', '#a88442', '#c9a55c', '#e6cd8c'], 30); }

const DRY = ['#4a3a24', '#6e552c', '#93743a', '#b8964e'];
const GOLD = ['#5a3216', '#8a4a18', '#b96a20', '#e0963a'];
const GREEN = ['#22391f', '#36562a', '#55783a', '#7d9c4e'];

/** r: promień do rozmieszczania, box: rozmiar obrazka, over: rysowane nad autami, kinds: ile jest odmian. */
export const PROPS = {
  fir: { r: 52, box: 62, over: true, kinds: 4, paint: (g, k) => fir(g, k * 7 + 1) },
  green: { r: 52, box: 62, over: true, kinds: 4, paint: (g, k) => fir(g, k * 5 + 2, { snow: 0.24, needles: ['#12302a', '#1c4a38', '#2c6348', '#45805a'] }) },
  tree: { r: 60, box: 64, over: true, kinds: 1, paint: (g) => fir(g, 3, { lights: true }) },
  gold: { r: 54, box: 66, over: true, kinds: 4, paint: (g, k) => crown(g, k + 11, k % 2 ? GOLD : DRY) },
  leaf: { r: 54, box: 66, over: true, kinds: 3, paint: (g, k) => crown(g, k + 31, GREEN) },
  bare: { r: 46, box: 64, over: true, kinds: 3, paint: (g, k) => bare(g, k + 3) },
  palm: { r: 48, box: 66, over: true, kinds: 3, paint: (g, k) => palm(g, k + 5) },
  bush: { r: 30, box: 38, kinds: 3, paint: bush },
  house: { r: 84, box: 92, kinds: 6, turn: 'road', paint: (g, k) => house(g, k + 1) },
  hut: { r: 84, box: 92, kinds: 3, turn: 'road', paint: (g, k) => house(g, k + 21, { roof: ['#6b4b3a', '#5a4030', '#7a5a42'][k] }) },
  clay: { r: 78, box: 92, kinds: 5, turn: 'road', paint: clay },
  person: { r: 11, box: 14, kinds: 6, turn: 'road', paint: person },
  snowman: { r: 18, box: 26, kinds: 1, paint: snowman },
  hay: { r: 20, box: 22, kinds: 1, turn: 'any', paint: hay },
  logs: { r: 58, box: 62, kinds: 1, turn: 'any', paint: logs },
  stump: { r: 13, box: 16, kinds: 1, paint: stump },
  rock: { r: 34, box: 40, kinds: 4, paint: (g, k) => rock(g, k + 1, ['#4b5268', '#79839c', '#f0f5ff']) },
  stone: { r: 34, box: 40, kinds: 4, paint: (g, k) => rock(g, k + 1, ['#7d5638', '#ab7d50', '#cfa26c']) },
  derrick: { r: 66, box: 68, over: true, kinds: 1, paint: derrick },
  barrel: { r: 11, box: 12, kinds: 3, paint: barrel },
  lamp: { r: 14, box: 28, over: true, kinds: 1, turn: 'road', paint: lamp },
  camel: { r: 34, box: 50, kinds: 3, turn: 'any', paint: camel },
  sheep: { r: 17, box: 21, kinds: 1, turn: 'any', paint: sheep },
  tent: { r: 46, box: 48, kinds: 3, paint: tent },
  stable: { r: 82, box: 84, kinds: 1, paint: stable },
  stall: { r: 46, box: 48, kinds: 3, turn: 'road', paint: stall },
  fisher: { r: 30, box: 42, kinds: 4, turn: 'any', paint: fisher },
  reeds: { r: 26, box: 48, kinds: 3, paint: reeds },
  boat: { r: 44, box: 50, kinds: 1, turn: 'any', paint: boat },
};
