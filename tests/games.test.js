// Kontrakt, który musi spełnić każda gra w games/. Nowa gra jest sprawdzana automatycznie.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../server/app.js';
import { discoverGames } from '../server/games.js';
import { BTN, TICK_RATE } from '../shared/constants.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const finite = (x) => (typeof x === 'number' ? Number.isFinite(x) : x === null || typeof x !== 'object' || Object.values(x).every(finite));

for (const game of discoverGames(ROOT)) {
  const dir = join(ROOT, 'games', game.id);
  const sim = await import(join(dir, 'sim.js'));
  const { bot, createBotMemory } = await import(join(dir, 'bot.js'));

  const playBots = (seed, levels, limit = TICK_RATE * 60 * 40) => {
    const s = sim.create(seed);
    const mem = [createBotMemory(seed * 3 + 1, levels[0]), createBotMemory(seed * 5 + 2, levels[1])];
    let t = 0;
    while (s.winner === null && t++ < limit) sim.step(s, [bot(s, 0, mem[0]), bot(s, 1, mem[1])]);
    return { s, t };
  };

  test(`${game.id}: opis i pliki`, () => {
    for (const key of ['title', 'description', 'accent', 'keys', 'touch']) assert.ok(game[key], `game.json: ${key}`);
    for (const b of [...game.keys.flatMap((k) => k.buttons), ...(game.touch.pad ?? []), ...(game.touch.buttons ?? [])]) assert.ok(b in BTN, `nieznany przycisk ${b}`);
    assert.ok(existsSync(join(dir, 'client.js')));
    assert.ok(sim.WORLD.w > 0 && sim.WORLD.h > 0);
  });

  test(`${game.id}: stan przechodzi przez JSON i symulacja jest powtarzalna`, () => {
    const rand = rng(99);
    let a = sim.create(5);
    const b = sim.create(5);
    assert.deepEqual(a.score, [0, 0]);
    assert.equal(a.winner, null);
    for (let i = 0; i < 6000; i++) {
      const input = [(rand() * 64) | 0, (rand() * 64) | 0];
      a = clone(a);
      const ea = sim.step(a, input);
      const eb = sim.step(b, input);
      assert.deepEqual(clone(ea), clone(eb));
    }
    assert.deepEqual(a, clone(b));
    assert.ok(sim.tracked(a).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  });

  test(`${game.id}: dowolne wciskanie klawiszy niczego nie psuje`, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rand = rng(seed);
      const s = sim.create(seed);
      let input = [0, 0];
      for (let i = 0; i < 20000; i++) {
        if (i % 9 === 0) input = [(rand() * 64) | 0, (rand() * 64) | 0];
        sim.step(s, input);
      }
      assert.ok(finite(s), 'w stanie pojawiło się NaN albo Infinity');
    }
  });

  test(`${game.id}: każdy mecz się kończy, a miejsca są równe`, () => {
    const wins = [0, 0];
    for (let seed = 0; seed < 80; seed++) {
      const { s } = playBots(seed, [1, 1]);
      assert.notEqual(s.winner, null, `mecz ${seed} nie ma końca, wynik ${s.score}`);
      wins[s.winner]++;
    }
    assert.ok(Math.min(...wins) >= 24, `jedna strona ma przewagę: ${wins}`);
  });

  test(`${game.id}: poziomy bota naprawdę się różnią`, () => {
    for (const [strong, weak] of [[1, 0], [2, 1]]) {
      let won = 0;
      for (let seed = 0; seed < 30; seed++) {
        const side = seed % 2;
        const { s } = playBots(seed, side ? [weak, strong] : [strong, weak]);
        if (s.winner === side) won++;
      }
      assert.ok(won >= 20, `poziom ${strong} wygrał z ${weak} tylko ${won}/30`);
    }
  });

  test(`${game.id}: po wygranej można dalej liczyć kroki, a wynik stoi`, () => {
    const { s } = playBots(3, [2, 0]);
    const before = clone([s.score, s.winner]);
    for (let i = 0; i < 1200; i++) sim.step(s, [(i >> 3) & 63, (i >> 4) & 63]);
    assert.deepEqual(clone([s.score, s.winner]), before);
  });
}
