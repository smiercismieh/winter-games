// Skoki: człowiek z klawiaturą. Boty widzą więcej i skręcają płynniej, więc same nie powiedzą, czy da się w to grać.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN } from '../shared/constants.js';
import { HILLS, M, hillAt } from '../games/skoki/hill.js';
import * as sim from '../games/skoki/sim.js';

/**
 * slip: rozrzut wybicia w tickach, delay: refleks, aim i blur: jak mocno się kładzie i jak się w tym myli, hold: najkrótsze wciśnięcie,
 * dead: błąd, którego nie poprawia, legs i nerve: kiedy szykuje nogi, wait: jaki wiatr go zadowala.
 */
const KINDS = {
  nowy: { slip: 9, delay: 15, aim: 0.3, blur: 0.3, hold: 6, dead: 0.16, legs: 30, nerve: 16, wait: 0 },
  obyty: { slip: 5, delay: 13, aim: 0.5, blur: 0.18, hold: 4, dead: 0.1, legs: 24, nerve: 9, wait: 0.2 },
  dobry: { slip: 2.6, delay: 11, aim: 0.64, blur: 0.08, hold: 3, dead: 0.06, legs: 20, nerve: 4, wait: 0.7 },
  mistrz: { slip: 1.4, delay: 10, aim: 0.7, blur: 0.04, hold: 3, dead: 0.04, legs: 18, nerve: 2, wait: 1 },
};

function human(kind, seed) {
  const h = KINDS[kind];
  let r = seed * 7919 + 13;
  const rnd = () => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  const bell = () => rnd() + rnd() + rnd() - 1.5;
  let [at, slip, aim, legs, keys, held, seen] = [-1, 0, 0, 0, 0, 0, []];
  return (s) => {
    const p = s.players[0];
    if (s.phase === 'notes') return 0;
    if (s.jumps[0].length !== at) {
      at = s.jumps[0].length;
      slip = bell() * h.slip;
      aim = h.aim + bell() * h.blur;
      legs = Math.max(6, h.legs + bell() * h.nerve);
      [keys, held, seen] = [0, 0, []];
    }
    if (s.phase === 'bar') { const waited = sim.PATIENCE - s.timer; return waited > 90 && s.wind >= h.wait - waited / 240 && s.t % 2 ? BTN.up : 0; }
    if (p.m === sim.RUN) return p.e > 40 && (-p.x / Math.max(1, p.vx)) * 60 <= 2 + slip ? BTN.up : 0;
    if (p.m !== sim.FLY) return 0;
    if (p.e < 5 && p.q < 0) return p.e >= -slip - 2 ? BTN.up : 0;
    seen.push([p.a, p.w]);
    const [a, w] = seen.length > h.delay ? seen.shift() : seen[0];
    const off = aim - a - w * 0.2;
    const want = off > h.dead ? BTN.right : off < -h.dead ? BTN.left : 0;
    if (++held >= h.hold && want !== keys) { keys = want; held = 0; }
    const hill = hillAt(s.m);
    const [c, z] = [Math.cos(hill.angle(p.x)), Math.sin(hill.angle(p.x))];
    const left = (((hill.ground(p.x) - p.y) * c) / Math.max(0.4 * M, p.vy * c - p.vx * z)) * 60;
    if (p.e > 40 && !p.l && left < legs && s.t % 2) return keys | (hill.metres(p.x + (p.vx * left) / 60) > hill.hs * 0.99 ? BTN.down : BTN.up);
    return keys;
  };
}

function contest(kind, seed, setup) {
  const s = sim.create(seed, 1, setup);
  const drive = human(kind, seed);
  while (s.winner === null) sim.step(s, [drive(s)]);
  return s;
}
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const seeds = Array.from({ length: 24 }, (_, i) => i * 7 + 1);

test('każdy następny szczebel wprawy skacze dalej, a mistrz ląduje przy punkcie K albo za nim', () => {
  HILLS.forEach((hill, stage) => {
    const far = Object.keys(KINDS).map((kind) => median(seeds.flatMap((seed) => contest(kind, seed, { stage }).jumps[0].map(([d]) => d / hill.k))));
    const text = `${hill.id}: ${far.map((x) => Math.round(x * hill.k)).join(', ')} m`;
    assert.ok(far[0] < far[1] && far[1] < far[2] && far[2] < far[3] * 1.03, text);
    assert.ok(far[0] > 0.4, `${text}, pierwszy skok ma sprawiać frajdę`);
    assert.ok(far[2] > 0.92 && far[3] > 0.95 && far[3] * hill.k < hill.hs * 1.05, text);
  });
});

