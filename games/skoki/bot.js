// Bot: wybija się na wyczucie progu, w locie łapie równowagę z ludzkim opóźnieniem i prostuje się nad śniegiem.
import { BTN } from '../../shared/constants.js';
import { M, ground } from './hill.js';
import { FLY, RUN } from './sim.js';

// slip: rozrzut wybicia w tickach, lag: opóźnienie reakcji, blur: jak źle ocenia pochylenie, early: na ilu metrach się prostuje, nerve: rozrzut tej wysokości
const LEVELS = [
  { slip: 9, lag: 20, blur: 0.4, early: 3.9, nerve: 2 },
  { slip: 5, lag: 14, blur: 0.22, early: 2.8, nerve: 0.9 },
  { slip: 2.4, lag: 8, blur: 0.08, early: 2.1, nerve: 0.35 },
];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 7919 + 41) | 0, level, round: 0, slip: 0, aim: 0, early: 0, seen: [], bits: 0 };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}
const bell = (m) => rnd(m) + rnd(m) + rnd(m) - 1.5; // mniej więcej od -1 do 1, najczęściej blisko zera

export function bot(s, i, m) {
  const cfg = LEVELS[m.level] ?? LEVELS[1];
  const p = s.players[i];
  if (m.round !== s.round) {
    m.round = s.round;
    m.slip = bell(m) * cfg.slip;
    m.early = Math.max(1.2, cfg.early + bell(m) * cfg.nerve);
    m.aim = bell(m) * cfg.blur;
    m.seen = [];
  }
  if (p.m === RUN) {
    // Ile ticków zostało do progu przy tej prędkości
    const left = -p.x / (Math.max(1, p.vx) / 60);
    return p.x < 0 && left < 60 && left <= 2 + m.slip ? BTN.up : 0;
  }
  if (p.m !== FLY) return 0;
  if (p.e < 8 && p.q < 0) return p.e >= -m.slip - 2 ? BTN.up : 0;
  if (s.t % 90 === 0) m.aim = bell(m) * cfg.blur;
  m.seen.push(p.a, p.w);
  if (m.seen.length > cfg.lag * 2 + 2) m.seen.splice(0, 2);
  const [a, w] = m.seen;
  const want = (m.aim - a) * 6 - w * 2.4;
  let bits = want > 0.4 ? BTN.right : want < -0.4 ? BTN.left : 0;
  if (p.e > 45 && (ground(p.x) - p.y) / M < m.early && s.t % 2) bits |= BTN.up;
  return bits;
}
