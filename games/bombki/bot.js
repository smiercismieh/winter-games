// Bot: liczy, które pola i kiedy wybuchną, i szuka drogi tak jak człowiek patrzący na planszę.
import { BTN } from '../../shared/constants.js';
import { BLAST, CELL, COLS, DIRS, FILL_EVERY, ITEMS, ROWS, STORM, at, bombAt, colOf, covers, cx, cy, inside, reach, rowOf, solid, speedOf, stormCell } from './sim.js';

const LEVELS = [
  { think: 28, blind: 0.4, attack: 0.25, rest: 110, greed: 0.7, storm: 3, trap: 0 },
  { think: 11, blind: 0.04, attack: 0.75, rest: 24, greed: 1, storm: 10, trap: 12 },
  { think: 5, blind: 0, attack: 1, rest: 0, greed: 1.15, storm: 18, trap: 30 },
];
const KEYS = [BTN.down, BTN.left, BTN.up, BTN.right];
const N = COLS * ROWS;

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 7919 + 17) | 0, level, wait: 0, path: [], bomb: false, rest: 0, blind: -1 };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

/** Dla każdego pola: za ile ticków trafi je wybuch (0 = właśnie trwa) i kiedy będzie znowu bezpiecznie. */
function dangers(s, ahead, extra) {
  const soon = new Float32Array(N).fill(Infinity);
  const bombs = [...s.bombs, ...(extra ? [extra] : [])].map((b) => ({ c: b.c, r: b.r, t: b.t, arms: reach(s.grid, b.c, b.r, b.p).arms }));
  // Bombka trafiona przez inną wybucha razem z nią
  for (let pass = 0; pass < 3; pass++) for (const a of bombs) for (const b of bombs) if (a.t < b.t && covers(a, b.c, b.r)) b.t = a.t + 5;
  const mark = (b, t) => {
    soon[at(b.c, b.r)] = Math.min(soon[at(b.c, b.r)], t);
    DIRS.forEach(([dx, dy], d) => { for (let i = 1; i <= b.arms[d]; i++) { const k = at(b.c + dx * i, b.r + dy * i); soon[k] = Math.min(soon[k], t); } });
  };
  for (const b of bombs) mark(b, Math.max(1, b.t));
  for (const b of s.blasts) mark(b, 0);
  // Zaspy: pola, które zaraz zasypie śnieg
  if (s.t > STORM - 200) {
    for (let i = s.fill; i < Math.min(N, s.fill + ahead); i++) {
      const [c, r] = stormCell(s, i);
      const t = Math.max(1, STORM + i * FILL_EVERY - s.t);
      soon[at(c, r)] = Math.min(soon[at(c, r)], t);
    }
  }
  return soon;
}

/** Przeszukiwanie wszerz z czasem dojścia. Zwraca czas i poprzednika dla każdego pola. */
function explore(s, me, soon, pace, extra) {
  const time = new Float32Array(N).fill(Infinity);
  const from = new Int16Array(N).fill(-1);
  const start = at(colOf(me.x), rowOf(me.y));
  time[start] = 0;
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q];
    const c = k % COLS;
    const r = (k / COLS) | 0;
    for (const [dx, dy] of DIRS) {
      const [x, y] = [c + dx, r + dy];
      const n = at(x, y);
      if (!inside(x, y) || time[n] !== Infinity || solid(s.grid[n]) || bombAt(s, x, y) || (extra && extra.c === x && extra.r === y)) continue;
      const t = time[k] + pace;
      const d = soon[n];
      if (d !== Infinity && t + pace * 0.8 > d - 5 && t - pace * 0.6 < d + BLAST) continue; // wszedłby w ogień
      time[n] = t;
      from[n] = k;
      queue.push(n);
    }
  }
  return { time, from, start, order: queue };
}

function route(map, goal) {
  const path = [];
  for (let k = goal; k !== map.start && k >= 0; k = map.from[k]) path.unshift(k);
  return path;
}

/** Najbliższe pole, na którym nic nie wybuchnie. */
const refuge = (map, soon) => map.order.find((k) => soon[k] === Infinity) ?? -1;

/** Czy po postawieniu bombki któryś przeciwnik nie miałby dokąd uciec. */
function corner(s, foes, bomb, cfg) {
  const after = dangers(s, cfg.storm, bomb);
  return foes.some((f) => {
    if (after[at(f.c, f.r)] === Infinity) return false;
    const run = explore(s, { x: cx(f.c), y: cy(f.r) }, after, CELL / 3.6, bomb);
    const safe = refuge(run, after);
    return safe < 0 || run.time[safe] > 110;
  });
}

