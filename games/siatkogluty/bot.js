// Bot treningowy. Gra na tych samych przyciskach co człowiek i celowo popełnia błędy.
import { BTN } from '../../shared/constants.js';
import { MASTERS, createMaster, master } from './master.js';
import { BALL_R, BLOB, GROUND, HIT_V, HOME, JUMP_V, MAX_TOUCHES, NET, RUN_V, SERVE_Y, WORLD, forceOf, launch, moveBall, moveBlob } from './sim.js';

const HEAD_REACH = BLOB.headR + BALL_R;
const STAND_Y = GROUND - BLOB.headY - HEAD_REACH * 0.92;
const PARTS = [[BLOB.headY, HEAD_REACH], [BLOB.bodyY, BLOB.bodyR + BALL_R]]; // głowa i brzuch
const STEP = RUN_V / 60; // droga gluta w jednym ticku

// error: szansa na złe ustawienie, slip: jego skala, react: opóźnienie w tickach
// attack: chęć do wystawiania i ataku, rush: chęć do ataku od razu, bez wystawy
// aim: o ile chybia w ataku, need: jak trudna musi być piłka, żeby skakał, drop: o ile bardziej lubi kiwkę niż ścięcie
// place: jak często z ziemi celuje tam, gdzie rywala nie ma, wary: czy cofa się, gdy rywal skacze do ataku
const BASE = { error: 0.2, slip: 110, react: 10, attack: 0.5, rush: 0.35, aim: 38, need: -24, drop: 0, place: 0, wary: false };
const LEVELS = [
  { error: 0.42, slip: 150, react: 20, attack: 0.3, aim: 60, need: -40 },
  {},
  { error: 0.05, slip: 80, react: 6, attack: 0.9, aim: 14, need: -16, wary: true },
];

/** Rywale z game.json, każdy z innym stylem. Kolejność i siły pilnuje tests/siatkogluty.test.js. */
const RIVALS = {
  kluska: { error: 0.5, slip: 170, react: 24, attack: 0 },
  babcia: { error: 0.32, slip: 145, react: 18, attack: 0, place: 0.9 },
  cwaniak: { error: 0.12, slip: 100, react: 9, attack: 0.7, rush: 0.4, aim: 20, need: -36, drop: 26, place: 0.6 },
  mur: { error: 0.05, slip: 90, react: 5, attack: 0.12, rush: 0, aim: 20, need: -14, place: 0.5, wary: true },
  taran: { error: 0.26, slip: 130, react: 12, attack: 1, rush: 0.9, aim: 46, need: -60, drop: -40 },
  halny: { error: 0.05, slip: 80, react: 7, attack: 0.95, rush: 0.5, aim: 14, need: -16, drop: 7, place: 0.6, wary: true },
};

/** level: 0 łatwy, 1 średni, 2 trudny albo nazwa rywala */
export const createBotMemory = (seed = 7, level = 1) => (MASTERS[level] ? createMaster(seed, level) : {
  ...BASE, ...(RIVALS[level] ?? LEVELS[level]), rng: seed >>> 0 || 7, touch: -1, offset: 26, wrong: 0, ready: 0, wait: 0, set: 0, hunt: false, placed: false, plan: null,
});

function rand(m) {
  m.rng = (Math.imul(m.rng, 1664525) + 1013904223) >>> 0;
  return m.rng / 4294967296;
}

