// Śnieżna bitwa: dwa murki, łuk rzutu i lepienie śnieżek w kucki. Gracz 0 po lewej.
import { BTN } from '../../shared/constants.js';

export const WORLD = { w: 1360, h: 800, margin: 46 };
export const GROUND = 690;
export const MIDDLE = WORLD.w / 2;
export const TARGET = 12;
export const MAX_AMMO = 3;
export const PACK = 26; // tyle ticków trwa ulepienie jednej śnieżki
export const CHARGE = 46;
export const BALL_R = 13;
export const TALL = 104; // wzrost postaci na stojąco
export const LOW = 58; // i w kucki
export const HALF = 24; // połowa szerokości postaci
export const BRICK = 34;
export const WALL_COLS = 3;
export const WALL_ROWS = 4;
const WALL_X = 330; // odległość murka od środka boiska
const LIMIT = [54, MIDDLE - 96]; // skrajne pozycje gracza 0 (gracz 1 w lustrze)
const RUN = 5.2;
const GRAV = 0.36;
const JUMP = 11.4;
const HURT = 70;
const SLEIGH_EVERY = 60 * 14;
const SLEIGH_V = 7;
const REBUILD = 5; // co tyle trafień murki stają od nowa

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Lewa krawędź cegły; kolumna 0 jest bliżej środka. */
export const brickX = (side, col) => (side ? MIDDLE + WALL_X - 51 + col * BRICK : MIDDLE - WALL_X + 51 - (col + 1) * BRICK);
export const brickY = (row) => GROUND - (row + 1) * BRICK;
/** Murek: wyższy od strony przeciwnika, schodkami w dół. Cyfra to wytrzymałość cegły. */
const freshWall = () => ['2222', '222', '22'].map((x) => x.padEnd(WALL_ROWS, '0')).join('');
const home = (side) => (side ? MIDDLE + 480 : MIDDLE - 480);

export function create(seed) {
  return {
    seed: seed | 0, score: [0, 0], winner: null, t: 0, walls: [freshWall(), freshWall()], rebuild: REBUILD, ids: 0,
    balls: [], sleigh: null, gifts: [],
    players: [0, 1].map((side) => ({ x: home(side), y: GROUND, vx: 0, vy: 0, low: 0, c: 0, n: 2, p: 0, h: 0, big: 0, tri: 0 })),
  };
}

const SLOTS = 14;
/** Każda śnieżka i bryła ma stałą przegródkę `i`, dzięki czemu wiadomo, którą z którą wygładzać. */
function slot(list) {
  let i = 0;
  while (list.some((b) => b.i === i)) i++;
  return i;
}

export const heightOf = (p) => (p.low ? LOW : TALL);
/** Skąd wylatuje śnieżka. */
export const handOf = (p, side) => ({ x: p.x + (side ? -26 : 26), y: p.y - TALL + 14 });
/** Prędkość śnieżki dla siły 0…1. Kąt rośnie trochę z siłą, więc daleki rzut przechodzi nad murkiem. */
export function throwOf(side, power, tilt = 0) {
  const v = 8.5 + power * 12.5;
  const a = 0.62 + power * 0.16 + tilt;
  return { vx: (side ? -1 : 1) * Math.cos(a) * v, vy: -Math.sin(a) * v };
}
export const GRAVITY = GRAV;

export function step(s, inputs) {
  const out = [];
  s.t++;
  s.players.forEach((p, i) => act(s, p, i, inputs[i], out));
  flight(s, out);
  sky(s, out);
  return out;
}

