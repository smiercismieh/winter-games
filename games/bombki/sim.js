// Bombki: czysta symulacja. Plansza 15 na 11 pól, pola w stanie jako jeden napis, żeby migawka była mała.
import { BTN } from '../../shared/constants.js';

export const WORLD = { w: 1240, h: 800, margin: 0 };
export const CELL = 64;
export const COLS = 15;
export const ROWS = 11;
export const OX = (WORLD.w - COLS * CELL) / 2;
export const OY = WORLD.h - ROWS * CELL - 20;
export const FUSE = 150;
export const BLAST = 26;
export const READY = 70;
export const END = 130;
export const STORM = 60 * 40; // po tym czasie śnieg zasypuje planszę od brzegów
export const FILL_EVERY = 10;
export const targetOf = (players) => (players > 2 ? 2 : 3);
const PROTECT = 100;

// Pola: '.' puste, '#' choinka, 'x' prezent, '%' zaspa, a dalej ulepszenia
export const ITEMS = 'bfsh'; // więcej bombek, dłuższy zasięg, szybkość, szalik (ochrona)
export const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // dół, lewo, góra, prawo
const CORNERS = [[0, 0], [COLS - 1, ROWS - 1], [COLS - 1, 0], [0, ROWS - 1]];

export const at = (c, r) => r * COLS + c;
export const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
export const cx = (c) => OX + (c + 0.5) * CELL;
export const cy = (r) => OY + (r + 0.5) * CELL;
export const colOf = (x) => Math.max(0, Math.min(COLS - 1, Math.floor((x - OX) / CELL)));
export const rowOf = (y) => Math.max(0, Math.min(ROWS - 1, Math.floor((y - OY) / CELL)));
export const solid = (ch) => ch === '#' || ch === 'x' || ch === '%';
export const speedOf = (p) => 3.1 + p.s * 0.55;

/** Kolejność zasypywania: spirala od brzegu do środka. */
export const SPIRAL = (() => {
  const out = [];
  let [l, t, r, b] = [0, 0, COLS - 1, ROWS - 1];
  while (l <= r && t <= b) {
    for (let c = l; c <= r; c++) out.push([c, t]);
    for (let y = t + 1; y <= b; y++) out.push([r, y]);
    if (b > t) for (let c = r - 1; c >= l; c--) out.push([c, b]);
    if (r > l) for (let y = b - 1; y > t; y--) out.push([l, y]);
    l++; t++; r--; b--;
  }
  return out;
})();
/** Każda runda zaczyna zasypywanie z innego rogu. */
export const stormCell = (s, i) => {
  const [c, r] = SPIRAL[i];
  return [s.spin & 1 ? COLS - 1 - c : c, s.spin & 2 ? ROWS - 1 - r : r];
};

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const put = (s, i, ch) => { s.grid = s.grid.slice(0, i) + ch + s.grid.slice(i + 1); };

export function create(seed, players = 2) {
  const s = { seed: seed | 0, score: Array(players).fill(0), winner: null, round: 0, phase: 'ready', t: 0, grid: '', spin: 0, fill: 0, best: null, bombs: [], blasts: [], players: Array(players).fill(null) };
  newRound(s);
  return s;
}

function newRound(s) {
  s.round++;
  s.phase = 'ready';
  s.t = 0;
  s.fill = 0;
  s.best = null;
  s.spin = (random(s) * 4) | 0;
  s.bombs = [];
  s.blasts = [];
  // Losujemy ćwiartkę i odbijamy, więc każdy róg jest tak samo dobry
  const grid = Array(COLS * ROWS).fill('.');
  for (let r = 0; r <= ROWS >> 1; r++) {
    for (let c = 0; c <= COLS >> 1; c++) {
      const free = c + r <= 1;
      const ch = c % 2 && r % 2 ? '#' : !free && random(s) < 0.72 ? 'x' : '.';
      for (const [x, y] of [[c, r], [COLS - 1 - c, r], [c, ROWS - 1 - r], [COLS - 1 - c, ROWS - 1 - r]]) grid[at(x, y)] = ch;
    }
  }
  s.grid = grid.join('');
  s.players = s.players.map((_, i) => {
    // Rogi zmieniają się co rundę, więc nikt nie ma na stałe lepszego miejsca
    const [c, r] = CORNERS[(i + s.round - 1) % s.players.length];
    return { x: cx(c), y: cy(r), d: 0, m: 0, a: 1, n: 1, r: 2, s: 0, h: 0, i: 0, b: 0 };
  });
}

