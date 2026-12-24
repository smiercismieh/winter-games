import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cupGames, cupOver, newCup, nextCup, placesOf, scoreCup, standings } from '../shared/cup.js';

const games = [{ id: 'para' }, ...['a', 'b', 'c', 'd'].map((id) => ({ id, players: { min: 2, max: 4 } }))];

test('turniej bierze tylko gry na daną liczbę osób i żadnej nie powtarza', () => {
  assert.equal(cupGames(games, 2).length, 5);
  assert.deepEqual(cupGames(games, 3).map((g) => g.id), ['a', 'b', 'c', 'd']);
  for (let i = 0; i < 50; i++) {
    const cup = newCup(games, 4, i % 2 === 0);
    assert.equal(cup.games.length, i % 2 ? 4 : 3);
    assert.equal(new Set(cup.games).size, cup.games.length);
    assert.ok(!cup.games.includes('para'));
  }
});

test('miejsca: zwycięzca zawsze pierwszy, równe wyniki dzielą miejsce', () => {
  assert.deepEqual(placesOf([5, 3, 3, 1], 0), [0, 1, 1, 3]);
  assert.deepEqual(placesOf([4, 4], 1), [1, 0]);
  assert.deepEqual(placesOf([0, 0, 0], 2), [1, 1, 0]);
});

test('finał liczy się podwójnie, a o remisie decyduje ostatnia gra', () => {
  let cup = newCup(games, 2, true);
  cup = nextCup(scoreCup(cup, [3, 1], 0), games);
  assert.equal(cupOver(cup), false);
  cup = nextCup(scoreCup(cup, [3, 1], 0), games);
  cup = scoreCup(cup, [0, 3], 1);
  assert.deepEqual(cup.points, [4, 4]);
  assert.equal(cupOver(cup), true);
  assert.deepEqual(standings(cup), [1, 0]);
  const again = nextCup(cup, games);
  assert.deepEqual([again.at, again.points, again.gain, again.games.length], [0, [0, 0], null, 3]);
});
