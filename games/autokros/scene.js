// Autokros: krajobraz trasy. Podłoże maluje się raz na dużym płótnie, a rzeczy przy drodze to gotowe obrazki.
import { glowSprite, seeded } from '/core/fx.js';
import { PROPS } from './props.js';
import { ASPHALT, ICE, MUD, OFF, SAND, SNOW, STEP, TRAIL, surfaceAt } from './track.js';

const TAU = Math.PI * 2;
const wrap = (i, n) => ((i % n) + n) % n;

const SNOWY = {
  land: '#c9d6ee', spots: [['#eef4ff', 0.5, 90], ['#93a8d6', 0.3, 80], ['#b3c3e8', 0.4, 60]], bank: '#eef4ff', shade: '#7f93c4', shadow: 'rgba(48,62,120,.34)',
  trail: ['#a9b5d2', '#7c89b0', '#e4ebfb'], kerb: ['#d8324a', '#f7f3ea'], spray: '#f4f8ff', flakes: '#ffffff', edge: 'rgba(255,255,255,.75)',
};
const EARTH = {
  land: '#8c8064', spots: [['#a89a72', 0.5, 90], ['#5f5a42', 0.42, 90], ['#d9e2ef', 0.55, 46], ['#6f7a4a', 0.35, 50]], bank: '#a08f6c', shade: '#4b4230', shadow: 'rgba(30,24,34,.38)',
  trail: ['#7a5c3e', '#543c28', '#99774f'], kerb: ['#d8324a', '#f7f3ea'], spray: '#8a6a48', flakes: '#ffffff', edge: 'rgba(255,255,255,.62)',
};
const DESERT = {
  land: '#dcb67a', spots: [['#f2d49a', 0.55, 90], ['#b98a56', 0.42, 80], ['#e9c388', 0.5, 60]], bank: '#efcf95', shade: '#a4764a', shadow: 'rgba(84,44,60,.34)',
  trail: ['#bd9560', '#94683f', '#dcb67c'], kerb: ['#c65a43', '#f7ecd6'], spray: '#e6c48e', flakes: '#f6dca8', edge: 'rgba(255,248,230,.7)', dunes: true,
};

/**
 * Nastrój każdej trasy. day: siła reflektorów (1 to noc), fall: gęstość śniegu albo pyłu, wild: co rośnie z dala od drogi [rzecz, waga],
 * near: co stoi przy drodze, many: ile rzeczy na całej trasie.
 */
