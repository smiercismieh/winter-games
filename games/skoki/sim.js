// Skoki: czysta symulacja. Wszyscy zjeżdżają naraz, każdy po swoim torze, i nikt nikomu nie przeszkadza.
import { BTN } from '../../shared/constants.js';
import { END, GATE, M, angleAt, ground, metres } from './hill.js';

export const WORLD = { w: 1360, h: 800, margin: 0 }; // kadr; kamera w client.js jedzie za skoczkami po skoczni z hill.js
/** Tryby skoczka: rozbieg, lot, po lądowaniu, po upadku. */
export const [RUN, FLY, DOWN, CRASH] = [0, 1, 2, 3];
export const READY = 100; // ticki na belce, zanim trener machnie chorągiewką
export const SHOW = 200; // ticki na wyniki serii
const LAST_ROUND = 24; // po tylu seriach wygrywa ten, kto prowadzi
const DT = 1 / 60;

const G = 9.2 * M;
const PULL = 6.8 * M; // przyspieszenie na rozbiegu
const LIFT = 0.0058 / M;
const DRAG = 0.0054 / M;
const KICK = 3.4 * M; // siła dobrego wybicia
const BEST = 2; // ideał: tyle ticków przed progiem
const WINDOW = 7;
const LATE = 9; // tyle ticków za progiem można się jeszcze odepchnąć
const TIP = 3.6; // jak szybko lot się rozchwiewa
const LEAN = 5.5; // jak mocno działa pochylanie
const CALM = 2.2;
export const FALL = 1; // od tego wychylenia skoczek koziołkuje
export const POSE = 13; // ticki na wyprostowanie się do lądowania

const JUMP = BTN.up | BTN.a;

/** Do ilu punktów: we dwoje wystarczy 7, w większej grupie w jednej serii można zdobyć więcej. */
export const target = (n) => ({ 2: 7, 3: 10, 4: 14 })[n];

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function create(seed, players = 2) {
  const s = { seed: seed | 0, t: 0, round: 0, phase: 'gate', timer: 0, wind: 0, gust: [0, 0], turn: 0, score: Array(players).fill(0), sum: Array(players).fill(0), winner: null, best: null, gain: Array(players).fill(0), players: [] };
  s.turn = Math.floor(random(s) * players);
  begin(s);
  return s;
}

function begin(s) {
  const n = s.score.length;
  s.round++;
  s.turn = (s.turn + 1) % n; // tory zmieniają się co serię
  s.phase = 'gate';
  s.timer = READY;
  s.wind = Math.round((random(s) * 5 - 2) * 10) / 10; // m/s, dodatni wieje pod narty i niesie
  s.gust = [random(s) * 6.28, random(s) * 6.28];
  s.gain = Array(n).fill(0);
  // m: tryb, a: wychylenie (dodatnie do przodu), w: jego prędkość, l: wyprostowanie do lądowania, q: jakość wybicia (-1 brak),
  // p: tick naciśnięcia względem progu, u: puszczony przycisk, d: odległość (0 to upadek), e: ticki w tym trybie
  s.players = Array.from({ length: n }, () => ({ x: GATE, y: ground(GATE), vx: 0, vy: 0, m: RUN, a: 0, w: 0, l: 0, q: -1, p: 0, u: 0, d: -1, e: 0 }));
}

export const tracked = (s) => s.players;
/** Tor gracza, od 0 najdalej od widza. */
export const lane = (s, i) => (i + s.turn) % s.players.length;
/** Podmuch w tej chwili: przechyla skoczka, wszystkich tak samo. */
export const gustAt = (s, e) => Math.sin(e * 0.045 + s.gust[0]) * 0.9 + Math.sin(e * 0.105 + s.gust[1]) * 0.7;

export function step(s, inputs) {
  const out = [];
  s.t++;
  if (s.phase === 'gate') {
    if (--s.timer <= 0) { s.phase = 'jump'; out.push({ type: 'go' }); }
  }
  s.players.forEach((p, i) => {
    const press = !!(inputs[i] & JUMP);
    const fresh = press && p.u;
    p.u = press ? 0 : 1;
    if (s.phase === 'gate') return;
    p.e++;
    if (p.m === RUN) slide(p, fresh, i, out);
    else if (p.m === FLY) fly(s, p, inputs[i], fresh, i, out);
    else brake(p);
  });
  if (s.phase === 'jump' && s.players.every((p) => p.m >= DOWN && p.e > 55)) judge(s, out);
  else if (s.phase === 'show' && --s.timer <= 0 && s.winner === null) begin(s);
  return out;
}

const quality = (ticks) => Math.exp(-(((ticks - BEST) / WINDOW) ** 2));

function slide(p, fresh, i, out) {
  const angle = angleAt(p.x);
  let v = Math.hypot(p.vx, p.vy) || 2 * M;
  v += PULL * DT;
  if (fresh && !p.p) { p.p = p.e; out.push({ type: 'push', k: i, x: p.x, y: p.y }); }
  p.vx = Math.cos(angle) * v;
  p.vy = Math.sin(angle) * v;
  p.x += p.vx * DT;
  if (p.x < 0) { p.y = ground(p.x); return; }
  // Próg
  p.y += p.vy * DT;
  p.m = FLY;
  p.a = -0.4;
  p.w = 0;
  if (p.p) kick(p, p.e - p.p, i, out);
  p.e = 0;
}