/** Kontrakt: (stan, miejsce, pamięć) => bity przycisków */
export function bot(s, side, m) {
  if (m.master) return master(s, side, m);
  const me = s.blobs[side];
  const away = side ? 1 : -1; // kierunek od siatki
  const { ball } = s;

  // Po każdym odbiciu nowy zamiar: przebić, wystawić sobie piłkę czy zaatakować.
  const key = s.lastTouch[0] * 7 + s.lastTouch[1] * 13 + s.server;
  if (m.touch !== key) {
    m.touch = key;
    const used = s.touches[side];
    const last = used >= MAX_TOUCHES - 1; // ostatnie odbicie musi przejść nad siatką
    const eager = rand(m) < m.attack;
    m.wrong = rand(m) < (last ? m.error / 2 : m.error) ? (rand(m) - 0.5) * m.slip : 0;
    m.offset = (last ? 30 : 16) + rand(m) * 22;
    m.set = eager && !last ? 110 + rand(m) * 110 : 0; // jak daleko od siatki ma spaść wystawa
    m.hunt = eager && (used > 0 || rand(m) < m.rush); // najłatwiej atakować własną wystawę, ale wysoką piłkę można od razu
    m.placed = !m.set && m.place > 0 && rand(m) < m.place;
    m.plan = null;
    const ownTouch = s.lastTouch[side] > s.lastTouch[1 - side];
    m.ready = s.t + Math.round(ownTouch ? 3 : m.react * (1 + rand(m)));
    m.wait = 25 + rand(m) * 45;
  }

  if (s.phase === 'dead') return go(me.x, HOME[side]);

  if (s.phase === 'serve') {
    if (s.server !== side) return go(me.x, HOME[side]);
    const spot = ball.x + away * (20 + m.offset * 0.35);
    if (Math.abs(me.x - spot) > 7 && me.y >= GROUND) return go(me.x, spot, 5);
    if (m.wait-- > 0) return 0;
    return me.y > SERVE_Y + 150 || me.vy < 0 ? BTN.up : 0;
  }

  if (s.t < m.ready) return me.vy < 0 ? BTN.up : 0; // ludzki czas reakcji

  if (m.hunt) {
    m.hunt = false;
    m.plan = planAttack(s, side, m);
  }
  if (m.plan) {
    const k = s.t - m.plan.at;
    if (k > 0 && me.y >= GROUND) m.plan = null; // już po skoku
    else if (k < 0) return go(me.x, m.plan.x, 5);
    else return BTN.up | (k >= m.plan.from ? press(m.plan.dir, side) : 0);
  }

  // Przewidywany tor piłki
  const p = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
  let land = null;
  for (let k = 1; k <= 110; k++) {
    moveBall(p, null, 1 / 60);
    if (p.vy > 0 && p.y >= STAND_Y) {
      if (side ? p.x > NET.x : p.x < NET.x) land = p.x;
      break;
    }
  }
  if (land === null) {
    // Przeciwnik skacze do ataku: krok w tył, bo ścięcie leci w głąb pola
    const rival = s.blobs[1 - side];
    const danger = m.wary && rival.y < GROUND - 60 && (ball.x - NET.x) * away < 0 && Math.abs(ball.x - rival.x) < 190;
    return go(me.x, HOME[side] + (danger ? away * 80 : 0));
  }
  let offset = Math.abs(land - NET.x) < 130 ? m.offset * 0.7 : m.offset;
  if (m.set) offset = setOffset((land - NET.x) * away - m.set);
  else if (m.placed) offset = setOffset((land - farFrom(s.blobs[1 - side].x, side)) * away);
  return go(me.x, keepIn(land + away * (offset + m.wrong)), 5);
}

/** Róg po drugiej stronie, do którego rywal ma dalej: pod siatką albo przy tylnej ścianie. */
function farFrom(rival, side) {
  const toNet = side ? -1 : 1;
  const short = NET.x + toNet * 105;
  const deep = NET.x + toNet * (NET.x - 95);
  return Math.abs(rival - short) > Math.abs(rival - deep) ? short : deep;
}

/** O ile stanąć za piłką, żeby po odbiciu z ziemi spadła `dist` jednostek bliżej siatki. */
function setOffset(dist) {
  const k = Math.max(-0.9, Math.min(0.9, (dist * 2000) / (HIT_V * HIT_V)));
  return HEAD_REACH * Math.sin(Math.asin(k) / 2);
}

// Sposoby na lot do piłki. dir: 1 do siatki, -1 od siatki; from: tick skoku, w którym glut zaczyna napierać.
// path: droga, wysokość i napór po każdym ticku, liczone tą samą funkcją co w grze.
const LEFT = BLOB.bodyR;
const RIGHT = NET.x - NET.r - BLOB.bodyR;
const JUMPS = [[1, 0], [1, 8], [1, 14], [0, 0], [-1, 6], [-1, 12]].map(([dir, from]) => {
  const b = { x: dir > 0 ? LEFT : RIGHT, y: GROUND, vx: 0, vy: -JUMP_V, push: 0 };
  const start = b.x;
  const path = [];
  while (b.y < GROUND || !path.length) {
    for (let n = 0; n < 4; n++) moveBlob(b, BTN.up | (path.length >= from ? press(dir, 0) : 0), 0, null);
    path.push({ dx: b.x - start, y: b.y, push: b.push });
  }
  return { dir, from, path };
});

