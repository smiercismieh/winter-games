// Skoki: czysta symulacja. Skacze się po kolei, więc nic nie zależy od tego, jak szybko dochodzą pakiety.
import { BTN } from '../../shared/constants.js';
import { HILLS, M, PULL, hillAt } from './hill.js';

export const WORLD = { w: 1360, h: 800, margin: 0 }; // kadr; kamera w client.js jedzie za skoczkiem
/** Co robi skoczek: siedzi na belce, zjeżdża, leci, hamuje po lądowaniu, leży po upadku. */
export const [SIT, RUN, FLY, DOWN, CRASH] = [0, 1, 2, 3, 4];
export const FIELD = 20; // stawka w karierze
export const PATIENCE = 12 * 60; // tyle ticków można czekać na wiatr
export const NOTES = 230; // ticki na noty po skoku
export const POSE = 13; // ticki na przygotowanie nóg do lądowania
export const BEST = 0.72; // najlepsze położenie na nartach: 0 to pół drogi, 1 to już salto
const HURRY = 70; // najwcześniej po tylu tickach można przejść dalej
const DT = 1 / 60;

const G = 9.81;
const LIFT = 0.0076;
const DRAG = 0.0046;
const KICK = 2.6; // m/s w górę z idealnego wybicia
const EDGE = 2; // ideał: tyle ticków przed progiem
const LATE = 4; // tyle ticków za progiem można się jeszcze odepchnąć
const TIP = 0.78; // powyżej tego wychylenia narty zaczynają ciągnąć w dół
const LEAN = 8.6;
const CALM = 5.6;

const JUMP = BTN.up | BTN.a; // ruszenie, wybicie i telemark
const BOTH = BTN.down | BTN.b; // lądowanie na dwie nogi

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const tenth = (x) => Math.round(x * 10) / 10;
const half = (x) => Math.round(x * 2) / 2;

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Ile serii: we dwoje trzy, bo mecz byłby za krótki, a w grupie i w karierze dwie, jak na zawodach. */
export const roundsFor = (players) => (players === 2 ? 3 : 2);

/** setup: stage: numer skoczni (bez niego losowa), career: konkurs ze stawką komputera, pace: jak mocna jest stawka. */
export function create(seed, players = 2, { stage = null, career = false, pace = 1 } = {}) {
  const s = {
    seed: seed | 0, m: 0, e: career ? 1 : 0, h: pace, id: seed | 0, t: 0, round: 1, at: 0, order: [], phase: 'bar', timer: PATIENCE, gust: [], wind: 0,
    score: Array(players).fill(0), sum: Array(players).fill(0), winner: null, best: null, last: null, jumps: Array.from({ length: players }, () => []), players: [],
  };
  const drawn = Math.floor(random(s) * HILLS.length);
  s.m = stage ?? drawn;
  // W pierwszej serii skaczemy w losowej kolejności
  s.order = Array.from({ length: players }, (_, i) => i);
  for (let i = players - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
  }
  s.gust = [random(s) * 6.28, random(s) * 6.28, random(s) * 1.6 - 0.8];
  s.players = s.order.map(() => fresh(s));
  if (s.e) s.score[0] = FIELD - 1 - standing(s);
  blow(s);
  return s;
}

/** m: co robi, a: położenie (-1 stoi, BEST leży na nartach, 1 koziołkuje), w: jego prędkość, l: ticki od naciśnięcia lądowania, k: 1 telemark, 2 dwie nogi, q: jakość wybicia (-1 brak), p: tick wybicia, u: puszczony przycisk, e: ticki w tej fazie, r: niepokój w locie */
function fresh(s) {
  const { gate, ground } = hillAt(s.m);
  return { x: gate, y: ground(gate), vx: 0, vy: 0, m: SIT, a: 0, w: 0, l: 0, k: 0, q: -1, p: 0, u: 0, e: 0, r: 0 };
}

export const tracked = (s) => s.players;
/** Kto teraz skacze. */
export const jumper = (s) => s.order[s.at];

/** Wiatr w m/s wzdłuż zeskoku: dodatni wieje pod narty i niesie. Zmienia się powoli, więc na belce opłaca się patrzeć na chorągiewki. */
function blow(s) {
  s.wind = tenth(clamp(s.gust[2] + Math.sin(s.t * 0.0115 + s.gust[0]) * 1.1 + Math.sin(s.t * 0.027 + s.gust[1]) * 0.6, -2.5, 2.5));
}

