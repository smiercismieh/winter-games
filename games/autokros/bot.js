// Bot do Autokrosu. Jedzie tą samą linią co tłum, ale jak człowiek: przyciskami, z nitrem i z błędami.
import { BTN } from '../../shared/constants.js';
import { autopilot, laneFor } from './sim.js';
import { STEP, trackAt } from './track.js';

/** pace: jaką część możliwości auta wykorzystuje, wander: jak bardzo błądzi po drodze, nitro: czy umie go użyć, look i see: co ile ticków i jak daleko patrzy na innych. */
export const LEVELS = [
  { pace: 0.64, wander: 0.26, nitro: 0.2, look: 24, see: 6 },
  { pace: 0.73, wander: 0.16, nitro: 0.4, look: 14, see: 8 },
  { pace: 0.87, wander: 0.05, nitro: 0.6, look: 12, see: 8 },
];

export function createBotMemory(seed, level = 1) {
  return { seed: seed | 0, level, lane: 0, debt: 0, t: 0, boost: 0, phase: (seed % 628) / 100 };
}

export function bot(s, k, m) {
  const c = s.cars[k];
  if (s.winner !== null || c.f) return 0;
  const skill = LEVELS[m.level];
  m.t++;
  if (m.t % skill.look === 0) m.lane = laneFor(s, k, m.lane, skill.see);
  const lane = m.lane / 31 + Math.sin(m.t * 0.021 + m.phase) * skill.wander;
  const p = autopilot(s, k, skill.pace, lane);

  // Klawisz jest wciśnięty albo nie, więc łagodny skręt to krótkie stuknięcia
  m.debt = Math.max(-1.2, Math.min(1.2, m.debt + p.steer));
  let bits = 0;
  if (m.debt > 0.5) { bits |= BTN.right; m.debt--; } else if (m.debt < -0.5) { bits |= BTN.left; m.debt++; }
  if (p.gas) bits |= BTN.up;
  if (p.brake) bits |= BTN.down;

  // Nitro na prostej: droga przed autem prawie się nie zakręca
  if (m.boost > 0) m.boost--;
  else if (c.b > 0 && s.t > 90 && m.t % 40 === 0 && !c.r && straight(s, c) && ((m.t * 31 + m.seed) & 255) / 256 < skill.nitro) m.boost = 38;
  if (m.boost > 0 && p.gas && Math.abs(p.steer) < 0.45) bits |= BTN.a;
  return bits;
}

function straight(s, c) {
  const { main } = trackAt(s.m);
  const far = Math.round(560 / STEP);
  const j = (c.i + far) % main.n;
  const h = (c.i + (far >> 1)) % main.n;
  return main.dx[c.i] * main.dx[j] + main.dy[c.i] * main.dy[j] > 0.9 && main.dx[c.i] * main.dx[h] + main.dy[c.i] * main.dy[h] > 0.95;
}
