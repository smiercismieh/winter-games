// Bot: patrzy kawałek przed siebie i trzyma się drogi. Im lepszy, tym wcześniej widzi zakręt
// i tym częściej sięga po prezenty.
import { BTN } from '../../shared/constants.js';
import { BALL, CARROT } from './sim.js';
import { TRACKS, isIce, pointAt, wrap } from './track.js';

const LEVELS = [
  { think: 15, look: 9, wobble: 34, nap: 0.17, gifts: 0.25, wit: 0.2, dodge: 0 },
  { think: 8, look: 12, wobble: 18, nap: 0.05, gifts: 0.7, wit: 0.7, dodge: 0.35 },
  { think: 4, look: 13, wobble: 5, nap: 0, gifts: 1, wit: 1, dodge: 0.9 },
];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 7907 + 13) | 0, level, wait: 0, bits: 0, side: 0, plan: -99, hold: 0 };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}

function toward(x, y) {
  const len = Math.hypot(x, y) || 1;
  return (x / len > 0.383 ? BTN.right : x / len < -0.383 ? BTN.left : 0) | (y / len > 0.383 ? BTN.down : y / len < -0.383 ? BTN.up : 0);
}

const turn = (track, a, b) => track.dx[wrap(track, a)] * track.dx[wrap(track, b)] + track.dy[wrap(track, a)] * track.dy[wrap(track, b)];

export function bot(s, i, mem) {
  const me = s.players[i];
  if (s.phase !== 'race' || me.f) { mem.wait = 0; return 0; }
  const cfg = LEVELS[mem.level];
  if (--mem.wait > 0) return mem.bits;
  mem.wait = Math.round(cfg.think * (0.7 + rnd(mem) * 0.6));
  const track = TRACKS[s.map];

  // Co jakiś czas wybiera pas: prezent przed sobą albo luźny kawałek drogi
  if (me.n > mem.plan) {
    mem.plan = me.n + 14 + rnd(mem) * 10;
    mem.side = (rnd(mem) - 0.5) * 2 * cfg.wobble;
    if (!me.i && rnd(mem) < cfg.gifts) {
      const near = track.gifts.map((g, j) => ({ g, j })).filter(({ g, j }) => {
        const [x, y] = [g.x - me.x, g.y - me.y];
        const d = Math.hypot(x, y);
        return s.gifts[j] < 30 && d < 260 && x * track.dx[wrap(track, me.n)] + y * track.dy[wrap(track, me.n)] > d * 0.6;
      });
      if (near.length) {
        const { g } = near[Math.floor(rnd(mem) * near.length)];
        let at = me.n;
        let best = Infinity;
        for (let d = 0; d < 32; d++) { const w = wrap(track, me.n + d); const gap = Math.hypot(track.x[w] - g.x, track.y[w] - g.y); if (gap < best) { best = gap; at = me.n + d; } }
        const w = wrap(track, at);
        mem.side = (g.x - track.x[w]) * -track.dy[w] + (g.y - track.y[w]) * track.dx[w];
        mem.plan = at + 1;
      }
    }
  }
  // Kula z tyłu na moim pasie: zjedź
  const danger = s.balls.find((b, o) => o !== i && b.t > 0 && me.n - b.n < 22 && me.n - b.n > 0);
  let { side } = mem;
  if (danger && rnd(mem) < cfg.dodge) side = danger.d > 0 ? -32 : 32;

  const look = cfg.look + (isIce(track, me.n) ? 3 : 0);
  const goal = pointAt(track, me.n + look, side);
  // Poprawka na poślizg: celuj tam, gdzie wyjedziesz, a nie gdzie patrzysz
  const lag = cfg.think === 4 ? 5 : 3;
  mem.bits = rnd(mem) < cfg.nap ? 0 : toward(goal.x - me.x - me.vx * lag, goal.y - me.y - me.vy * lag);

  if (me.i && rnd(mem) < cfg.wit * 0.6) {
    const straight = turn(track, me.n, me.n + 18) > 0.75;
    const prey = s.players.some((p, j) => j !== i && !p.f && p.n - me.n > 3 && p.n - me.n < 45);
    if ((me.i === CARROT && straight) || (me.i === BALL && prey)) mem.bits |= BTN.a;
  } else if (me.i && mem.level === 0 && rnd(mem) < 0.12) mem.bits |= BTN.a;
  return mem.bits;
}
