// Turniej: kilka różnych gier pod rząd z jedną punktacją. Wspólne dla serwera i przeglądarki.
import { playersOf } from './constants.js';

/** Dla menu turniej wygląda jak zwykła gra. */
export const CUP = {
  id: 'turniej', title: 'Turniej', accent: '#a86400', players: { min: 2, max: 4 },
  description: 'Różne gry jedna po drugiej, punkty za miejsca i jeden puchar. Ostatnia gra liczy się podwójnie, więc do końca wszystko może się zmienić.',
};

const SHORT = 3;
/** Punkty za miejsca zależnie od liczby uczestników. */
const POINTS = { 2: [2, 0], 3: [3, 1, 0], 4: [4, 2, 1, 0] };

/** Gry, w które może zagrać tyle osób naraz. */
export const cupGames = (games, players) => games.filter((g) => playersOf(g).max >= players && playersOf(g).min <= players);

/** at: która gra trwa, gain: punkty z ostatnio skończonej gry (null, dopóki trwa). */
export function newCup(games, players, short, random = Math.random) {
  const list = cupGames(games, players).map((g) => g.id);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return { games: short ? list.slice(0, SHORT) : list, at: 0, short: !!short, points: Array(players).fill(0), gain: null };
}

/** Miejsca od zera. Przy równym wyniku gracze dzielą lepsze miejsce, a zwycięzca jest zawsze sam na górze. */
export const placesOf = (score, winner) => score.map((x, i) => (i === winner ? 0 : 1 + score.filter((y, j) => j !== winner && j !== i && y > x).length));

export const isFinal = (cup) => cup.at === cup.games.length - 1;
export const cupOver = (cup) => isFinal(cup) && cup.gain !== null;

/** Dopisuje wynik skończonej gry. */
export function scoreCup(cup, score, winner) {
  const prizes = POINTS[score.length];
  const gain = placesOf(score, winner).map((p) => prizes[p] * (isFinal(cup) ? 2 : 1));
  return { ...cup, gain, points: cup.points.map((p, i) => p + gain[i]) };
}

/** Numery graczy od pierwszego miejsca. O remisie decyduje ostatnia gra. */
export const standings = (cup) => cup.points.map((_, i) => i).sort((a, b) => cup.points[b] - cup.points[a] || (cup.gain?.[b] ?? 0) - (cup.gain?.[a] ?? 0) || a - b);

/** Turniej przed następną grą, a po finale nowy, w tym samym składzie. */
export const nextCup = (cup, games) => (cupOver(cup) ? newCup(games, cup.points.length, cup.short) : { ...cup, at: cup.at + 1, gain: null });
