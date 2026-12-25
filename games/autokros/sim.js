// Autokros: wyścig widziany z góry. Dwadzieścia aut, trzy okrążenia, poślizgi i nitro. Trasy są w track.js.
import { BTN } from '../../shared/constants.js';
import { OFF, SERVICE, STEP, SURFACES, TRACK_IDS, LAPS as ROUNDS, surfaceAt, trackAt } from './track.js';

/** Kamera jedzie za autem, więc „świat” to kadr, a nie trasa. Trasa ma wymiary SIZE z track.js. */
export const WORLD = { w: 1360, h: 800, margin: 0 };
export const LAPS = ROUNDS;
export const FIELD = 20;
export const NITRO = 180;
export const SPIN = 48;
export const LONG = 11; // odległość środków dwóch kół, z których składa się auto przy zderzeniach
export const WIDE = 12; // ich promień
const GHOST = 60; // tyle po powrocie na drogę auto przenika przez inne
const LATE_HUMAN = 60 * 15; // tyle czeka meta po pierwszym człowieku
const LATE_CAR = 60 * 45; // a tyle po pierwszym aucie
const LIMIT = 60 * 60 * 6;

/** Auta z garażu, od najtańszego. Nazwy i ceny są w game.json. */
export const GARAGE = [
  { top: 7.0, power: 0.066, grip: 0.95 }, { top: 7.25, power: 0.07, grip: 0.97 }, { top: 7.5, power: 0.075, grip: 0.98 },
  { top: 7.7, power: 0.079, grip: 1 }, { top: 7.9, power: 0.083, grip: 1.02 }, { top: 8.1, power: 0.088, grip: 1.04 },
  { top: 8.35, power: 0.093, grip: 1.06 }, { top: 8.6, power: 0.098, grip: 1.08 }, { top: 8.85, power: 0.104, grip: 1.1 }, { top: 9.15, power: 0.112, grip: 1.13 },
];
/** W grze z ludźmi wszyscy mają takie samo auto. */
const EQUAL = { top: 8.1, power: 0.09, grip: 1.04 };
/**
 * Najsłabszy i najlepszy z tłumu w zwykłym wyścigu, jako część możliwości równego auta. Tłum steruje płynnie i zna najszybszą linię,
 * więc człowiek ze strzałkami potrzebuje takiego zapasu, żeby przebijać się do czołówki. Pilnuje tego tests/autokros.test.js.
 */
const CROWD = [0.6, 0.81];
/** To samo w karierze, zależnie od wybranego tempa rywali: najsłabszy, najlepszy i o ile obaj są lepsi na każdej następnej trasie. */
const PACES = [[0.55, 0.715, 0.002, 0.003], [0.58, 0.775, 0.003, 0.004], [0.61, 0.8, 0.004, 0.006]];
/** Na dalszych trasach rywale mają też lepsze auta, ale zawsze słabsze od najlepszego, które da się kupić. */
const RIVALS = [0, 1, 2, 3, 3, 4, 4, 5, 6, 6];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const turn = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** setup: stage: numer trasy (bez niego losowa), car: numer auta z garażu, czyli wyścig kariery, pace: tempo rywali w karierze. */
export function create(seed, players = 2, { stage = null, car = null, pace = 1 } = {}) {
  const s = {
    seed: seed | 0, m: 0, e: car ?? -1, h: pace, t: 0, score: Array(players).fill(0), winner: null, first: 0, lead: 0, done: 0, secret: 0,
    laps: Array(players).fill(-1), since: Array(players).fill(0), best: Array(players).fill(0), cars: [],
  };
  const drawn = Math.floor(random(s) * TRACK_IDS.length);
  s.m = stage ?? drawn;
  const { main } = trackAt(s.m);
  // Ludzie stoją na końcu stawki, w losowej kolejności
  const last = Array.from({ length: players }, (_, i) => i);
  for (let i = players - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [last[i], last[j]] = [last[j], last[i]];
  }
  for (let k = 0; k < FIELD; k++) {
    const place = k < players ? FIELD - players + last[k] : k - players;
    const i = main.n - 3 - Math.floor(place / 3) * 3 - (place % 3);
    const lat = ((place % 3) - 1) * (main.half - 40);
    s.cars.push({
      x: main.x[i] - main.dy[i] * lat, y: main.y[i] + main.dx[i] * lat, a: Math.atan2(main.dy[i], main.dx[i]), u: 0, v: 0, w: 0,
      r: 0, i, l: -1, g: i, o: k < players ? 0 : Math.round((random(s) - 0.5) * 40), d: 0, b: NITRO, n: 0, z: 0, q: 0, f: 0,
    });
  }
  for (const c of s.cars) tidy(c);
  return s;
}

