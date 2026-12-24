import { COUNTDOWN_TICKS } from './constants.js';

/**
 * Mecz: cienka otoczka na symulację gry. Ten sam kod działa na serwerze (gra po LAN),
 * w przeglądarce (predykcja) i w trybach lokalnych.
 *
 * `tick` rośnie zawsze, także w pauzie, bo służy klientom do synchronizacji zegara.
 */
export class Match {
  constructor(sim, seed = 1, players = 2) {
    this.sim = sim;
    this.tick = 0;
    this.status = 'countdown'; // countdown | playing | paused | over
    this.count = COUNTDOWN_TICKS;
    this.state = sim.create(seed, players);
  }

  /** Jeden krok 1/60 s. Zwraca zdarzenia z symulacji. */
  step(inputs) {
    this.tick++;
    if (this.status === 'paused') return [];
    if (this.status === 'countdown') {
      if (--this.count <= 0) this.status = 'playing';
      return [];
    }
    const events = this.sim.step(this.state, inputs);
    if (this.status === 'playing' && this.state.winner !== null) this.status = 'over';
    return events;
  }

  pause() {
    if (this.status === 'playing' || this.status === 'countdown') this.status = 'paused';
  }

  resume() {
    if (this.status !== 'paused') return;
    this.status = 'countdown';
    this.count = COUNTDOWN_TICKS;
  }

  snapshot() {
    return { k: this.tick, st: this.status, c: this.count, s: this.state };
  }

  restore(snap) {
    this.tick = snap.k;
    this.status = snap.st;
    this.count = snap.c;
    this.state = snap.s;
  }
}
