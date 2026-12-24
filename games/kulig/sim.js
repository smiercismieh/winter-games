// Kulig: wyścigi sań po krętej drodze widzianej z góry. Trasy są w track.js.
import { BTN } from '../../shared/constants.js';
import { GAP, HALF, TRACKS, WALL, isIce, pointAt, wrap } from './track.js';

export const WORLD = { w: 1360, h: 800, margin: 40 };
export const RADIUS = 18;
export const LAPS = 3;
export const READY = 150;
export const END = 200;
export const CARROT = 1;
export const BALL = 2;
export const BOOST = 48;
export const SPIN = 52;
const SAFE = 50; // tyle po obrocie kule nie robią krzywdy
export const BALL_LIFE = 120;
const TURN = 0.082;
const PULL = 0.136; // siła konia
const DRAG = 0.974;
const GIFT_BACK = 170; // po tylu tickach prezent leży znowu
const LATE = 60 * 8; // tyle czeka meta po pierwszych saniach
const LIMIT = 60 * 75; // najdłuższy wyścig
const BALL_SPEED = 8.6;

/** Punkty za miejsca i wynik, który kończy mecz. */
export const PRIZES = { 2: [1, 0], 3: [2, 1, 0], 4: [3, 2, 1, 0] };
export const target = (n) => ({ 2: 3, 3: 6, 4: 9 })[n];

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function create(seed, players = 2) {
  const s = {
    seed: seed | 0, score: Array(players).fill(0), winner: null, round: 0, phase: 'ready', t: 0, first: 0,
    map: 0, order: [], gifts: [], players: Array(players).fill(null), balls: Array.from({ length: players }, () => ({ x: 0, y: 0, n: 0, d: 0, t: 0 })),
  };
  s.map = Math.floor(random(s) * TRACKS.length);
  newRace(s);
  return s;
}

function newRace(s) {
  s.round++;
  s.phase = 'ready';
  s.t = s.round === 1 ? READY - 50 : 0; // przed pierwszym odlicza już sam mecz
  s.first = 0;
  s.order = [];
  s.map = (s.map + 1) % TRACKS.length;
  const track = TRACKS[s.map];
  s.gifts = track.gifts.map(() => 0);
  for (const b of s.balls) b.t = 0;
  const n = s.players.length;
  s.players = s.players.map((_, i) => {
    // Pola startowe zmieniają się co wyścig
    const spot = (i + s.round - 1) % n;
    const at = -5 - (n > 2 ? Math.floor(spot / 2) * 6 : 0);
    const p = pointAt(track, at, spot % 2 ? 24 : -24);
    const w = wrap(track, at);
    // n: przejechana droga w próbkach, i: co leży w saniach, b: pęd, z: obrót po trafieniu, f: miejsce na mecie
    return { x: p.x, y: p.y, vx: 0, vy: 0, a: Math.atan2(track.dy[w], track.dx[w]), n: at, i: 0, b: 0, z: 0, f: 0 };
  });
}

export function step(s, inputs) {
  const out = [];
  s.t++;
  if (s.phase === 'ready') {
    if (s.t >= READY) { s.phase = 'race'; s.t = 0; out.push({ type: 'go', k: s.round }); }
    return out;
  }
  const track = TRACKS[s.map];
  const lead = Math.max(...s.players.map((p) => p.n));
  s.players.forEach((p, i) => drive(s, track, p, i, p.f || s.phase === 'end' ? null : inputs[i], lead, out));
  collide(s, out);
  roll(s, track, out);
  s.gifts.forEach((t, j) => { if (t > 0) s.gifts[j]--; });
  if (s.phase === 'race') referee(s, track, out);
  else if (s.t >= END && s.winner === null) newRace(s);
  return out;
}

const spread = (from, to) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