export const tracked = (s) => s.cars;

/** Możliwości auta. Tłum jest coraz słabszy ku końcowi stawki, a w karierze dostaje lepsze auta z każdą trasą. */
function specOf(s, k) {
  const n = s.score.length;
  if (k < n) return s.e < 0 ? EQUAL : GARAGE[s.e];
  return s.e < 0 ? EQUAL : GARAGE[RIVALS[s.m]];
}

function skillOf(s, k) {
  const n = s.score.length;
  const [weak, best, up, more] = PACES[s.h];
  const [low, high] = s.e < 0 ? CROWD : [weak + up * s.m, best + more * s.m];
  const at = (k - n) / (FIELD - 1 - n); // 0 to pole position
  const shuffle = ((k * 7 + s.m * 3) % 5) / 5 - 0.4; // czasem ktoś szybszy startuje z tyłu
  return high - (high - low) * clamp(at + shuffle * 0.3, 0, 1);
}

// ---------- jazda ----------

/** Jeden krok auta. steer od -1 do 1. */
function drive(c, spec, track, gas, brake, steer, boost) {
  const fx = Math.cos(c.a);
  const fy = Math.sin(c.a);
  let along = c.u * fx + c.v * fy;
  let side = -c.u * fy + c.v * fx;
  const surf = SURFACES[surfaceAt(track, c.x, c.y)];
  const top = spec.top * surf.top * (1 - 0.0022 * c.d) * (boost ? 1.3 : 1);
  const spinning = c.z > 0;

  if (!spinning) {
    if (gas && along < top) along += spec.power * surf.pull * (boost ? 2.1 : 1) * (1 - Math.max(0, along) / top) * 1.35 + 0.004;
    else if (!gas) along *= 0.993;
    if (along > top) along += Math.max(-0.12, (top - along) * 0.05);
    if (brake) along = along > 0.1 ? Math.max(0, along - 0.62 * surf.grip) : Math.max(-2.4, along - 0.05);
  } else along *= 0.985;

  // Skręt: przy małej prędkości ogranicza go promień, przy dużej przyczepność. Pełny skręt lekko zrywa tył, a z hamulcem mocniej.
  const speed = Math.abs(along);
  const grip = surf.grip * spec.grip;
  if (spinning) c.w = (Math.PI * 2 / SPIN) * (c.i & 1 ? -1 : 1);
  else {
    const most = Math.min(speed / 64, 0.044, (0.065 + grip * 1.04) / Math.max(1, speed)) * (brake && along > 2 ? 1.3 : 1);
    c.w += (steer * most * Math.sign(along || 1) - c.w) * (steer ? 0.11 : 0.28); // stuknięcie w klawisz to mała poprawka, przytrzymanie to pełny skręt
  }
  c.a += c.w;

  // Opona trzyma do pewnego kąta, a potem puszcza i auto jedzie bokiem
  const slip = Math.atan2(Math.abs(side), speed + 0.4);
  const hold = grip * Math.sin(1.66 * Math.atan(8 * slip)) * (brake ? 0.82 : 1) * (spinning ? 0.12 : 1);
  const taken = Math.min(hold, Math.abs(side));
  side -= Math.sign(side) * taken;
  if (gas && !spinning) along += taken * Math.sin(slip) * Math.max(0.45, 0.98 - slip); // część poślizgu wraca do przodu, więc ładny drift prawie nie zwalnia

  // Prędkość zostaje w świecie: obraca się auto, a nie kierunek ruchu
  c.u = along * fx - side * fy;
  c.v = along * fy + side * fx;
  c.x += c.u;
  c.y += c.v;
}

