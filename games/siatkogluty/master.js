// Rywale za Halnym. Te same klawisze i ta sama fizyka co u człowieka, ale umieją to, czego nie umie nikt przed nimi:
// policzyć wystawę razem z atakiem, blokować, grać od ściany, celować zagrywką i zmienić zdanie w powietrzu.
import { BTN } from '../../shared/constants.js';
import { BALL_G as GRAVITY, BALL_R, BLOB, GROUND, HOME, JUMP_V, MAX_TOUCHES, NET, RUN_V, WORLD, contact, forceOf, launch, moveBall, moveBlob } from './sim.js';

const REACH = BLOB.headR + BALL_R;
const STAND_Y = GROUND - BLOB.headY - REACH * 0.92;
const PARTS = [[BLOB.headY, REACH], [BLOB.bodyY, BLOB.bodyR + BALL_R]]; // głowa i brzuch
const STEP = RUN_V / 60; // droga gluta w jednym ticku
const SUB = 4; // podkroki fizyki, takie same jak w grze
const NEVER = -999;
const AT_NET = NET.r + BLOB.bodyR + 1;

/**
 * react: opóźnienie w tickach, blur: o ile jednostek źle widzi piłkę, slip: jak często myli się grubo, serve: jak często zagrywa najlepiej, jak umie
 * near: jak daleko od siatki wystawia, set: chęć do wystawy, tempo: chęć do ataku od razu, bank: do gry od ściany, high: do ścięcia z samej góry
 * block: jak często idzie blokować, guard: jak bardzo ustawia się pod atak, habit: czy pamięta, gdzie zwykle stoisz
 * late: czy w powietrzu zmienia zdanie, gdy widzi, dokąd biegniesz, mix: jak często zamiast w głąb woli zagrać pod siatkę
 * Premie są w tickach, o które spóźni się rywal.
 */
const BASE = { react: 8, blur: 4, slip: 0.05, serve: 0.5, near: 110, set: 0, tempo: 0, bank: 0, high: 0, block: 0, guard: 0, habit: 0, late: false, mix: 0 };

/** Kolejność jak w game.json. Siły i stylów pilnuje tests/siatkogluty.test.js. */
export const MASTERS = {
  kominiarz: { react: 9, blur: 5, slip: 0.06, serve: 0.3, block: 0.9, guard: 0.6 },
  bandzior: { react: 7.5, blur: 3.5, slip: 0.05, serve: 0.6, bank: 35, guard: 0.9 },
  zawiadowca: { react: 6.5, blur: 2, slip: 0.03, serve: 0.7, tempo: 25, set: -20, guard: 1 },
  dzwonnik: { react: 6, blur: 1.5, slip: 0.02, serve: 0.8, near: 60, set: 4, high: 6, guard: 1 },
  lis: { react: 5, blur: 1.2, slip: 0.012, serve: 0.9, guard: 1, habit: 1, late: true, mix: 0.35 },
  zima: { react: 4.5, blur: 0.6, slip: 0.005, serve: 1, block: 0.04, guard: 1, habit: 1, late: true, mix: 0.15 },
};

export function createMaster(seed, id) {
  const m = { master: true, ...BASE, ...MASTERS[id], rng: seed >>> 0 || 7, touch: '', ready: 0, dx: 0, job: null, plan: null, serveAt: null, wall: false, usual: 0, soft: 0, length: 0, air: null, hold: 0 };
  warmUp(m);
  return m;
}

/** Pierwsze liczenie ataku trwa 10 ms, kolejne poniżej 1 ms. Lepiej, żeby to pierwsze wypadło przed meczem niż przy piłce. */
let warm = false;
function warmUp(m) {
  if (warm) return;
  warm = true;
  for (let i = 0; i < 24; i++) {
    const ball = { x: 420 + i * 6, y: 560, vx: 60, vy: -1300 };
    strike(ball, flight(ball), 400, 0, m, HOME[1]);
  }
}

function rand(m) {
  m.rng = (Math.imul(m.rng, 1664525) + 1013904223) >>> 0;
  return m.rng / 4294967296;
}