export const bombAt = (s, c, r) => s.bombs.find((b) => b.c === c && b.r === r);
const open = (s, c, r) => inside(c, r) && !solid(s.grid[at(c, r)]) && !bombAt(s, c, r);

/** Ruch po siatce: postać sama dosuwa się do środka przejścia, więc zakręty wychodzą bez celowania. */
function walk(s, p, dir) {
  const [dx, dy] = DIRS[dir];
  const main = dx ? 'x' : 'y';
  const side = dx ? 'y' : 'x';
  const c = colOf(p.x);
  const r = rowOf(p.y);
  const mid = { x: cx(c), y: cy(r) };
  const sign = dx || dy;
  let budget = speedOf(p);
  const ahead = open(s, c + dx, r + dy);
  const room = (mid[main] - p[main]) * sign; // ile zostało do środka pola
  if (!ahead && room <= 0.01) {
    // Ściana przed nosem: zsuń się do sąsiedniego przejścia, jeśli stoisz blisko niego
    const off = p[side] - mid[side];
    if (Math.abs(off) < 10) return false;
    const [sc, sr] = dx ? [c, r + Math.sign(off)] : [c + Math.sign(off), r];
    if (!open(s, sc, sr) || !open(s, sc + dx, sr + dy)) return false;
    p[side] += Math.sign(off) * budget;
    return true;
  }
  const off = mid[side] - p[side];
  const slide = Math.min(budget, Math.abs(off));
  p[side] += Math.sign(off) * slide;
  budget -= slide;
  p[main] += sign * (ahead ? budget : Math.min(budget, room));
  return true;
}

function steer(s, p, bits) {
  const h = !!(bits & BTN.right) - !!(bits & BTN.left);
  const v = !!(bits & BTN.down) - !!(bits & BTN.up);
  p.m = 0;
  if (!h && !v) return;
  const hd = h < 0 ? 1 : 3;
  const vd = v < 0 ? 2 : 0;
  // Dwa klawisze naraz: skręcamy, gdy tylko się da
  const order = !h ? [vd] : !v ? [hd] : p.d % 2 ? [vd, hd] : [hd, vd];
  for (const d of order) {
    if (walk(s, p, d)) { p.d = d; p.m = 1; return; }
  }
  p.d = order[0];
}

/** Które pola obejmie wybuch. Prezent zatrzymuje promień, ale sam znika. */
export function reach(grid, c, r, range) {
  const arms = [0, 0, 0, 0];
  const gifts = [];
  DIRS.forEach(([dx, dy], d) => {
    for (let i = 1; i <= range; i++) {
      const [x, y] = [c + dx * i, r + dy * i];
      if (!inside(x, y)) return;
      const ch = grid[at(x, y)];
      if (ch === '#' || ch === '%') return;
      arms[d] = i;
      if (ch === 'x') { gifts.push([x, y]); return; }
    }
  });
  return { arms, gifts };
}

export const covers = (b, c, r) => (b.c === c && b.r === r)
  || (b.c === c && r > b.r && r - b.r <= b.arms[0]) || (b.r === r && c < b.c && b.c - c <= b.arms[1])
  || (b.c === c && r < b.r && b.r - r <= b.arms[2]) || (b.r === r && c > b.c && c - b.c <= b.arms[3]);

function explode(s, bomb, out) {
  const { arms, gifts } = reach(s.grid, bomb.c, bomb.r, bomb.p);
  const blast = { c: bomb.c, r: bomb.r, arms, t: BLAST, o: bomb.o };
  s.blasts.push(blast);
  out.push({ type: 'boom', k: at(bomb.c, bomb.r), c: bomb.c, r: bomb.r, arms, o: bomb.o });
  for (const [c, r] of gifts) {
    const lucky = random(s) < 0.42;
    put(s, at(c, r), lucky ? ITEMS[[0, 0, 0, 1, 1, 1, 2, 2, 3][(random(s) * 9) | 0]] : '.');
    out.push({ type: 'gift', k: at(c, r), c, r });
  }
  // Ulepszenia na drodze wybuchu przepadają
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (ITEMS.includes(s.grid[at(c, r)]) && covers(blast, c, r) && !gifts.some(([x, y]) => x === c && y === r)) put(s, at(c, r), '.');
    }
  }
  for (const b of s.bombs) if (covers(blast, b.c, b.r)) b.t = Math.min(b.t, 5);
}

