// Bot: pilnuje brzegu, wypatruje przeciwnika stojącego plecami do wody i wtedy ładuje ślizg.
import { BTN } from '../../shared/constants.js';
import { CHARGE, RADIUS, sizeOf } from './sim.js';

const LEVELS = [
  { think: 24, aim: 0.55, charge: [6, 26], care: 0.55, eager: 0.35, lead: 0, dodge: 0 },
  { think: 11, aim: 0.24, charge: [14, 32], care: 0.8, eager: 0.7, lead: 8, dodge: 0.25 },
  { think: 5, aim: 0.06, charge: [24, 46], care: 1, eager: 1, lead: 8, dodge: 0.3, exact: true },
];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 6131 + 29) | 0, level, wait: 0, bits: 0, hold: 0, foe: -1 };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

/** Najbliższy z ośmiu kierunków. */
function toward(x, y) {
  const len = Math.hypot(x, y);
  if (len < 1) return 0;
  let bits = 0;
  if (x / len > 0.38) bits |= BTN.right;
  if (x / len < -0.38) bits |= BTN.left;
  if (y / len > 0.38) bits |= BTN.down;
  if (y / len < -0.38) bits |= BTN.up;
  return bits;
}

export function bot(s, i, mem) {
  const me = s.players[i];
  if (!me.a || s.phase !== 'play') { mem.hold = 0; mem.wait = 0; return 0; }
  const cfg = LEVELS[mem.level];
  if (--mem.wait > 0) return mem.bits | (mem.hold > 0 && mem.hold-- ? BTN.a : 0);
  mem.wait = cfg.think + rnd(mem) * cfg.think * 0.5;

  const floe = s.next && rnd(mem) < cfg.care ? s.next : s.floe;
  // Gdzie wyląduję, jeśli nic nie zrobię
  const px = me.x + me.vx * 14 * cfg.care;
  const py = me.y + me.vy * 14 * cfg.care;
  const cxv = floe.x - px;
  const cyv = floe.y - py;
  const edge = floe.r - Math.hypot(cxv, cyv); // zapas do wody
  const safe = Math.min(105, floe.r * 0.42) * cfg.care;
  if (edge < safe) {
    // Ratuj się: do środka, w ostateczności krótkim ślizgiem
    mem.hold = edge < 12 && me.s <= 0 ? 4 : 0;
    mem.bits = toward(floe.x - me.x - me.vx * 10, floe.y - me.y - me.vy * 10);
    mem.wait = Math.min(mem.wait, 7);
    return mem.bits | (mem.hold > 0 && mem.hold-- ? BTN.a : 0);
  }

  // Przeciwnik najłatwiejszy do zepchnięcia: blisko mnie i blisko wody
  let foe = null;
  let best = Infinity;
  const last = mem.foe; // trzyma się raz wybranego
  s.players.forEach((p, j) => {
    if (j === i || !p.a) return;
    const near = Math.hypot(p.x - me.x, p.y - me.y);
    const water = s.floe.r - Math.hypot(p.x - s.floe.x, p.y - s.floe.y);
    const cost = near + water * 0.7 + (j === last ? -40 : 0) + p.f * 25 + rnd(mem) * 12;
    if (cost < best) { best = cost; foe = p; mem.foe = j; }
  });
  // Ktoś ładuje ślizg prosto we mnie: zejdź z linii w stronę środka kry
  const threat = s.players.find((p, j) => {
    if (j === i || !p.a || (p.c < 8 && p.s < 6)) return false;
    const [x, y] = [me.x - p.x, me.y - p.y];
    const d = Math.hypot(x, y) || 1;
    return d < 360 && (x * p.dx + y * p.dy) / d > 0.86;
  });
  if (threat && rnd(mem) < cfg.dodge) {
    const side = -threat.dy * (floe.x - me.x) + threat.dx * (floe.y - me.y) > 0 ? 1 : -1;
    mem.hold = 0;
    mem.wait = 5;
    mem.bits = toward(-threat.dy * side, threat.dx * side);
    return mem.bits;
  }
  const fish = s.fish.map((f) => ({ f, d: Math.hypot(f.x - me.x, f.y - me.y) })).sort((a, b) => a.d - b.d)[0];
  if (fish && me.f < 4 && fish.d < 330 * (0.5 + cfg.eager * 0.5) && fish.d < best) {
    mem.hold = 0;
    mem.bits = toward(fish.f.x - me.x - me.vx * 9, fish.f.y - me.y - me.vy * 9);
    return mem.bits;
  }
  if (!foe) return 0;
  const fx = foe.x + foe.vx * cfg.lead;
  const fy = foe.y + foe.vy * cfg.lead;
  const dx = fx - me.x;
  const dy = fy - me.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Czy za plecami przeciwnika jest bliżej do wody niż za moimi
  const outX = fx - s.floe.x;
  const outY = fy - s.floe.y;
  const outward = (outX * dx + outY * dy) / dist;
  const reach = sizeOf(me) + sizeOf(foe) + 190;
  if (dist < reach && outward > -40 && rnd(mem) < cfg.eager) {
    const [lo, hi] = cfg.charge;
    mem.hold = Math.min(CHARGE, Math.round(lo + rnd(mem) * (hi - lo)));
    // Bliski cel trafiamy szybko, a daleki mocno, ale tak, żeby po pudle nie wpaść do wody
    if (cfg.exact) {
      const slip = floe.r - Math.hypot(me.x + (dx / dist) * (dist + 90) - floe.x, me.y + (dy / dist) * (dist + 90) - floe.y);
      mem.hold = Math.round(dist < 130 ? 17 : 24 + Math.min(9, Math.max(-9, slip * 0.15)));
    }
    const wobble = (rnd(mem) - 0.5) * 2 * cfg.aim;
    mem.bits = toward(dx * Math.cos(wobble) - dy * Math.sin(wobble), dx * Math.sin(wobble) + dy * Math.cos(wobble));
    mem.wait = mem.hold + 3;
    return mem.bits | (mem.hold-- > 0 ? BTN.a : 0);
  }
  // Ustaw się między przeciwnikiem a środkiem kry
  mem.hold = 0;
  const inLen = Math.hypot(outX, outY) || 1;
  const gx = fx - (outX / inLen) * RADIUS * 4;
  const gy = fy - (outY / inLen) * RADIUS * 4;
  mem.bits = toward(gx - me.x - me.vx * 8, gy - me.y - me.vy * 8);
  return mem.bits;
}
