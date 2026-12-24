// Wspólne dla serwera, przeglądarki i symulacji gier.
export const TICK_RATE = 60;
export const TICK_MS = 1000 / TICK_RATE;

/** Bity wejścia. Każdy gracz w każdym ticku to jedna liczba. */
export const BTN = Object.freeze({ left: 1, right: 2, up: 4, down: 8, a: 16, b: 32 });

export const COUNTDOWN_TICKS = 3 * TICK_RATE;
