// Kontrakt, który musi spełnić każda gra w games/. Nowa gra jest sprawdzana automatycznie.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../server/app.js';
import { discoverGames } from '../server/games.js';
import { BTN, MAX_SEATS, TICK_RATE, playersOf } from '../shared/constants.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
/** Tyle znaków stanu idzie po sieci. */
const sent = (sim, s) => JSON.stringify(sim.pack ? sim.pack(s) : s).length;
const finite = (x) => (typeof x === 'number' ? Number.isFinite(x) : x === null || typeof x !== 'object' || Object.values(x).every(finite));
const range = (n) => Array.from({ length: n }, (_, i) => i);
/** Do którego rywala kolejność mierzą mecze botów. Dalej mierzy ją model człowieka w tests/siatkogluty-human.js. */
const LADDER = { siatkogluty: 12 };

for (const game of discoverGames(ROOT)) {
  const dir = join(ROOT, 'games', game.id);
  const sim = await import(join(dir, 'sim.js'));
  const { bot, createBotMemory } = await import(join(dir, 'bot.js'));
  const { min, max } = playersOf(game);
  const counts = range(max - min + 1).map((i) => i + min);

  /** Mecz botów. levels: poziom każdego gracza. */
  const playBots = (seed, levels, limit = TICK_RATE * 60 * 40) => {
    const s = sim.create(seed, levels.length);
    const mem = levels.map((level, i) => createBotMemory(seed * (2 * i + 3) + i + 1, level));
    let t = 0;
    while (s.winner === null && t++ < limit) sim.step(s, mem.map((m, i) => bot(s, i, m)));
    return { s, t };
  };

  test(`${game.id}: opis i pliki`, () => {
    for (const key of ['title', 'description', 'accent', 'keys', 'touch']) assert.ok(game[key], `game.json: ${key}`);
    assert.ok(existsSync(join(dir, 'poster.jpg')), `brak plakatu do menu: npm run poster -- ${game.id}`);
    for (const b of [...game.keys.flatMap((k) => k.buttons), ...(game.touch.pad ?? []), ...(game.touch.buttons ?? [])]) assert.ok(b in BTN, `nieznany przycisk ${b}`);
    assert.ok(existsSync(join(dir, 'client.js')));
    assert.ok(sim.WORLD.w > 0 && sim.WORLD.h > 0);
    assert.ok(min >= 2 && max >= min && max <= MAX_SEATS, 'game.json: players');
  });

  for (const n of counts) {
    test(`${game.id}, ${n} os.: stan przechodzi przez JSON i symulacja jest powtarzalna`, () => {
      const rand = rng(99);
      let a = sim.create(5, n);
      const b = sim.create(5, n);
      assert.deepEqual(a.score, Array(n).fill(0));
      assert.equal(a.winner, null);
      const size = sim.tracked(a).length;
      assert.ok(size >= n);
      for (let i = 0; i < 6000; i++) {
        const input = range(n).map(() => (rand() * 64) | 0);
        a = clone(a);
        const ea = sim.step(a, input);
        const eb = sim.step(b, input);
        assert.deepEqual(clone(ea), clone(eb));
        assert.ok(ea.every((e) => typeof e.type === 'string'));
      }
      assert.deepEqual(a, clone(b));
      assert.ok(sim.tracked(a).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
    });

    test(`${game.id}, ${n} os.: dowolne wciskanie klawiszy niczego nie psuje`, () => {
      let biggest = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const rand = rng(seed);
        const s = sim.create(seed, n);
        let input = Array(n).fill(0);
        for (let i = 0; i < 20000; i++) {
          if (i % 9 === 0) input = input.map(() => (rand() * 64) | 0);
          sim.step(s, input);
          if (i % 50 === 0) biggest = Math.max(biggest, sent(sim, s));
        }
        assert.ok(finite(s), 'w stanie pojawiło się NaN albo Infinity');
      }
      assert.ok(biggest < 4000, `stan po sieci jest za duży: ${biggest} znaków`);
    });

    test(`${game.id}, ${n} os.: każdy mecz się kończy, a miejsca są równe`, (t) => {
      const wins = Array(n).fill(0);
      const times = [];
      for (let seed = 0; seed < 80; seed++) {
        const { s, t: ticks } = playBots(seed, Array(n).fill(1));
        assert.notEqual(s.winner, null, `mecz ${seed} nie ma końca, wynik ${s.score}`);
        wins[s.winner]++;
        times.push(ticks / TICK_RATE);
      }
      times.sort((x, y) => x - y);
      t.diagnostic(`wygrane ${wins.join(' / ')}, mecz trwa zwykle ${Math.round(times[40])} s (od ${Math.round(times[0])} do ${Math.round(times[79])})`);
      assert.ok(Math.min(...wins) >= (80 / n) * 0.45, `któreś miejsce ma przewagę: ${wins}`);
      // Boty odbijają cierpliwiej niż ludzie, więc górna granica jest luźna
      assert.ok(times[40] > 45 && times[40] < 720, `mecz trwa ${times[40]} s`);
    });

    test(`${game.id}, ${n} os.: krok jest tani`, (t) => {
      const s = sim.create(8, n);
      const mem = range(n).map((i) => createBotMemory(i + 1, 1));
      let cost = 0;
      let bots = 0;
      let steps = 0;
      for (; steps < 6000 && s.winner === null; steps++) {
        const t0 = performance.now();
        const input = mem.map((m, i) => bot(s, i, m));
        const t1 = performance.now();
        sim.step(s, input);
        bots += t1 - t0;
        cost += performance.now() - t1;
      }
      t.diagnostic(`krok ${(cost / steps).toFixed(4)} ms, boty ${(bots / steps).toFixed(4)} ms`);
      assert.ok(cost / steps < 0.1 && bots / steps < 0.6);
    });
  }

  test(`${game.id}: poziomy bota naprawdę się różnią`, () => {
    for (const [strong, weak] of [[1, 0], [2, 1]]) {
      let won = 0;
      for (let seed = 0; seed < 60; seed++) {
        const side = seed % 2;
        const { s } = playBots(seed, side ? [weak, strong] : [strong, weak]);
        if (s.winner === side) won++;
      }
      assert.ok(won >= 36, `poziom ${strong} wygrał z ${weak} tylko ${won}/60`);
    }
  });

  if (sim.pack) {
    test(`${game.id}: spakowany stan wraca bez żadnej różnicy`, () => {
      const rand = rng(7);
      let s = sim.create(11, max);
      for (let i = 0; i < 9000; i++) {
        const packed = clone(sim.pack(s));
        assert.deepEqual([packed.score, packed.winner], [s.score, s.winner], 'wynik zostaje na wierzchu');
        const back = sim.unpack(packed);
        assert.deepEqual(back, s);
        if (i % 3 === 0) s = back; // dalej liczy odtworzony stan, tak jak w przeglądarce
        sim.step(s, range(max).map(() => (rand() * 64) | 0));
      }
    });
  }

  if (game.stages) {
    test(`${game.id}: każda trasa i każde auto działają`, () => {
      const garage = game.garage ?? [{ id: '-', name: '-', about: '-', price: 0 }];
      for (const list of [game.stages, garage]) {
        assert.equal(new Set(list.map((x) => x.id)).size, list.length);
        for (const x of list) assert.ok(x.name && x.about, `${x.id}: nazwa i opis`);
      }
      assert.ok(game.champion && game.field >= max);
      assert.ok(!game.paces || game.paces.length === 3, 'tempo rywali: spokojne, zwykłe i ostre');
      assert.equal(garage[0].price, 0);
      assert.ok(garage.every((c, i) => !i || c.price > garage[i - 1].price));
      for (const [m] of game.stages.entries()) {
        const s = sim.create(5, 1, { stage: m, career: true, pace: m % 3, car: game.garage ? Math.min(m, garage.length - 1) : null });
        const memory = createBotMemory(3, 1);
        for (let t = 0; s.winner === null; t++) {
          assert.ok(t < TICK_RATE * 60 * 7, `${game.stages[m].name}: wyścig bez końca`);
          sim.step(s, [bot(s, 0, memory)]);
        }
        assert.ok(s.score[0] >= 0 && s.score[0] < game.field);
      }
    });
  }

  if (game.rivals) {
    test(`${game.id}: rywale są opisani, a każdy następny jest mocniejszy`, (t) => {
      const ids = game.rivals.map((r) => r.id);
      assert.equal(new Set(ids).size, ids.length);
      for (const r of game.rivals) for (const key of ['name', 'about', 'hello', 'wins', 'loses']) assert.ok(r[key], `${r.id}: ${key}`);
      assert.ok(game.rivals.at(-1).prize && game.rivals.every((r) => !r.prize || (r.prize.title && r.prize.text)), 'ostatni rywal ma nagrodę');
      const report = [];
      const rounds = 16; // najlepsi grają ze sobą długo
      for (let i = 1; i < Math.min(ids.length, LADDER[game.id] ?? Infinity); i++) {
        let won = 0;
        for (let seed = 0; seed < rounds; seed++) {
          const side = seed % 2;
          const { s } = playBots(seed, side ? [ids[i - 1], ids[i]] : [ids[i], ids[i - 1]]);
          assert.notEqual(s.winner, null, `${ids[i]} z ${ids[i - 1]}: mecz bez końca`);
          if (s.winner === side) won++;
        }
        report.push(`${ids[i]} ${won}/${rounds}`);
        assert.ok(won >= rounds * 0.6, `${ids[i]} wygrał z ${ids[i - 1]} tylko ${won}/${rounds}`);
      }
      t.diagnostic(`wygrane z poprzednikiem: ${report.join(', ')}`);
    });
  }

  test(`${game.id}: po wygranej można dalej liczyć kroki, a wynik stoi`, () => {
    const { s } = playBots(3, [2, ...Array(max - 1).fill(0)]);
    const before = clone([s.score, s.winner]);
    for (let i = 0; i < 1200; i++) sim.step(s, range(max).map((p) => (i >> (3 + p)) & 63));
    assert.deepEqual(clone([s.score, s.winner]), before);
  });
}

