// Postępy gracza (pokonani rywale, kariera, rekordy) jako jeden zapis do przeniesienia, np. z gry pod adresem localhost do pliku solo.
// Przeglądarka trzyma je osobno dla każdego adresu. Wczytanie niczego nie psuje: z dwóch zapisów zostaje zawsze lepszy wynik.
import { readCareer } from './career.js';

const APP = 'gorlicjada';

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isScore = (x) => Array.isArray(x) && x.length === 2 && x.every((n) => Number.isInteger(n) && n >= 0 && n < 100) && x[0] > x[1];

function mergeRivals(game, a, b) {
  const out = {};
  for (const { id } of game.rivals) {
    const best = [a?.[id], b?.[id]].filter(isScore).sort((x, y) => (y[0] - y[1]) - (x[0] - x[1]))[0];
    if (best) out[id] = best;
  }
  return out;
}

function mergeRecords(game, a, b) {
  const out = {};
  for (const { id } of game.stages) {
    const best = Math.max(...[a?.[id]?.d, b?.[id]?.d].filter((d) => Number.isFinite(d) && d > 0 && d < 1e6));
    if (Number.isFinite(best)) out[id] = { d: best };
  }
  return out;
}

/** Miejsca są najlepsze z obu karier, a garaż i pieniądze pochodzą z bogatszej. Suma obu mnożyłaby pieniądze przy każdym wczytaniu. */
function mergeCareer(game, a, b) {
  if (!isObject(a) && !isObject(b)) return {};
  const [mine, other] = [a, b].map((x) => readCareer(JSON.stringify(isObject(x) ? x : {}), game));
  const worth = (c) => c.cash + c.cars.reduce((sum, i) => sum + (game.garage?.[i].price ?? 0), 0);
  const rich = worth(other) > worth(mine) ? other : mine;
  return {
    ...rich, pace: isObject(a) ? mine.pace : other.pace,
    places: mine.places.map((p, i) => Math.min(p || Infinity, other.places[i] || Infinity)).map((p) => (Number.isFinite(p) ? p : 0)),
  };
}

/** Wszystko, co warto przenieść: klucz w pamięci przeglądarki i sposób łączenia dwóch zapisów. */
const partsOf = (games) => games.flatMap((game) => [
  game.rivals && [`rivals.${game.id}`, (a, b) => mergeRivals(game, a, b)],
  game.stages && game.field && [`career.${game.id}`, (a, b) => mergeCareer(game, a, b)],
  game.stages && game.records && [`${game.id}.records`, (a, b) => mergeRecords(game, a, b)],
].filter(Boolean));

/** Treść pliku z postępami. read(klucz) oddaje surowy zapis albo null. */
export function exportProgress(games, read) {
  const data = {};
  for (const [key, merge] of partsOf(games)) {
    const clean = merge(parse(read(key)), null);
    if (Object.keys(clean).length) data[key] = clean;
  }
  return JSON.stringify({ app: APP, v: 1, data }, null, 1);
}

/** Łączy plik z tym, co już jest. Zwraca zapisy do zmiany { klucz: tekst } (puste, gdy plik nic nie wnosi) albo null, gdy to nie ten plik. */
export function importProgress(games, read, text) {
  const file = parse(text);
  if (!isObject(file) || file.app !== APP || !isObject(file.data)) return null;
  const changes = {};
  for (const [key, merge] of partsOf(games)) {
    const mine = parse(read(key));
    const next = JSON.stringify(merge(mine, file.data[key]));
    if (next !== '{}' && next !== JSON.stringify(merge(mine, null))) changes[key] = next;
  }
  return changes;
}
