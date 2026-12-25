// Kariera w grze z trasami (pole stages w game.json). Same liczby, bez ekranu:
// miejsce na podium otwiera następną trasę, a gdy gra ma garaż (garage), nagrody idą na lepsze auta.

/** Tyle miejsc otwiera następną trasę. */
export const PODIUM = 3;
/** Domyślne tempo rywali: środkowe z trzech (pole paces w game.json). */
const USUAL = 1;
/** Premia za tajną skrytkę. */
export const SECRET = 300;
const PRIZES = [1000, 700, 500, 380, 310, 260, 220, 190, 160, 130];
const CONSOLATION = 80;

/** Nagroda za miejsce. Każda następna trasa płaci lepiej. */
export const prizeFor = (place, stage) => Math.round(((PRIZES[place - 1] ?? CONSOLATION) * (1 + stage * 0.25)) / 10) * 10;

/** Zapis kariery z przeglądarki. Wszystko, co nie pasuje do gry, wraca do wartości początkowych. */
export function readCareer(raw, game) {
  let saved = {};
  try { saved = JSON.parse(raw) ?? {}; } catch { /* uszkodzony zapis */ }
  const whole = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
  const cars = [0, ...(Array.isArray(saved.cars) ? saved.cars : []).filter((x) => whole(x, (game.garage?.length ?? 1) - 1))];
  return {
    cash: whole(saved.cash, 1e7) ? saved.cash : 0,
    cars: [...new Set(cars)],
    car: cars.includes(saved.car) ? saved.car : 0,
    pace: whole(saved.pace, (game.paces?.length ?? 1) - 1) ? saved.pace : game.paces ? USUAL : 0, // tempo rywali
    places: game.stages.map((_, i) => (whole(saved.places?.[i], 99) ? saved.places[i] : 0)), // najlepsze miejsce, 0: jeszcze bez startu
  };
}

const passed = (career, i) => career.places[i] > 0 && career.places[i] <= PODIUM;
/** Ostatnia otwarta trasa. */
export function openStage(career) {
  const i = career.places.findIndex((_, j) => !passed(career, j));
  return i < 0 ? career.places.length - 1 : i;
}
/** Podium na ostatniej trasie daje puchar. */
export const isMaster = (career) => passed(career, career.places.length - 1);

/** Dopisuje wynik wyścigu. opened: numer właśnie otwartej trasy, crowned: puchar zdobyty przed chwilą. */
export function finishRace(career, stage, place, secret = false) {
  const before = openStage(career);
  const places = career.places.map((p, i) => (i === stage && (!p || place < p) ? place : p));
  const prize = prizeFor(place, stage) + (secret ? SECRET : 0);
  const next = { ...career, places, cash: career.cash + prize };
  return { career: next, place, prize, secret, opened: openStage(next) > before ? openStage(next) : null, crowned: !isMaster(career) && isMaster(next) };
}

/** Wybiera auto z garażu, a jeśli go tam nie ma, kupuje. Null, gdy brakuje pieniędzy. */
export function takeCar(career, game, i) {
  if (career.cars.includes(i)) return { ...career, car: i };
  const { price } = game.garage[i];
  return price > career.cash ? null : { ...career, car: i, cars: [...career.cars, i], cash: career.cash - price };
}
