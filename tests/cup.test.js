import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CUP, TRIO, cupGames, cupOver, menuOf, newCup, nextCup, placesOf, scoreCup, standings } from '../shared/cup.js';

const games = [{ id: 'para' }, ...['a', 'b', 'c', 'd'].map((id) => ({ id, players: { min: 2, max: 4 } }))];

test('turniej bierze tylko gry na daną liczbę osób i żadnej nie powtarza', () => {
  assert.equal(cupGames(games, 2).length, 5);
  assert.deepEqual(cupGames(games, 3).map((g) => g.id), ['a', 'b', 'c', 'd']);
  for (let i = 0; i < 50; i++) {
    const cup = newCup(CUP, games, 4, i % 2 === 0);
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
  let cup = newCup(CUP, games, 2, true);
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

test('trójbój: stałe konkurencje, a przegrany dostaje procent wyniku zwycięzcy', () => {
  let cup = newCup(TRIO, games, 2);
  assert.deepEqual(cup.games, TRIO.games);
  cup = scoreCup(cup, [15, 12], 0);
  assert.deepEqual(cup.gain, [100, 80]);
  cup = scoreCup(nextCup(cup, games), [7, 4], 0);
  assert.equal(cupOver(cup), false);
  assert.deepEqual(cup.points, [200, 137]);
  // Wysoka wygrana na koniec odrabia dwie porażki
  cup = scoreCup(nextCup(cup, games), [1, 4], 1);
  assert.deepEqual([cup.points, cupOver(cup), standings(cup)], [[225, 237], true, [1, 0]]);
  const again = nextCup(cup, games);
  assert.deepEqual([again.kind, again.at, again.points], [TRIO.id, 0, [0, 0]]);
  // Zwycięzca z równym wynikiem i tak jest lepszy, a zero do zera nie psuje rachunku
  assert.deepEqual(scoreCup(newCup(TRIO, games, 2), [7, 7], 1).gain, [95, 100]);
  assert.deepEqual(scoreCup(newCup(TRIO, games, 2), [0, 0], 0).gain, [100, 0]);
  // Skoki: jeden punkt noty to jeden punkt trójboju
  assert.deepEqual(scoreCup(newCup(TRIO, games, 2), [312.5, 340.1], 1, 100).gain, [72, 100]);
  assert.deepEqual(scoreCup(newCup(TRIO, games, 2), [90, 340], 1, 100).gain, [0, 100]);
});

test('menu: główne tytuły z trójbojem, a starsze gry i turniej za kaflem Arcade', () => {
  const ids = (list) => { const { main, arcade } = menuOf(list); return [main.map((g) => g.id), arcade.map((g) => g.id)]; };
  const list = [...['siatkogluty', 'skoki', 'figle', 'autokros'].map((id) => ({ id })), { id: 'karp', group: 'arcade' }];
  assert.deepEqual(ids(list), [['siatkogluty', 'skoki', 'figle', 'autokros', 'trojboj', 'arcade'], ['karp', 'turniej']]);
  assert.deepEqual(ids(list.slice(1)), [['skoki', 'figle', 'autokros', 'arcade'], ['karp', 'turniej']], 'trójbój znika, gdy brakuje konkurencji');
  assert.deepEqual(ids(list.slice(0, 1)), [['siatkogluty'], []], 'sama jedna gra nie potrzebuje kafla');
});
