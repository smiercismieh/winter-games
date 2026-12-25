// Bot: udaje zwykłego elfa i wypatruje tych, którzy chodzą inaczej niż tłum. Widzi tyle co człowiek: kto dokąd idzie i jak długo.
import { BTN } from '../../shared/constants.js';
import { DIRS, FLOOR, REACH, SPEED, apart, toward, tracked } from './sim.js';

// sharp: jaką część dziwnych zachowań zauważa, sure: przy jakiej pewności ryzykuje, act: jak dobrze udaje tłum, rash: jak często figluje na chybił trafił
const LEVELS = [
  { sharp: 0.12, sure: 0.3, act: 0.2, rash: 0.0012, lag: 30 },
  { sharp: 0.4, sure: 0.42, act: 0.75, rash: 0.0002, lag: 18 },
  { sharp: 0.85, sure: 0.48, act: 1, rash: 0, lag: 10 },
];
const BITS = [0, BTN.right, BTN.right | BTN.down, BTN.down, BTN.down | BTN.left, BTN.left, BTN.left | BTN.up, BTN.up, BTN.up | BTN.right];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 7919 + 41) | 0, level, round: 0, notes: [], d: 0, wait: 0, reach: 0 };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

const blocked = (e) => {
  const [dx, dy] = DIRS[e.d];
  return (e.x <= FLOOR.l && dx < 0) || (e.x >= FLOOR.r && dx > 0) || (e.y <= FLOOR.t && dy < 0) || (e.y >= FLOOR.b && dy > 0);
};

/** Notatki o każdym elfie: od kiedy robi to, co robi, i ile razy zachował się tak, jak tłum nigdy się nie zachowuje. */
function watch(s, me, m, cfg) {
  tracked(s).forEach((e, i) => {
    const n = (m.notes[i] ??= { d: e.d, run: 99, wall: 0, odd: 0 });
    if (e === me || e.o) return;
    let odd = 0;
    n.wall = e.d && blocked(e) ? n.wall + 1 : 0;
    if (e.d !== n.d) {
      if (n.run < (n.d ? 8 : 14) && !n.hit) odd = 1.1; // nerwowa poprawka
      n.d = e.d;
      n.run = 0;
      n.hit = 0;
    } else {
      n.run++;
      if (n.run % 60 === 0 && n.run > 130) odd = 0.9; // za długo idzie albo za długo stoi
      if (n.wall) n.hit = 1;
      if (n.wall % 16 === 15) odd = 1.3; // pcha się na ścianę
      if (e.d && n.run % 45 === 44 && e.d === toward(me.x - e.x, me.y - e.y) && apart(me, e) < 240) odd = 0.2; // idzie prosto na mnie
    }
    if (odd && rnd(m) < cfg.sharp) n.odd += odd;
  });
}

export function bot(s, i, m) {
  const cfg = LEVELS[m.level] ?? LEVELS[1];
  const me = s.players[i];
  if (m.round !== s.round) Object.assign(m, { round: s.round, notes: [], d: 0, wait: Math.floor(rnd(m) * 50), reach: 0 });
  if (me.o || s.phase === 'show') return 0;
  const all = tracked(s);
  watch(s, me, m, cfg);

  // Pewność: im mniej elfów zostało i im bardziej ktoś odstaje, tym wyższa
  let total = 0;
  let prey = -1;
  let top = 0;
  all.forEach((e, j) => {
    if (e === me || e.o) return;
    const w = Math.exp(Math.min(5, m.notes[j].odd)) * (1 + Math.max(0, 1 - apart(me, e) / 900) * 0.05);
    total += w;
    if (w > top) { top = w; prey = j; }
  });
  const goal = all[prey];
  const sure = goal ? top / total : 0;
  if (s.phase === 'play') {
    let near = null;
    let dist = REACH * 0.92;
    for (const e of all) if (e !== me && !e.o && apart(me, e) < dist) { dist = apart(me, e); near = e; }
    m.reach = near && near === goal && sure > cfg.sure ? m.reach + 1 : 0;
    if (m.reach > cfg.lag || (near && rnd(m) < cfg.rash)) return BTN.a;
  }

  // Spacer w rytmie tłumu, ale z celem
  if (--m.wait > 0 && !(m.d && blocked({ ...me, d: m.d }) && rnd(m) < cfg.act * 0.3)) return BITS[m.d];
  const hunting = sure > cfg.sure * 0.8;
  const proper = rnd(m) < cfg.act;
  if (m.d && rnd(m) < (hunting ? 0.2 : 0.42)) {
    m.d = 0;
    m.wait = proper ? 20 + Math.floor(rnd(m) * (hunting ? 30 : 95)) : 5 + Math.floor(rnd(m) * 200);
  } else {
    m.d = goal && rnd(m) < (hunting ? 0.9 : 0.3) ? toward(goal.x - me.x, goal.y - me.y) : 1 + Math.floor(rnd(m) * 8);
    const way = hunting ? Math.max(14, apart(me, goal) / SPEED - 8) : 28 + rnd(m) * 90;
    m.wait = Math.floor(proper ? Math.min(115, way) : 4 + rnd(m) * 180);
  }
  return BITS[m.d];
}
