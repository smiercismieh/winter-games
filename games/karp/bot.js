// Bot: goni wolną rybę, niesie ją do miski, a kiedy ma ją ktoś inny, zachodzi mu drogę i skacze.
import { BTN } from '../../shared/constants.js';
import { CAT, GRAN, TUB, dishes } from './sim.js';

const LEVELS = [
  { think: 19, wobble: 0.5, pounce: 0.12, toss: 0.1, lead: 0, fear: 0.15, nap: 0.2 },
  { think: 10, wobble: 0.22, pounce: 0.42, toss: 0.45, lead: 7, fear: 0.6, nap: 0.04 },
  { think: 5, wobble: 0.04, pounce: 0.9, toss: 0.9, lead: 13, fear: 1, nap: 0 },
];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 5231 + 71) | 0, level, wait: 0, bits: 0, tap: 0 };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

function toward(x, y) {
  const len = Math.hypot(x, y);
  if (len < 3) return 0;
  return (x / len > 0.383 ? BTN.right : x / len < -0.383 ? BTN.left : 0) | (y / len > 0.383 ? BTN.down : y / len < -0.383 ? BTN.up : 0);
}

/** Droga do celu z ominięciem wanny. */
function route(me, x, y) {
  const [ax, ay] = [(me.x - TUB.x) / (TUB.rx + CAT + 8), (me.y - TUB.y) / (TUB.ry + CAT + 4)];
  const [bx, by] = [(x - TUB.x) / (TUB.rx + CAT + 8), (y - TUB.y) / (TUB.ry + CAT + 4)];
  const [dx, dy] = [bx - ax, by - ay];
  const len = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
  if (k === 0 || k === 1 || Math.hypot(ax + dx * k, ay + dy * k) >= 1) return [x - me.x, y - me.y];
  // Obejdź po tej stronie, po której przecinasz wannę
  const up = ay + dy * k < 0 ? -1 : 1;
  const side = Math.sign(dx) || 1;
  const past = ax * side > -0.75;
  const wx = TUB.x + (past ? side * (TUB.rx + 34) : -side * (TUB.rx * 0.6));
  return [wx - me.x, TUB.y + up * (TUB.ry + CAT + 20) - me.y];
}

export function bot(s, i, mem) {
  const me = s.players[i];
  const cfg = LEVELS[mem.level];
  if (me.z > 0) { mem.wait = 0; return 0; }
  if (--mem.wait > 0) return mem.bits;
  mem.wait = Math.max(2, Math.round(cfg.think * (0.7 + rnd(mem) * 0.6)));
  if (rnd(mem) < cfg.nap) return (mem.bits = 0);

  const home = dishes(s.players.length)[i];
  const go = ([x, y]) => {
    const a = (rnd(mem) - 0.5) * 2 * cfg.wobble;
    return toward(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
  };
  // Przycisk działa na wciśnięcie, więc trzymamy go tylko przez chwilę
  const act = (dir) => { mem.wait = 2; mem.tap = 1; mem.bits = dir | BTN.a; return mem.bits; };
  if (mem.tap) { mem.tap = 0; mem.bits &= ~BTN.a; mem.wait = 2; return mem.bits; }

  const g = s.gran;
  const ahead = (me.x - g.x) * g.d;
  if ((g.t === 0 || g.t < 45) && ahead > -30 && ahead < 330 && Math.abs(me.y - g.y) < GRAN.reach + 26 && rnd(mem) < cfg.fear) {
    mem.bits = me.y < g.y ? BTN.up : BTN.down;
    return mem.bits;
  }

  const mine = s.carps.find((c) => c.h === i && c.w === 0);
  if (mine) {
    const [x, y] = [home.x - me.x, home.y - me.y];
    const dist = Math.hypot(x, y);
    const dir = toward(x, y);
    // Rzut ma tylko osiem kierunków, więc najpierw trzeba stanąć na linii z miską
    const v = [!!(dir & BTN.right) - !!(dir & BTN.left), !!(dir & BTN.down) - !!(dir & BTN.up)];
    const straight = (x * v[0] + y * v[1]) / (dist * (Math.hypot(...v) || 1));
    const hunted = s.players.some((p, j) => j !== i && !p.z && Math.hypot(p.x - me.x, p.y - me.y) < 105);
    if (dist < 280 && dist > 110 && straight > 0.988 && rnd(mem) < cfg.toss) return act(dir);
    if (rnd(mem) < cfg.toss * 0.7 && (mine.g < 14 || (hunted && mine.g < 60)) && dist > 150) return act(dir);
    mem.bits = go(route(me, home.x, home.y));
    return mem.bits;
  }

  // Najbliższa ryba, przy czym złota kusi z daleka
  let fish = null;
  let best = Infinity;
  for (const c of s.carps) {
    if (c.w > 0) continue;
    const cost = Math.hypot(c.x - me.x, c.y - me.y) * (c.gold ? 0.6 : 1) + (c.h >= 0 ? 90 : 0) + (c.o === i ? 60 : 0);
    if (cost < best) { best = cost; fish = c; }
  }
  if (!fish) {
    mem.bits = Math.hypot(TUB.x - me.x, TUB.y - me.y) > 250 ? go(route(me, TUB.x + (home.x > TUB.x ? 170 : -170), TUB.y)) : 0;
    return mem.bits;
  }
  if (fish.h < 0) {
    const fly = fish.z > 0 ? Math.min(30, (fish.vz + Math.sqrt(fish.vz ** 2 + 0.84 * fish.z)) / 0.42) : 0;
    const [x, y] = [fish.x + fish.vx * Math.min(cfg.lead * 2, fly), fish.y + fish.vy * Math.min(cfg.lead * 2, fly)];
    const d = Math.hypot(x - me.x, y - me.y);
    const dir = go(route(me, x, y));
    const rival = s.players.some((p, j) => j !== i && Math.hypot(p.x - x, p.y - y) < d + 30);
    if (rival && d > 70 && d < 150 && fish.z < 20 && me.p === 0 && rnd(mem) < cfg.pounce * 0.5) return act(dir);
    mem.bits = dir;
    return mem.bits;
  }
  // Ktoś ją niesie: przetnij mu drogę do miski
  const foe = s.players[fish.h];
  const goal = dishes(s.players.length)[fish.h];
  const [tx, ty] = [foe.x + foe.vx * cfg.lead, foe.y + foe.vy * cfg.lead];
  const d = Math.hypot(tx - me.x, ty - me.y);
  if (d < 125 && me.p === 0 && !foe.e) {
    const dir = toward(tx - me.x, ty - me.y);
    const v = [!!(dir & BTN.right) - !!(dir & BTN.left), !!(dir & BTN.down) - !!(dir & BTN.up)];
    const aim = ((tx - me.x) * v[0] + (ty - me.y) * v[1]) / (d * (Math.hypot(...v) || 1));
    if (aim > 0.93 && rnd(mem) < cfg.pounce) return act(dir);
  }
  const cut = Math.min(0.5, d / 700) * (cfg.lead / 13);
  mem.bits = go(route(me, tx + (goal.x - tx) * cut, ty + (goal.y - ty) * cut));
  return mem.bits;
}
