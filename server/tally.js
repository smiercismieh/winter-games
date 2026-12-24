import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const key = (name) => name.trim().toLocaleLowerCase('pl');

/** Wynik świąt: wygrane mecze według imienia, zapisywane na dysku. */
export class Tally {
  constructor(file) {
    this.file = file;
    this.wins = Object.create(null);
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      for (const [k, v] of Object.entries(saved.wins ?? {})) if (Number.isInteger(v)) this.wins[k] = v;
    } catch { /* pierwszy start albo uszkodzony plik: liczymy od zera */ }
  }

  get(name) {
    return this.wins[key(name)] ?? 0;
  }

  add(name) {
    this.wins[key(name)] = this.get(name) + 1;
    if (!this.file) return;
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(this.file, JSON.stringify({ wins: this.wins }, null, 2));
    } catch (e) {
      console.warn('Nie udało się zapisać wyniku świąt:', e.message);
    }
  }
}