test('upadki zdarzają się tym, którzy ryzykują, ale nie co chwilę', () => {
  const rate = (kind) => { const all = HILLS.flatMap((_, stage) => seeds.flatMap((seed) => contest(kind, seed, { stage }).jumps[0])); return all.filter(([, , f]) => f).length / all.length; };
  const [fresh, master] = [rate('nowy'), rate('mistrz')];
  assert.ok(fresh < 0.06, `nowy upada w ${(fresh * 100).toFixed(0)}% skoków`);
  assert.ok(master > 0.02 && master < 0.16, `mistrz upada w ${(master * 100).toFixed(0)}% skoków`);
});

test('tempo rywali: spokojnych bije dobry skoczek, bezlitośni męczą nawet mistrza', () => {
  const place = (kind, pace) => median(HILLS.flatMap((_, stage) => seeds.slice(0, 9).map((seed) => sim.FIELD - contest(kind, seed, { stage, career: true, pace }).score[0])));
  const table = [place('obyty', 0), place('dobry', 1), place('mistrz', 2)];
  const text = `miejsca: obyty ze spokojnymi ${table[0]}, dobry z ostrymi ${table[1]}, mistrz z bezlitosnymi ${table[2]}`;
  assert.ok(table[0] >= 3 && table[0] <= 11, text);
  assert.ok(table[1] >= 1 && table[1] <= 5, text);
  assert.ok(table[2] >= 2 && table[2] <= 7, text);
  assert.ok(place('nowy', 1) > 12, 'na podium trzeba zapracować');
});

test('wybicie, telemark i wiatr zmieniają wynik tak, jak mówią podpowiedzi', () => {
  // Ten sam skoczek, różne decyzje: wybicie o tyle ticków przed progiem, sposób lądowania, wiatr
  const jump = ({ slip = 0, land = BTN.up, wind = 0, stage = 3 }) => {
    const s = sim.create(5, 1, { stage });
    s.gust = [0, 0, 0];
    const drive = human('mistrz', 3);
    while (!s.jumps[0].length) {
      s.wind = wind;
      const p = s.players[0];
      let bits = drive(s);
      if (p.m === sim.RUN) bits = p.e > 40 && (-p.x / Math.max(1, p.vx)) * 60 <= 2 + slip ? BTN.up : 0;
      else if (p.m === sim.FLY && p.e > 40 && bits & (BTN.up | BTN.down)) bits = (bits & (BTN.left | BTN.right)) | land;
      sim.step(s, [bits]);
    }
    return s.last;
  };
  const good = jump({});
  assert.ok(good.d > jump({ slip: 14 }).d + 4, 'zbyt wczesne wybicie skraca skok');
  assert.ok(sim.style(good.j) > sim.style(jump({ land: BTN.down }).j) + 4, 'telemark daje lepsze noty');
  assert.ok(jump({ wind: 1.5 }).d > good.d + 3 && jump({ wind: -1.5 }).d < good.d - 3, 'wiatr pod narty niesie, w plecy dusi');
});

test('skacze się po kolei, a w następnej serii prowadzący skacze ostatni', () => {
  const s = sim.create(11, 3, { stage: 0 });
  const drives = [human('dobry', 1), human('nowy', 2), human('obyty', 3)];
  const seen = [];
  while (s.winner === null) {
    const who = sim.jumper(s);
    if (seen.at(-1) !== who) seen.push(who);
    // Model człowieka patrzy na gracza 0, więc podsuwamy mu tego, kto właśnie skacze
    const view = { ...s, players: [s.players[who]], jumps: [s.jumps[who]] };
    sim.step(s, s.players.map((_, i) => (i === who ? drives[who](view) : 0)));
    const moved = s.players.filter((p, i) => i !== who && p.m > sim.SIT && p.m < sim.DOWN);
    assert.equal(moved.length, 0, 'poza skaczącym nikt się nie rusza');
  }
  const [first, second] = [seen.slice(0, 3), seen.slice(-3)];
  const after = first.map((i) => i).sort((a, b) => s.jumps[a][0][1] - s.jumps[b][0][1]);
  assert.deepEqual(second, after);
});