/** Jak szybko i dokąd jechać. Tak jeżdżą auta z tłumu, a bot zamienia to na przyciski. */
export const plan = { steer: 0, gas: false, brake: false };
export function autopilot(s, k, skill, lane = null) {
  const track = trackAt(s.m);
  const c = s.cars[k];
  const road = track.roads[c.r];
  const speed = Math.hypot(c.u, c.v);
  const ahead = 2 + Math.round((26 + speed * 9.5) / STEP);
  let r = road;
  let i = c.i + ahead;
  if (c.r && i >= road.n) { r = track.main; i = road.to + i - road.n; }
  if (!c.r && k >= s.score.length) {
    // Co któreś auto z tłumu wybiera boczną drogę
    track.alts.forEach((alt, a) => {
      const gone = c.i - alt.from;
      if (gone > -4 && gone < 9 && (k * 5 + c.l * 3 + a) % 7 === 0) { r = alt; i = Math.max(1, gone + ahead); }
    });
  }
  i = r.closed ? ((i % r.n) + r.n) % r.n : i;
  const off = lateral(r, i, lane ?? c.o / 31);
  const tx = r.x[i] - r.dy[i] * off;
  const ty = r.y[i] + r.dx[i] * off;
  const face = speed > 1.5 ? c.a + 0.45 * turn(Math.atan2(c.v, c.u) - c.a) : c.a;
  const e = turn(Math.atan2(ty - c.y, tx - c.x) - face);
  plan.steer = clamp(e * 3.4, -1, 1);
  const spec = specOf(s, k);
  const next = road.speed[road.closed ? (c.i + 1) % road.n : Math.min(road.n - 1, c.i + 1)];
  const want = Math.min(next * Math.sqrt(spec.grip) * (0.35 + 0.65 * skill), spec.top * skill * SURFACES[road.surf[c.i]].top, behind(s, k, speed));
  plan.gas = speed < want && (Math.abs(e) < 1.6 || speed < 1.6);
  plan.brake = speed > want + 0.45 && speed > 2;
  return plan;
}

/** Prędkość, przy której auto nie wjedzie w tył poprzednika. */
function behind(s, k, speed) {
  const c = s.cars[k];
  const [fx, fy] = [Math.cos(c.a), Math.sin(c.a)];
  let limit = 99;
  for (let j = 0; j < s.cars.length; j++) {
    const q = s.cars[j];
    const along = (q.x - c.x) * fx + (q.y - c.y) * fy;
    if (along < 20 || along > 84 || Math.abs(-(q.x - c.x) * fy + (q.y - c.y) * fx) > 23) continue;
    const pace = q.u * fx + q.v * fy;
    if (pace < speed) limit = Math.min(limit, pace + (along - 48) * 0.07);
  }
  return Math.max(1, limit);
}

/** Odległość od środka drogi dla pasa od -1 do 1. Środkowy pas to najszybsza linia. */
const lateral = (road, i, lane) => clamp(road.line[i] * 0.86 + lane * (road.half - 30), 32 - road.half, road.half - 32);