function kick(p, ticks, i, out) {
  p.q = Math.round(quality(ticks) * 100) / 100;
  p.vy -= KICK * p.q;
  p.w += 0.9 * p.q;
  out.push({ type: 'kick', k: i, q: p.q, late: ticks < BEST ? 1 : 0, x: p.x, y: p.y });
}

function fly(s, p, bits, fresh, i, out) {
  if (fresh) {
    if (p.q < 0 && p.e <= LATE) kick(p, -p.e, i, out);
    else if (!p.l && p.e > 25 && p.m === FLY) { p.l = 1; out.push({ type: 'pose', k: i, x: p.x, y: p.y }); }
  }
  if (p.l && p.l < POSE) p.l++;
  const up = p.l / POSE;
  const wind = s.wind * M;
  const [rx, ry] = [p.vx + wind, p.vy + wind * 0.45];
  const v = Math.hypot(rx, ry);
  const wild = Math.abs(p.a) > FALL;
  const lift = LIFT * v * (wild ? 0 : Math.max(0, 1 - (p.a / 0.8) ** 2)) * (1 - 0.7 * up);
  const drag = DRAG * v * (1 + (p.a < 0 ? 3.2 : 1.4) * Math.min(1, p.a * p.a) + 1.3 * up);
  // Siła nośna działa prostopadle do pędu powietrza
  p.vx += (-drag * rx + lift * ry) * DT;
  p.vy += (G - drag * ry - lift * rx) * DT;
  p.x += p.vx * DT;
  p.y += p.vy * DT;

  if (wild) {
    p.w += (Math.sign(p.a) * 9 - p.w) * 0.06;
  } else if (p.l) {
    p.w -= p.a * 0.5 + p.w * 0.12;
  } else {
    const dir = (bits & BTN.right ? 1 : 0) - (bits & BTN.left ? 1 : 0);
    p.w += (p.a * TIP + dir * LEAN + gustAt(s, p.e) - p.w * CALM) * DT;
    if (Math.abs(p.a + p.w * DT) > FALL) out.push({ type: 'tumble', k: i, x: p.x, y: p.y });
  }
  p.a += p.w * DT;

  const floor = ground(p.x);
  if (p.y < floor || p.x < 1) return;
  p.y = floor;
  const angle = angleAt(p.x);
  const speed = p.vx * Math.cos(angle) + p.vy * Math.sin(angle);
  const hard = p.vy * Math.cos(angle) - p.vx * Math.sin(angle);
  p.vx = speed * Math.cos(angle);
  p.vy = speed * Math.sin(angle);
  const m = Math.round(metres(p.x) * 2) / 2;
  const clean = p.l >= POSE - 2 && Math.abs(p.a) < 0.75;
  p.m = clean ? DOWN : CRASH;
  p.d = clean ? m : 0;
  p.e = 0;
  if (!clean) p.a %= Math.PI * 2;
  out.push({ type: clean ? 'land' : 'crash', k: i, m, x: p.x, y: p.y, hard: Math.round(hard) });
}

/** Wyjazd po zeskoku: skoczek zwalnia na dole, a po upadku sunie krócej. */
function brake(p) {
  const angle = angleAt(p.x);
  let v = Math.hypot(p.vx, p.vy);
  const rub = p.m === CRASH ? 9 : p.x > 145 * M ? 8.5 : 1;
  v = Math.max(0, v + (Math.sin(angle) * 9.8 - rub) * M * DT);
  p.vx = Math.cos(angle) * v;
  p.vy = Math.sin(angle) * v || 0; // bez -0, którego JSON nie przenosi
  p.x = Math.min(END, p.x + p.vx * DT);
  p.y = ground(p.x);
  if (p.m === CRASH) p.a += (v / M) * 0.012;
}

/** Punkt za każdego, kogo się przeskoczyło. Upadek to skok, którego nie ma. */
function judge(s, out) {
  s.phase = 'show';
  s.timer = SHOW;
  s.players.forEach((p, i) => {
    s.gain[i] = p.d > 0 ? s.players.filter((q) => q.d < p.d).length : 0;
    s.score[i] += s.gain[i];
    s.sum[i] += p.d;
    if (p.d > (s.best?.m ?? 0)) { s.best = { m: p.d, k: i }; out.push({ type: 'record', k: i, m: p.d, sure: true }); }
  });
  out.push({ type: 'point', k: s.gain.indexOf(Math.max(...s.gain)), sure: true });
  const top = Math.max(...s.score);
  const ahead = s.score.filter((x) => x === top).length === 1;
  if ((top >= target(s.score.length) && ahead) || s.round >= LAST_ROUND) {
    // Gdyby po ostatniej serii był remis, decyduje suma metrów, a potem tor
    const order = s.score.map((_, i) => i).sort((a, b) => s.score[b] - s.score[a] || s.sum[b] - s.sum[a] || lane(s, a) - lane(s, b));
    s.winner = order[0];
    out.push({ type: 'win', k: s.winner, sure: true });
  }
}