function plan(s, i, mem, cfg) {
  const me = s.players[i];
  const pace = CELL / speedOf(me);
  const soon = dangers(s, cfg.storm);
  const map = explore(s, me, soon, pace);
  mem.bomb = false;
  // Słabszy bot czasem nie zauważy zagrożenia, dopóki nie zrobi się gorąco
  if (soon[map.start] === Infinity) mem.blind = -1;
  else if (mem.blind < 0) mem.blind = rnd(mem) < cfg.blind ? 32 : 1000;
  if (soon[map.start] < mem.blind) {
    const safe = refuge(map, soon);
    if (safe >= 0) return route(map, safe);
    // Nie ma dokąd uciec: chociaż oddal się od wybuchu
    const late = map.order.reduce((best, k) => (soon[k] > soon[best] ? k : best), map.start);
    return route(map, late);
  }

  const mine = s.bombs.filter((b) => b.o === i).length;
  const foes = s.players.filter((p, j) => j !== i && p.a).map((p) => ({ c: colOf(p.x), r: rowOf(p.y) }));
  let best = { value: -Infinity, goal: map.start, bomb: false };
  for (const k of map.order) {
    if (soon[k] !== Infinity) continue;
    const c = k % COLS;
    const r = (k / COLS) | 0;
    const cost = (map.time[k] / pace) * 1.1;
    let value = -cost + rnd(mem) * 0.6;
    if (ITEMS.includes(s.grid[k])) value += 13 * cfg.greed;
    const middle = Math.abs(c - (COLS >> 1)) + Math.abs(r - (ROWS >> 1));
    if (cfg.trap && s.t > STORM - 500) value -= middle * 1.6;
    let bomb = false;
    if (mine < me.n && mem.rest <= 0) {
      const { arms, gifts } = reach(s.grid, c, r, me.r);
      const hits = foes.filter((f) => covers({ c, r, arms }, f.c, f.r)).length;
      const near = foes.some((f) => Math.abs(f.c - c) + Math.abs(f.r - r) <= 2);
      const gain = gifts.length * 4.2 + (hits ? 9 + (near ? 5 : 0) : 0) * cfg.attack;
      if (gain > 0) { value += gain; bomb = true; }
      if (hits && cfg.trap && near && corner(s, foes, { c, r, t: 148, p: me.r }, cfg)) value += cfg.trap;
    }
    // Bez prezentów w zasięgu idziemy w stronę przeciwnika
    if (foes.length) value -= Math.min(...foes.map((f) => Math.abs(f.c - c) + Math.abs(f.r - r))) * 0.35 * cfg.attack;
    if (value > best.value) best = { value, goal: k, bomb };
  }
  if (best.bomb && best.goal === map.start) {
    // Stawiamy tylko wtedy, gdy zdążymy uciec
    const extra = { c: map.start % COLS, r: (map.start / COLS) | 0, t: 148, p: me.r };
    const after = dangers(s, cfg.storm, extra);
    const run = explore(s, me, after, pace, extra);
    const safe = refuge(run, after);
    if (safe >= 0 && run.time[safe] < 105) {
      mem.bomb = true;
      mem.rest = cfg.rest * (0.5 + rnd(mem));
      return route(run, safe);
    }
    mem.rest = 20;
    return [];
  }
  return route(map, best.goal);
}

export function bot(s, i, mem) {
  const me = s.players[i];
  if (s.phase !== 'play') { mem.path = []; mem.wait = 0; mem.rest = 0; return 0; }
  if (!me.a) return 0;
  const cfg = LEVELS[mem.level];
  mem.rest--;
  const here = at(colOf(me.x), rowOf(me.y));
  const centered = Math.abs(me.x - cx(here % COLS)) + Math.abs(me.y - cy((here / COLS) | 0)) < 7;
  while (mem.path.length && here === mem.path[0] && centered) mem.path.shift();
  if (--mem.wait <= 0) {
    mem.wait = cfg.think + rnd(mem) * 4;
    mem.path = plan(s, i, mem, cfg);
  } else if (mem.path.length && bombAt(s, mem.path[0] % COLS, (mem.path[0] / COLS) | 0) && mem.path[0] !== here) mem.wait = 0;

  let bits = 0;
  if (mem.bomb) { bits |= BTN.a; mem.bomb = false; mem.wait = 4; }
  const next = mem.path[0];
  if (next === undefined) return bits;
  const dx = cx(next % COLS) - me.x;
  const dy = cy((next / COLS) | 0) - me.y;
  if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return bits;
  // Idziemy wzdłuż dłuższej osi, a drugą wyrównuje sama postać
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 3) : dy < 0 ? 2 : 0;
  return bits | KEYS[dir];
}