const LANES = [0, -14, 14, -28, 28];
const HOMES = [0, -14, 0, 14, 0, -14, 14];
/** Pas dla auta, od -28 do 28: taki, na którym przed nim i obok niego nikt nie zawadza. see: jak daleko patrzy, w próbkach drogi. */
export function laneFor(s, k, lane, see = 9) {
  const track = trackAt(s.m);
  const c = s.cars[k];
  const road = track.roads[c.r];
  const home = HOMES[(k + s.m) % HOMES.length];
  const mine = Math.hypot(c.u, c.v);
  const cost = LANES.map((x) => Math.abs(x - lane) * 0.016 + Math.abs(x - home) * 0.005);
  const avoid = (i, lat, wide, weight) => {
    LANES.forEach((x, j) => { cost[j] += weight * Math.max(0, 1 - Math.abs(lat - lateral(road, i, x / 31)) / wide); });
  };
  const gap = (i) => { const d = i - c.i; return !road.closed ? d : d > road.n / 2 ? d - road.n : d < -road.n / 2 ? d + road.n : d; };
  for (let j = 0; j < s.cars.length; j++) {
    const q = s.cars[j];
    if (j === k || q.r !== c.r) continue;
    const d = gap(q.i);
    if (d < -1 || d > see || (d > 2 && Math.hypot(q.u, q.v) > mine + 0.25)) continue;
    avoid(q.i, -(q.x - road.x[q.i]) * road.dy[q.i] + (q.y - road.y[q.i]) * road.dx[q.i], 38, d > 2 ? 1.2 - d / see : 0.8);
  }
  if (!c.r && (k + c.l) % 5) for (const o of track.oil) { const d = gap(o.i); if (d > 0 && d < 12) avoid(o.i, o.off, o.r + 26, 1.4); }
  return LANES[cost.indexOf(Math.min(...cost))];
}

// ---------- droga: gdzie jest auto i ile już przejechało ----------

function follow(track, c) {
  const near = (road, from, to) => {
    let best = -1;
    let dist = Infinity;
    for (let j = from; j <= to; j++) {
      const i = road.closed ? ((j % road.n) + road.n) % road.n : j;
      if (i < 0 || i >= road.n) continue;
      const d = (road.x[i] - c.x) ** 2 + (road.y[i] - c.y) ** 2;
      if (d < dist) { dist = d; best = j; }
    }
    return [best, Math.sqrt(dist)];
  };
  const { main, alts } = track;
  if (c.r === 0) {
    const [j, d] = near(main, c.i - 4, c.i + 8);
    c.i = j;
    if (j >= main.n) { c.i -= main.n; c.l++; } else if (j < 0) { c.i += main.n; c.l--; }
    for (let a = 0; a < alts.length; a++) {
      const gone = (((c.i - alts[a].from) % main.n) + main.n) % main.n;
      if (gone > 14 || d < main.half * 0.7) continue;
      const [q, e] = near(alts[a], 0, 14);
      if (e < d - 24) { c.r = a + 1; c.i = q; return e; }
    }
    return d;
  }
  const road = track.roads[c.r];
  const [j, d] = near(road, c.i - 4, c.i + 8);
  c.i = j;
  // Powrót na główną: na końcu bocznej drogi albo gdy ktoś się rozmyślił tuż po zjeździe
  const back = j >= road.n - 8 ? near(main, road.to - 9, road.to + 3) : j < 12 ? near(main, road.from - 2, road.from + 12) : null;
  if (back && (back[1] < d || j >= road.n - 2)) { c.r = 0; c.i = ((back[0] % main.n) + main.n) % main.n; return back[1]; }
  return d;
}

/** Przejechana droga w próbkach, licząc od pierwszego przejazdu przez linię. */
export function progress(s, k) {
  const track = trackAt(s.m);
  const { main } = track;
  const c = s.cars[k];
  const road = track.roads[c.r];
  const part = ((c.x - road.x[c.i]) * road.dx[c.i] + (c.y - road.y[c.i]) * road.dy[c.i]) / STEP;
  const at = c.i + clamp(part, -0.6, 0.6);
  return c.l * main.n + (c.r ? road.from + (at / (road.n - 1)) * ((((road.to - road.from) % main.n) + main.n) % main.n) : at);
}

/** Numery aut od pierwszego miejsca. */
export function ranking(s) {
  const at = s.cars.map((c, k) => (c.f ? 1e7 - c.f : progress(s, k)));
  return at.map((_, k) => k).sort((a, b) => at[b] - at[a] || a - b);
}

function putBack(s, k, events) {
  const track = trackAt(s.m);
  const { main } = track;
  const c = s.cars[k];
  const i = c.g;
  const at = c.r ? track.roads[c.r].from : c.i;
  if (i > at + main.n / 2) c.l--; else if (i < at - main.n / 2) c.l++;
  Object.assign(c, {
    x: main.x[i] - main.dy[i] * main.line[i], y: main.y[i] + main.dx[i] * main.line[i], a: Math.atan2(main.dy[i], main.dx[i]),
    u: main.dx[i] * 1.5, v: main.dy[i] * 1.5, w: 0, r: 0, i, z: -GHOST, q: 0,
  });
  if (k < s.score.length) events.push({ type: 'back', k, x: c.x, y: c.y });
}

