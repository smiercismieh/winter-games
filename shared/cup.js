// Turniej i trójbój: kilka różnych gier pod rząd z jedną punktacją. Wspólne dla serwera i przeglądarki.
import { playersOf } from './constants.js';

/** Dla menu turniej wygląda jak zwykła gra. */
export const CUP = {
  id: 'turniej', title: 'Turniej', accent: '#a86400', players: { min: 2, max: 4 },
  description: 'Różne gry jedna po drugiej, punkty za miejsca i jeden puchar. Ostatnia gra liczy się podwójnie, więc do końca wszystko może się zmienić.',
};

/** Trzy stałe konkurencje dla dwóch osób. */
export const TRIO = {
  id: 'trojboj', title: 'Trójbój', accent: '#9c3f7a', players: { min: 2, max: 2 }, games: ['siatkogluty', 'skoki', 'figle'],
  description: 'Siatkówka, skoki narciarskie i elfie figle, jedno po drugim. Liczy się każdy punkt: im bliżej zwycięzcy skończysz konkurencję, tym mniej do niego tracisz.',
};

const CUPS = [TRIO, CUP];
export const cupById = (id) => CUPS.find((c) => c.id === id);

/** Kafel, za którym stoją gry z polem "group": "arcade" i turniej. */
export const ARCADE = {
  id: 'arcade', title: 'Arcade', accent: '#3d5bb8',
  description: 'Automaty z salonu: szybkie gierki na chwilę i turniej, który łączy wszystkie w jeden wieczór.',
};

/** Menu w dwóch rzędach: główne tytuły z trójbojem i kaflem Arcade, a za nim cała reszta. */
export function menuOf(games) {
  const side = games.filter((g) => g.group === ARCADE.id);
  const main = games.filter((g) => g.group !== ARCADE.id);
  if (TRIO.games.every((id) => games.some((g) => g.id === id))) main.push(TRIO);
  const arcade = games.length > 1 ? [...side, CUP] : side;
  return arcade.length ? { main: [...main, ARCADE], arcade } : { main, arcade };
}

const SHORT = 3;
/** Punkty za miejsca zależnie od liczby uczestników. */
const POINTS = { 2: [2, 0], 3: [3, 1, 0], 4: [4, 2, 1, 0] };

/** Gry, w które może zagrać tyle osób naraz. */
export const cupGames = (games, players) => games.filter((g) => playersOf(g).max >= players && playersOf(g).min <= players);

/** kind: turniej albo trojboj, at: która gra trwa, gain: punkty z ostatnio skończonej gry (null, dopóki trwa). */
export function newCup(kind, games, players, short, random = Math.random) {
  if (kind === TRIO) return { kind: TRIO.id, games: [...TRIO.games], at: 0, short: false, points: Array(players).fill(0), gain: null };
  const list = cupGames(games, players).map((g) => g.id);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return { kind: CUP.id, games: short ? list.slice(0, SHORT) : list, at: 0, short: !!short, points: Array(players).fill(0), gain: null };
}

/** Miejsca od zera. Przy równym wyniku gracze dzielą lepsze miejsce, a zwycięzca jest zawsze sam na górze. */
export const placesOf = (score, winner) => score.map((x, i) => (i === winner ? 0 : 1 + score.filter((y, j) => j !== winner && j !== i && y > x).length));

export const isFinal = (cup) => cup.at === cup.games.length - 1;
export const cupOver = (cup) => isFinal(cup) && cup.gain !== null;

/**
 * Trójbój: zwycięzca dostaje 100 punktów, a przegrany tyle, jaki procent jego wyniku uzbierał.
 * Gdy wyniki z natury są blisko siebie (noty w skokach), gra podaje span: różnicę, przy której przegrany nie dostaje nic.
 */
const shareOf = (score, winner, span) => score.map((x, i) => {
  if (i === winner) return 100;
  const part = span ? 1 - (score[winner] - x) / span : x / Math.max(1, score[winner]);
  return Math.max(0, Math.min(95, Math.round(100 * part)));
});

/** Dopisuje wynik skończonej gry. span: pole z jej game.json. */
export function scoreCup(cup, score, winner, span = 0) {
  const prizes = POINTS[score.length];
  const gain = cup.kind === TRIO.id ? shareOf(score, winner, span) : placesOf(score, winner).map((p) => prizes[p] * (isFinal(cup) ? 2 : 1));
  return { ...cup, gain, points: cup.points.map((p, i) => p + gain[i]) };
}

/** Numery graczy od pierwszego miejsca. O remisie decyduje ostatnia gra. */
export const standings = (cup) => cup.points.map((_, i) => i).sort((a, b) => cup.points[b] - cup.points[a] || (cup.gain?.[b] ?? 0) - (cup.gain?.[a] ?? 0) || a - b);

/** Turniej przed następną grą, a po finale nowy, w tym samym składzie. */
export const nextCup = (cup, games) => (cupOver(cup) ? newCup(cupById(cup.kind), games, cup.points.length, cup.short) : { ...cup, at: cup.at + 1, gain: null });
