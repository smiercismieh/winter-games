// Bot: wyobraża sobie kilka łuków przed sobą i wybiera ten, który najpóźniej kończy się zderzeniem i zostawia najwięcej lodu.
import { BTN } from '../../shared/constants.js';
import { BEAT, TURN, WORLD, drawing, eachSegment, shore, speedAt } from './sim.js';

const LEVELS = [
  { think: 16, sight: 48, blur: 30, foes: 0, chase: 0, slip: 0.08, flood: 0 },
  { think: 9, sight: 84, blur: 10, foes: 14, chase: 0.04, slip: 0.012, flood: 0 },
  { think: 5, sight: 132, blur: 0, foes: 26, chase: 0.1, slip: 0, flood: 0.5 },
];
const CELL = 10;
const COLS = Math.ceil(WORLD.w / CELL);
const ROWS = Math.ceil(WORLD.h / CELL);
/** Manewry: [skręt, przez ile ticków], potem prosto. */
const MOVES = [[0, 0], [-1, 8], [1, 8], [-1, 18], [1, 18], [-1, 32], [1, 32], [-1, 52], [1, 52], [-1, 80], [1, 80]];
const RAYS = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * CELL * 1.5, Math.sin((i / 12) * Math.PI * 2) * CELL * 1.5]);

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 7919 + 41) | 0, level, wait: 0, bits: 0, map: null };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

const BANKS = Uint8Array.from({ length: COLS * ROWS }, (_, i) => (shore(((i % COLS) + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL) > -14 ? 1 : 0));

/** Mapa zajętego lodu: brzeg na stałe, ślady od nowa przy każdym namyśle. */
function chart(s, me, cfg, mem) {
  const map = (mem.map ??= new Uint8Array(COLS * ROWS));
  map.set(BANKS);
  const dot = (x, y) => {
    const c = Math.floor((x - CELL / 2) / CELL);
    const r = Math.floor((y - CELL / 2) / CELL);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (r + j >= 0 && r + j < ROWS && c + i >= 0 && c + i < COLS) map[(r + j) * COLS + c + i] = 1;
  };
  const line = (x1, y1, x2, y2) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 7));
    for (let i = 0; i <= n; i++) dot(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n);
  };
  const v = speedAt(s.t);
  s.players.forEach((p, i) => {
    eachSegment(p, (x1, y1, x2, y2, n, gap) => { if (!gap && (i !== me || n > 1)) line(x1, y1, x2, y2); });
    if (i === me || !p.a) return;
    if (drawing(p)) line(p.lx, p.ly, p.x, p.y);
    if (cfg.foes) line(p.x, p.y, p.x + Math.cos(p.h) * v * cfg.foes, p.y + Math.sin(p.h) * v * cfg.foes);
  });
  return map;
}

const taken = (map, x, y) => {
  const c = Math.floor(x / CELL);
  const r = Math.floor(y / CELL);
  return c < 0 || r < 0 || c >= COLS || r >= ROWS || map[r * COLS + c] === 1;
};

/** Ile lodu da się objechać z tego miejsca, zanim zagrodzą drogę ślady. Liczy najwyżej limit pól. */
function pocket(map, x, y, limit) {
  const seen = new Uint8Array(map);
  const queue = [Math.floor(y / CELL) * COLS + Math.floor(x / CELL)];
  seen[queue[0]] = 1;
  for (let i = 0; i < queue.length && queue.length < limit; i++) {
    for (const d of [1, -1, COLS, -COLS]) {
      const at = queue[i] + d;
      if (!seen[at]) { seen[at] = 1; queue.push(at); }
    }
  }
  return queue.length;
}

export function bot(s, i, mem) {
  const me = s.players[i];
  if (!me.a || s.phase !== 'play') { mem.wait = 0; return 0; }
  if (--mem.wait > 0) return mem.bits;
  const cfg = LEVELS[mem.level];
  mem.wait = Math.round(cfg.think * (0.8 + rnd(mem) * 0.5));
  if (rnd(mem) < cfg.slip) return mem.bits; // zagapił się
  const map = chart(s, i, cfg, mem);
  const v = speedAt(s.t);
  const foe = s.players.filter((p, j) => j !== i && p.a).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
  let best = -Infinity;
  let pick = 0;
  for (const [turn, hold] of MOVES) {
    let { x, y, h, w } = me;
    let t = 0;
    for (; t < cfg.sight; t++) {
      w += ((t < hold ? turn * TURN : 0) - w) * 0.4;
      h += w;
      x += Math.cos(h) * v;
      y += Math.sin(h) * v;
      if (t % 2 && taken(map, x, y)) break;
    }
    // Ile wolnego lodu widać z końca łuku
    let room = 0;
    if (t >= cfg.sight) for (const [dx, dy] of RAYS) for (let k = 1; k < 20 && !taken(map, x + dx * k, y + dy * k); k++) room++;
    if (cfg.flood && t >= cfg.sight) room += pocket(map, x, y, 1800) * cfg.flood;
    let worth = t * 10 + room + (rnd(mem) - 0.5) * cfg.blur * 10 - hold * 0.15;
    if (foe && t >= cfg.sight) worth -= Math.hypot(foe.x + Math.cos(foe.h) * v * BEAT * 6 - x, foe.y + Math.sin(foe.h) * v * BEAT * 6 - y) * cfg.chase;
    if (worth > best) { best = worth; pick = turn; }
  }
  mem.bits = pick < 0 ? BTN.left : pick > 0 ? BTN.right : 0;
  return mem.bits;
}