// ---------- krok ----------

export function step(s, inputs) {
  const events = [];
  const track = trackAt(s.m);
  const { main, rails, oil, pit } = track;
  const n = s.score.length;
  s.t++;
  if (s.t === 1) events.push({ type: 'go', k: 0 });

  for (let k = 0; k < FIELD; k++) {
    const c = s.cars[k];
    const spec = specOf(s, k);
    const human = k < n && !c.f;
    if (c.z > 0) c.z--; else if (c.z < 0) c.z++;
    if (human) {
      const bits = inputs[k] ?? 0;
      const boost = !!(bits & BTN.a) && c.b > 0 && c.z <= 0;
      if (boost) c.b--;
      if (boost && !c.n) events.push({ type: 'nitro', k });
      c.n = boost ? 1 : 0;
      drive(c, spec, track, !!(bits & BTN.up) || boost, !!(bits & BTN.down), (bits & BTN.right ? 1 : 0) - (bits & BTN.left ? 1 : 0), boost);
    } else {
      if ((s.t + k) % 6 === 0) c.o = laneFor(s, k, c.o);
      const skill = c.f ? 0.55 : skillOf(s, k);
      const p = autopilot(s, k, skill);
      // Prowadzący tłumu też lubią nitro na prostej
      const boost = !c.f && c.b > 0 && !p.brake && Math.abs(p.steer) < 0.2 && s.t > 240 && (s.t + k * 97) % 900 < 45 && skill > 0.86;
      if (boost) c.b--;
      c.n = boost ? 1 : 0;
      drive(c, spec, track, p.gas || boost, p.brake, p.steer, boost);
    }
  }

  crashes(s, events);

  for (let k = 0; k < FIELD; k++) {
    const c = s.cars[k];
    const away = follow(track, c);
    const road = track.roads[c.r];
    const lat = -(c.x - road.x[c.i]) * road.dy[c.i] + (c.y - road.y[c.i]) * road.dx[c.i];
    if (c.r === 0) {
      const side = lat < 0 ? 0 : 1;
      const limit = rails[side][c.i] - WIDE - 2;
      if (limit > 0 && Math.abs(lat) > limit && Math.abs(lat) < limit + 40) bounce(c, k, side ? 1 : -1, Math.abs(lat) - limit, -main.dy[c.i], main.dx[c.i], n, events);
    }
    edges(c, track);

    const surface = surfaceAt(track, c.x, c.y);
    const speed = Math.hypot(c.u, c.v);
    if (surface !== OFF && c.r === 0 && away < road.half + 8) c.g = c.i;
    // Ktoś się zgubił: jest na innym kawałku drogi, niż wynika z kolejności, daleko w polu albo stoi w zaspie
    const lost = (surface !== OFF && surface !== SERVICE && away > road.half + 46) || away > road.half + 190;
    const stuck = speed < 0.5 && (k >= n || c.f > 0) && s.t > 120;
    if (lost || stuck) c.q++; else if (c.q) c.q = Math.max(0, c.q - 3);
    if (c.q > 110) putBack(s, k, events);

    if (c.z === 0 && speed > 3) {
      for (const o of oil) {
        if ((o.x - c.x) ** 2 + (o.y - c.y) ** 2 > (o.r + 6) ** 2) continue;
        c.z = SPIN;
        if (k < n) events.push({ type: 'oil', k, x: c.x, y: c.y });
        break;
      }
    }
    if (k < n) {
      if (surface === SERVICE && speed < 1.2 && c.z <= 0 && (c.d > 0 || c.b < NITRO)) {
        const was = c.d > 0 || c.b < NITRO;
        c.d = Math.max(0, c.d - 1);
        c.b = Math.min(NITRO, c.b + 2);
        if (was && c.d === 0 && c.b === NITRO) events.push({ type: 'fixed', k, x: c.x, y: c.y });
      }
      if (s.e >= 0 && !s.secret && (track.secret.x - c.x) ** 2 + (track.secret.y - c.y) ** 2 < 46 ** 2) {
        s.secret = 1;
        events.push({ type: 'secret', k, x: c.x, y: c.y });
      }
    }
    laps(s, k, events);
    tidy(c);
  }

  if (s.winner === null) judge(s, events);
  return events;
}

