// Łap karpia: koty polują w kuchni na ryby uciekające z wanny. Podłoga widziana z góry, z to wysokość.
import { BTN } from '../../shared/constants.js';

export const WORLD = { w: 1360, h: 800, margin: 0 };
export const FLOOR = { l: 72, r: 1288, t: 232, b: 752 };
export const TUB = { x: 680, y: 488, rx: 112, ry: 56 };
export const CAT = 24;
export const DISH = 46;
export const POUNCE = 15;
export const STUN = 38;
export const GRAN = { warn: 100, speed: 4.3, reach: 58 };
export const GOLD_AFTER = 60 * 150; // od tej chwili wszystkie karpie są złote
const COOL = 34; // przerwa między skokami
const RUN = 0.62;
const DAMP = 0.865;
const GRAVITY = 0.42;
const BACK = 75; // po tylu tickach z wanny wyskakuje następny karp
const PUDDLES = 5;
const LONELY = 60 * 9; // karp, którego nikt nie łapie, sam szuka miski

export const target = (n) => (n > 2 ? 15 : 10);

const SIDES = [{ x: 140, y: 492 }, { x: 1220, y: 492 }];
const CORNERS = [{ x: 146, y: 282 }, { x: 1214, y: 706 }, { x: 1214, y: 282 }, { x: 146, y: 706 }];
/** Miski graczy: we dwoje naprzeciwko siebie, w większej grupie w rogach kuchni, rozlosowanych co mecz. */
export const dishes = ({ players, turn }) => players.map((_, i) => (players.length > 2 ? CORNERS[(i + turn) % players.length] : SIDES[i]));

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function create(seed, players = 2) {
  const s = { seed: seed | 0, score: Array(players).fill(0), winner: null, turn: 0, t: 0, made: 0, players: Array(players).fill(null), carps: [], puddles: [], gran: { t: 60 * 14, x: -200, y: 380, d: 1 } };
  s.turn = Math.floor(random(s) * players);
  s.players = dishes(s).map((d) => {
    const [dx, dy] = [Math.sign(TUB.x - d.x), 0];
    // p: skok (dodatnie) albo odpoczynek po nim (ujemne), z: ogłuszenie, e: odporność po ogłuszeniu, l: puszczony przycisk
    return { x: d.x + dx * 105, y: d.y + (TUB.y - d.y) * 0.25, vx: 0, vy: 0, dx, dy, p: 0, z: 0, e: 0, l: 1 };
  });
  // h: kto trzyma (-1 nikt), g: ile jeszcze utrzyma, n: czas do następnego podskoku, w: czekanie w wannie, o: kto nie może złapać i c: jak długo
  s.carps = Array.from({ length: players > 2 ? 2 : 1 }, (_, i) => ({ x: TUB.x, y: TUB.y, z: 0, vx: 0, vy: 0, vz: 0, h: -1, g: 0, n: 0, w: 30 + i * 110, o: -1, c: 0, a: 0, gold: 0, k: 0 }));
  return s;
}

export function step(s, inputs) {
  const out = [];
  s.t++;
  s.players.forEach((p, i) => move(s, p, i, inputs[i], out));
  bump(s, out);
  s.carps.forEach((c, j) => swim(s, c, j, out));
  grandma(s, out);
  for (const p of s.players) keepIn(p, CAT);
  s.puddles.forEach((q) => { q.t--; });
  s.puddles = s.puddles.filter((q) => q.t > 0);
  // Na końcu, żeby ryba w łapach była dokładnie tam, gdzie kot
  for (const c of s.carps) if (c.h >= 0) hold(c, s.players[c.h]);
  return out;
}

const heldBy = (s, i) => s.carps.find((c) => c.h === i && c.w === 0);

function hold(c, p) {
  c.x = p.x + p.dx * 6;
  c.y = p.y + 1;
  c.z = 80;
}