export function step(s, inputs) {
  const out = [];
  s.t++;
  if (s.t % 6 === 0) blow(s);
  const k = jumper(s);
  let skip = false;
  s.players.forEach((p, i) => {
    const bits = inputs[i] & (JUMP | BOTH);
    const press = bits & ~p.u; // świeżo wciśnięte
    p.u = bits;
    skip ||= press > 0;
    if (i !== k) { if (press & JUMP && s.phase !== 'notes') out.push({ type: 'horn', k: i }); return; } // kto nie skacze, może trąbić
    if (s.phase === 'bar') bar(s, p, press, k, out);
    else if (s.phase === 'jump') ride(s, p, inputs[i], press, k, out);
    else brake(s, p);
  });
  if (s.phase === 'jump' && s.players[k].m >= DOWN && s.players[k].e > 40) judge(s, k, out);
  else if (s.phase === 'notes' && s.winner === null) {
    if (--s.timer <= 0 || (skip && s.timer < NOTES - HURRY)) next(s, out);
  }
  return out;
}

function bar(s, p, press, k, out) {
  s.timer--;
  if (s.timer > PATIENCE - 24) return; // chwila, zanim skoczek usiądzie
  if (!(press & JUMP) && s.timer > 0) return;
  s.phase = 'jump';
  p.m = RUN;
  p.e = 0;
  out.push({ type: 'go', k });
}

function ride(s, p, bits, press, k, out) {
  p.e++;
  if (p.m === RUN) slide(s, p, press & JUMP, k, out);
  else if (p.m === FLY) fly(s, p, bits, press, k, out);
  else brake(s, p);
}

/** Jak dobre jest wybicie na tyle ticków przed progiem. Spóźnione kosztuje więcej niż zbyt wczesne. */
const quality = (ticks) => Math.exp(-(((ticks - EDGE) / (ticks < EDGE ? 3.6 : 9)) ** 2));

function slide(s, p, press, k, out) {
  const { angle, ground } = hillAt(s.m);
  const tilt = angle(p.x);
  const v = Math.hypot(p.vx, p.vy) + PULL * M * DT;
  if (press && !p.p && p.e > 20) { p.p = p.e; out.push({ type: 'push', k, x: p.x, y: p.y }); }
  p.vx = Math.cos(tilt) * v;
  p.vy = Math.sin(tilt) * v;
  p.x += p.vx * DT;
  p.y = ground(p.x);
  if (p.x < 0) return;
  // Próg
  p.x = 0.01;
  p.y = 0;
  p.m = FLY;
  p.a = -0.75;
  p.w = 0;
  if (p.p) kick(p, p.e - p.p, k, out);
  p.e = 0;
}

function kick(p, ticks, k, out) {
  p.q = Math.round(quality(ticks) * 100) / 100;
  p.vy -= KICK * M * p.q;
  p.w += 0.7 * p.q;
  out.push({ type: 'kick', k, q: p.q, late: ticks < EDGE ? 3.6 : 9, x: p.x, y: p.y });
}

/** Siła nośna i opór zależą od tego, jak skoczek leży na nartach. */
const lie = (a) => (a < BEST ? (BEST - a) / (BEST + 1) : (a - BEST) / 0.42);
const liftOf = (a) => (a < BEST ? 1 - 0.9 * lie(a) ** 1.5 : 1 - 0.6 * lie(a) ** 2);
const dragOf = (a) => (a < BEST ? 1 + 1.7 * lie(a) ** 1.6 : 1 + 0.25 * lie(a));