const THEMES = {
  town: { ...SNOWY, look: { ambient: [0.5, 0.52, 0.86], highlights: [0.03, 0.01, 0], glint: 1.4 }, dark: 0.75, fall: 0.5, many: 150, wild: [['fir', 5], ['house', 6], ['bare', 3], ['snowman', 1]], near: ['lamp'], set: 'town' },
  road: { ...SNOWY, look: { ambient: [0.9, 0.94, 1.06], beam: 0.16, beamColor: [1, 0.92, 0.74], highlights: [0.03, 0.02, 0] }, dark: 0, fall: 0.22, many: 190, wild: [['bare', 5], ['fir', 6], ['house', 1], ['hay', 1], ['snowman', 1]], near: [] },
  mountain: { ...SNOWY, look: { ambient: [0.86, 0.7, 0.88], beam: 0.26, beamColor: [1, 0.62, 0.36], highlights: [0.05, 0.02, 0], shadows: [0.02, 0, 0.05] }, dark: 0.25, shine: 0.55, fall: 0.3, many: 270, wild: [['fir', 12], ['rock', 5], ['hut', 1]], near: [] },
  lake: { ...SNOWY, look: { ambient: [0.36, 0.46, 0.86], beam: 0.08, beamColor: [0.6, 0.78, 1], shadows: [0, 0.01, 0.05] }, dark: 1, shine: 0.36, fall: 0.35, many: 180, wild: [['fir', 9], ['bare', 3], ['reeds', 2]], near: [], ice: true },
  mill: { ...EARTH, look: { ambient: [0.78, 0.8, 0.88], mist: 0.24, mistColor: [0.86, 0.9, 0.98] }, dark: 0.35, shine: 0.8, fall: 0.2, many: 240, wild: [['green', 8], ['bare', 4], ['stump', 4], ['logs', 2], ['gold', 2]], near: [], set: 'mill' },
  forest: { ...EARTH, land: '#7f6f4c', look: { ambient: [0.92, 0.78, 0.64], beam: 0.22, beamColor: [1, 0.76, 0.42], highlights: [0.05, 0.02, 0] }, dark: 0.15, fall: 0.12, many: 330, wild: [['gold', 9], ['green', 6], ['leaf', 3], ['stump', 2], ['rock', 1]], near: [], flakes: '#e8a04a' },
  oilfield: { ...EARTH, land: '#6f6a64', look: { ambient: [0.36, 0.34, 0.58], shadows: [0.02, 0, 0.04], highlights: [0.04, 0.02, 0] }, dark: 0.95, fall: 0.2, many: 190, wild: [['derrick', 4], ['barrel', 6], ['bare', 5], ['green', 4], ['hut', 2]], near: ['lamp'] },
  desert: { ...DESERT, look: { ambient: [1.04, 0.95, 0.84], beam: 0.18, beamColor: [1, 0.88, 0.6], highlights: [0.03, 0.02, 0] }, dark: 0, fall: 0.18, many: 130, wild: [['palm', 4], ['stone', 6], ['bush', 5], ['camel', 2], ['tent', 1]], near: [] },
  oasis: { ...DESERT, look: { ambient: [0.92, 0.64, 0.74], beam: 0.28, beamColor: [1, 0.5, 0.36], shadows: [0.04, 0, 0.06] }, dark: 0.4, shine: 0.3, fall: 0.15, many: 190, wild: [['palm', 11], ['bush', 5], ['stone', 3], ['tent', 2], ['camel', 2]], near: [], pond: true },
  bethlehem: { ...DESERT, look: { ambient: [0.4, 0.42, 0.8], shadows: [0, 0.01, 0.05], highlights: [0.05, 0.03, 0] }, dark: 0.9, shine: 0.46, fall: 0.12, many: 200, wild: [['clay', 7], ['palm', 6], ['sheep', 5], ['stone', 3], ['bush', 3], ['camel', 2]], near: ['lamp'], set: 'bethlehem' },
};
export const themeOf = (track) => THEMES[track.theme];

const ROADS = {
  [ASPHALT]: { base: '#4a5066', worn: ['#5f667e', '#383d52'], ruts: 0.12 },
  [SNOW]: { base: '#aebbdb', worn: ['#dbe4f8', '#8494c0'], ruts: 0.16 },
  [ICE]: { base: '#8fc0e6', worn: ['#d2efff', '#5f97cc'], ruts: 0.12 },
  [MUD]: { base: '#7a573a', worn: ['#9a7350', '#4f3523'], ruts: 0.17 },
  [SAND]: { base: '#c39a62', worn: ['#e2bd84', '#96693f'], ruts: 0.15 },
};

/** Odcinki drogi o tej samej nawierzchni: [od, do, nawierzchnia]. */
function runs(road) {
  const out = [];
  for (let i = 0; i < road.n; i++) {
    const last = out.at(-1);
    if (last && last[2] === road.surf[i]) last[1] = i; else out.push([i, i, road.surf[i]]);
  }
  if (road.closed) for (const r of out) r[1]++;
  return out;
}

function trace(g, road, from, to, off = 0) {
  g.beginPath();
  for (let j = from; j <= to; j++) {
    const i = road.closed ? wrap(j, road.n) : Math.min(road.n - 1, Math.max(0, j));
    const o = typeof off === 'function' ? off(j) : off;
    g.lineTo(road.x[i] - road.dy[i] * o, road.y[i] + road.dx[i] * o);
  }
}