function move(s, p, i, bits, out) {
  if (p.e > 0) p.e--;
  const press = !!(bits & (BTN.a | BTN.b));
  const fresh = press && p.l;
  p.l = press ? 0 : 1;
  const wet = s.puddles.some((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 1.5) < q.r);
  const damp = wet ? 0.965 : DAMP;
  if (p.z > 0) {
    p.z--;
    p.vx *= 0.93;
    p.vy *= 0.93;
  } else {
    const h = !!(bits & BTN.right) - !!(bits & BTN.left);
    const v = !!(bits & BTN.down) - !!(bits & BTN.up);
    const len = Math.hypot(h, v);
    if (len && p.p <= 0) { p.dx = h / len; p.dy = v / len; }
    const fish = heldBy(s, i);
    if (fresh && fish) toss(s, fish, p, i, out);
    else if (fresh && p.p === 0) {
      p.p = POUNCE;
      p.vx = p.dx * 10.5;
      p.vy = p.dy * 10.5;
      out.push({ type: 'pounce', k: i, x: p.x, y: p.y, dx: p.dx, dy: p.dy });
    }
    if (p.p > 0) {
      p.vx *= 0.97;
      p.vy *= 0.97;
      if (--p.p === 0) { p.p = -COOL; p.vx *= 0.4; p.vy *= 0.4; }
    } else {
      if (p.p < 0) p.p++;
      if (len) {
        const push = RUN * (fish ? 0.7 : 1) * (wet ? 0.3 : 1);
        p.vx += p.dx * push;
        p.vy += p.dy * push;
      }
      p.vx *= damp;
      p.vy *= damp;
    }
  }
  p.x += p.vx;
  p.y += p.vy;
  for (const d of dishes(s)) apart(p, d.x, d.y, CAT + 30);
}

/** Wypycha kota z okrągłej przeszkody. */
function apart(p, x, y, min) {
  const [dx, dy] = [p.x - x, p.y - y];
  const d = Math.hypot(dx, dy) || 1;
  if (d >= min) return;
  p.x = x + (dx / d) * min;
  p.y = y + (dy / d) * min;
}

function keepIn(p, r) {
  const x = Math.max(FLOOR.l + r, Math.min(FLOOR.r - r, p.x));
  const y = Math.max(FLOOR.t + r * 0.5, Math.min(FLOOR.b - r * 0.5, p.y));
  if (x !== p.x) { p.x = x; p.vx *= -0.4; }
  if (y !== p.y) { p.y = y; p.vy *= -0.4; }
  // Wanna stoi na środku
  const ex = (p.x - TUB.x) / (TUB.rx + r);
  const ey = (p.y - TUB.y) / (TUB.ry + r * 0.8);
  const e = Math.hypot(ex, ey);
  if (e < 1) {
    const k = 1 / (e || 0.01);
    const [nx, ny] = [e ? ex / e : 1, e ? ey / e : 0];
    p.x = TUB.x + ex * k * (TUB.rx + r);
    p.y = TUB.y + ey * k * (TUB.ry + r * 0.8);
    const hit = p.vx * nx + p.vy * ny;
    if (hit < 0) { p.vx -= nx * hit * 1.3; p.vy -= ny * hit * 1.3; }
  }
}

function toss(s, c, p, i, out) {
  Object.assign(c, { h: -1, x: p.x + p.dx * 14, y: p.y + p.dy * 10, z: 46, vx: p.dx * 8.6 + p.vx * 0.2, vy: p.dy * 8.6 + p.vy * 0.2, vz: 2.9, o: i, c: 26, a: 0, n: 40 });
  p.p = -12;
  out.push({ type: 'toss', k: i, x: p.x, y: p.y });
}

/** Karp wypada z łap: angle to kierunek, w którym poleci. */
function drop(s, c, angle, power, who) {
  Object.assign(c, { h: -1, z: 40, vx: Math.cos(angle) * power, vy: Math.sin(angle) * power * 0.8, vz: 3.6, o: who, c: 34, a: 0, n: 46 });
}

