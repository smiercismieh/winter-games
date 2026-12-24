// Kraksa: pingwiny spychają się z topniejącej kry. Współrzędne to płaska tafla widziana z góry,
// a pochylenie widoku robi dopiero client.js.
import { BTN } from '../../shared/constants.js';

export const WORLD = { w: 1360, h: 800, margin: 0 };
export const MID = { x: WORLD.w / 2, y: 700 }; // środek tafli w płaskich współrzędnych
export const RADIUS = 34;
export const FLOE = 430; // promień kry na początku rundy
export const CHARGE = 34; // tyle ticków ładuje się najmocniejszy ślizg
export const SLIDE = 26;
export const READY = 80;
export const END = 130;
const REST = 20; // zadyszka po ślizgu, zanim można ładować następny
const STEP = 62; // o tyle maleje kra przy każdym pęknięciu
export const CRACK_EVERY = 60 * 7;
export const WARN = 100; // pęknięcie widać na tyle ticków przed odpadnięciem
const PUSH = 0.29;
const GLIDE = 0.955;
const MAX_FAT = 4;
const FISH_EVERY = 60 * 4;

export const target = (n) => (n > 2 ? 5 : 6);
export const sizeOf = (p) => RADIUS * (1 + p.f * 0.11);
const massOf = (p) => 1 + p.f * 0.38;

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function create(seed, players = 2) {
  const s = { seed: seed | 0, score: Array(players).fill(0), winner: null, turn: 0, round: 0, phase: 'ready', t: 0, floe: null, next: null, fish: [], ids: 0, players: Array(players).fill(null) };
  if (players > 2) s.turn = Math.floor(random(s) * players); // we dwoje gracz 0 zaczyna z lewej
  newRound(s);
  return s;
}

function newRound(s) {
  s.round++;
  s.phase = 'ready';
  s.t = 0;
  s.fish = [];
  s.floe = { x: MID.x, y: MID.y, r: FLOE };
  s.next = null;
  const n = s.players.length;
  s.players = s.players.map((_, i) => {
    // Miejsca startowe wędrują po okręgu od wylosowanego, więc co rundę każdy stoi gdzie indziej
    const a = Math.PI + ((i + s.turn + s.round - 1) % n) * ((Math.PI * 2) / n) + (n > 2 ? Math.PI / 4 : 0);
    const x = MID.x + Math.cos(a) * 245;
    const y = MID.y + Math.sin(a) * 245;
    return { x, y, vx: 0, vy: 0, dx: -Math.cos(a), dy: -Math.sin(a), c: 0, s: 0, p: 0, f: 0, a: 1, z: 0 };
  });
}

/** Kra pęka: nowa jest mniejsza i trochę przesunięta, zawsze wewnątrz starej. */
function shrink(floe, s) {
  const r = Math.max(0, floe.r - STEP);
  const a = random(s) * Math.PI * 2;
  const d = random(s) * (floe.r - r) * 0.85;
  return { x: floe.x + Math.cos(a) * d, y: floe.y + Math.sin(a) * d, r };
}

export function step(s, inputs) {
  const out = [];
  s.t++;
  if (s.phase === 'ready') {
    if (s.t >= READY) { s.phase = 'play'; s.t = 0; }
    return out;
  }

  s.players.forEach((p, i) => { if (p.a) steer(p, i, inputs[i], out); else p.z++; });
  collide(s, out);

  // Pękanie kry i ryby
  if (s.phase === 'play') {
    const beat = s.t % CRACK_EVERY;
    if (beat === CRACK_EVERY - WARN) {
      s.next = shrink(s.floe, s);
      out.push({ type: 'crack', k: s.t });
    } else if (beat === 0 && s.next) {
      out.push({ type: 'break', k: s.t, x: s.floe.x, y: s.floe.y, r: s.floe.r, sure: true });
      s.floe = s.next;
      s.next = null;
      s.fish = s.fish.filter((f) => onFloe(s.floe, f, -10));
    }
    if (s.t % FISH_EVERY === 150 && s.fish.length < 3) {
      const area = s.next ?? s.floe;
      const a = random(s) * Math.PI * 2;
      const d = Math.sqrt(random(s)) * Math.max(0, area.r - 50);
      s.fish.push({ x: Math.round(area.x + Math.cos(a) * d), y: Math.round(area.y + Math.sin(a) * d), k: s.ids++ });
      out.push({ type: 'fish', k: s.ids, x: s.fish.at(-1).x, y: s.fish.at(-1).y });
    }
  }

  const fell = [];
  s.players.forEach((p, i) => {
    if (!p.a) return;
    const f = s.fish.findIndex((x) => Math.hypot(x.x - p.x, x.y - p.y) < sizeOf(p) + 16);
    if (f >= 0) {
      const [fish] = s.fish.splice(f, 1);
      p.f = Math.min(MAX_FAT, p.f + 1);
      out.push({ type: 'eat', k: fish.k * 4 + i, o: i, x: fish.x, y: fish.y });
    }
    if (!onFloe(s.floe, p, 4)) {
      p.a = 0;
      p.z = 0;
      fell.push(i);
      out.push({ type: 'fall', k: i, x: p.x, y: p.y, sure: true });
    }
  });

  const alive = s.players.map((p, i) => i).filter((i) => s.players[i].a);
  if (s.phase === 'play' && alive.length <= 1 && s.winner === null) {
    s.phase = 'end';
    s.t = 0;
    // Ostatni wpadli razem: rundę bierze ten, kto był bliżej kry, a przy równej odległości los
    const luck = random(s) < 0.5 ? 1 : -1;
    const far = (i) => Math.round(Math.hypot(s.players[i].x - s.floe.x, s.players[i].y - s.floe.y));
    const best = alive[0] ?? fell.sort((a, b) => far(a) - far(b) || (a - b) * luck)[0];
    s.score[best]++;
    out.push({ type: 'point', k: best, sure: true });
    if (s.score[best] >= target(s.players.length)) {
      s.winner = best;
      out.push({ type: 'win', k: best, sure: true });
    }
  } else if (s.phase === 'end' && s.t >= END && s.winner === null) newRound(s);
  return out;
}

