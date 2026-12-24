// Łyżwy: krasnale jadą bez przerwy i zostawiają ślad na lodzie. Kto wjedzie w ślad albo w brzeg, odpada.
import { BTN } from '../../shared/constants.js';

export const WORLD = { w: 1360, h: 800, margin: 0 };
/** Staw: prostokąt z mocno zaokrąglonymi rogami, zadany środkiem, połową boków i promieniem rogu. */
export const POND = { x: WORLD.w / 2, y: 438, hw: 608, hh: 328, r: 190 };
export const READY = 80;
export const END = 125;
export const TURN = 0.05; // obrót na tick przy trzymanym klawiszu
export const BEAT = 12; // co tyle ticków jazda dopisuje do śladu jeden odcinek
const SPEED = [2.75, 3.5]; // na początku rundy i po RAMP tickach
const RAMP = 60 * 40;
const HIT = 9; // z tylu jednostek od środka śladu już się wpada
const GRAZE = 19;
const GAP = 2; // przerwa w śladzie trwa tyle odcinków
const MIDDLE = 80; // znak odcinka o przesunięciu 0

export const target = (n) => (n > 2 ? 4 : 5);
export const speedAt = (t) => SPEED[0] + (SPEED[1] - SPEED[0]) * Math.min(1, t / RAMP);

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const cut = (x, k) => Math.round(x * k) / k; // krótsze liczby w pakiecie

/** Odległość od brzegu: ujemna na lodzie, dodatnia w zaspie. */
export function shore(x, y) {
  const qx = Math.abs(x - POND.x) - POND.hw + POND.r;
  const qy = Math.abs(y - POND.y) - POND.hh + POND.r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - POND.r;
}

export function create(seed, players = 2) {
  const s = { seed: seed | 0, score: Array(players).fill(0), winner: null, turn: 0, round: 0, phase: 'ready', t: 0, players: Array(players).fill(null) };
  if (players > 2) s.turn = Math.floor(random(s) * players); // we dwoje gracz 0 zawsze zaczyna z lewej
  newRound(s);
  return s;
}

function newRound(s) {
  s.round++;
  s.phase = 'ready';
  s.t = 0;
  const n = s.players.length;
  // Wszyscy stoją na elipsie i ruszają pod tym samym kątem do środka, więc nikt nie ma lepszego startu
  const tilt = (random(s) - 0.5) * (n === 2 ? 0.9 : 0.5) + (n === 4 ? Math.PI / 4 : n === 3 ? random(s) * 6 : 0);
  const swirl = (random(s) < 0.5 ? -1 : 1) * (0.5 + random(s) * 0.8);
  s.players = s.players.map((_, i) => {
    const seat = n > 2 ? (i + s.turn + s.round - 1) % n : i;
    const a = Math.PI + tilt + (seat * Math.PI * 2) / n;
    const x = Math.round(POND.x + Math.cos(a) * 410);
    const y = Math.round(POND.y + Math.sin(a) * 215);
    const h = cut(Math.atan2(POND.y - y, POND.x - x) + swirl, 1e4);
    // x, y, kierunek h, skręt w, 1 dopóki jedzie, odcinki do przerwy g, koniec zapisanego śladu lx ly i sam ślad
    return { x, y, h, w: 0, a: 1, g: 8 + Math.floor(random(s) * 14), lx: x, ly: y, trail: '' };
  });
}

/**
 * Ślad to napis: dwa znaki na odcinek (przesunięcie w x i w y), a wykrzyknik przed nimi znaczy przerwę.
 * Czyta się go od końca, czyli od punktu (lx, ly). fn(x1, y1, x2, y2, który od końca, czy to przerwa).
 */
export function eachSegment(p, fn) {
  let x = p.lx;
  let y = p.ly;
  for (let i = p.trail.length - 1, n = 0; i > 0; n++) {
    const px = x - unpack(p.trail.charCodeAt(i - 1));
    const py = y - unpack(p.trail.charCodeAt(i));
    i -= 2;
    const gap = i >= 0 && p.trail.charCodeAt(i) === 33;
    if (gap) i--;
    fn(px, py, x, y, n, gap);
    x = px;
    y = py;
  }
}

/** Czy ostatni, jeszcze niezapisany kawałek zostawia ślad. */
export const drawing = (p) => p.g > 0;