/** Całe podłoże trasy. scale: ile pikseli na jednostkę. */
export function paintGround(track, scale) {
  const c = document.createElement('canvas');
  c.width = Math.round(track.w * scale);
  c.height = Math.round(track.h * scale);
  const g = c.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  const theme = themeOf(track);
  const rand = seeded(track.id.length * 977 + track.main.n);
  g.fillStyle = theme.land;
  g.fillRect(0, 0, track.w, track.h);
  for (const [color, alpha, count] of theme.spots) {
    const spot = glowSprite(color, 96);
    for (let i = 0; i < count * 2; i++) {
      const r = 60 + rand() ** 2 * 330;
      g.globalAlpha = alpha * (0.25 + rand() * 0.55);
      g.save(); g.translate(rand() * track.w, rand() * track.h); g.rotate(rand() * TAU); g.scale(1, 0.4 + rand() * 0.5);
      g.drawImage(spot, -r, -r, r * 2, r * 2); g.restore();
    }
  }
  g.globalAlpha = 1;
  if (theme.dunes) dunes(g, track, rand);
  else drifts(g, track, theme, rand);
  if (theme.ice) lake(g, track, rand);
  if (theme.pond) pond(g, track, rand);

  g.lineJoin = 'round';
  const { main, alts, pit } = track;
  // Pobocze i zaspy po obu stronach
  for (const road of [...alts, main]) {
    for (const [w, color, a] of [[78, theme.shade, 0.16], [52, theme.shade, 0.26], [34, theme.bank, 0.85], [16, theme.shade, 0.4]]) {
      g.globalAlpha = a; g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = road.half * 2 + w * (road === main ? 1 : 0.6);
      trace(g, road, 0, road.closed ? road.n : road.n - 1); g.stroke();
    }
  }
  g.globalAlpha = 1;
  // Serwis przylega do drogi, więc idzie pod nią
  g.lineCap = 'round'; g.strokeStyle = '#3f4559'; g.lineWidth = pit.half * 2; trace(g, main, pit.from, pit.to, pit.lat); g.stroke();
  for (const road of alts) lane(g, road, theme, rand);
  surface(g, main, rand);
  startLine(g, track);
  boxes(g, track);
  return c;
}

function dunes(g, track, rand) {
  g.lineCap = 'round';
  for (let y = -40; y < track.h + 60; y += 17) {
    const phase = rand() * 6;
    for (const [dy, color, w] of [[0, 'rgba(140,92,56,.2)', 5], [-5, 'rgba(255,236,188,.3)', 3.4]]) {
      g.strokeStyle = color; g.lineWidth = w; g.beginPath();
      for (let x = -20; x <= track.w + 20; x += 34) g.lineTo(x, y + dy + Math.sin(x * 0.006 + y * 0.009) * 34 + Math.sin(x * 0.021 + phase * 0.12 + y * 0.03) * 7);
      g.stroke();
    }
  }
}