export function master(s, side, m) {
  const me = s.blobs[side];
  const foe = s.blobs[1 - side];
  const away = side ? 1 : -1; // kierunek od siatki

  const key = `${s.lastTouch}|${s.phase === 'serve'}`;
  if (m.touch !== key) {
    const mine = s.lastTouch[side] > s.lastTouch[1 - side];
    m.touch = key;
    m.job = m.plan = m.air = m.serveAt = null;
    m.ready = s.t + (mine ? 3 : Math.round(m.react * (1 + rand(m))));
    // W długiej wymianie każdy się męczy, więc cierpliwość popłaca, a mecz nie trwa bez końca
    m.length = s.phase === 'serve' ? 0 : m.length + 1;
    const tired = 1 + Math.max(0, m.length - 8) / 12;
    const slip = rand(m) < m.slip * tired ? 26 + rand(m) * 26 : 0;
    m.dx = (rand(m) + rand(m) + rand(m) - 1.5) * 1.6 * m.blur * tired + (rand(m) < 0.5 ? -slip : slip);
    m.wall = !mine && rand(m) < m.block;
    if (mine) m.usual += (foe.x - HOME[1 - side] - m.usual) * 0.3; // gdzie zwykle czekasz na jego odbicie
    m.soft = rand(m) < m.mix ? 9 : 0;
  }

  if (s.phase === 'dead') return walk(me, HOME[side], 14);
  if (s.phase === 'serve') return s.server === side ? serve(s, side, m) : walk(me, HOME[side], 14);

  // Na ziemi liczy na to, że staniesz tam, gdzie zwykle. W powietrzu już widzi, gdzie jesteś.
  const seen = HOME[1 - side] + m.usual * m.habit;
  if (me.y < GROUND) return fly(s, side, m, m.late ? foe.x + foe.vx * 0.05 : seen);
  if (s.t < m.ready) return m.hold;
  m.hold = 0;

  if (!m.job && !m.plan) m.job = study(s, side, m, seen);
  if (m.job?.over) return (m.hold = defend(s, side, m)); // piłka nie leci do mnie
  if (m.job) think(s, side, m, seen);

  const plan = m.plan ?? m.job?.best;
  if (!plan) return walk(me, m.job?.x ?? HOME[side], 6);
  if (plan.at !== undefined && m.plan) {
    const k = s.t - plan.at;
    if (k >= 0 && k < 3) { m.air = { from: plan.from, dir: plan.dir, t: s.t, at: -9 }; return BTN.up | (plan.from <= 0 ? press(plan.dir, side) : 0); }
    if (k >= 3) { m.plan = null; m.job = null; return 0; }
  }
  return walk(me, plan.x, 4.3);
}

// ---------- myślenie: skąd i jak odbić ----------

/** Lot piłki tick po ticku, aż do ziemi. */
function flight(from, max = 130) {
  const p = { x: from.x, y: from.y, vx: from.vx, vy: from.vy };
  const track = [];
  for (let k = 0; k < max && p.y < GROUND - BALL_R; k++) {
    for (let n = 0; n < SUB; n++) moveBall(p, null);
    track.push({ x: p.x, y: p.y, vx: p.vx, vy: p.vy });
  }
  return track;
}

const onSide = (x, side) => (side ? x > NET.x : x < NET.x);

/**
 * Co stanie się z piłką po odbiciu. over: czy przejdzie nad siatką, late: o ile ticków spóźni się do niej rywal stojący w `foe`,
 * bank: czy po drodze odbije się od ściany. Gdy zostaje po mojej stronie: x i k, gdzie i kiedy zejdzie do głowy.
 */
function outcome(from, side, foe) {
  const p = { x: from.x, y: from.y, vx: from.vx, vy: from.vy };
  let late = Infinity;
  let bank = false;
  for (let k = 1; k <= 120; k++) {
    const vx = p.vx;
    for (let n = 0; n < SUB; n++) moveBall(p, null);
    if (vx * p.vx < 0 && !onSide(p.x, side) && p.y < OVERHEAD) bank = true;
    if (p.y < STAND_Y) continue;
    if (onSide(p.x, side)) return { over: false, x: p.x, k };
    const dy = Math.max(0, GROUND - BLOB.headY - p.y);
    late = Math.min(late, (Math.abs(p.x - foe) - Math.sqrt(REACH * REACH - dy * dy)) / STEP - k);
    if (p.y + BALL_R >= GROUND) return { over: true, late, k, x: p.x, bank };
  }
  return { over: false, x: from.x, k: 120 };
}

const LOW = GROUND - BALL_R;
const OVERHEAD = STAND_Y - 70; // odbicie od ściany wyżej niż tutaj mija gracza górą
const FAR = WORLD.w - BALL_R;