function act(s, p, i, bits, out) {
  if (p.h > 0) p.h--;
  const stunned = p.h > HURT - 22;
  const ground = p.y >= GROUND;
  const throwing = bits & (BTN.a | BTN.b) && !stunned && s.winner === null;
  p.low = ground && bits & BTN.down && !p.c && !stunned ? 1 : 0;

  // Lepienie w kucki
  if (p.low && p.n < MAX_AMMO) {
    if (++p.p >= PACK) {
      p.p = 0;
      p.n++;
      out.push({ type: 'packed', k: i * 4 + p.n, o: i, x: p.x });
    }
  } else p.p = 0;

  let dir = !!(bits & BTN.right) - !!(bits & BTN.left);
  if (p.low || stunned) dir = 0;
  const speed = RUN * (p.c ? 0.45 : 1);
  p.vx += (dir * speed - p.vx) * (ground ? 0.28 : 0.1);
  if (Math.abs(p.vx) < 0.02) p.vx = 0;
  p.x += p.vx;
  const [lo, hi] = i ? [WORLD.w - LIMIT[1], WORLD.w - LIMIT[0]] : LIMIT;
  p.x = Math.max(lo, Math.min(hi, p.x));
  if (bits & BTN.up && ground && !stunned && !p.low) {
    p.vy = -JUMP;
    out.push({ type: 'jump', k: i, x: p.x });
  }
  p.vy += GRAV * 1.45;
  p.y += p.vy;
  if (p.y >= GROUND) {
    if (!ground) out.push({ type: 'land', k: i, x: p.x });
    p.y = GROUND;
    p.vy = 0;
  }

  if (throwing && p.n > 0) p.c = Math.min(CHARGE, p.c + 1);
  else if (p.c > 0) {
    if (!throwing && !stunned) {
      const power = p.c / CHARGE;
      const hand = handOf(p, i);
      const shots = p.tri > 0 ? [-0.13, 0, 0.13] : [0];
      for (const tilt of shots) {
        const { vx, vy } = throwOf(i, power, tilt);
        s.balls.push({ x: hand.x, y: hand.y, vx: vx + p.vx * 0.25, vy, o: i, r: p.big > 0 ? BALL_R * 2 : BALL_R, k: s.ids++, i: slot(s.balls) });
      }
      if (p.big > 0) p.big--;
      if (p.tri > 0) p.tri--;
      p.n--;
      out.push({ type: 'throw', k: i, x: hand.x, y: hand.y, power });
    }
    p.c = 0;
  }
}

const inBox = (b, x, y, w, h) => Math.hypot(b.x - Math.max(x, Math.min(x + w, b.x)), b.y - Math.max(y, Math.min(y + h, b.y))) < b.r;

/** Czy śnieżka trafia w cegłę. Zwraca numer cegły albo -1. */
export function wallHit(walls, side, b) {
  for (let c = 0; c < WALL_COLS; c++) {
    for (let r = 0; r < WALL_ROWS; r++) {
      const n = c * WALL_ROWS + r;
      if (walls[side][n] !== '0' && inBox(b, brickX(side, c), brickY(r), BRICK, BRICK)) return n;
    }
  }
  return -1;
}

