// Elfie figle: czysta symulacja. Gracze chodzą dokładnie tak jak tłum, więc zdradza ich tylko zachowanie.
import { BTN } from '../../shared/constants.js';

export const WORLD = { w: 1360, h: 800, margin: 0 };
export const FLOOR = { l: 120, r: 1240, t: 318, b: 738 };
export const DOOR = { x: 680, y: 276 };
export const CROWD = 16;
export const REACH = 70; // z tej odległości sięga się do cudzej czapki
export const READY = 150; // na początku rundy można się tylko rozejrzeć
export const SHOW = 200;
export const HUSH = 60 * 7; // potem elfy po jednym kończą zmianę i kryjówek ubywa
export const LEAVE = 100; // co ile ticków wychodzi kolejny
export const LAST = 60 * 4; // tyle mają gracze, gdy zostaną sami
const LAST_ROUND = 9;
// Krok gracza rusza z opóźnieniem: serwer zdąży uprzedzić drugą przeglądarkę, więc szarpnięcie obrazu nie zdradza człowieka
const DELAY = 6;
const BUSY = 50; // po udanym figlu ręce są zajęte, więc przytrzymany klawisz nie zaczepi od razu następnego elfa
export const SPEED = 2.3;
const FLAT = 0.8; // podłoga widziana z ukosa: w głąb chodzi się wolniej

const K = Math.SQRT1_2;
/** Kierunki 1-8, a 0 to postój. */
export const DIRS = [[0, 0], [1, 0], [K, K], [0, 1], [-K, K], [-1, 0], [-K, -K], [0, -1], [K, -K]];
const FIGLE = BTN.a | BTN.b;

export const target = (n) => ({ 2: 4, 3: 6, 4: 8 })[n];
export const apart = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / FLAT);
/** Numer kierunku najbliższego wektorowi. */
export const toward = (dx, dy) => ((Math.round(Math.atan2(dy / FLAT, dx) / (Math.PI / 4)) + 8) % 8) + 1;

