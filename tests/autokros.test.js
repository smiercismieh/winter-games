// Autokros ma dać się prowadzić strzałkami. Boty skręcają płynnie i widzą bez opóźnienia, więc nie powiedzą, czy człowiek sobie poradzi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FIELD, create, laneFor, step } from '../games/autokros/sim.js';
import { OFF, surfaceAt, trackAt } from '../games/autokros/track.js';
import { finishRace, isMaster, openStage, readCareer, takeCar } from '../public/core/career.js';
import { BTN } from '../shared/constants.js';

const game = JSON.parse(readFileSync(new URL('../games/autokros/game.json', import.meta.url)));
const turn = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** delay: refleks w tickach, lead: jak mocno kontruje obrót auta, hold: najkrótsze wciśnięcie, cut: jak ścina zakręty, nerve: jaką część bezpiecznej prędkości wykorzystuje. */
const KINDS = {
  'pierwszy raz': { delay: 13, lead: 9, dead: 0.1, hold: 5, cut: 0.2, nerve: 0.78, wobble: 0.28 },
  obyty: { delay: 11, lead: 15, dead: 0.07, hold: 4, cut: 0.6, nerve: 0.9, wobble: 0.16 },
  dobry: { delay: 9, lead: 14, dead: 0.05, hold: 3, cut: 0.95, nerve: 1, wobble: 0.08 },
  mistrz: { delay: 8, lead: 13, dead: 0.04, hold: 3, cut: 1, nerve: 1.05, wobble: 0.04 },
};

/** Człowiek ze strzałkami: klawisz jest wciśnięty albo nie, a obraz dociera do niego z opóźnieniem. */
function human(kind, seed) {
  const h = KINDS[kind];
  const seen = [];
  let [lane, keys, held, noise] = [0, 0, 0, 0];
  return (s, k = 0) => {
    const c = s.cars[k];
    const { main } = trackAt(s.m);
    const speed = Math.hypot(c.u, c.v);
    const at = (d) => (c.g + d) % main.n;
    if (s.t % 26 === 0) lane = laneFor(s, k, lane, 9); // omija auta i ropę
    noise = noise * 0.97 + ((Math.sin(s.t * 12.9898 + seed * 78.2) * 43758.5) % 1) * 0.25;
    const j = at(Math.round((70 + speed * 20) / 24));
    const room = main.half - 26;
    const lat = Math.max(-room, Math.min(room, main.line[j] * h.cut + (lane / 31) * room * 0.8));
    const aim = Math.atan2(main.y[j] + main.dx[j] * lat - c.y, main.x[j] - main.dy[j] * lat - c.x) + noise * h.wobble;
    const bend = Math.abs(turn(Math.atan2(main.dy[at(14)], main.dx[at(14)]) - c.a));
    seen.push({ e: turn(aim - c.a), w: c.w, speed, safe: main.speed[at(2)] * h.nerve, bend });
    const o = seen.length > h.delay ? seen.shift() : seen[0];
    const e = o.e - o.w * h.lead;
    const want = e < -h.dead ? BTN.left : e > h.dead ? BTN.right : 0;
    if (++held >= h.hold && want !== keys) { keys = want; held = 0; }
    const pedal = o.speed > o.safe + 0.9 ? BTN.down : o.speed > o.safe ? 0 : BTN.up;
    return keys | pedal | (Math.abs(e) < 0.12 && o.bend < 0.48 && s.t > 120 ? BTN.a : 0);
  };
}

/** Miejsca ludzi po wyścigu i to, jaką część czasu pierwszy spędził poza drogą. */
function race(seed, kinds, setup) {
  const s = create(seed, kinds.length, setup);
  const drivers = kinds.map((kind, i) => human(kind, seed + i * 50));
  let off = 0;
  while (s.winner === null) {
    step(s, drivers.map((d, k) => d(s, k)));
    if (surfaceAt(trackAt(s.m), s.cars[0].x, s.cars[0].y) === OFF) off++;
  }
  return { places: s.score.map((x) => FIELD - x), off: off / s.t, secret: !!s.secret };
}
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

test('autokros: człowiek ze strzałkami trzyma się drogi i nie jedzie na końcu stawki', (t) => {
  const report = [];
  const middle = {};
  for (const kind of Object.keys(KINDS)) {
    const runs = game.stages.flatMap((_, stage) => [1, 2, 3].map((seed) => race(seed, [kind, kind], { stage })));
    middle[kind] = median(runs.flatMap((r) => r.places));
    const off = runs.reduce((a, r) => a + r.off, 0) / runs.length;
    report.push(`${kind}: zwykle ${middle[kind]}. miejsce, poza drogą ${(off * 100).toFixed(1)}%`);
    assert.ok(off < 0.1, `${kind}: poza drogą ${(off * 100).toFixed(1)}% czasu`);
  }
  t.diagnostic(report.join('; '));
  assert.ok(middle['pierwszy raz'] <= 17 && middle.obyty <= 13 && middle.dobry <= 8, 'tłum jest za szybki');
  assert.ok(middle.dobry < middle.obyty && middle.obyty < middle['pierwszy raz'], 'lepszy kierowca kończy wyżej');
  assert.ok(middle['pierwszy raz'] >= 12 && middle.dobry >= 4, 'tłum jest za wolny');
});

test('autokros: pierwsza trasa kariery to rozgrzewka, a całą da się przejść w jeden wieczór', (t) => {
  const first = [1, 2, 3, 4, 5, 6, 7].map((seed) => race(seed, ['pierwszy raz'], { stage: 0, car: 0 }).places[0]);
  assert.ok(median(first) <= 13, `pierwszy wyścig w życiu: ${first}`);
  const report = [];
  for (const [kind, pace, limit] of [['obyty', 0, 60], ['dobry', 0, 20], ['dobry', 1, 45], ['mistrz', 2, 60]]) {
    let c = { ...readCareer(null, game), pace };
    let races = 0;
    while (!isMaster(c)) {
      const stage = openStage(c);
      assert.ok(++races <= limit, `${kind} utknął na trasie ${game.stages[stage].name}`);
      const { places, secret } = race(races * 31, [kind], { stage, car: c.car, pace });
      c = finishRace(c, stage, places[0], secret).career;
      for (let i = game.garage.length - 1; i > c.car; i--) { const next = takeCar(c, game, i); if (next) { c = next; break; } }
    }
    report.push(`${kind}, rywale ${game.paces[pace]}: ${races} wyścigów`);
  }
  t.diagnostic(`${report.join(', ')}; pierwszy wyścig nowicjusza: miejsca ${first.sort((a, b) => a - b).join(' ')}`);
});
