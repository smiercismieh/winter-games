// Wspólne dla serwera, przeglądarki i symulacji gier.
export const TICK_RATE = 60;
export const TICK_MS = 1000 / TICK_RATE;

/** Bity wejścia. Każdy gracz w każdym ticku to jedna liczba. */
export const BTN = Object.freeze({ left: 1, right: 2, up: 4, down: 8, a: 16, b: 32 });

export const COUNTDOWN_TICKS = 3 * TICK_RATE;

/** Najwięcej osób w pokoju i w jednym meczu. */
export const MAX_SEATS = 4;

/** Kolory graczy, te same co --p1…--p4 w app.css. */
export const PLAYER_COLORS = ['#ee4a63', '#17b3a3', '#f2a516', '#8465e0'];

export const BOT_NAMES = ['Bałwan', 'Renifer', 'Piernik', 'Elf'];

/** Ile osób mieści gra. Bez wpisu w game.json: dokładnie dwie. */
export const playersOf = (game) => ({ min: 2, max: 2, ...game.players });
