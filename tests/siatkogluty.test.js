// Fizyka odbicia: na ziemi liczy się tylko miejsce trafienia, a w wyskoku także ruch gluta.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, createBotMemory } from '../games/siatkogluty/bot.js';
import { BLOB, BALL_R, GROUND, HIT_V, NET, WORLD, create, step } from '../games/siatkogluty/sim.js';
import { BTN } from '../shared/constants.js';

const REACH = BLOB.headR + BALL_R;

/** Jedno odbicie głową. toNet i up: gdzie jest piłka względem głowy, push: dokąd napiera glut (1 do siatki). */
function hit({ side = 0, up = 0.2, height = 300, push = 0, phase = 'rally', x }) {
  const s = create(1);
  const dir = side ? -1 : 1;
  const b = s.blobs[side];
  Object.assign(b, { x: x ?? NET.x - dir * 300, y: GROUND - height, vy: 0, vx: 0, push: push * dir });
  s.phase = phase;
  s.timer = 0;
  const reach = REACH - 3;
  Object.assign(s.ball, { x: b.x + dir * Math.sqrt(1 - up * up) * reach, y: b.y - BLOB.headY - up * reach, vx: 0, vy: 0 });
  const input = push === 0 ? 0 : push * dir > 0 ? BTN.right : BTN.left;
  const events = [];
  for (let i = 0; i < 3 && !events.some((e) => e.type === 'hit'); i++) events.push(...step(s, side ? [0, input] : [input, 0]));
  const e = events.find((q) => q.type === 'hit');
  assert.ok(e, 'glut nie trafił w piłkę');
  return { speed: Math.hypot(s.ball.vx, s.ball.vy), angle: Math.atan2(s.ball.vy, s.ball.vx * dir), f: e.f, forward: s.ball.vx * dir };
}

const near = (a, b, slack) => assert.ok(Math.abs(a - b) <= slack, `${a} zamiast ok. ${b}`);

for (const side of [0, 1]) {
  test(`siatkogluty, strona ${side}: lot na piłkę to ścięcie, a cofanie to kiwka`, () => {
    const plain = hit({ side });
    const smash = hit({ side, push: 1 });
    const drop = hit({ side, push: -1 });
    near(plain.speed, HIT_V, 30);
    assert.ok(smash.speed > HIT_V * 1.35, `ścięcie za słabe: ${smash.speed}`);
    assert.ok(smash.angle > plain.angle + 0.2, 'ścięcie ma lecieć bardziej w dół');
    assert.ok(drop.speed < HIT_V * 0.6 && drop.forward > 0, `kiwka: ${drop.speed}`);
  });
}

test('siatkogluty: na ziemi ruch nie zmienia siły odbicia', () => {
  for (const push of [-1, 0, 1]) near(hit({ height: 0, push }).speed, HIT_V, 30);
});

test('siatkogluty: piłka nad głową odbija się tak samo, niezależnie od ruchu', () => {
  for (const push of [-1, 0, 1]) near(hit({ up: 0.99, push }).speed, HIT_V, HIT_V * 0.05);
});

test('siatkogluty: zagrywki nie da się ściąć', () => {
  near(hit({ push: 1, phase: 'serve' }).speed, HIT_V, 30);
});

test('siatkogluty: przy samej siatce też można ściąć', () => {
  const s = create(1);
  s.phase = 'rally';
  s.blobs[0].x = WORLD.w; // krok symulacji odsunie go do granicy pola
  Object.assign(s.ball, { x: 200, y: 100 });
  for (let i = 0; i < 20; i++) step(s, [BTN.right, 0]);
  assert.equal(s.blobs[0].vx, 0);
  assert.ok(s.blobs[0].push > 0.95, `napór przy siatce: ${s.blobs[0].push}`);
});

/** Jak rywal gra przeciwko średniemu botowi: udział ścięć i kiwek w odbiciach, długość wymian. */
function styleOf(id) {
  const count = { hits: 0, smash: 0, drop: 0, points: 0 };
  for (let seed = 0; seed < 6; seed++) {
    const s = create(seed);
    const memory = [createBotMemory(seed + 5, id), createBotMemory(seed + 50, 1)];
    for (let i = 0; i < 36000 && s.winner === null; i++) {
      for (const e of step(s, memory.map((m, k) => bot(s, k, m)))) {
        if (e.type === 'point') count.points++;
        if (e.type !== 'hit' || e.k !== 0) continue;
        count.hits++;
        if (e.f > 0.35) count.smash++;
        if (e.f < -0.25) count.drop++;
      }
    }
  }
  return { smash: count.smash / count.hits, drop: count.drop / count.hits, rally: count.hits / count.points };
}

test('siatkogluty: każdy rywal gra po swojemu', (t) => {
  const style = Object.fromEntries(['kluska', 'babcia', 'cwaniak', 'mur', 'taran', 'halny'].map((id) => [id, styleOf(id)]));
  t.diagnostic(Object.entries(style).map(([id, q]) => `${id}: ścięcia ${Math.round(q.smash * 100)}%, kiwki ${Math.round(q.drop * 100)}%, odbić na punkt ${q.rally.toFixed(1)}`).join('; '));
  assert.equal(style.kluska.smash + style.babcia.smash, 0, 'Kluska i Babcia nie atakują z wyskoku');
  assert.ok(style.cwaniak.drop > 0.08, 'Cwaniak kiwa');
  assert.ok(style.taran.smash > 0.4, 'Taran ścina');
  assert.ok(style.mur.rally > style.taran.rally * 1.5, 'Mur przeciąga wymiany');
  assert.ok(style.halny.smash > 0.2 && style.halny.drop > 0, 'Halny umie jedno i drugie');
});
