import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { exportProgress, importProgress } from '../public/core/progress.js';
import { ROOT } from '../server/app.js';
import { discoverGames } from '../server/games.js';
import { SOLO_FILE, buildSolo } from '../tools/solo.js';

test('solo: plik w repo jest złożony z aktualnego kodu', () => {
  assert.ok(readFileSync(SOLO_FILE, 'utf8').replaceAll('\r\n', '\n') === buildSolo(), 'uruchom npm run solo i dołącz „Graj solo.html” do zmian');
});

test('solo: wszystko jest w środku, nic nie wskazuje na serwer ani na inny plik', () => {
  const html = buildSolo();
  const names = new Set([...html.matchAll(/data-module="([^"]+)"/g)].map((m) => `app${m[1]}`));
  const wanted = [...html.matchAll(/^(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.ok(wanted.length > 60, String(wanted.length));
  for (const name of wanted) assert.ok(names.has(name), name);
  for (const { id } of discoverGames(ROOT)) for (const part of ['sim', 'client', 'bot']) assert.ok(names.has(`app/games/${id}/${part}.js`), `${id}/${part}`);
  const head = html.slice(0, html.indexOf('id="solo-data"')).replace(/base64,[A-Za-z0-9+/=]+/g, 'base64,');
  assert.doesNotMatch(head, /(href|src)="\/|url\(\//);
});

const games = [
  { id: 'a', rivals: [{ id: 'x' }, { id: 'y' }, { id: 'z' }] },
  { id: 'b', field: 20, stages: [{ id: 'p' }, { id: 'r' }], garage: [{ price: 0 }, { price: 600 }, { price: 900 }], paces: ['1', '2', '3'], records: 'm' },
];
const memory = (data) => (key) => (key in data ? JSON.stringify(data[key]) : null);
const file = (data) => exportProgress(games, memory(data));
const load = (mine, theirs) => {
  const changes = importProgress(games, memory(mine), file(theirs));
  return Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, JSON.parse(v)]));
};

test('postępy: na pustym miejscu wczytuje się wszystko, a drugi raz ten sam plik nic nie zmienia', () => {
  const full = { 'rivals.a': { x: [11, 3], y: [12, 10] }, 'career.b': { cash: 50, cars: [0, 1], car: 1, pace: 2, places: [1, 4] }, 'b.records': { p: { d: 91.5 } } };
  assert.deepEqual(load({}, full), full);
  assert.deepEqual(load(full, full), {});
  assert.deepEqual(load(full, {}), {});
});

test('postępy: z dwóch zapisów zostaje lepszy wynik, a pieniądze się nie sumują', () => {
  const mine = { 'rivals.a': { x: [11, 3], y: [11, 9] }, 'career.b': { cash: 700, cars: [0], car: 0, pace: 0, places: [2, 0] }, 'b.records': { p: { d: 90 }, r: { d: 120 } } };
  const theirs = { 'rivals.a': { x: [11, 8], y: [11, 1], z: [13, 11] }, 'career.b': { cash: 200, cars: [0, 2], car: 2, pace: 2, places: [5, 3] }, 'b.records': { p: { d: 95 }, r: { d: 100 } } };
  const next = load(mine, theirs);
  assert.deepEqual(next, {
    'rivals.a': { x: [11, 3], y: [11, 1], z: [13, 11] },
    'career.b': { cash: 200, cars: [0, 2], car: 2, pace: 0, places: [2, 3] },
    'b.records': { p: { d: 95 }, r: { d: 120 } },
  });
  assert.deepEqual(load({ ...mine, ...next }, theirs), {});
});

test('postępy: obcy, zepsuty i podrobiony plik nie psuje zapisów', () => {
  const read = memory({ 'rivals.a': { x: [11, 3] } });
  for (const text of ['', '{', 'null', '[]', '7', '{"app":"inna","data":{}}', '{"app":"gorlicjada"}', '{"app":"gorlicjada","data":[]}']) assert.equal(importProgress(games, read, text), null, text);
  const data = { 'rivals.a': { x: [3, 11], y: 'wygrana', obcy: [11, 0], __proto__: null }, 'career.b': [1], 'b.records': { p: { d: '99' }, r: { d: -4 } }, token: 'x' };
  assert.deepEqual(importProgress(games, read, JSON.stringify({ app: 'gorlicjada', v: 1, data })), {});
  assert.deepEqual(importProgress(games, read, JSON.stringify({ app: 'gorlicjada', v: 1, data: { 'rivals.a': 5, 'b.records': null } })), {});
});