/** Zawiane bruzdy i ślady zwierząt. */
function drifts(g, track, theme, rand) {
  g.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const [x, y, len] = [rand() * track.w, rand() * track.h, 40 + rand() * 170];
    g.globalAlpha = 0.1 + rand() * 0.2;
    g.strokeStyle = rand() < 0.5 ? theme.bank : theme.shade;
    g.lineWidth = 2 + rand() * 6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.5, y - 10 + rand() * 20, x + len, y + 14 * (rand() - 0.5)); g.stroke();
  }
  g.fillStyle = theme.shade;
  for (let i = 0; i < 22; i++) {
    let [x, y, a] = [rand() * track.w, rand() * track.h, rand() * TAU];
    g.globalAlpha = 0.34;
    for (let k = 0; k < 40; k++) { a += (rand() - 0.5) * 0.24; x += Math.cos(a) * 15; y += Math.sin(a) * 15; const s = k % 2 ? 4 : -4; g.beginPath(); g.ellipse(x - Math.sin(a) * s, y + Math.cos(a) * s, 3, 2, a, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;
}

/** Zamarznięta tafla wszędzie tam, gdzie trasa idzie po lodzie. */
function lake(g, track, rand) {
  const { main } = track;
  const spots = [];
  for (let i = 0; i < main.n; i += 3) if (main.surf[i] === ICE) spots.push([main.x[i], main.y[i], 250 + rand() * 60]);
  const fill = (grow, color) => { g.fillStyle = color; g.beginPath(); for (const [x, y, r] of spots) { g.moveTo(x + r + grow, y); g.arc(x, y, r + grow, 0, TAU); } g.fill(); };
  fill(26, 'rgba(240,247,255,.9)'); fill(10, '#a9c8ea'); fill(0, '#6fa4d6');
  g.save(); g.beginPath(); for (const [x, y, r] of spots) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.clip();
  const deep = glowSprite('#2d5f9e', 96);
  const pale = glowSprite('#d6f0ff', 96);
  for (let i = 0; i < 130; i++) { const s = spots[(rand() * spots.length) | 0]; const r = 70 + rand() * 200; g.globalAlpha = 0.16 + rand() * 0.3; g.drawImage(i % 3 ? deep : pale, s[0] - r + (rand() - 0.5) * 420, s[1] - r + (rand() - 0.5) * 420, r * 2, r * 2); }
  for (let i = 0; i < 170; i++) {
    const s = spots[(rand() * spots.length) | 0];
    let [x, y, a] = [s[0] + (rand() - 0.5) * 460, s[1] + (rand() - 0.5) * 460, rand() * TAU];
    g.globalAlpha = 0.24 + rand() * 0.34; g.strokeStyle = '#e8f8ff'; g.lineWidth = 0.9 + rand() * 1.8; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += (rand() - 0.5) * 1.1; x += Math.cos(a) * 36; y += Math.sin(a) * 36; g.lineTo(x, y); } g.stroke();
  }
  g.restore();
  g.globalAlpha = 1;
}

/** Oczko wodne w środku największej pustej przestrzeni przy trasie. */
function pond(g, track, rand) {
  const [cx, cy] = emptiest(track);
  track.pond = [cx, cy, 190];
  const blob = (k, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; const r = (190 + Math.sin(a * 3 + 1) * 22 + Math.sin(a * 5) * 12) * k; g.lineTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 0.86); } g.fill(); };
  blob(1.3, 'rgba(120,150,74,.45)'); blob(1.16, 'rgba(94,136,72,.6)'); blob(1.03, '#e9cf98'); blob(0.96, '#2f8f9e'); blob(0.8, '#1f7488'); blob(0.5, '#185e76');
  g.strokeStyle = 'rgba(255,230,210,.4)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 24; i++) { const [x, y] = [cx + (rand() - 0.5) * 300, cy + (rand() - 0.5) * 210]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16 + rand() * 30, y); g.stroke(); }
}

function emptiest(track) {
  let best = [track.w / 2, track.h / 2];
  let far = 0;
  for (let x = 300; x < track.w - 260; x += 60) for (let y = 300; y < track.h - 260; y += 60) {
    let d = Infinity;
    for (const r of track.roads) for (let i = 0; i < r.n; i += 2) d = Math.min(d, Math.hypot(r.x[i] - x, r.y[i] - y) - r.half);
    if (d > far) { far = d; best = [x, y]; }
  }
  return best;
}