function fly(s, p, bits, press, k, out) {
  const { ground, angle, metres, beta } = hillAt(s.m);
  if (p.q < 0 && p.e <= LATE && press & JUMP) kick(p, -p.e, k, out);
  else if (!p.l && p.e > 25 && Math.abs(p.a) <= 1 && press) {
    p.l = 1;
    p.k = press & JUMP ? 1 : 2;
    out.push({ type: 'pose', k, both: p.k - 1, x: p.x, y: p.y });
  }
  if (p.l) p.l++;
  const up = Math.min(1, p.l / POSE);
  const wild = p.a > 1;
  const wind = s.wind * M * 0.55; // przy ziemi wieje słabiej niż na chorągiewkach
  const [rx, ry] = [p.vx + wind * Math.cos(beta), p.vy + wind * Math.sin(beta)];
  const v = Math.hypot(rx, ry) / M;
  const lift = LIFT * v * (wild ? 0.1 : liftOf(p.a)) * (1 - 0.7 * up);
  const drag = DRAG * v * (wild ? 2.4 : dragOf(p.a)) * (1 + 1.1 * up);
  // Siła nośna działa prostopadle do pędu powietrza
  p.vx += (-drag * rx + lift * ry) * DT;
  p.vy += (G * M - drag * ry - lift * rx) * DT;
  p.x += p.vx * DT;
  p.y += p.vy * DT;

  if (wild) p.w += (8.5 - p.w) * 0.07;
  else if (p.l) p.w += ((0.05 - p.a) * 9 - p.w * 7) * DT;
  else {
    const dir = (bits & BTN.right ? 1 : 0) - (bits & BTN.left ? 1 : 0);
    // Powietrze podnosi tułów, podmuchy nim kołyszą, a zbyt mocno wychylonego skoczka narty ciągną w dół
    const gust = Math.sin(p.e * 0.052 + s.gust[1] * 3 + s.at) * 1.15 + Math.sin(p.e * 0.121 + s.gust[0] * 5) * 1.05;
    const nose = p.a > TIP ? (p.a - TIP) * 62 : 0;
    p.w += (dir * LEAN - 0.6 * (v / 26) ** 2 + gust * (0.8 + Math.abs(s.wind) * 0.35) + nose - p.w * CALM) * DT;
    if (p.e > 75) p.r += Math.abs(p.w) * DT;
    if (p.a + p.w * DT > 1) out.push({ type: 'tumble', k, x: p.x, y: p.y });
  }
  p.a = Math.max(-1, p.a + p.w * DT);
  if (p.a === -1) p.w = Math.max(0, p.w);

  const floor = ground(p.x);
  if (p.y < floor || p.x < 1) return;
  p.y = floor;
  const tilt = angle(p.x);
  const speed = p.vx * Math.cos(tilt) + p.vy * Math.sin(tilt);
  const hard = (p.vy * Math.cos(tilt) - p.vx * Math.sin(tilt)) / M;
  p.vx = speed * Math.cos(tilt);
  p.vy = speed * Math.sin(tilt);
  const d = half(metres(p.x));
  const stands = !wild && p.l >= (p.k === 1 ? 7 : 4) && d <= limit(s.m, p.k);
  p.m = stands ? DOWN : CRASH;
  p.e = 0;
  if (!stands) p.a %= Math.PI * 2;
  s.last = { k, d, n: 0, j: marks(s, p, d, stands), f: stands ? 0 : 1, w: s.wind, q: p.q };
  s.last.n = points(s, s.last);
  out.push({ type: stands ? 'land' : 'crash', k, m: d, both: p.k === 2 ? 1 : 0, x: p.x, y: p.y, hard: tenth(hard) });
}
/** Za linią HS robi się płasko: telemark już się tam nie udaje, a na dwóch nogach da się ustać jeszcze kawałek dalej. */
export const limit = (m, kind) => hillAt(m).hs * (kind === 1 ? 1.02 : 1.15);

/** Noty pięciu sędziów: telemark i spokojny lot, czyli to samo, co podoba się naprawdę. */
function marks(s, p, d, stands) {
  let base = 20.1 - Math.min(3, Math.max(0, p.r - 0.35) * 1.5);
  if (!stands) base = 11 - Math.min(2, p.r);
  else {
    if (p.k === 2) base -= 2.8;
    if (p.l < POSE) base -= 2; // nogi w ostatniej chwili
    else if (p.l > 45) base -= Math.min(2, (p.l - 45) * 0.04); // za wczesne szykowanie się do lądowania
    if (d < hillAt(s.m).k * 0.75) base -= 1;
  }
  return Array.from({ length: 5 }, () => clamp(half(base + (random(s) - 0.5) * 1.3), 0, 20));
}

/** Skrajne noty odpadają, zostają trzy. */
export const style = (j) => { const list = [...j].sort((a, b) => a - b); return list[1] + list[2] + list[3]; };
const points = (s, { d, j }) => { const { k, per, base } = hillAt(s.m); return Math.max(0, tenth(base + (d - k) * per + style(j))); };

/** Jak daleko trzeba skoczyć z przyzwoitymi notami, żeby wyprzedzić tyle punktów. */
export function needed(s, total) {
  const { k, per, base } = hillAt(s.m);
  return Math.ceil((k + (total - base - 54) / per) * 2) / 2;
}