export const onFloe = (floe, p, extra = 0) => Math.hypot(p.x - floe.x, p.y - floe.y) <= floe.r + extra;

function steer(p, i, bits, out) {
  const h = !!(bits & BTN.right) - !!(bits & BTN.left);
  const v = !!(bits & BTN.down) - !!(bits & BTN.up);
  const hold = bits & (BTN.a | BTN.b);
  if (h || v) {
    const len = Math.hypot(h, v);
    if (p.s <= 0) { p.dx = h / len; p.dy = v / len; }
  }
  // s > 0: ślizg, s < 0: zadyszka
  if (p.s > 0) { if (--p.s === 0) p.s = -REST; } else if (p.s < 0) p.s++;
  if (hold && p.s === 0) p.c = Math.min(CHARGE, p.c + 1);
  else if (p.c > 0) {
    if (!hold) {
      const power = p.c / CHARGE;
      const kick = 2.5 + power * 11;
      p.vx = p.vx * 0.3 + p.dx * kick;
      p.vy = p.vy * 0.3 + p.dy * kick;
      p.s = Math.round(SLIDE * (0.4 + power * 0.6));
      p.p = Math.round(power * 100) / 100;
      out.push({ type: 'slide', k: i, x: p.x, y: p.y, dx: p.dx, dy: p.dy, power });
    }
    p.c = 0;
  }
  if ((h || v) && p.s <= 0) {
    const push = PUSH * (p.c ? 0.8 : 1) * (1 - p.f * 0.05);
    p.vx += p.dx * push;
    p.vy += p.dy * push;
  }
  const glide = p.s > 0 ? 0.982 : GLIDE;
  p.vx *= glide;
  p.vy *= glide;
  p.x += p.vx;
  p.y += p.vy;
}

function collide(s, out) {
  const { players } = s;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i], players[j]];
      if (!a.a || !b.a) continue;
      let nx = b.x - a.x;
      let ny = b.y - a.y;
      const dist = Math.hypot(nx, ny) || 1;
      const min = sizeOf(a) + sizeOf(b);
      if (dist >= min) continue;
      nx /= dist;
      ny /= dist;
      // Rozpędzony w ślizgu pingwin waży więcej
      const ma = massOf(a) * (a.s > 0 ? 1 + a.p : 1);
      const mb = massOf(b) * (b.s > 0 ? 1 + b.p : 1);
      const gap = min - dist;
      a.x -= nx * gap * (mb / (ma + mb));
      a.y -= ny * gap * (mb / (ma + mb));
      b.x += nx * gap * (ma / (ma + mb));
      b.y += ny * gap * (ma / (ma + mb));
      const hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (hit <= 0) continue;
      const kick = (hit * 1.85) / (1 / ma + 1 / mb);
      a.vx -= (nx * kick) / ma;
      a.vy -= (ny * kick) / ma;
      b.vx += (nx * kick) / mb;
      b.vy += (ny * kick) / mb;
      if (a.s > 3) a.s = 3;
      if (b.s > 3) b.s = 3;
      if (hit > 1.2) out.push({ type: 'bump', k: i * 4 + j, x: a.x + nx * sizeOf(a), y: a.y + ny * sizeOf(a), power: Math.min(1, hit / 13), a: i, b: j });
    }
  }
}

export const tracked = (s) => s.players;