/** Okrążenia liczą się tylko do przodu: kto cofnie za linię, musi ją przejechać jeszcze raz. */
function laps(s, k, events) {
  const c = s.cars[k];
  const n = s.score.length;
  if (c.f) return;
  if (k < n && c.l > s.laps[k]) {
    const time = s.t - s.since[k];
    s.laps[k] = c.l;
    s.since[k] = s.t;
    if (c.l > 0) {
      const record = !s.best[k] || time < s.best[k];
      if (record) s.best[k] = time;
      events.push({ type: 'lap', k, lap: c.l, time, record });
    }
  }
  if (c.l < LAPS) return;
  c.f = ++s.done;
  if (!s.lead) s.lead = s.t;
  if (k < n) {
    if (!s.first) s.first = s.t;
    events.push({ type: 'finish', k, place: c.f, sure: true });
  }
}

function judge(s, events) {
  const n = s.score.length;
  const people = s.cars.slice(0, n);
  const over = people.every((c) => c.f) || (s.first && s.t > s.first + LATE_HUMAN) || (s.lead && s.t > s.lead + LATE_CAR) || s.t > LIMIT;
  if (!over && s.t % 6) return;
  const order = ranking(s);
  for (let k = 0; k < n; k++) s.score[k] = FIELD - 1 - order.indexOf(k);
  if (!over) return;
  s.winner = order.find((k) => k < n);
  events.push({ type: 'win', k: s.winner, sure: true });
}

function bounce(c, k, side, deep, nx, ny, n, events) {
  c.x -= nx * side * deep;
  c.y -= ny * side * deep;
  const into = (c.u * nx + c.v * ny) * side;
  if (into <= 0) return;
  c.u -= nx * side * into * 1.35;
  c.v -= ny * side * into * 1.35;
  c.u *= 0.985;
  c.v *= 0.985;
  // Barierka prostuje auto wzdłuż drogi
  const along = Math.atan2(-nx, ny); // kierunek jazdy
  const off = turn(along - c.a);
  if (Math.abs(off) < 1.4) c.a += off * Math.min(0.5, into * 0.16);
  if (into < 0.7) return;
  c.d = Math.min(100, c.d + Math.round((into - 0.5) * 5));
  if (k < n) events.push({ type: 'rail', k, x: c.x + nx * side * WIDE, y: c.y + ny * side * WIDE, p: Math.min(1, into / 5) });
}

function edges(c, track) {
  const pad = 40;
  if (c.x < pad) { c.x = pad; c.u = Math.abs(c.u) * 0.3; }
  if (c.y < pad) { c.y = pad; c.v = Math.abs(c.v) * 0.3; }
  if (c.x > track.w - pad) { c.x = track.w - pad; c.u = -Math.abs(c.u) * 0.3; }
  if (c.y > track.h - pad) { c.y = track.h - pad; c.v = -Math.abs(c.v) * 0.3; }
}