function stun(s, i, angle, out, by) {
  const p = s.players[i];
  p.z = STUN;
  p.e = STUN + 45;
  p.p = 0;
  p.vx = Math.cos(angle) * 7;
  p.vy = Math.sin(angle) * 6;
  const fish = heldBy(s, i);
  if (fish) drop(s, fish, angle + (random(s) - 0.5) * 1.6, 6.5, i);
  out.push({ type: 'bonk', k: i, by, x: p.x, y: p.y, fish: !!fish, sure: true });
}

function bump(s, out) {
  const { players } = s;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i], players[j]];
      const dx = b.x - a.x;
      const dy = (b.y - a.y) * 1.25;
      const d = Math.hypot(dx, dy) || 1;
      if (d >= CAT * 2) continue;
      const gap = (CAT * 2 - d) / 2;
      const [nx, ny] = [dx / d, dy / d];
      a.x -= nx * gap; a.y -= ny * gap * 0.8;
      b.x += nx * gap; b.y += ny * gap * 0.8;
      const angle = Math.atan2(ny, nx);
      const [ja, jb] = [a.p > 0, b.p > 0];
      if (ja && !b.e) stun(s, j, angle, out, i);
      if (jb && !a.e) stun(s, i, angle + Math.PI, out, j);
      if (ja && !jb) a.p = Math.min(a.p, 2);
      if (jb && !ja) b.p = Math.min(b.p, 2);
    }
  }
}

function swim(s, c, j, out) {
  if (c.w > 0) {
    if (--c.w === 0) {
      const angle = random(s) * Math.PI * 2;
      c.k = s.made++;
      c.gold = c.k % 4 === 3 || s.t > GOLD_AFTER ? 1 : 0;
      Object.assign(c, { x: TUB.x + Math.cos(angle) * 60, y: TUB.y + Math.sin(angle) * 24, z: 30, vx: Math.cos(angle) * 5.2, vy: Math.sin(angle) * 4.6, vz: 7.4, h: -1, o: -1, c: 0, a: 0, n: 60 });
      out.push({ type: 'leap', k: c.k, x: c.x, y: c.y, gold: c.gold, sure: true });
    }
    return;
  }
  if (c.h >= 0) {
    const p = s.players[c.h];
    const mine = dishes(s)[c.h];
    if (Math.hypot(p.x - mine.x, p.y - mine.y) < CAT + 30 + 9) return land(s, c, j, c.h, c.h, out);
    if (--c.g <= 0) {
      out.push({ type: 'slip', k: c.h, x: p.x, y: p.y });
      drop(s, c, Math.atan2(p.dy, p.dx) + (random(s) - 0.5) * 3.4, 5.4, c.h);
    }
    return;
  }

  c.a++;
  if (c.c > 0 && --c.c === 0) c.o = -1;
  if (c.z > 0 || c.vz > 0) {
    c.vz -= GRAVITY;
    c.z += c.vz;
    if (c.z <= 0) {
      c.z = 0;
      c.vz = Math.abs(c.vz) > 4 ? Math.abs(c.vz) * 0.36 : 0;
      out.push({ type: 'plop', k: j, x: c.x, y: c.y });
      if (c.vz === 0 && s.puddles.length < PUDDLES && random(s) < 0.4) s.puddles.push({ x: Math.round(c.x), y: Math.round(c.y), r: 46 + Math.round(random(s) * 16), t: 60 * 7 });
    }
  } else {
    c.vx *= 0.93;
    c.vy *= 0.93;
    if (--c.n <= 0) {
      // Podskok w losową stronę, a samotny karp po zapachu wody szuka miski
      let angle = random(s) * Math.PI * 2;
      if (c.a > LONELY) {
        const all = dishes(s);
        const d = all[c.k % all.length];
        angle = Math.atan2(d.y - c.y, d.x - c.x) + (random(s) - 0.5);
      }
      const power = 2.6 + random(s) * 2.4;
      Object.assign(c, { vx: Math.cos(angle) * power, vy: Math.sin(angle) * power * 0.8, vz: 3.2 + random(s) * 1.6, n: 26 + Math.floor(random(s) * 34) });
      out.push({ type: 'flop', k: j, x: c.x, y: c.y });
    }
  }
  c.x += c.vx;
  c.y += c.vy;
  if (c.z < 34) keepIn(c, 16);
  else {
    if (c.x < FLOOR.l + 16 || c.x > FLOOR.r - 16) { c.vx *= -0.5; c.x = Math.max(FLOOR.l + 16, Math.min(FLOOR.r - 16, c.x)); }
    if (c.y < FLOOR.t + 8 || c.y > FLOOR.b - 8) { c.vy *= -0.5; c.y = Math.max(FLOOR.t + 8, Math.min(FLOOR.b - 8, c.y)); }
  }

  const bowl = dishes(s).findIndex((d) => Math.hypot(d.x - c.x, (d.y - c.y) * 1.15) < DISH);
  if (bowl >= 0 && c.z < 40) return land(s, c, j, bowl, c.o, out);

  // Łapie najbliższy kot, który ma wolne łapy
  let best = -1;
  let near = Infinity;
  s.players.forEach((p, i) => {
    if (p.z > 0 || c.o === i || heldBy(s, i) || c.z > 44) return;
    const d = Math.hypot(p.x - c.x, (p.y - c.y) * 1.15) - (p.p > 0 ? 8 : 0);
    if (d < CAT + 17 && d < near) { near = d; best = i; }
  });
  if (best < 0) return;
  Object.assign(c, { h: best, g: 80 + Math.floor(random(s) * 60), vx: 0, vy: 0, vz: 0, a: 0 });
  s.players[best].p = Math.min(0, s.players[best].p);
  out.push({ type: 'catch', k: best, x: c.x, y: c.y });
}

