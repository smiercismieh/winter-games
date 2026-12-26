// Model człowieka do mierzenia, jak trudny jest rywal. Boty się do tego nie nadają: wszystkie widzą tor piłki bez błędu,
// więc uznały Panią Zimę za najtrudniejszą, a użytkownik najdłużej męczył się z Bandziorem. Model oparty na tej uwadze:
// - po każdym odbiciu rywala potrzebuje chwili, a potem widzi piłkę z błędem, który maleje, im jest bliżej
// - odbicie od ściany i od taśmy odczytuje od nowa, bo wcześniej źle ocenia, gdzie piłka spadnie
// - blokuje po prostu: staje przy siatce i skacze parę ticków po rywalu. To najlepszy sposób na drugą szóstkę
import { createMaster, master } from '../games/siatkogluty/master.js';
import { BALL_R, GROUND, NET, moveBall } from '../games/siatkogluty/sim.js';
import { BTN } from '../shared/constants.js';

const REACT = 8; // ticki po odbiciu rywala
const REREAD = 11; // ticki po ścianie albo taśmie
const BLUR = { plain: 6, wall: 36, cord: 60 }; // błąd oceny toru w jednostkach
const LAG = 5; // ile ticków po rywalu skacze do bloku

/** style: zmiany w umiejętnościach z master.js, np. { mix: 1 } gra zawsze pod siatkę. block: czy blokuje. */
export const createHuman = (seed, { block = true, ...style } = {}) => ({
  block, hands: createMaster(seed, { react: 2, blur: 3, slip: 0.02, serve: 0.6, guard: 1, mix: 0.25, ...style }),
  rng: (seed * 7919) >>> 0 || 3, vx: 0, seen: -99, until: 0, keys: 0, error: 0, since: 0, flight: 1, looked: false, up: 0,
});

function rand(h) {
  h.rng = (Math.imul(h.rng, 1664525) + 1013904223) >>> 0;
  return h.rng / 4294967296;
}

export function human(s, side, h) {
  const foe = 1 - side;
  const { ball } = s;
  const me = s.blobs[side];
  const him = s.blobs[foe];
  const mine = side ? ball.x > NET.x : ball.x < NET.x;
  const coming = s.phase === 'rally' && s.lastTouch[foe] > s.lastTouch[side];

  let wait = 0;
  if (s.lastTouch[foe] !== h.seen) { h.seen = s.lastTouch[foe]; if (s.phase === 'rally') wait = REACT; }
  else if (coming && ball.vx * h.vx < 0 && Math.abs(ball.vx) > 40) wait = REREAD;
  h.vx = ball.vx;
  if (wait) {
    const p = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
    let blur = BLUR.plain;
    let k = 0;
    for (; k < 120 && p.y < GROUND - BALL_R - 60; k++) {
      const { vx, vy } = p;
      for (let n = 0; n < 4; n++) moveBall(p, null);
      const near = Math.abs(p.x - NET.x) < 90;
      if (vx * p.vx < 0 && !near) blur = Math.max(blur, BLUR.wall);
      else if (vx * p.vx < 0 || (vy > 0 && p.vy < vy)) blur = BLUR.cord;
    }
    h.error = (rand(h) + rand(h) + rand(h) - 1.5) * 1.63 * blur;
    h.flight = Math.max(10, k);
    h.since = s.t;
    h.until = s.t + Math.round(wait * (1 + rand(h) * 0.5));
    h.looked = false;
    h.hands.touch = '';
  }

  if (h.block && s.phase === 'rally' && !mine) {
    const toNet = side ? BTN.left : BTN.right;
    if (me.y < GROUND) return (h.keys = BTN.up | toNet);
    const p = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
    for (let k = 0; k < 400 && !(p.vy > 0 && p.y > GROUND - 330); k++) moveBall(p, null);
    if (s.touches[foe] > 0 && s.t > h.until && Math.abs(p.x - NET.x) < 330) {
      h.up = him.y < GROUND - 60 ? h.up + 1 : 0;
      if (h.up >= LAG && Math.abs(him.x - NET.x) < 330) return (h.keys = BTN.up | toNet);
      const x = NET.x + (side ? 60 : -60);
      return (h.keys = Math.abs(me.x - x) < 8 ? 0 : me.x < x ? BTN.right : BTN.left);
    }
  }
  if (s.t < h.until) return h.keys;

  // W połowie lotu patrzy drugi raz i poprawia ustawienie
  const left = Math.max(0, 1 - (s.t - h.since) / h.flight);
  if (coming && !h.looked && left < 0.5) { h.looked = true; h.hands.touch = ''; }
  const seen = coming ? { ...s, ball: { ...ball, x: ball.x + h.error * (0.25 + 0.75 * left) } } : s;
  return (h.keys = master(seen, side, h.hands));
}