/** bits === null: po mecie konie same biegną dalej drogą. */
function drive(s, track, p, i, bits, lead, out) {
  let h = 0;
  let v = 0;
  let pull = PULL;
  if (bits === null) {
    const goal = pointAt(track, p.n + 12);
    h = goal.x - p.x;
    v = goal.y - p.y;
    pull *= 0.55;
  } else {
    h = !!(bits & BTN.right) - !!(bits & BTN.left);
    v = !!(bits & BTN.down) - !!(bits & BTN.up);
    if (bits & (BTN.a | BTN.b) && p.i && p.z <= 0) use(s, track, p, i, out);
  }
  const ice = isIce(track, Math.round(p.n));
  if (p.z > 0) {
    p.a += 0.3 * (p.z / SPIN);
    p.vx *= 0.955;
    p.vy *= 0.955;
    if (--p.z === 0) p.z = -SAFE;
  } else {
    if (h || v) {
      const off = spread(p.a, Math.atan2(v, h));
      p.a += Math.max(-TURN, Math.min(TURN, off * 0.3));
      // Kto jest z tyłu, ma odrobinę świeższego konia
      const chase = 1 + Math.min(0.05, Math.max(0, (lead - p.n) / track.n) * 0.25);
      const go = pull * chase * (p.b > 0 ? 1.75 : 1) * (Math.cos(off) > 0 ? 1 : 0.45);
      p.vx += Math.cos(p.a) * go;
      p.vy += Math.sin(p.a) * go;
    }
    // Płozy trzymają kierunek: w bok hamują, a na lodzie prawie wcale
    const [cx, cy] = [Math.cos(p.a), Math.sin(p.a)];
    const along = (p.vx * cx + p.vy * cy) * DRAG;
    const side = (p.vy * cx - p.vx * cy) * (ice ? 0.982 : 0.9);
    p.vx = cx * along - cy * side;
    p.vy = cy * along + cx * side;
  }
  if (p.z < 0) p.z++;
  if (p.b > 0) p.b--;
  p.x += p.vx;
  p.y += p.vy;

  // Najbliższa próbka trasy, szukana tylko w pobliżu poprzedniej: skróty nic nie dają
  let best = Infinity;
  let at = p.n;
  for (let d = -7; d <= 9; d++) {
    const w = wrap(track, p.n + d);
    const gap = (track.x[w] - p.x) ** 2 + (track.y[w] - p.y) ** 2;
    if (gap < best) { best = gap; at = p.n + d; }
  }
  const lapBefore = Math.floor(p.n / track.n);
  p.n = at;
  const w = wrap(track, at);
  const dist = Math.sqrt(best);
  if (dist > HALF - 6) {
    p.vx *= 0.962;
    p.vy *= 0.962;
  }
  if (dist > WALL - RADIUS) {
    const nx = (p.x - track.x[w]) / dist;
    const ny = (p.y - track.y[w]) / dist;
    p.x = track.x[w] + nx * (WALL - RADIUS);
    p.y = track.y[w] + ny * (WALL - RADIUS);
    const hit = p.vx * nx + p.vy * ny;
    if (hit > 0) {
      p.vx -= nx * hit * 1.25;
      p.vy -= ny * hit * 1.25;
      if (hit > 1.4) out.push({ type: 'bank', k: i, x: p.x + nx * RADIUS, y: p.y + ny * RADIUS, power: Math.min(1, hit / 5) });
    }
  }
  if (bits === null) return;
  const lap = Math.floor(p.n / track.n);
  if (lap > lapBefore && lap > 0 && lap < LAPS) out.push({ type: 'lap', k: i * 8 + lap, o: i, lap: lap + 1, sure: true });
  if (p.i || p.z > 0) return;
  const g = track.gifts.findIndex((q, j) => s.gifts[j] === 0 && Math.hypot(q.x - p.x, q.y - p.y) < RADIUS + 15);
  if (g < 0) return;
  s.gifts[g] = GIFT_BACK;
  // Prowadzący częściej dostaje kulę, a goniący marchewkę
  const ahead = s.players.filter((q) => q.n > p.n).length / (s.players.length - 1);
  p.i = random(s) < 0.42 + ahead * 0.3 ? CARROT : BALL;
  out.push({ type: 'gift', k: g, o: i, x: track.gifts[g].x, y: track.gifts[g].y, item: p.i });
}