function random(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function create(seed, players = 2) {
  const s = { seed: seed | 0, round: 0, phase: 'ready', t: 0, score: Array(players).fill(0), winner: null, players: [], crowd: [] };
  begin(s, players);
  return s;
}

function begin(s, n) {
  s.round++;
  s.phase = 'ready';
  s.t = 0;
  // Miejsca startowe losują się tak samo dla graczy i dla tłumu
  const all = [];
  for (let tries = 0; all.length < CROWD + n; tries++) {
    const e = { x: Math.round(FLOOR.l + 20 + random(s) * (FLOOR.r - FLOOR.l - 40)), y: Math.round(FLOOR.t + 10 + random(s) * (FLOOR.b - FLOOR.t - 20)) };
    if (tries > 600 || all.every((o) => apart(o, e) > 104)) all.push(e);
  }
  // d: kierunek, f: w którą stronę patrzy, w: dokąd chce iść gracz, t: ile jeszcze tak idzie (tłum) albo od kiedy chce (gracz), o: 0 w grze, 1 wychodzi lub odpadł, 2 zniknął, z: zajęte ręce gracza
  const elf = (e) => ({ ...e, d: 0, w: 0, f: random(s) < 0.5 ? -1 : 1, t: Math.floor(random(s) * 50), o: 0 });
  s.players = all.splice(0, n).map((e) => ({ ...elf(e), z: 0 }));
  s.crowd = all.map(elf);
}

export const tracked = (s) => [...s.players, ...s.crowd];

export function step(s, inputs) {
  const out = [];
  s.t++;
  if (s.phase === 'ready' && s.t >= READY) { s.phase = 'play'; s.t = 0; out.push({ type: 'go' }); }
  if (s.phase === 'show') {
    if (s.t >= SHOW && s.winner === null) begin(s, s.players.length);
    return out;
  }
  if (s.phase === 'play') figle(s, inputs, out);
  s.players.forEach((p, i) => {
    if (p.o) return;
    const w = steer(inputs[i]);
    p.t = w === p.w ? Math.min(99, p.t + 1) : 0;
    p.w = w;
    if (p.t >= DELAY) p.d = w;
    walk(p);
  });
  for (const e of s.crowd) stroll(s, e);
  if (s.phase === 'play') { hush(s, out); settle(s, out); }
  return out;
}

function steer(bits) {
  const x = !!(bits & BTN.right) - !!(bits & BTN.left);
  const y = !!(bits & BTN.down) - !!(bits & BTN.up);
  return x || y ? ((Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8) + 1 : 0;
}

/** Krok elfa. Zwraca true, gdy zatrzymała go ściana. */
function walk(e) {
  const [dx, dy] = DIRS[e.d];
  if (dx) e.f = dx > 0 ? 1 : -1;
  const x = e.x + dx * SPEED;
  const y = e.y + dy * SPEED * FLAT;
  e.x = Math.round(Math.max(FLOOR.l, Math.min(FLOOR.r, x)) * 100) / 100;
  e.y = Math.round(Math.max(FLOOR.t, Math.min(FLOOR.b, y)) * 100) / 100;
  return Math.abs(e.x - x) > 0.02 || Math.abs(e.y - y) > 0.02;
}

/** Elf z tłumu: trochę idzie, trochę stoi, czasem podejdzie do kogoś albo zmieni zdanie. */
function stroll(s, e) {
  if (e.o === 2) return;
  if (e.o === 1) {
    // Koniec zmiany: prosto do drzwi
    const [dx, dy] = [DOOR.x - e.x, DOOR.y - e.y];
    const d = Math.hypot(dx, dy);
    if (d < 6) { e.o = 2; return; }
    if (Math.abs(dx) > 1) e.f = dx > 0 ? 1 : -1;
    e.d = toward(dx, dy);
    e.x = Math.round((e.x + (dx / d) * SPEED) * 100) / 100;
    e.y = Math.round((e.y + (dy / d) * SPEED) * 100) / 100;
    return;
  }
  if (--e.t > 0) {
    if (walk(e)) e.t = Math.min(e.t, 5);
    return;
  }
  if (e.d && random(s) < 0.45) {
    e.d = 0;
    e.t = 16 + Math.floor(random(s) ** 1.4 * 110);
    return;
  }
  const mood = random(s);
  let goal = null;
  if (mood < 0.34) {
    const all = tracked(s).filter((o) => o !== e && o.o === 0);
    goal = all[Math.floor(random(s) * all.length)];
  } else if (mood < 0.62) goal = { x: FLOOR.l + random(s) * (FLOOR.r - FLOOR.l), y: FLOOR.t + random(s) * (FLOOR.b - FLOOR.t) };
  e.d = goal ? toward(goal.x - e.x, goal.y - e.y) : 1 + Math.floor(random(s) * 8);
  e.t = random(s) < 0.2 ? 9 + Math.floor(random(s) * 16) : 26 + Math.floor(random(s) * 100);
}

/** Najbliższy elf w zasięgu ręki. Nikt nie wie, czy to gracz, dopóki nie spróbuje. */
export function within(s, me) {
  let best = null;
  let near = REACH;
  for (const o of tracked(s)) {
    if (o === me || o.o === 2 || (o.o === 1 && s.players.includes(o))) continue;
    const d = apart(me, o);
    if (d < near) { near = d; best = o; }
  }
  return best;
}

function figle(s, inputs, out) {
  // Najpierw wszyscy sięgają, potem liczymy skutki, żeby kolejność graczy nie miała znaczenia
  const tries = [];
  s.players.forEach((p, i) => {
    if (p.z > 0) p.z--;
    if (p.o || p.z || !(inputs[i] & FIGLE)) return;
    const v = within(s, p);
    if (v) { tries.push([i, v]); p.z = BUSY; }
  });
  if (!tries.length) return;
  const lost = new Set();
  for (const [i, v] of tries) {
    const who = s.players.indexOf(v);
    lost.add(who >= 0 ? who : i);
    out.push({ type: 'prank', k: i, v: who, c: who < 0 ? s.crowd.indexOf(v) : -1, x: v.x, y: v.y, sure: true });
  }
  for (const i of lost) { s.players[i].o = 1; s.players[i].d = 0; }
  // Kto odpada, daje punkt wszystkim, którzy jeszcze grają
  s.players.forEach((p, i) => { if (!p.o) s.score[i] += lost.size; });
}

function hush(s, out) {
  if (s.t < HUSH || (s.t - HUSH) % LEAVE) return;
  const rest = s.crowd.filter((e) => e.o === 0);
  if (!rest.length) return;
  const e = rest[Math.floor(random(s) * rest.length)];
  e.o = 1;
  out.push({ type: 'leave', k: rest.length, x: e.x, y: e.y });
}

function settle(s, out) {
  const alive = s.players.filter((p) => !p.o).length;
  const late = s.t > HUSH + LEAVE * CROWD + LAST;
  if (alive > 1 && !late) return;
  s.phase = 'show';
  s.t = 0;
  const last = s.players.findIndex((p) => !p.o);
  if (alive === 1) out.push({ type: 'point', k: last, sure: true });
  else out.push({ type: 'draw', k: late ? 1 : 0, sure: true });
  const top = Math.max(...s.score);
  const ahead = s.score.filter((x) => x === top).length === 1;
  if ((top >= target(s.score.length) && ahead) || s.round >= LAST_ROUND) {
    // Remis po ostatniej rundzie rozstrzyga ten, kto przetrwał, a potem los
    const order = s.score.map((_, i) => i).sort((a, b) => s.score[b] - s.score[a] || s.players[a].o - s.players[b].o || ((a + s.seed) & 3) - ((b + s.seed) & 3));
    s.winner = order[0];
    out.push({ type: 'win', k: s.winner, sure: true });
  }
}
