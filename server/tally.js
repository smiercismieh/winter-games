import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const key = (name) => name.trim().toLocaleLowerCase('pl');

/** Wynik świąt według imienia, zapisywany na dysku. what: 'wins' (mecze) albo 'cups' (turnieje). */
export class Tally {
  constructor(file) {
    this.file = file;
    this.wins = Object.create(null);
    this.cups = Object.create(null);
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      for (const what of ['wins', 'cups']) for (const [k, v] of Object.entries(saved[what] ?? {})) if (Number.isInteger(v)) this[what][k] = v;
    } catch { /* pierwszy start albo uszkodzony plik: liczymy od zera */ }
  }

  get(name, what = 'wins') {
    return this[what][key(name)] ?? 0;
  }

  add(name, what = 'wins') {
    this[what][key(name)] = this.get(name, what) + 1;
    if (!this.file) return;
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(this.file, JSON.stringify({ wins: this.wins, cups: this.cups }, null, 2));
    } catch (e) {
      console.warn('Nie udało się zapisać wyniku świąt:', e.message);
    }
  }
}