/** Karp ląduje w misce gracza who; from to ten, kto go tam wrzucił. */
function land(s, c, j, who, from, out) {
  const d = dishes(s)[who];
  const worth = c.gold ? 2 : 1;
  Object.assign(c, { h: -1, w: BACK, x: d.x, y: d.y, z: 0, vx: 0, vy: 0, vz: 0, o: -1, c: 0 });
  if (s.winner !== null) return;
  s.score[who] += worth;
  out.push({ type: 'point', k: who + j * 4, o: who, x: d.x, y: d.y, worth, from, sure: true });
  if (s.score[who] >= target(s.players.length)) {
    s.winner = who;
    out.push({ type: 'win', k: who, sure: true });
  }
}

/** Babcia przechodzi przez kuchnię i wymiata wszystko miotłą. t > 0: czas do wejścia. */
function grandma(s, out) {
  const g = s.gran;
  if (g.t > 0) {
    g.t--;
    if (g.t === GRAN.warn) {
      g.d = random(s) < 0.5 ? 1 : -1;
      g.y = random(s) < 0.5 ? 372 : 618;
      g.x = g.d > 0 ? -70 : WORLD.w + 70;
      out.push({ type: 'warn', k: g.d, y: g.y });
    }
    return;
  }
  g.x += g.d * GRAN.speed;
  const front = g.x + g.d * 52;
  const inWay = (q) => Math.abs(q.x - front) < 34 && Math.abs(q.y - g.y) < GRAN.reach;
  s.players.forEach((p, i) => {
    if (!inWay(p)) return;
    if (!p.e) stun(s, i, g.d > 0 ? 0 : Math.PI, out, -1);
    p.vx = g.d * 7.5;
    p.vy = (p.y < g.y ? -1 : 1) * 3.4;
  });
  for (const c of s.carps) {
    if (c.w > 0 || c.h >= 0 || c.z > 40 || !inWay(c)) continue;
    Object.assign(c, { vx: g.d * 8, vy: (random(s) - 0.5) * 5, vz: 3.4, z: 2, a: 0, n: 30 });
  }
  if (g.x < -110 || g.x > WORLD.w + 110) g.t = 60 * 13 + Math.floor(random(s) * 60 * 9);
}

export const tracked = (s) => [...s.players, ...s.carps, s.gran];