/** To samo co `outcome`, ale ze wzoru na rzut ukośny: szybki zarys do przesiania setek pomysłów. null: siatka albo moja strona. */
function glance(x, y, vx, vy, side, foe) {
  const toNet = side ? -1 : 1;
  if (vx * toNet < 60) return null;
  const at = (t) => y + vy * t + GRAVITY * t * t / 2;
  const gap = BALL_R + NET.r;
  const mid = (NET.x - x) / vx;
  if (at(mid) > NET.top - gap || at(mid + gap / Math.abs(vx)) > NET.top - 8 || (mid * Math.abs(vx) > gap && at(mid - gap / Math.abs(vx)) > NET.top - 8)) return null;
  const down = (level) => (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAVITY * (level - y)))) / GRAVITY;
  const t1 = down(STAND_Y);
  const t2 = down(LOW);
  let late = Infinity;
  let bank = false;
  let px = x;
  for (const t of [t1, (t1 + t2) / 2, t2]) {
    px = x + vx * t;
    if (px > FAR || px < BALL_R) {
      bank ||= at(((px > FAR ? FAR : BALL_R) - x) / vx) < OVERHEAD;
      px = px > FAR ? 2 * FAR - px : 2 * BALL_R - px;
    }
    if (onSide(px, side)) return null;
    const dy = Math.max(0, GROUND - BLOB.headY - at(t));
    late = Math.min(late, (Math.abs(px - foe) - Math.sqrt(Math.max(0, REACH * REACH - dy * dy))) / STEP - t * 60);
  }
  return { over: true, late, bank, k: t2 * 60, x: px };
}

/** Odbicie z ziemi, gdy stoję w x. */
function stand(from, track, x) {
  const b = { x, y: GROUND };
  for (let k = 0; k < track.length; k++) {
    if (track[k].y < GROUND - 260 || Math.abs(track[k].x - x) > 125) continue;
    const prev = k ? track[k - 1] : from;
    const p = { x: prev.x, y: prev.y, vx: prev.vx, vy: prev.vy };
    for (let n = 0; n < SUB; n++) {
      moveBall(p, null);
      const c = contact(p, b);
      if (!c) continue;
      const ball = { x: c.x, y: c.y, vx: 0, vy: 0 };
      launch(ball, c.nx, c.ny, 0);
      return { k, ball };
    }
  }
  return null;
}

/** Pierwsze spojrzenie na piłkę: skąd da się ją przebić z ziemi, skąd wystawić i czy warto od razu skakać. */
function study(s, side, m, foe) {
  const me = s.blobs[side];
  const away = side ? 1 : -1;
  const used = s.touches[side];
  const ball = { x: s.ball.x + m.dx, y: s.ball.y, vx: s.ball.vx, vy: s.ball.vy };
  const track = flight(ball);
  const low = track.find((p) => p.vy > 0 && p.y >= STAND_Y);
  if (!low || !onSide(low.x, side) || used >= MAX_TOUCHES) return { over: true };

  const job = { x: keepIn(low.x + away * 24, side), sets: [], best: null, until: s.t + 14 };
  const row = [];
  for (let d = -75; d <= 75; d += 5) {
    const x = low.x + d;
    if (keepIn(x, side) !== x) { row.push(null); continue; }
    const hit = stand(ball, track, x);
    if (!hit || Math.abs(x - me.x) / STEP > hit.k + 1) { row.push(null); continue; }
    row.push({ x, k: hit.k, ball: hit.ball, end: outcome(hit.ball, side, foe) });
  }
  row.forEach((q, i) => {
    if (!q) return;
    if (q.end.over) {
      // Liczy się najgorsze z trzech sąsiednich miejsc, bo stopy nigdy nie stoją co do piksela
      const near = [row[i - 1], row[i + 1]].map((p) => (p?.end.over ? value(p.end, m) : NEVER));
      const score = Math.min(value(q.end, m), ...near.map((v) => (v === NEVER ? -40 : v + 3)));
      if (!job.best || score > job.best.score) job.best = { x: q.x, score, kind: 'pass' };
    } else if (used < MAX_TOUCHES - 1 && q.end.k > 40) {
      const dist = Math.abs(q.end.x - NET.x);
      if (dist > 60 && dist < 420) job.sets.push({ ...q, dist });
    }
  });
  // Do sprawdzenia zostaje kilka wystaw, najpierw te blisko siatki
  job.sets.sort((p, q) => Math.abs(p.dist - m.near) - Math.abs(q.dist - m.near));
  job.sets.length = Math.min(job.sets.length, 8);
  const direct = strike(ball, track, me.x, side, m, foe);
  if (direct && (!job.best || direct.score + m.tempo > job.best.score)) job.best = { ...direct, at: s.t + direct.at, score: direct.score + m.tempo };
  return job;
}