test('figle: przytrzymany klawisz po celnym figlu nie zaczepia od razu następnego elfa', async () => {
  const sim = await import('../games/figle/sim.js');
  const s = sim.create(3, 3);
  while (s.phase !== 'play') sim.step(s, [0, 0, 0]);
  // Gracz 0 ma obok siebie rywala, a zaraz za nim zwykłego elfa; trzeci gracz stoi daleko
  Object.assign(s.players[0], { x: 300, y: 500 });
  Object.assign(s.players[1], { x: 330, y: 500 });
  Object.assign(s.players[2], { x: 1200, y: 700 });
  for (const e of s.crowd) Object.assign(e, { x: 800, y: 400, d: 0, t: 200 });
  Object.assign(s.crowd[0], { x: 345, y: 500 });
  const seen = [];
  for (let i = 0; i < 30; i++) seen.push(...sim.step(s, [BTN.a, 0, 0]).filter((e) => e.type === 'prank'));
  assert.deepEqual(seen.map((e) => [e.k, e.v]), [[0, 1]]);
  assert.deepEqual([s.players.map((p) => p.o), s.score], [[0, 1, 0], [1, 0, 1]]);
  for (let i = 0; i < 40; i++) seen.push(...sim.step(s, [BTN.a, 0, 0]).filter((e) => e.type === 'prank'));
  assert.equal(seen.length, 2, 'potem można już figlować dalej');
});