/** Główna droga: nawierzchnia, a na niej setki smug wzdłuż jazdy, dzięki którym czuć kierunek i prędkość. */
function surface(g, road, rand) {
  const parts = runs(road);
  for (const [from, to, surf] of parts) {
    const look = ROADS[surf];
    g.lineCap = parts.length > 1 ? 'round' : 'butt';
    g.strokeStyle = look.base; g.lineWidth = road.half * 2; trace(g, road, from, to); g.stroke();
  }
  for (const [from, to, surf] of parts) {
    const look = ROADS[surf];
    g.lineCap = 'round';
    // Wyjeżdżona linia jazdy jest ciemniejsza na asfalcie, a gładsza na śniegu
    for (const [w, a] of [[86, 0.1], [54, 0.14], [26, 0.14]]) { g.globalAlpha = a; g.strokeStyle = look.worn[1]; g.lineWidth = w; trace(g, road, from, to, (j) => road.line[wrap(j, road.n)] * 0.86); g.stroke(); }
    const long = to - from;
    for (let k = 0; k < Math.max(40, long * 2.6); k++) {
      const len = 5 + Math.floor(rand() * 26);
      const at = from + Math.floor(rand() * Math.max(1, long - len));
      const off = (rand() * 2 - 1) * (road.half - 7);
      const sway = (rand() - 0.5) * 12;
      g.globalAlpha = look.ruts * (0.45 + rand());
      g.strokeStyle = look.worn[rand() < 0.5 ? 0 : 1];
      g.lineWidth = 1 + rand() * (surf === ASPHALT ? 3 : 5);
      trace(g, road, at, Math.min(to, at + len), (j) => off + Math.sin((j - at) * 0.2) * sway); g.stroke();
    }
    if (surf === MUD) puddles(g, road, from, to, rand);
    if (surf === ICE) cracks(g, road, from, to, rand);
  }
  g.globalAlpha = 1;
  // Przejścia między nawierzchniami rozsypane kleksami jednej na drugiej
  if (parts.length > 1) for (const [from, , surf] of parts) for (let k = 0; k < 90; k++) {
    const i = wrap(from + Math.round((rand() - 0.7) * 9), road.n);
    const off = (rand() * 2 - 1) * (road.half - 8);
    g.globalAlpha = 0.5; g.fillStyle = ROADS[surf].base; g.beginPath(); g.ellipse(road.x[i] - road.dy[i] * off, road.y[i] + road.dx[i] * off, 5 + rand() * 17, 3 + rand() * 8, Math.atan2(road.dy[i], road.dx[i]), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
}

function puddles(g, road, from, to, rand) {
  for (let k = 0; k < (to - from) / 6; k++) {
    const i = wrap(from + Math.floor(rand() * (to - from)), road.n);
    const off = (rand() * 2 - 1) * (road.half - 22);
    g.save(); g.translate(road.x[i] - road.dy[i] * off, road.y[i] + road.dx[i] * off); g.rotate(Math.atan2(road.dy[i], road.dx[i]));
    const w = 13 + rand() * 30;
    g.globalAlpha = 0.6; g.fillStyle = '#3c2a1e'; g.beginPath(); g.ellipse(0, 0, w + 3, w * 0.36 + 2, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.75; g.fillStyle = '#8fa3b8'; g.beginPath(); g.ellipse(0, 0, w, w * 0.32, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.6; g.fillStyle = '#dbe6f2'; g.beginPath(); g.ellipse(-w * 0.24, -w * 0.08, w * 0.44, w * 0.09, 0, 0, TAU); g.fill();
    g.restore();
  }
}

function cracks(g, road, from, to, rand) {
  g.strokeStyle = '#eefaff';
  for (let k = 0; k < (to - from) / 3; k++) {
    const i = wrap(from + Math.floor(rand() * (to - from)), road.n);
    const off = (rand() * 2 - 1) * (road.half - 10);
    let [x, y, a] = [road.x[i] - road.dy[i] * off, road.y[i] + road.dx[i] * off, rand() * TAU];
    g.globalAlpha = 0.3 + rand() * 0.4; g.lineWidth = 0.8 + rand() * 1.4; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 4; j++) { a += (rand() - 0.5) * 1.4; x += Math.cos(a) * 17; y += Math.sin(a) * 17; g.lineTo(x, y); } g.stroke();
  }
}

/** Boczna droga: dwie koleiny i trochę kamieni. */
function lane(g, road, theme, rand) {
  const [base, dark, light] = theme.trail;
  g.lineCap = 'round'; g.globalAlpha = 1; g.strokeStyle = base; g.lineWidth = road.half * 2; trace(g, road, 0, road.n - 1); g.stroke();
  for (const s of [-1, 1]) for (const [w, a, c] of [[24, 0.35, dark], [11, 0.4, dark], [4, 0.4, light]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; trace(g, road, 0, road.n - 1, (j) => s * 19 + Math.sin(j * 0.7 + s) * 3 + (w === 4 ? 12 * s : 0)); g.stroke(); }
  for (let k = 0; k < road.n * 9; k++) {
    const i = Math.floor(rand() * road.n);
    const off = (rand() * 2 - 1) * (road.half - 4);
    g.globalAlpha = 0.3 + rand() * 0.4; g.fillStyle = rand() < 0.5 ? dark : light;
    g.beginPath(); g.ellipse(road.x[i] - road.dy[i] * off, road.y[i] + road.dx[i] * off, 1 + rand() * 3.6, 1 + rand() * 2.4, rand() * TAU, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
}

function startLine(g, { main }) {
  g.save();
  g.translate(main.x[0], main.y[0]);
  g.rotate(Math.atan2(main.dy[0], main.dx[0]));
  const size = 11;
  for (let c = 0; c < 3; c++) for (let r = 0; r * size < main.half * 2; r++) { g.fillStyle = (c + r) % 2 ? '#f7f8ff' : '#20243a'; g.fillRect(c * size, -main.half + r * size, size, Math.min(size, main.half * 2 - r * size)); }
  g.restore();
  // Pola startowe, tak jak ustawia auta sim.js
  g.strokeStyle = 'rgba(250,252,255,.72)'; g.lineWidth = 2.6; g.lineCap = 'butt';
  for (let place = 0; place < 20; place++) {
    const i = main.n - 3 - Math.floor(place / 3) * 3 - (place % 3);
    const lat = ((place % 3) - 1) * (main.half - 40);
    g.save(); g.translate(main.x[i] - main.dy[i] * lat, main.y[i] + main.dx[i] * lat); g.rotate(Math.atan2(main.dy[i], main.dx[i]));
    g.beginPath(); g.moveTo(16, -17); g.lineTo(27, -17); g.lineTo(27, 17); g.lineTo(16, 17); g.stroke(); g.restore();
  }
}

/** Serwis: żółte pole, skośne pasy i klucz. */
function boxes(g, { main, pit }) {
  const mid = Math.round((pit.from + pit.to) / 2);
  const long = ((pit.to - pit.from) * STEP) / 2 + 20;
  g.save();
  g.translate(main.x[mid] - main.dy[mid] * pit.lat, main.y[mid] + main.dx[mid] * pit.lat);
  g.rotate(Math.atan2(main.dy[mid], main.dx[mid]));
  g.save(); g.beginPath(); g.roundRect(-long, -26, long * 2, 52, 10); g.clip();
  g.fillStyle = '#343a50'; g.fillRect(-long, -26, long * 2, 52);
  g.strokeStyle = 'rgba(255,200,60,.75)'; g.lineWidth = 7;
  for (const s of [-1, 1]) for (let x = 0; x < 5; x++) { g.beginPath(); g.moveTo(s * (long - x * 16), -30); g.lineTo(s * (long - x * 16) - 20, 30); g.stroke(); }
  g.restore();
  g.strokeStyle = '#ffcf4a'; g.lineWidth = 3.4; g.beginPath(); g.roundRect(-long, -26, long * 2, 52, 10); g.stroke();
  wrench(g, 0, 0, 15, '#ffe9a8');
  g.restore();
}

export function wrench(g, x, y, r, color) {
  g.save(); g.translate(x, y); g.rotate(-0.78); g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = r * 0.36;
  g.beginPath(); g.moveTo(-r * 0.55, 0); g.lineTo(r * 0.45, 0); g.stroke();
  g.lineWidth = r * 0.3; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.95, 0, r * 0.4, s > 0 ? 0.8 : Math.PI + 0.8, s > 0 ? TAU - 0.8 : Math.PI * 3 - 0.8); g.stroke(); }
  g.restore();
}

// ---------- rzeczy przy drodze ----------

/** Rozstawia ozdoby. Zawsze tak samo, bo losowość bierze się z nazwy trasy. */
export function furnish(track) {
  const theme = themeOf(track);
  const { main, pit } = track;
  const rand = seeded(track.main.n * 31 + track.id.length);
  const items = [];
  const taken = [];
  if (track.pond) taken.push([track.pond[0], track.pond[1], 200]);
  const clear = (x, y, r, gap = 6) => {
    if (x < -20 || y < -20 || x > track.w + 20 || y > track.h + 20) return false;
    for (let a = 0; a < 8; a++) for (const k of [0.55, 1]) if (surfaceAt(track, x + Math.cos(a * 0.785) * r * k, y + Math.sin(a * 0.785) * r * k) !== OFF) return false;
    if (surfaceAt(track, x, y) !== OFF) return false;
    return taken.every(([tx, ty, tr]) => (tx - x) ** 2 + (ty - y) ** 2 > ((tr + r) * 0.82 + gap) ** 2);
  };
  const put = (kind, x, y, a = 0, s = 1) => { const p = PROPS[kind]; items.push({ kind, k: Math.floor(rand() * p.kinds), x, y, a, s, over: !!p.over, r: p.box * s }); taken.push([x, y, p.r * s]); };
  const side = (i, lat) => [main.x[i] - main.dy[i] * lat, main.y[i] + main.dx[i] * lat];
  const face = (i, lat) => Math.atan2(main.dy[i], main.dx[i]) + (lat > 0 ? Math.PI : 0);

  if (theme.set === 'bethlehem') { const [x, y] = emptiest(track); put('stable', x, y); for (let i = 0; i < 7; i++) { const a = 0.4 + i * 0.4; put(i % 3 ? 'sheep' : 'camel', x + Math.cos(a) * 150, y + 30 + Math.sin(a) * 90, a + Math.PI); } track.star = [x, y]; }
  if (theme.set === 'town') { const [x, y] = emptiest(track); put('tree', x, y, 0, 1.9); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; if (clear(x + Math.cos(a) * 190, y + Math.sin(a) * 150, 40)) put('stall', x + Math.cos(a) * 190, y + Math.sin(a) * 150, a - Math.PI / 2); } for (let i = 0; i < 16; i++) { const a = rand() * TAU; put('person', x + Math.cos(a) * 128, y + Math.sin(a) * 104, rand() * TAU); } }
  // Kibice przy starcie i na zakrętach, za barierkami
  for (let j = -26; j < 34; j += 1) for (const s of [-1, 1]) {
    if (s === pit.side && j > -4 && j < 22) continue;
    if (rand() < 0.62) { const i = wrap(j, main.n); const lat = s * (main.half + 66 + rand() * 26); const [x, y] = side(i, lat); if (clear(x, y, 10, 1)) put('person', x, y, face(i, lat) + (rand() - 0.5) * 0.5, 1.15); }
  }
  for (let i = 0; i < main.n; i += 2) for (const [q, s] of [[0, -1], [1, 1]]) {
    if (!track.rails[q][i] || rand() < 0.45) continue;
    const lat = s * (main.half + 74 + rand() * 18); const [x, y] = side(i, lat);
    if (clear(x, y, 10, 1)) put('person', x, y, face(i, lat) + (rand() - 0.5) * 0.5, 1.15);
  }
  if (theme.near.includes('lamp')) for (let i = 6; i < main.n; i += 13) {
    const s = (i / 13) & 1 ? 1 : -1; const lat = s * (main.half + 24);
    const [x, y] = side(i, lat);
    if (surfaceAt(track, x, y) === OFF && surfaceAt(track, x + 10, y) === OFF) { put('lamp', x, y, face(i, lat) + Math.PI / 2, 1.25); items.at(-1).lit = true; }
  }
  if (theme.ice) for (let n = 0, t = 0; n < 8 && t < 900; t++) { const i = Math.floor(rand() * main.n); if (main.surf[i] !== ICE) continue; const lat = (rand() < 0.5 ? -1 : 1) * (main.half + 80 + rand() * 60); const [x, y] = side(i, lat); if (clear(x, y, 40)) { put(n % 4 === 3 ? 'boat' : 'fisher', x, y, rand() * TAU); n++; } }

  // Reszta: im dalej od drogi, tym gęściej
  const bag = theme.wild.flatMap(([kind, weight]) => Array(weight).fill(kind));
  for (let n = 0, tries = 0; n < theme.many && tries < theme.many * 30; tries++) {
    const kind = bag[Math.floor(rand() * bag.length)];
    const p = PROPS[kind];
    const s = (p.over ? 0.8 : 0.9) + rand() * (p.turn === 'road' ? 0.12 : 0.5);
    const [x, y] = [rand() * track.w, rand() * track.h];
    if (theme.ice && onIce(track, x, y)) continue;
    if (!clear(x, y, p.r * s * 0.94)) continue;
    let a = 0;
    if (p.turn === 'any') a = rand() * TAU;
    else if (p.turn === 'road') { const i = closest(main, x, y); a = Math.atan2(main.dy[i], main.dx[i]); }
    else if (!p.over && kind !== 'snowman') a = rand() * TAU;
    put(kind, x, y, a, s);
    n++;
  }
  // Skrytka z kariery stoi pod drzewkiem, trochę innym niż pozostałe
  items.push({ kind: theme.dunes ? 'bush' : 'gold', k: 0, x: track.secret.x, y: track.secret.y, a: 0, s: 1.25, over: true, r: 84 });
  return items;
}

const onIce = (track, x, y) => { const { main } = track; for (let i = 0; i < main.n; i += 3) if (main.surf[i] === ICE && (main.x[i] - x) ** 2 + (main.y[i] - y) ** 2 < 320 ** 2) return true; return false; };
const closest = (road, x, y) => { let b = 0; let d = Infinity; for (let i = 0; i < road.n; i += 2) { const q = (road.x[i] - x) ** 2 + (road.y[i] - y) ** 2; if (q < d) { d = q; b = i; } } return b; };

/** Cienie ozdób zostają na podłożu na stałe. Światło pada z lewej góry. */
export function bakeShadows(g, items, theme) {
  const soft = glowSprite(theme.shadow.replace(/,[^,]*\)$/, ',1)'), 128);
  const k = Number(theme.shadow.match(/([\d.]+)\)$/)[1]);
  for (const it of items) {
    const r = it.r * (it.over ? 0.98 : 0.82);
    const d = it.over ? r * 0.34 : r * 0.16;
    g.globalAlpha = k * 1.9;
    g.drawImage(soft, it.x - r * 1.16 + d, it.y - r * 1.16 + d * 1.1, r * 2.32, r * 2.32);
  }
  g.globalAlpha = 1;
}

// ---------- krawędzie drogi: rysowane co klatkę, więc zawsze ostre ----------

/** Kawałki krawędzi po 14 próbek z gotowymi ścieżkami, żeby rysować tylko te w kadrze. */
export function edges(track) {
  const theme = themeOf(track);
  const { main, rails, alts, pit } = track;
  const list = [];
  const open = (i, s) => {
    // Bez krawężnika tam, gdzie odchodzi boczna droga, jest serwis albo krzyżują się drogi
    const [x, y] = [main.x[i] - main.dy[i] * (main.half + 16) * s, main.y[i] + main.dx[i] * (main.half + 16) * s];
    return surfaceAt(track, x, y) !== OFF;
  };
  const bend = (i) => { const [a, b] = [wrap(i - 4, main.n), wrap(i + 4, main.n)]; return Math.atan2(main.dx[a] * main.dy[b] - main.dy[a] * main.dx[b], main.dx[a] * main.dx[b] + main.dy[a] * main.dy[b]); };
  const at = (i, lat) => [main.x[i] - main.dy[i] * lat, main.y[i] + main.dx[i] * lat];
  const quad = (path, i, a, b) => { const j = wrap(i + 1, main.n); path.moveTo(...at(i, a)); path.lineTo(...at(j, a)); path.lineTo(...at(j, b)); path.lineTo(...at(i, b)); path.closePath(); };
  for (let from = 0; from < main.n; from += 14) {
    const c = { line: new Path2D(), red: new Path2D(), white: new Path2D(), rail: new Path2D(), posts: [], bulbs: [] };
    const mid = wrap(from + 7, main.n);
    Object.assign(c, { x: main.x[mid], y: main.y[mid], r: 14 * STEP * 0.62 + main.half + 70 });
    for (let i = from; i < Math.min(main.n, from + 14); i++) {
      const j = wrap(i + 1, main.n);
      const hard = main.surf[i] === ASPHALT;
      for (const s of [-1, 1]) {
        if (!open(i, s) && !open(j, s)) {
          const curve = Math.abs(bend(i)) > 0.26;
          if (hard && curve) quad(i % 2 ? c.red : c.white, i, s * (main.half - 7), s * (main.half + 5));
          else if (hard) { c.line.moveTo(...at(i, s * (main.half - 6))); c.line.lineTo(...at(j, s * (main.half - 6))); }
          else if (i % 5 === 0) c.posts.push([...at(i, s * (main.half + 4)), i % 2]);
        }
        const q = s < 0 ? 0 : 1;
        if (rails[q][i]) {
          const lat = s * rails[q][i];
          if (rails[q][j]) { c.rail.moveTo(...at(i, lat)); c.rail.lineTo(...at(j, lat)); }
          c.bulbs.push([...at(i, lat), i]);
        }
      }
    }
    list.push(c);
  }
  return { list, theme };
}