/** Co tick jedna wystawa: jak dobry atak da się z niej zrobić. Potem zapada decyzja. */
function think(s, side, m, foe) {
  const { job } = m;
  const set = job.sets.shift();
  if (set) {
    const next = strike(set.ball, flight(set.ball), set.x, side, m, foe);
    const score = next ? next.score + m.set - 4 : NEVER;
    if (!job.best || score > job.best.score) job.best = { x: set.x, score, kind: 'set' };
  }
  const hurry = job.best?.at !== undefined && s.t >= job.best.at - 1;
  if (!job.sets.length || hurry || s.t > job.until) {
    m.plan = job.best ?? { x: job.x, score: NEVER, kind: 'save' };
    m.job = null;
  }
}

const value = (end, m) => end.late + (end.bank ? m.bank : 0) + (Math.abs(end.x - NET.x) < 260 ? m.soft : 0);

// ---------- atak z wyskoku ----------

// Sposoby na lot do piłki. dir: 1 do siatki, -1 od siatki; from: tick skoku, w którym glut zaczyna napierać.
const JUMPS = [[1, 0], [1, 6], [1, 11], [1, 16], [0, 0], [-1, 4], [-1, 10], [-1, 15]].map(([dir, from]) => {
  const start = dir > 0 ? BLOB.bodyR : NET.x - AT_NET;
  const b = { x: start, y: GROUND, vx: 0, vy: -JUMP_V, push: 0 };
  const path = [];
  while (b.y < GROUND || !path.length) {
    for (let n = 0; n < SUB; n++) moveBlob(b, BTN.up | (path.length >= from ? press(dir, 0) : 0), 0, null);
    path.push({ dx: b.x - start, y: b.y, push: b.push });
  }
  return { dir, from, path };
});

/** Najlepszy atak z danej piłki dla gluta, który zaczyna w `x0`. at: za ile ticków skoczyć. */
function strike(from, track, x0, side, m, foe) {
  const toNet = side ? -1 : 1;
  const top = [];
  for (const { dir, from: when, path } of JUMPS) {
    for (let at = 1; at < track.length - 8; at += 2) {
      for (let k = 8; k < path.length && at + k < track.length; k++) {
        const ball = track[at + k];
        const room = (NET.x - ball.x) * toNet;
        if (room < BALL_R) continue;
        for (let part = 0; part < 2; part++) {
          const [h, r] = PARTS[part];
          const dy = ball.y - path[k].y + h;
          if (dy > r * 0.45 || dy < -r * 0.85) continue;
          const dx = Math.sqrt(r * r - dy * dy);
          if (room + dx < AT_NET) continue;
          const x = ball.x - toNet * (dx + path[k].dx); // skąd skoczyć
          if (keepIn(x, side) !== x || (Math.abs(x - x0) - 5) / STEP > at - 3) continue;
          const hit = { x: ball.x, y: ball.y, vx: 0, vy: 0 };
          launch(hit, (toNet * dx) / r, dy / r, forceOf(path[k].push, dx / r));
          const end = glance(hit.x, hit.y, hit.vx, hit.vy, side, foe);
          if (!end) continue;
          const steep = m.high * Math.max(0, (GROUND - ball.y - 330) / 100) * (dir > 0 ? 1 : 0);
          const score = value(end, m) + steep;
          if (top.length < 5 || score > top[top.length - 1].score) {
            top.push({ x, at, dir, from: when, score, steep });
            top.sort((a, b) => b.score - a.score);
            if (top.length > 5) top.pop();
          }
        }
      }
    }
  }
  // Zarys jest z grubsza, więc najlepsze pomysły odgrywa jeszcze raz co do podkroku, także z krzywym ustawieniem
  let best = null;
  for (const plan of top) {
    let sum = 0;
    for (const off of [0, -4, 4]) {
      const end = leap(from, track, plan, plan.x + off, side, foe);
      sum += end?.over ? Math.min(40, value(end, m)) + plan.steep : -40;
    }
    const score = sum / 3;
    if (!best || score > best.score) best = { x: plan.x, at: plan.at, dir: plan.dir, from: plan.from, score, kind: 'strike' };
  }
  return best;
}