/** Zderzenia: każde auto to dwa koła, przód i tył, więc uderzenie w bok obraca. */
function crashes(s, events) {
  const { cars } = s;
  const n = s.score.length;
  for (let i = 0; i < FIELD; i++) {
    const a = cars[i];
    if (a.z < 0) continue;
    for (let j = i + 1; j < FIELD; j++) {
      const b = cars[j];
      const dx = b.x - a.x;
      if (dx > 46 || dx < -46) continue;
      const dy = b.y - a.y;
      if (dy > 46 || dy < -46 || b.z < 0) continue;
      let hit = 0;
      let hx = 0;
      let hy = 0;
      for (const p of ENDS) {
        const ax = Math.cos(a.a) * p;
        const ay = Math.sin(a.a) * p;
        for (const q of ENDS) {
          const bx = Math.cos(b.a) * q;
          const by = Math.sin(b.a) * q;
          const ex = b.x + bx - a.x - ax;
          const ey = b.y + by - a.y - ay;
          const d2 = ex * ex + ey * ey;
          if (d2 >= 4 * WIDE * WIDE || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const nx = ex / d;
          const ny = ey / d;
          const push = (2 * WIDE - d) * 0.25;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const speed = (a.u - b.u) * nx + (a.v - b.v) * ny;
          if (speed <= 0) continue;
          const k = speed * 0.62;
          a.u -= nx * k; a.v -= ny * k;
          b.u += nx * k; b.v += ny * k;
          a.w = clamp(a.w - (ax * ny - ay * nx) * k * 0.0016, -0.16, 0.16);
          b.w = clamp(b.w + (bx * ny - by * nx) * k * 0.0016, -0.16, 0.16);
          if (speed > hit) { hit = speed; hx = a.x + ax + nx * WIDE; hy = a.y + ay + ny * WIDE; }
        }
      }
      if (hit < 0.9) continue;
      const harm = Math.max(0, Math.round((hit - 1.2) * 5));
      a.d = Math.min(100, a.d + harm);
      b.d = Math.min(100, b.d + harm);
      if (hit > 1.1) events.push({ type: 'hit', k: i * FIELD + j, a: i, b: j, x: hx, y: hy, p: Math.min(1, hit / 5), own: i < n || j < n ? 1 : 0 });
    }
  }
}
const ENDS = [LONG, -LONG];

// ---------- zapis stanu ----------

const near = (v, k) => Math.round(v * k) / k || 0;
const RAD = 262144 / (Math.PI * 2);

/** Zaokrągla stan auta do tego, co mieści się w pakiecie, więc przeglądarka liczy dokładnie to samo co serwer. */
function tidy(c) {
  c.x = near(c.x, 32);
  c.y = near(c.y, 32);
  const a = Math.round(c.a * RAD) % 262144;
  c.a = (a < 0 ? a + 262144 : a) / RAD || 0;
  c.u = near(clamp(c.u, -31, 31), 4096);
  c.v = near(clamp(c.v, -31, 31), 4096);
  c.w = near(clamp(c.w, -1, 1), 65536);
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUE = new Uint8Array(128);
for (let i = 0; i < 64; i++) VALUE[ABC.charCodeAt(i)] = i;
/** Pola auta: [nazwa, liczba znaków, mnożnik, przesunięcie]. */
const FORM = [['x', 3, 32, 0], ['y', 3, 32, 0], ['a', 3, RAD, 0], ['u', 3, 4096, 131072], ['v', 3, 4096, 131072], ['w', 3, 65536, 131072],
  ['r', 1, 1, 0], ['i', 2, 1, 0], ['l', 1, 1, 8], ['g', 2, 1, 0], ['o', 1, 1, 32], ['d', 2, 1, 0], ['b', 2, 1, 0], ['n', 1, 1, 0], ['z', 2, 1, 512], ['q', 2, 1, 0], ['f', 1, 1, 0]];

/** Stan do wysłania: 20 aut to napis, po 35 znaków na auto. */
export function pack(s) {
  let cars = '';
  for (const c of s.cars) {
    for (const [key, size, k, add] of FORM) {
      const v = Math.round(c[key] * k) + add;
      for (let i = size - 1; i >= 0; i--) cars += ABC[(v >> (6 * i)) & 63];
    }
  }
  return { ...s, cars };
}

export function unpack(p) {
  const cars = [];
  let at = 0;
  while (at < p.cars.length) {
    const c = {};
    for (const [key, size, k, add] of FORM) {
      let v = 0;
      for (let i = 0; i < size; i++) v = v * 64 + VALUE[p.cars.charCodeAt(at++)];
      c[key] = (v - add) / k;
    }
    cars.push(c);
  }
  return { ...p, score: [...p.score], laps: [...p.laps], since: [...p.since], best: [...p.best], cars };
}