/** Szuka miejsca, chwili i kierunku skoku, po którym przeciwnik najbardziej spóźni się do piłki. */
function planAttack(s, side, m) {
  const me = s.blobs[side];
  const toNet = side ? -1 : 1;
  const p = { x: s.ball.x, y: s.ball.y, vx: s.ball.vx, vy: s.ball.vy };
  const track = [];
  for (let k = 0; k < 95 && p.y < GROUND - BALL_R; k++) {
    for (let n = 0; n < 4; n++) moveBall(p, null); // ten sam krok co w grze, bo liczą się pojedyncze jednostki
    track.push({ x: p.x, y: p.y });
  }
  // Czasem zakłada, że przeciwnik cofnie się na ścięcie, i wtedy opłaca się kiwka pod siatkę.
  const rival = HOME[1 - side] + toNet * (rand(m) < 0.3 ? 240 : 0);
  let best = null;
  for (const { dir, from, path } of JUMPS) {
    for (let at = 2; at < track.length - 8; at += 2) {
      for (let k = 12; k < path.length && at + k < track.length; k++) {
        const ball = track[at + k];
        if ((NET.x - ball.x) * toNet < BALL_R) continue;
        for (const [h, r] of PARTS) {
          const dy = ball.y - path[k].y + h;
          if (dy > r * 0.4 || dy < -r * 0.75) continue;
          const dx = Math.sqrt(r * r - dy * dy);
          const x = ball.x - toNet * (dx + path[k].dx); // skąd skoczyć
          if (keepIn(x) !== x || (NET.x - ball.x) * toNet + dx < BLOB.bodyR + NET.r) continue;
          if ((Math.abs(x - me.x) - 6) / STEP > at - 3) continue; // nie zdąży dobiec
          const hit = { x: ball.x, y: ball.y, vx: 0, vy: 0 };
          launch(hit, (toNet * dx) / r, dy / r, forceOf(path[k].push, dx / r));
          const late = rate(hit, rival, side);
          const score = late === null ? null : late + (dir < 0 ? m.drop : 0);
          if (score === null || (best && score <= best.score) || !firstTouch(track, at, path, k, x, toNet)) continue;
          best = { dir, from, x, at: s.t + at, score };
        }
      }
    }
  }
  if (!best || best.score < m.need) return null;
  best.x = keepIn(best.x + (rand(m) - 0.5) * m.aim);
  return best;
}

/** Czy glut nie zahaczy piłki wcześniej albo inną częścią ciała, niż zaplanował. */
function firstTouch(track, at, path, last, x, toNet) {
  for (let k = last; k >= 0; k--) {
    const dx = track[at + k].x - x - toNet * path[k].dx;
    for (const [h, r] of PARTS) if (Math.hypot(dx, track[at + k].y - path[k].y + h) < r - (k === last ? 0.5 : 0)) return false;
  }
  return true;
}

/** O ile ticków przeciwnik spóźni się do piłki (ujemne: zdąży). null: piłka nie przejdzie nad siatką. */
function rate(p, rival, side) {
  let late = Infinity;
  for (let k = 1; k <= 60; k++) {
    moveBall(p, null, 1 / 60);
    if (p.y < STAND_Y) continue; // za wysoko, żeby odbić ją z ziemi
    if (side ? p.x > NET.x : p.x < NET.x) return null;
    const dy = Math.max(0, GROUND - BLOB.headY - p.y);
    late = Math.min(late, (Math.abs(p.x - rival) - Math.sqrt(HEAD_REACH * HEAD_REACH - dy * dy)) / STEP - k);
    if (p.y + BALL_R >= GROUND) return late;
  }
  return null;
}

const keepIn = (x) => Math.min(WORLD.w - BLOB.bodyR, Math.max(BLOB.bodyR, x));

/** dir: 1 do siatki, -1 od siatki */
function press(dir, side) {
  if (dir === 0) return 0;
  return dir > 0 === (side === 0) ? BTN.right : BTN.left;
}

function go(x, target, dead = 14) {
  if (x < target - dead) return BTN.right;
  if (x > target + dead) return BTN.left;
  return 0;
}