/** Odgrywa skok z planu i zwraca, co stanie się z piłką. */
function leap(from, track, plan, x, side, foe) {
  const start = plan.at ? track[plan.at - 1] : from;
  const ball = { x: start.x, y: start.y, vx: start.vx, vy: start.vy };
  const b = { x, y: GROUND, vx: 0, vy: -JUMP_V, push: 0 };
  return play(b, ball, side, foe, (j) => (j >= plan.from ? plan.dir : 0));
}

/** Wspólny lot gluta i piłki do pierwszego zetknięcia. dirAt: dokąd napiera w kolejnych tickach. */
function play(b, ball, side, foe, dirAt) {
  for (let j = 0; j < 55; j++) {
    const input = BTN.up | press(dirAt(j), side);
    for (let n = 0; n < SUB; n++) {
      moveBlob(b, input, side, null);
      moveBall(ball, null);
      const c = contact(ball, b);
      if (!c) continue;
      ball.x = c.x;
      ball.y = c.y;
      launch(ball, c.nx, c.ny, b.y < GROUND ? forceOf(b.push, c.nx) : 0);
      const end = outcome(ball, side, foe);
      end.t = j;
      return end;
    }
    if (b.y >= GROUND || ball.y > GROUND - BALL_R - 2) return null;
  }
  return null;
}

// W powietrzu: dokąd napierać teraz, a dokąd za chwilę
const TURNS = [];
for (const a of [1, 0, -1]) for (const b of [1, 0, -1]) for (const n of a === b ? [0] : [3, 7, 12]) TURNS.push([a, n, b]);

/** Lot: co trzy ticki sprawdza, czy inne naparcie nie da lepszej piłki. */
function fly(s, side, m, foe) {
  const me = s.blobs[side];
  const air = (m.air ??= { from: 0, dir: 0, t: s.t, at: -9 });
  if (air.block) return BTN.up | press(1, side);
  const incoming = onSide(s.ball.x, side) && s.touches[side] < MAX_TOUCHES && s.t - s.lastTouch[side] > 12;
  if (incoming && s.t - air.at >= 3) {
    air.at = s.t;
    let best = null;
    const keep = (j) => (s.t - air.t + j >= air.from ? air.dir : 0);
    const now = air.turn ? (j) => (s.t - air.turnAt + j >= air.turn[1] ? air.turn[2] : air.turn[0]) : keep;
    const rate = (dirAt) => {
      const end = play({ ...me }, { x: s.ball.x + m.dx, y: s.ball.y, vx: s.ball.vx, vy: s.ball.vy }, side, foe, dirAt);
      if (!end) return NEVER;
      if (end.over) return value(end, m);
      return s.touches[side] < MAX_TOUCHES - 1 ? -30 : -60;
    };
    const stay = rate(now);
    for (const turn of TURNS) {
      const score = rate((j) => (j >= turn[1] ? turn[2] : turn[0]));
      if (!best || score > best.score) best = { turn, score };
    }
    if (best.score > stay + (m.late ? 1 : 12)) { air.turn = best.turn; air.turnAt = s.t; }
  }
  const j = s.t - (air.turn ? air.turnAt : air.t);
  const dir = air.turn ? (j >= air.turn[1] ? air.turn[2] : air.turn[0]) : j >= air.from ? air.dir : 0;
  return (me.vy < 0 ? BTN.up : 0) | press(dir, side);
}

// ---------- obrona ----------

function defend(s, side, m) {
  const me = s.blobs[side];
  const foe = s.blobs[1 - side];
  const away = side ? 1 : -1;
  const home = HOME[side];
  if (onSide(s.ball.x, side) || (!m.guard && !m.wall)) return walk(me, home, 10);

  if (m.wall && s.touches[1 - side] > 0) {
    // Blok: pod siatkę, gdy piłka schodzi blisko niej, i skok razem z atakującym
    const low = flight(s.ball).find((p) => p.vy > 0 && p.y >= GROUND - 380);
    if (low && !onSide(low.x, side) && Math.abs(low.x - NET.x) < 330) {
      if (foe.y < GROUND - 50 && foe.vy < 900) {
        for (const dir of [1, 0]) {
          const end = clash(s, side, dir);
          if (end?.over && end.late > -6) {
            m.air = { block: true, t: s.t, at: s.t, dir: 1, from: 0 };
            return BTN.up | press(1, side);
          }
        }
      }
      return walk(me, NET.x + away * AT_NET, 4);
    }
  }
  if (m.guard && foe.y < GROUND - 40 && Math.abs(s.ball.x - foe.x) < 260) {
    // Rywal leci do piłki: skąd dobiegnę i do ścięcia, i do kiwki
    let near = 0;
    let far = 0;
    let n = 0;
    for (const dir of [1, 0, -1]) {
      const end = play({ ...foe }, { ...s.ball }, 1 - side, me.x, () => dir);
      if (!end?.over) continue;
      const x = end.x - NET.x;
      if (!n || Math.abs(x) < Math.abs(near)) near = x;
      if (!n || Math.abs(x) > Math.abs(far)) far = x;
      n++;
      if (dir === 1) { near = far = x; break; } // najgroźniejsze jest ścięcie, resztę zdąży dobiec
    }
    if (n) return walk(me, home + (keepIn(NET.x + (near + far) / 2, side) - home) * m.guard, 8);
  }
  return walk(me, home, 10);
}