/** Wyjazd: na dole skoczek hamuje, a po upadku sunie krócej. */
function brake(s, p) {
  const { angle, ground, end, k } = hillAt(s.m);
  const tilt = angle(p.x);
  let v = Math.hypot(p.vx, p.vy);
  const rub = p.m === CRASH ? 9 : p.x > k * 1.3 * M ? 9.5 : 1;
  v = Math.max(0, v + (Math.sin(tilt) * G - rub) * M * DT);
  p.vx = Math.cos(tilt) * v;
  p.vy = Math.sin(tilt) * v || 0; // bez -0, którego JSON nie przenosi
  p.x = Math.min(end, p.x + p.vx * DT);
  p.y = ground(p.x);
  p.e++;
  if (p.m === CRASH) p.a += (v / M) * 0.012;
}

/** Po skoku: noty na tablicę, a po ostatnim skoku konkursu zwycięzca. */
function judge(s, k, out) {
  s.phase = 'notes';
  s.timer = NOTES;
  const { d, n, f } = s.last;
  s.jumps[k].push([d, n, f]);
  s.sum[k] = tenth(s.sum[k] + n);
  if (!s.e) s.score[k] = s.sum[k];
  else s.score[0] = FIELD - 1 - standing(s);
  out.push({ type: 'marks', k, d, n, sure: true });
  if (!f && d > (s.best?.d ?? 0)) { s.best = { d, k }; out.push({ type: 'record', k, d, sure: true }); }
  if (s.at < s.order.length - 1 || s.round < roundsFor(s.score.length)) return;
  s.winner = [...s.order].sort((a, b) => s.sum[b] - s.sum[a] || farthest(s, b) - farthest(s, a))[0];
  out.push({ type: 'win', k: s.winner, sure: true });
}
const farthest = (s, i) => Math.max(...s.jumps[i].map((x) => x[0]));

function next(s, out) {
  if (++s.at === s.order.length) {
    s.at = 0;
    s.round++;
    // W następnej serii prowadzący skacze ostatni
    const before = [...s.order];
    s.order.sort((a, b) => s.sum[a] - s.sum[b] || before.indexOf(b) - before.indexOf(a));
  }
  const k = jumper(s);
  s.players[k] = { ...fresh(s), u: s.players[k].u };
  s.phase = 'bar';
  s.timer = PATIENCE;
  s.last = null;
  s.gust[2] = random(s) * 1.6 - 0.8;
  out.push({ type: 'turn', k });
}

// ---------- kariera: stawka komputera ----------

/** Tempo rywali: jaką klasę mają najsłabszy i najlepszy, od 0 (nowicjusz) do 1 (mistrz). */
const PACES = [[0, 0.62], [0.16, 0.86], [0.3, 1]];

/** Dziewiętnastu rywali: skoki i noty z obu serii. Wynika to tylko z ziarna i skoczni, więc nie zajmuje miejsca w stanie. */
export function rivals(s) {
  const own = { seed: s.id ^ 0x5bd1e995 };
  const { k, hs, per, base, field } = hillAt(s.m);
  const [low, high] = PACES[s.h];
  const luck = () => random(own) + random(own) + random(own) - 1.5;
  return Array.from({ length: FIELD - 1 }, (_, i) => {
    const skill = low + (high - low) * (1 - i / (FIELD - 2)) ** 0.8;
    const jumps = [0, 1].map(() => {
      const d = half(Math.min(hs * 1.06, field[0] + (field[1] - field[0]) * skill + luck() * k * 0.06));
      return [d, Math.max(0, tenth(base + (d - k) * per + half(46 + skill * 9 + luck() * 3)))];
    });
    return { i, jumps };
  });
}

/** Suma not rywala po tylu seriach. */
export const totalOf = (r, rounds) => r.jumps.slice(0, rounds).reduce((a, [, n]) => a + n, 0);

/** Ilu rywali jest przed graczem po tylu seriach, ile on ma skoków. */
export function standing(s) {
  const done = s.jumps[0].length;
  const mine = s.sum[0];
  return done ? rivals(s).filter((r) => totalOf(r, done) > mine).length : FIELD - 1;
}

/** Podpis pod wynikiem kariery. */
export const summary = (s) => `Nota ${String(s.sum[0]).replace('.', ',')}, skoki ${s.jumps[0].map(([d]) => String(d).replace('.', ',')).join(' i ')} m`;
