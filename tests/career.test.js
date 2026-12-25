import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { SECRET, finishRace, isMaster, openStage, prizeFor, readCareer, takeCar } from '../public/core/career.js';
import { beatRecord, recordOf } from '../public/core/records.js';
import { ROOT } from '../server/app.js';
import { discoverGames } from '../server/games.js';

const game = { stages: [{}, {}, {}], garage: [{ price: 0 }, { price: 600 }, { price: 5000 }] };

test('kariera: świeży, uszkodzony i podrobiony zapis zaczyna od pierwszego auta i pierwszej trasy', () => {
  const fresh = { cash: 0, cars: [0], car: 0, pace: 0, places: [0, 0, 0] };
  for (const raw of [null, '', '{', 'null', '[]', '7', '{"cash":-5,"cars":[9,"x",-1],"car":2,"places":["a",-1,2.5,1]}']) assert.deepEqual(readCareer(raw, game), fresh, String(raw));
  const saved = { cash: 40, cars: [0, 1], car: 1, pace: 0, places: [2, 5, 0] };
  assert.deepEqual(readCareer(JSON.stringify(saved), game), saved);
  // Trzy tempa rywali: bez zapisu środkowe, a gra bez garażu też ma karierę
  const hills = { stages: [{}, {}], paces: ['a', 'b', 'c'] };
  assert.deepEqual(readCareer(null, hills), { cash: 0, cars: [0], car: 0, pace: 1, places: [0, 0] });
  assert.equal(readCareer('{"pace":2}', hills).pace, 2);
  assert.equal(readCareer('{"pace":3}', hills).pace, 1);
});

test('kariera: podium otwiera następną trasę, a zapamiętane jest najlepsze miejsce', () => {
  let c = readCareer(null, game);
  let r = finishRace(c, 0, 4);
  assert.deepEqual([r.opened, r.prize, r.career.cash, openStage(r.career)], [null, prizeFor(4, 0), prizeFor(4, 0), 0]);
  r = finishRace(r.career, 0, 3, true);
  assert.deepEqual([r.opened, r.prize, r.career.places], [1, prizeFor(3, 0) + SECRET, [3, 0, 0]]);
  r = finishRace(r.career, 0, 9);
  assert.deepEqual([r.opened, r.career.places[0]], [null, 3]);
  c = finishRace(r.career, 1, 1).career;
  r = finishRace(c, 2, 4);
  assert.deepEqual([r.crowned, isMaster(r.career)], [false, false]);
  r = finishRace(r.career, 2, 2);
  assert.deepEqual([r.opened, r.crowned, isMaster(r.career)], [null, true, true], 'podium na ostatniej trasie daje puchar');
  assert.equal(finishRace(r.career, 2, 1).crowned, false);
  assert.ok(prizeFor(1, 0) > prizeFor(2, 0) && prizeFor(20, 0) > 0 && prizeFor(1, 2) > prizeFor(1, 0));
});

test('kariera: auto kupuje się raz, i tylko za własne pieniądze', () => {
  const c = { ...readCareer(null, game), cash: 700 };
  assert.equal(takeCar(c, game, 2), null);
  const bought = takeCar(c, game, 1);
  assert.deepEqual([bought.cash, bought.car, bought.cars], [100, 1, [0, 1]]);
  assert.deepEqual(takeCar(takeCar(bought, game, 0), game, 1), bought);
});

// Cała kariera zagrana botem: da się ją przejść, a na lepsze auta wystarcza z nagród
for (const g of discoverGames(ROOT).filter((x) => x.stages)) {
  test(`${g.id}: karierę da się przejść`, async (t) => {
    const sim = await import(join(ROOT, 'games', g.id, 'sim.js'));
    const { bot, createBotMemory } = await import(join(ROOT, 'games', g.id, 'bot.js'));
    const report = [];
    for (const level of [1, 2]) {
      let c = { ...readCareer(null, g), pace: level - 1 };
      let races = 0;
      const tries = Array(g.stages.length).fill(0);
      while (!isMaster(c)) {
        const stage = openStage(c);
        assert.ok(++races < 150, `poziom ${level} utknął na trasie ${g.stages[stage].name}: ${tries}`);
        tries[stage]++;
        const s = sim.create(races * 31 + level, 1, { stage, car: g.garage ? c.car : null, career: true, pace: c.pace });
        const memory = createBotMemory(races, level);
        while (s.winner === null) sim.step(s, [bot(s, 0, memory)]);
        c = finishRace(c, stage, g.field - s.score[0], !!s.secret).career;
        for (let i = (g.garage?.length ?? 1) - 1; i > c.car; i--) { const next = takeCar(c, g, i); if (next) { c = next; break; } }
      }
      report.push(`poziom ${level}: ${races} wyścigów (${tries.join(' ')})`);
    }
    t.diagnostic(report.join(', '));
  });
}

test('własne rekordy: zostaje najlepszy wynik, osobno na każdej trasie, a zepsuty zapis nie przeszkadza', (t) => {
  const box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  t.after(() => { delete globalThis.localStorage; });
  assert.equal(recordOf('skoki', 'gorlice'), null);
  assert.equal(beatRecord('skoki', 'gorlice', 54.5), true);
  assert.equal(beatRecord('skoki', 'gorlice', 54.5), false);
  assert.equal(beatRecord('skoki', 'gorlice', 51), false);
  assert.equal(beatRecord('skoki', 'magura', 201), true);
  assert.equal(beatRecord('skoki', 'gorlice', 57), true);
  assert.deepEqual([recordOf('skoki', 'gorlice'), recordOf('skoki', 'magura'), recordOf('autokros', 'gorlice')], [57, 201, null]);
  box.set('gorlicjada.skoki.records', '{zepsute');
  assert.equal(recordOf('skoki', 'gorlice'), null);
  assert.equal(beatRecord('skoki', 'gorlice', 40), true);
});
