// Bot: lepi za murkiem, wychyla się na rzut i oblicza łuk tak jak gracz, z błędem zależnym od poziomu.
import { BTN } from '../../shared/constants.js';
import { CHARGE, GRAVITY, GROUND, HALF, MAX_AMMO, MIDDLE, TALL, WORLD, brickX, handOf, heightOf, throwOf, wallHit } from './sim.js';

const LEVELS = [
  { think: 30, error: 0.17, dodge: 0.25, wait: 70, lead: 0 },
  { think: 14, error: 0.075, dodge: 0.65, wait: 28, lead: 0.6 },
  { think: 6, error: 0.022, dodge: 0.95, wait: 6, lead: 1 },
];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 4099 + 71) | 0, level, wait: 0, mode: 'pack', aim: 0, spot: 0, rest: 30, seen: -1, react: false };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

/** Leci z danej ręki z daną siłą: zwraca, o ile minie cel, albo null, gdy trafi w murek. */
function simulate(s, i, power, target) {
  const hand = handOf(s.players[i], i);
  const v = throwOf(i, power);
  const b = { x: hand.x, y: hand.y, vx: v.vx, vy: v.vy, r: 13 };
  for (let t = 0; t < 150; t++) {
    b.vy += GRAVITY;
    b.x += b.vx;
    b.y += b.vy;
    const tx = target.x + target.vx * t;
    if (Math.abs(b.x - tx) < HALF + 8 && b.y > GROUND - target.h && b.y < GROUND) return { miss: 0, wall: false };
    if (wallHit(s.walls, 1 - i, b) >= 0) return { miss: Math.abs(b.x - tx), wall: true };
    if (b.y > GROUND) return { miss: Math.abs(b.x - tx), wall: false };
  }
  return { miss: 999, wall: false };
}

function aim(s, i, mem, cfg) {
  const foe = s.players[1 - i];
  const target = { x: foe.x, vx: foe.vx * cfg.lead * 0.5, h: heightOf(foe) };
  let best = { cost: Infinity, power: 0.5 };
  for (let power = 0.1; power <= 1; power += 0.03) {
    const r = simulate(s, i, power, target);
    const cost = r.miss + (r.wall ? 60 : 0);
    if (cost < best.cost) best = { cost, power };
  }
  return Math.max(0.08, Math.min(1, best.power + (rnd(mem) + rnd(mem) - 1) * cfg.error));
}

export function bot(s, i, mem) {
  const me = s.players[i];
  const cfg = LEVELS[mem.level];
  if (s.winner !== null) return 0;
  const dir = i ? -1 : 1; // w stronę przeciwnika
  let bits = 0;

  // Nadlatująca śnieżka: policz, gdzie spadnie
  const danger = s.balls.find((b) => b.o !== i && (b.x - me.x) * dir > 0 && Math.abs(b.x - me.x) < 330);
  if (danger && danger.k !== mem.seen) { mem.seen = danger.k; mem.react = rnd(mem) < cfg.dodge; }
  const lump = s.gifts.find((g) => g.w === 'lump' && Math.abs(g.x - me.x) < HALF + 30 && g.y > 180);
  if (lump && lump.k !== mem.lump) { mem.lump = lump.k; mem.flee = rnd(mem) < cfg.dodge; }
  if (lump && mem.flee) return me.x < lump.x ? BTN.left : BTN.right;
  if (danger && mem.react) {
    const t = Math.abs((me.x - danger.x) / (danger.vx || 1));
    const y = danger.y + danger.vy * t + 0.5 * GRAVITY * t * t;
    const reachable = t < 34;
    if (reachable && y > GROUND - TALL - 16 && y < GROUND + 90) {
      // Wysoko: kucnij. Nisko: przeskocz.
      if (y < GROUND - 66) return BTN.down;
      if (t < 17 && t > 4) return BTN.up;
      return y < GROUND + 30 ? 0 : i ? BTN.right : BTN.left;
    }
  }

  if (me.c > 0) {
    // Trzymamy, aż siła będzie właściwa
    return me.c < mem.aim * CHARGE ? BTN.a : 0;
  }
  if (--mem.wait <= 0) {
    mem.wait = cfg.think * (0.7 + rnd(mem) * 0.6);
    mem.rest -= mem.wait;
    const gift = s.gifts.find((g) => g.w !== 'lump' && (i ? g.x > MIDDLE : g.x < MIDDLE) && Math.abs(g.x - me.x) < 300);
    const cover = brickX(i, 2) + (i ? 34 + HALF + 14 : -HALF - 14);
    if (gift && rnd(mem) < 0.85) { mem.mode = 'go'; mem.spot = gift.x; }
    else if (me.n === 0 || (me.n < MAX_AMMO && mem.rest > 0)) { mem.mode = Math.abs(me.x - cover) > 26 ? 'go' : 'pack'; mem.spot = cover; }
    else if (mem.rest <= 0) {
      mem.mode = 'throw';
      mem.aim = aim(s, i, mem, cfg);
      mem.rest = cfg.wait * (0.4 + rnd(mem)) + (me.n <= 1 ? 40 : 0);
    } else {
      mem.mode = 'go';
      mem.spot = Math.max(80, Math.min(WORLD.w - 80, cover + (rnd(mem) - 0.5) * 150));
    }
  }
  if (mem.mode === 'pack') return me.n < MAX_AMMO ? BTN.down : 0;
  if (mem.mode === 'throw') { mem.mode = 'pack'; return BTN.a; }
  if (mem.mode === 'go') {
    const d = mem.spot - me.x;
    if (Math.abs(d) > 10) bits |= d > 0 ? BTN.right : BTN.left;
    else if (me.n < MAX_AMMO) bits |= BTN.down;
  }
  return bits;
}
