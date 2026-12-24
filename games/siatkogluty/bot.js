// Bot treningowy. Gra na tych samych przyciskach co człowiek i celowo popełnia błędy.
import { BTN } from '../../shared/constants.js';
import { BALL_R, BLOB, GROUND, NET, SERVE_Y, WORLD, moveBall } from './sim.js';

const HEAD_REACH = BLOB.headR + BALL_R;
const STAND_Y = GROUND - BLOB.headY - HEAD_REACH * 0.92;

// error: szansa na złe ustawienie, slip: jego skala, react: opóźnienie w tickach, attack: chęć do ścinania
const LEVELS = [
  { error: 0.42, slip: 150, react: 20, attack: 0.15 },
  { error: 0.2, slip: 110, react: 9, attack: 0.5 },
  { error: 0.05, slip: 80, react: 3, attack: 0.8 },
];

/** level: 0 łatwy, 1 średni, 2 trudny */
export const createBotMemory = (seed = 7, level = 1) => ({ ...LEVELS[level], rng: seed >>> 0 || 7, touch: -1, offset: 26, jump: false, ready: 0, wait: 0 });

function rand(m) {
  m.rng = (Math.imul(m.rng, 1664525) + 1013904223) >>> 0;
  return m.rng / 4294967296;
}

/** Kontrakt: (stan, miejsce, pamięć) => bity przycisków */
export function bot(s, side, m) {
  const me = s.blobs[side];
  const away = side ? 1 : -1; // kierunek od siatki
  const { ball } = s;

  // Po każdym odbiciu nowy plan: gdzie stanąć pod piłką i czy atakować z wyskoku.
  const key = s.lastTouch[0] * 7 + s.lastTouch[1] * 13 + s.server;
  if (m.touch !== key) {
    m.touch = key;
    const last = s.touches[side] >= 2; // trzecie odbicie musi przejść nad siatką
    m.offset = (last ? 30 : 16) + rand(m) * 22;
    if (rand(m) < (last ? m.error / 2 : m.error)) m.offset += (rand(m) - 0.5) * m.slip;
    m.jump = rand(m) < m.attack;
    const ownTouch = s.lastTouch[side] > s.lastTouch[1 - side];
    m.ready = s.t + (ownTouch ? 3 : m.react * (1 + rand(m)));
    m.wait = 25 + rand(m) * 45;
  }

  if (s.phase === 'dead') return go(me.x, 600 + away * 300);

  if (s.phase === 'serve') {
    if (s.server !== side) return go(me.x, 600 + away * 310);
    const spot = ball.x + away * (20 + m.offset * 0.35);
    if (Math.abs(me.x - spot) > 7 && me.y >= GROUND) return go(me.x, spot, 5);
    if (m.wait-- > 0) return 0;
    return me.y > SERVE_Y + 150 || me.vy < 0 ? BTN.up : 0;
  }

  if (s.t < m.ready) return me.vy < 0 ? BTN.up : 0; // ludzki czas reakcji

  // Przewidywany tor piłki
  const p = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
  let land = null;
  let jump = false;
  for (let k = 1; k <= 110; k++) {
    moveBall(p, null, 1 / 60);
    const mine = side ? p.x > NET.x : p.x < NET.x;
    if (m.jump && !jump && k >= 5 && k <= 17 && mine && me.y >= GROUND && p.vy > -200) {
      const t = k / 60;
      const head = GROUND - BLOB.headY - (1500 * t - 1650 * t * t);
      const dx = p.x - me.x;
      const near = Math.hypot(dx, p.y - head) < HEAD_REACH;
      if (near && dx * -away > 12 && dx * -away < 52 && p.y < NET.top + 20) jump = true;
    }
    if (p.vy > 0 && p.y >= STAND_Y) {
      if (mine) land = p.x;
      break;
    }
  }

  if (land === null) return go(me.x, 600 + away * 290);
  const nearNet = Math.abs(land - NET.x) < 130;
  const target = Math.min(WORLD.w - 46, Math.max(46, land + away * (nearNet ? m.offset * 0.7 : m.offset)));
  let out = go(me.x, target, 5);
  if (jump || (me.vy < 0 && m.jump)) out |= BTN.up;
  return out;
}

function go(x, target, dead = 14) {
  if (x < target - dead) return BTN.right;
  if (x > target + dead) return BTN.left;
  return 0;
}