function use(s, track, p, i, out) {
  if (p.i === BALL) {
    if (s.balls[i].t > 0) return;
    const w = wrap(track, p.n);
    const side = (p.x - track.x[w]) * -track.dy[w] + (p.y - track.y[w]) * track.dx[w];
    s.balls[i] = { x: p.x, y: p.y, n: p.n + 2, d: Math.max(-34, Math.min(34, side)), t: BALL_LIFE };
  } else p.b = BOOST;
  out.push({ type: 'use', k: i, item: p.i, x: p.x, y: p.y });
  p.i = 0;
}

export const ballSize = (b) => 13 + (1 - b.t / BALL_LIFE) * 13;

/** Śnieżna kula toczy się drogą, trzymając swój pas, i rośnie. */
function roll(s, track, out) {
  s.balls.forEach((b, o) => {
    if (b.t <= 0) return;
    b.t--;
    b.n += BALL_SPEED / GAP;
    Object.assign(b, pointAt(track, b.n, b.d));
    const hit = s.players.findIndex((p, i) => i !== o && !p.f && p.z === 0 && Math.hypot(p.x - b.x, p.y - b.y) < ballSize(b) + RADIUS - 3);
    if (hit >= 0) {
      s.players[hit].z = SPIN;
      s.players[hit].b = 0;
      b.t = 0;
      out.push({ type: 'hit', k: hit, o, x: b.x, y: b.y, sure: true });
    } else if (b.t === 0) out.push({ type: 'melt', k: o, x: b.x, y: b.y });
  });
}

function collide(s, out) {
  const { players } = s;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i], players[j]];
      if (a.f || b.f) continue;
      let nx = b.x - a.x;
      let ny = b.y - a.y;
      const dist = Math.hypot(nx, ny) || 1;
      if (dist >= RADIUS * 2) continue;
      nx /= dist;
      ny /= dist;
      const ma = a.b > 0 ? 1.8 : 1;
      const mb = b.b > 0 ? 1.8 : 1;
      const gap = RADIUS * 2 - dist;
      a.x -= nx * gap * (mb / (ma + mb));
      a.y -= ny * gap * (mb / (ma + mb));
      b.x += nx * gap * (ma / (ma + mb));
      b.y += ny * gap * (ma / (ma + mb));
      const hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (hit <= 0) continue;
      const kick = (hit * 1.55) / (1 / ma + 1 / mb);
      a.vx -= (nx * kick) / ma;
      a.vy -= (ny * kick) / ma;
      b.vx += (nx * kick) / mb;
      b.vy += (ny * kick) / mb;
      if (hit > 0.9) out.push({ type: 'bump', k: i * 4 + j, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, hit / 5) });
    }
  }
}

function referee(s, track, out) {
  const luck = random(s) < 0.5 ? 1 : -1;
  const over = s.players.map((p, i) => i).filter((i) => !s.players[i].f && s.players[i].n >= LAPS * track.n);
  over.sort((a, b) => s.players[b].n - s.players[a].n || (a - b) * luck);
  for (const i of over) {
    s.order.push(i);
    s.players[i].f = s.order.length;
    s.first ||= s.t;
    out.push({ type: 'finish', k: i, place: s.order.length, sure: true });
  }
  const running = s.players.map((p, i) => i).filter((i) => !s.players[i].f);
  if (running.length > 1 && !(s.first && s.t - s.first > LATE) && s.t < LIMIT) return;
  // Reszta dostaje miejsca według przejechanej drogi
  running.sort((a, b) => s.players[b].n - s.players[a].n || (a - b) * luck);
  s.order.push(...running);
  s.phase = 'end';
  s.t = 0;
  const n = s.players.length;
  s.order.forEach((i, place) => { s.score[i] += PRIZES[n][place]; });
  out.push({ type: 'point', k: s.order[0], sure: true });
  const best = s.order.reduce((a, b) => (s.score[b] > s.score[a] ? b : a)); // przy remisie wyższe miejsce w tym wyścigu
  if (s.score[best] >= target(n)) {
    s.winner = best;
    out.push({ type: 'win', k: best, sure: true });
  }
}

export const tracked = (s) => [...s.players, ...s.balls];