function flight(s, out) {
  s.balls = s.balls.filter((b) => {
    b.vy += GRAV;
    b.x += b.vx;
    b.y += b.vy;
    const puff = (what) => { out.push({ type: 'splat', k: b.k, x: b.x, y: b.y, r: b.r, what }); return false; };
    if (b.y > GROUND - 4) return puff('ground');
    if (b.x < -120 || b.x > WORLD.w + 120) return false;
    for (const side of [0, 1]) {
      const n = b.o === side ? -1 : wallHit(s.walls, side, b); // nad własnym murkiem rzucamy swobodnie
      if (n < 0) continue;
      // Duża śnieżka rozbija cegłę od razu
      const left = Math.max(0, Number(s.walls[side][n]) - (b.r > BALL_R ? 2 : 1));
      s.walls[side] = s.walls[side].slice(0, n) + left + s.walls[side].slice(n + 1);
      if (!left) out.push({ type: 'brick', k: side * 20 + n, side, x: brickX(side, Math.floor(n / WALL_ROWS)) + BRICK / 2, y: brickY(n % WALL_ROWS) + BRICK / 2 });
      return puff('wall');
    }
    for (const side of [0, 1]) {
      const p = s.players[side];
      if (b.o === side || !inBox(b, p.x - HALF, p.y - heightOf(p), HALF * 2, heightOf(p))) continue;
      if (p.h <= 0) hit(s, side, b, out);
      return puff('body');
    }
    return true;
  });
  for (let i = 0; i < s.balls.length; i++) {
    for (let j = i + 1; j < s.balls.length; j++) {
      const [a, b] = [s.balls[i], s.balls[j]];
      if (a.o === b.o || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r) continue;
      out.push({ type: 'clash', k: a.k, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      s.balls.splice(j, 1);
      s.balls.splice(i, 1);
      i--;
      break;
    }
  }
}

function hit(s, side, b, out) {
  const p = s.players[side];
  p.h = HURT;
  p.c = 0;
  p.p = 0;
  p.vx = Math.sign(b.vx) * 5;
  if (s.winner !== null) return;
  const foe = 1 - side;
  s.score[foe]++;
  out.push({ type: 'hit', k: side, x: b.x, y: b.y, sure: true });
  if (s.score[foe] >= TARGET) {
    s.winner = foe;
    out.push({ type: 'win', k: foe, sure: true });
  } else if (--s.rebuild <= 0) {
    s.rebuild = REBUILD;
    s.walls = [freshWall(), freshWall()];
    out.push({ type: 'walls', k: s.score[0] * 20 + s.score[1], sure: true });
  }
}

/** Sanie Mikołaja: zrzucają prezent i bryły śniegu na obie strony, więc nikt nie przesiedzi meczu w kucki. */
function sky(s, out) {
  if (s.t % SLEIGH_EVERY === 0 && s.winner === null) {
    const dir = random(s) < 0.5 ? 1 : -1;
    // Obie połowy dostają to samo, w lustrzanych miejscach
    const drops = [];
    const used = [];
    const heavy = Math.min(5, 2 + Math.floor(s.t / (SLEIGH_EVERY * 4)));
    for (let i = 0; i <= heavy; i++) {
      let d;
      do d = 150 + Math.round(random(s) * 420); while (used.some((u) => Math.abs(u - d) < 34));
      used.push(d);
      const what = i ? 'lump' : random(s) < 0.5 ? 'big' : 'tri';
      drops.push({ x: MIDDLE - d, w: what }, { x: MIDDLE + d, w: what });
    }
    s.sleigh = { x: dir > 0 ? -220 : WORLD.w + 220, y: 96, d: dir, drops };
    out.push({ type: 'sleigh', k: s.t, dir });
  }
  const sl = s.sleigh;
  if (sl) {
    sl.x += SLEIGH_V * sl.d;
    sl.drops = sl.drops.filter((d) => {
      if ((sl.x - d.x) * sl.d < 0) return true;
      s.gifts.push({ x: d.x, y: sl.y + 34, v: 0, w: d.w, k: s.ids++, t: 0, i: slot(s.gifts) });
      return false;
    });
    if (sl.x < -260 || sl.x > WORLD.w + 260) s.sleigh = null;
  }
  s.gifts = s.gifts.filter((g) => {
    if (g.w === 'lump') {
      g.v += 0.13;
      g.y += g.v;
      for (const side of [0, 1]) {
        const p = s.players[side];
        if (!inBox({ x: g.x, y: g.y, r: 21 }, p.x - HALF, p.y - heightOf(p), HALF * 2, heightOf(p))) continue;
        if (p.h <= 0) hit(s, side, { x: g.x, y: g.y, vx: p.x - g.x || 1 }, out);
        out.push({ type: 'splat', k: g.k, x: g.x, y: g.y, r: 24, what: 'body' });
        return false;
      }
      if (g.y > GROUND - 12) { out.push({ type: 'splat', k: g.k, x: g.x, y: g.y, r: 24, what: 'ground' }); return false; }
      return true;
    }
    if (g.y < GROUND - 20) g.y = Math.min(GROUND - 20, g.y + 3.2); // prezent opada na spadochronie
    else if (++g.t > 60 * 9) return false;
    for (const side of [0, 1]) {
      const p = s.players[side];
      if (!inBox({ x: g.x, y: g.y, r: 22 }, p.x - HALF, p.y - heightOf(p), HALF * 2, heightOf(p))) continue;
      if (g.w === 'big') { p.big = 2; p.tri = 0; } else { p.tri = 2; p.big = 0; }
      p.n = MAX_AMMO;
      out.push({ type: 'gift', k: g.k, o: side, x: g.x, y: g.y, w: g.w });
      return false;
    }
    return true;
  });
}

const nowhere = () => ({ x: -999, y: -999 });
export function tracked(s) {
  const things = Array.from({ length: SLOTS * 2 }, nowhere);
  for (const b of s.balls) if (b.i < SLOTS) things[b.i] = b;
  for (const g of s.gifts) if (g.i < SLOTS) things[SLOTS + g.i] = g;
  return [...s.players, ...things];
}