function kill(s, i, out) {
  const p = s.players[i];
  p.a = 0;
  p.m = 0;
  out.push({ type: 'die', k: i, x: p.x, y: p.y, sure: true });
}

export function step(s, inputs) {
  const out = [];
  s.t++;
  if (s.phase === 'ready') {
    if (s.t >= READY) { s.phase = 'play'; s.t = 0; }
    s.players.forEach((p, i) => { p.b = inputs[i] & (BTN.a | BTN.b) ? 1 : 0; });
    return out;
  }

  s.players.forEach((p, i) => {
    if (!p.a) return;
    const bits = inputs[i];
    if (p.i > 0) p.i--;
    steer(s, p, bits);
    const c = colOf(p.x);
    const r = rowOf(p.y);
    const press = bits & (BTN.a | BTN.b) ? 1 : 0;
    if (press && !p.b && s.phase === 'play' && !bombAt(s, c, r) && s.bombs.filter((b) => b.o === i).length < p.n) {
      s.bombs.push({ c, r, t: FUSE, p: p.r, o: i });
      out.push({ type: 'place', k: at(c, r) * 4 + i, c, r });
    }
    p.b = press;
    const ch = s.grid[at(c, r)];
    if (ITEMS.includes(ch)) {
      if (ch === 'b') p.n = Math.min(6, p.n + 1);
      if (ch === 'f') p.r = Math.min(8, p.r + 1);
      if (ch === 's') p.s = Math.min(4, p.s + 1);
      if (ch === 'h') p.h = 1;
      put(s, at(c, r), '.');
      out.push({ type: 'item', k: at(c, r), c, r, item: ch, o: i });
    }
  });

  for (const b of s.blasts) b.t--;
  s.blasts = s.blasts.filter((b) => b.t > 0);
  for (const b of s.bombs) b.t--;
  for (let i = s.bombs.findIndex((b) => b.t <= 0); i >= 0; i = s.bombs.findIndex((b) => b.t <= 0)) explode(s, s.bombs.splice(i, 1)[0], out);

  if (s.phase === 'play' && s.t >= STORM && (s.t - STORM) % FILL_EVERY === 0 && s.fill < SPIRAL.length) {
    const [c, r] = stormCell(s, s.fill++);
    if (s.grid[at(c, r)] !== '#') {
      put(s, at(c, r), '%');
      s.bombs = s.bombs.filter((b) => b.c !== c || b.r !== r);
      out.push({ type: 'snow', k: at(c, r), c, r });
      s.players.forEach((p, i) => { if (p.a && colOf(p.x) === c && rowOf(p.y) === r) kill(s, i, out); });
    }
  }

  s.players.forEach((p, i) => {
    if (!p.a || p.i > 0 || s.phase !== 'play') return;
    const c = colOf(p.x);
    const r = rowOf(p.y);
    if (!s.blasts.some((b) => b.t > 4 && covers(b, c, r))) return;
    if (p.h) {
      p.h = 0;
      p.i = PROTECT;
      out.push({ type: 'saved', k: i, x: p.x, y: p.y });
    } else kill(s, i, out);
  });

  const alive = s.players.map((p, i) => i).filter((i) => s.players[i].a);
  if (s.phase === 'play' && alive.length <= 1 && s.winner === null) {
    s.phase = 'end';
    s.t = 0;
    s.best = null;
    if (alive.length) {
      [s.best] = alive;
      s.score[s.best]++;
      out.push({ type: 'point', k: s.best, sure: true });
      if (s.score[s.best] >= targetOf(s.players.length)) {
        s.winner = s.best;
        out.push({ type: 'win', k: s.best, sure: true });
      }
    } else out.push({ type: 'draw', k: s.round, sure: true });
  } else if (s.phase === 'end' && s.t >= END && s.winner === null) {
    newRound(s);
    out.push({ type: 'round', k: s.round, sure: true });
  }
  return out;
}

export const tracked = (s) => s.players;
