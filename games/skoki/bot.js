// Bot: czeka na wiatr, wybija się na wyczucie progu, dociska się do nart z ludzkim opóźnieniem i wybiera sposób lądowania.
import { BTN } from '../../shared/constants.js';
import { M, hillAt } from './hill.js';
import { FLY, PATIENCE, RUN, SIT, jumper, limit } from './sim.js';

/**
 * slip: rozrzut wybicia w tickach, lag: opóźnienie w tickach, aim: jak mocno się kładzie, blur: jak bardzo się przy tym myli,
 * legs: ile ticków przed śniegiem szykuje nogi, nerve: rozrzut tej chwili, calm: ile czeka na dobry wiatr.
 */
const LEVELS = [
  { slip: 7, lag: 16, aim: 0.36, blur: 0.2, legs: 24, nerve: 12, calm: 0 },
  { slip: 4, lag: 12, aim: 0.54, blur: 0.12, legs: 22, nerve: 7, calm: 0.4 },
  { slip: 2.6, lag: 10, aim: 0.64, blur: 0.07, legs: 20, nerve: 4, calm: 0.7 },
];

export function createBotMemory(seed, level = 1) {
  return { seed: (seed * 7919 + 41) | 0, level, jump: -1, slip: 0, aim: 0, legs: 0, seen: [] };
}

function rnd(m) {
  m.seed = (Math.imul(m.seed, 1103515245) + 12345) & 0x7fffffff;
  return m.seed / 0x7fffffff;
}
const bell = (m) => rnd(m) + rnd(m) + rnd(m) - 1.5; // mniej więcej od -1 do 1, najczęściej blisko zera

export function bot(s, i, m) {
  if (jumper(s) !== i || s.winner !== null) return 0;
  const cfg = LEVELS[m.level] ?? LEVELS[1];
  const p = s.players[i];
  const at = s.jumps[i].length;
  if (m.jump !== at) {
    m.jump = at;
    m.slip = bell(m) * cfg.slip;
    m.aim = cfg.aim + bell(m) * cfg.blur;
    m.legs = Math.max(9, cfg.legs + bell(m) * cfg.nerve);
    m.seen = [];
  }
  if (s.phase === 'bar' && p.m === SIT) {
    const waited = PATIENCE - s.timer;
    const fine = s.wind >= cfg.calm - waited / 260; // z każdą chwilą zadowala się gorszym wiatrem
    return waited > 80 && fine && s.t % 2 ? BTN.up : 0;
  }
  const { angle, ground } = hillAt(s.m);
  if (p.m === RUN) {
    const left = -p.x / (Math.max(1, p.vx) / 60); // tyle ticków zostało do progu
    return p.e > 40 && left <= 2 + m.slip ? BTN.up : 0;
  }
  if (p.m !== FLY) return 0;
  if (p.e < 5 && p.q < 0) return p.e >= -m.slip - 2 ? BTN.up : 0;
  m.seen.push(p.a, p.w);
  if (m.seen.length > cfg.lag * 2 + 2) m.seen.splice(0, 2);
  const [a, w] = m.seen;
  const want = (m.aim - a) * 6 - w * 1.4;
  const bits = want > 0.35 ? BTN.right : want < -0.35 ? BTN.left : 0;
  if (p.e < 40 || p.l || s.t % 2) return bits;
  // Ile ticków do śniegu, licząc w głąb zeskoku
  const [cos, sin] = [Math.cos(angle(p.x)), Math.sin(angle(p.x))];
  const time = ((ground(p.x) - p.y) * cos) / Math.max(0.4 * M, p.vy * cos - p.vx * sin) * 60;
  if (time > m.legs) return bits;
  const far = hillAt(s.m).metres(p.x + (p.vx * time) / 60) > limit(s.m, 1) * (m.level ? 0.97 : 1.02);
  return bits | (far ? BTN.down : BTN.up);
}