/** Gdybym skoczył teraz przy siatce, a rywal zagrał, napierając w `dir`: co zrobi piłka po bloku. */
function clash(s, side, dir) {
  const me = { ...s.blobs[side], vy: -JUMP_V };
  const foe = { ...s.blobs[1 - side] };
  const ball = { ...s.ball };
  const mine = BTN.up | press(1, side);
  const theirs = BTN.up | press(dir, 1 - side);
  let hit = false;
  for (let j = 0; j < 40; j++) {
    for (let n = 0; n < SUB; n++) {
      moveBlob(me, mine, side, null);
      moveBlob(foe, theirs, 1 - side, null);
      moveBall(ball, null);
      const c = contact(ball, hit ? me : foe);
      if (!c) continue;
      const b = hit ? me : foe;
      ball.x = c.x;
      ball.y = c.y;
      launch(ball, c.nx, c.ny, forceOf(b.push, c.nx));
      if (hit) return outcome(ball, side, foe.x);
      hit = true;
    }
    if (me.y >= GROUND && j > 3) return null;
  }
  return null;
}

// ---------- zagrywka ----------

function serve(s, side, m) {
  const me = s.blobs[side];
  const away = side ? 1 : -1;
  if (s.timer > 0) return walk(me, s.ball.x + away * 28, 6);
  if (!m.serveAt) {
    const foe = s.blobs[1 - side].x;
    const list = [];
    for (let d = 2; d <= 70; d += 2) {
      const scores = [-3, 0, 3].map((off) => {
        const b = { x: s.ball.x + away * (d + off), y: GROUND, vx: 0, vy: -JUMP_V, push: 0 };
        for (let j = 0; j < 40; j++) {
          moveBlob(b, BTN.up, side, null);
          const c = contact(s.ball, b);
          if (!c) continue;
          const ball = { x: c.x, y: c.y, vx: 0, vy: 0 };
          launch(ball, c.nx, c.ny, 0);
          const end = outcome(ball, side, foe);
          return end.over ? value(end, m) : -40;
        }
        return -40;
      });
      list.push({ d, score: Math.min(...scores) });
    }
    list.sort((a, b) => b.score - a.score);
    const pick = rand(m) < m.serve ? 0 : Math.floor(rand(m) * Math.min(list.length, 8));
    m.serveAt = { x: s.ball.x + away * list[pick].d + Math.max(-6, Math.min(6, m.dx * 0.5)), wait: 14 + rand(m) * 40 };
  }
  const go = walk(me, m.serveAt.x, 4.3);
  if (go || Math.abs(me.vx) > 6) return go;
  if (m.serveAt.wait-- > 0) return 0;
  m.air = { from: 0, dir: 0, t: s.t, at: s.t + 60 };
  return BTN.up;
}

// ---------- nogi ----------

const keepIn = (x, side) => (side ? Math.min(WORLD.w - BLOB.bodyR, Math.max(NET.x + AT_NET, x)) : Math.min(NET.x - AT_NET, Math.max(BLOB.bodyR, x)));

/** dir: 1 do siatki, -1 od siatki */
function press(dir, side) {
  if (dir === 0) return 0;
  return dir > 0 === (side === 0) ? BTN.right : BTN.left;
}

const SLIDE = (1 - 28 / 240) / 28; // ile jednostek na każdą jednostkę prędkości glut przejeżdża po puszczeniu klawisza

/** Idzie do celu i puszcza klawisz na tyle wcześnie, żeby się na nim zatrzymać. Jedno stuknięcie to 8,4 jednostki, stąd zapas 4,3. */
function walk(b, target, dead) {
  const left = target - b.x - b.vx * SLIDE;
  if (left > dead) return BTN.right;
  if (left < -dead) return BTN.left;
  return 0;
}