const unpack = (code) => (code > 92 ? code - 1 : code) - MIDDLE;
const pack = (d) => String.fromCharCode(d + MIDDLE + (d + MIDDLE >= 92 ? 1 : 0)); // omija ukośnik, który w JSON zajmuje dwa znaki

function record(s, p) {
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  p.trail += (drawing(p) ? '' : '!') + pack(x - p.lx) + pack(y - p.ly);
  p.lx = x;
  p.ly = y;
  if (--p.g <= -GAP) p.g = 14 + Math.floor(random(s) * 12);
}

function far(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const k = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
  return Math.hypot(px - x1 - dx * k, py - y1 - dy * k);
}

/** Najbliższy ślad: [odległość, czyj]. Własny świeży odcinek się nie liczy. */
function nearest(s, i) {
  const { x, y } = s.players[i];
  let best = 999;
  let who = -1;
  s.players.forEach((q, j) => {
    const check = (x1, y1, x2, y2, n, gap) => {
      if (gap || (j === i && n < 1)) return;
      if (Math.abs(x - x2) > 60 || Math.abs(y - y2) > 60) return;
      const d = far(x, y, x1, y1, x2, y2);
      if (d < best) { best = d; who = j; }
    };
    eachSegment(q, check);
    if (j !== i && q.a && drawing(q)) check(q.lx, q.ly, q.x, q.y, 0);
  });
  return [best, who];
}

export function step(s, inputs) {
  const out = [];
  s.t++;
  const steer = (p, bits) => {
    const want = (!!(bits & BTN.right) - !!(bits & BTN.left)) * TURN;
    p.w = cut(p.w + (want - p.w) * 0.4, 1e4);
    p.h = cut(p.h + p.w, 1e4);
  };
  if (s.phase === 'ready') {
    // Przed startem można się już obrócić
    s.players.forEach((p, i) => steer(p, inputs[i]));
    if (s.t >= (s.round > 1 ? READY : READY / 2)) {
      s.phase = 'play';
      s.t = 0;
      out.push({ type: 'go', k: s.round });
    }
    return out;
  }

  const slow = s.phase === 'end' ? Math.max(0, 1 - s.t / 34) : 1; // po rundzie dojeżdża i staje
  const v = speedAt(s.phase === 'end' ? 0 : s.t) * slow;
  s.players.forEach((p, i) => {
    if (!p.a) return;
    if (s.phase === 'play') steer(p, inputs[i]);
    const x = cut(p.x + Math.cos(p.h) * v, 100);
    const y = cut(p.y + Math.sin(p.h) * v, 100);
    if (s.phase === 'end' && shore(x, y) > -HIT - 8) return;
    p.x = x;
    p.y = y;
  });
  if (s.phase === 'end') {
    if (s.t >= END && s.winner === null) newRound(s);
    return out;
  }

  // Najpierw wszyscy sprawdzają, potem wszyscy odpadają: kolejność graczy niczego nie zmienia
  const gone = [];
  s.players.forEach((p, i) => {
    if (!p.a) return;
    const [d, by] = nearest(s, i);
    const wall = shore(p.x, p.y) > -HIT;
    if (d < HIT || wall) gone.push({ type: 'out', k: i, x: p.x, y: p.y, h: p.h, by: wall ? -1 : by, sure: true });
    else if (d < GRAZE) out.push({ type: 'graze', k: i, x: p.x, y: p.y, by });
  });
  for (const e of gone) {
    record(s, s.players[e.k]);
    s.players[e.k].a = 0;
    out.push(e);
  }
  if (s.t % BEAT === 0) for (const p of s.players) if (p.a) record(s, p);

  const alive = s.players.map((_, i) => i).filter((i) => s.players[i].a);
  if (alive.length > 1) return out;
  s.phase = 'end';
  s.t = 0;
  if (!alive.length) {
    out.push({ type: 'draw', k: s.round, sure: true });
    return out;
  }
  const [best] = alive;
  s.score[best]++;
  out.push({ type: 'point', k: best, sure: true });
  if (s.score[best] >= target(s.players.length)) {
    s.winner = best;
    out.push({ type: 'win', k: best, sure: true });
  }
  return out;
}

export const tracked = (s) => s.players;
