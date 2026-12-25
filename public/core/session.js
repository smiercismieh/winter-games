import { TICK_MS } from '../../shared/constants.js';
import { Match } from '../../shared/match.js';

const SNAP = 120; // skok większy niż tyle jednostek na tick to teleport, nie ruch
const DEDUPE_TICKS = 12;
const REDUNDANCY = 12; // tyle ostatnich ticków wejścia niesie każdy pakiet

/** Wspólna część: krok symulacji, interpolacja między tickami, wygładzanie poprawek. */
class Session {
  constructor(sim, seed, onEvent, players, setup) {
    this.sim = sim;
    this.onEvent = onEvent;
    this.match = new Match(sim, seed, players, setup);
    this.acc = 0;
    this.prev = this.positions();
    this.offset = this.prev.map(() => ({ x: 0, y: 0 }));
  }

  positions() {
    return this.sim.tracked(this.match.state).map(({ x, y }) => ({ x, y }));
  }

  stepMatch(inputs) {
    this.prev = this.positions();
    return this.match.step(inputs);
  }

  /** Woła fn(state) z pozycjami wygładzonymi na potrzeby rysowania. */
  view(fn) {
    const { state } = this.match;
    const items = this.sim.tracked(state);
    const real = items.map(({ x, y }) => ({ x, y }));
    const a = Math.min(1, this.acc);
    items.forEach((it, i) => {
      const p = this.prev[i];
      const jump = !p || Math.hypot(it.x - p.x, it.y - p.y) > SNAP;
      if (!jump) {
        it.x = p.x + (it.x - p.x) * a;
        it.y = p.y + (it.y - p.y) * a;
      }
      it.x += this.offset[i]?.x ?? 0;
      it.y += this.offset[i]?.y ?? 0;
    });
    fn(state);
    items.forEach((it, i) => { it.x = real[i].x; it.y = real[i].y; });
  }
}

/** Gra na jednym urządzeniu: ludzie przy jednej klawiaturze, boty albo pokaz w menu. */
export class LocalSession extends Session {
  /** drivers: dla każdego gracza funkcja (state) => bity */
  constructor({ sim, seed, onEvent, drivers, setup }) {
    super(sim, seed, onEvent, drivers.length, setup);
    this.drivers = drivers;
  }

  advance(dt) {
    this.acc += dt / TICK_MS;
    let n = 0;
    while (this.acc >= 1) {
      this.acc--;
      if (++n > 8) { this.acc = 0; break; }
      const inputs = this.drivers.map((d) => d(this.match.state));
      for (const e of this.stepMatch(inputs)) this.onEvent(e);
    }
  }

  get info() {
    const { status, count, state } = this.match;
    return { status, count, score: state.score, winner: state.winner };
  }

  pause() { this.match.pause(); }
  resume() { this.match.resume(); }
}

/**
 * Gra po LAN. Serwer liczy prawdę, a przeglądarka wyprzedza go o kilka ticków, więc własny ruch
 * widać od razu. Po każdej migawce cofamy się do stanu serwera i odtwarzamy brakujące ticki.
 * Kanał może gubić pakiety i mieszać ich kolejność, dlatego każda wiadomość jest samowystarczalna.
 */
export class NetSession extends Session {
  constructor({ sim, slot, players, n, send, onEvent, setup }) {
    super(sim, 1, onEvent, players, setup);
    this.slot = slot;
    this.n = n; // numer meczu, odsiewa spóźnione pakiety z poprzedniego
    this.send = send;
    this.synced = false;
    this.latest = null;
    this.incoming = [];
    this.history = new Map(); // tick -> własne bity
    this.moves = Array.from({ length: players }, () => [{ k: -1, b: 0 }]); // zmiany przycisków każdego gracza
    this.need = 1.5; // ile ticków wyprzedzenia zjada sieć
    this.lead = 3;
    this.lastSnap = -1;
    this.lastAt = 0;
    this.gap = 0; // najdłuższa przerwa w odbiorze od ostatniego pomiaru
    this.fired = [];
    this.confirmed = { status: 'countdown', count: this.match.count, score: Array(players).fill(0), winner: null };
    this.stats = { corrections: 0, maxFix: 0, lead: 0 };
  }

  receive(msg, now = performance.now()) {
    if (msg.n !== this.n || msg.k <= this.lastSnap) return;
    if (this.lastAt) this.gap = Math.max(this.gap, now - this.lastAt);
    this.lastAt = now;
    for (const [tick, e] of msg.e) if (tick > this.lastSnap) this.incoming.push([tick, e]);
    if (this.incoming.length > 200) this.incoming.splice(0, this.incoming.length - 200);
    this.latest = msg;
    this.confirmed = { status: msg.st, count: msg.c, score: [...msg.s.score], winner: msg.s.winner };
    if (msg.m !== null && this.synced) {
      const used = this.match.tick - msg.k - msg.m;
      // Szybko w górę, wolno w dół: zapas pokrywa typowe wahania, ale nie goni pojedynczych skoków.
      this.need += (Math.max(0, Math.min(14, used)) - this.need) * (used > this.need ? 0.08 : 0.02);
    }
    this.lastSnap = msg.k;
    msg.i.forEach((change, p) => this.opponent(p, change));
  }

  /** Gracz p zmienił przyciski w ticku k. Bywa, że ten tick jest jeszcze przed nami. */
  opponent(p, [k, b]) {
    const list = this.moves[p];
    if (!list || p === this.slot || k <= list.at(-1).k) return;
    list.push({ k, b });
    if (list.length > 40) list.shift();
  }

  inputsAt(tick, own) {
    return this.moves.map((list, p) => (p === this.slot ? own : (list.findLast((m) => m.k <= tick) ?? list[0]).b));
  }

  advance(dt, readInput) {
    this.reconcile();
    if (!this.synced) return;
    const fade = Math.exp(-dt / 70);
    for (const o of this.offset) { o.x *= fade; o.y *= fade; }

    // Delikatnie przyspieszamy lub zwalniamy zegar, żeby wejścia docierały tuż przed czasem.
    const error = this.need + 1.5 - this.lead;
    const limit = Math.abs(error) > 2.5 ? 0.12 : 0.05;
    const rate = 1 + Math.max(-limit, Math.min(limit, error * 0.03));
    this.acc += (dt / TICK_MS) * rate;
    let n = 0;
    while (this.acc >= 1) {
      this.acc--;
      if (++n > 8) { this.acc = 0; break; }
      const tick = this.match.tick + 1;
      const bits = readInput();
      this.history.set(tick, bits);
      this.history.delete(tick - 240);
      this.predict(tick, bits);
    }
    if (n) this.sendInputs();
  }

  sendInputs() {
    const k = this.match.tick;
    const b = [];
    for (let t = k - REDUNDANCY + 1; t <= k; t++) if (this.history.has(t)) b.push(this.history.get(t));
    this.send({ t: 'i', n: this.n, k, b, a: this.lastSnap });
  }

  predict(tick, bits) {
    const events = this.stepMatch(this.inputsAt(tick, bits));
    for (const e of events) if (!e.sure) this.fire(e, tick);
  }

  reconcile() {
    const msg = this.latest;
    if (!msg) return;
    this.latest = null;
    for (const [tick, e] of this.incoming) this.fire(e, tick);
    this.incoming.length = 0;

    let target = this.match.tick;
    const before = this.positions();
    const lost = !this.synced || target < msg.k || target > msg.k + 40;
    if (lost) {
      target = msg.k + Math.ceil(this.need) + 2;
      this.lead = target - msg.k;
      this.synced = true;
      this.history.clear();
    } else {
      this.lead += (target - msg.k - this.lead) * 0.1;
    }
    this.match.restore({ k: msg.k, st: msg.st, c: msg.c, s: msg.s });
    this.prev = this.positions();
    while (this.match.tick < target) {
      const tick = this.match.tick + 1;
      this.predict(tick, this.history.get(tick) ?? 0);
    }
    this.stats.lead = this.lead;

    const after = this.positions();
    after.forEach((p, i) => {
      const o = this.offset[i] ??= { x: 0, y: 0 };
      const dx = (before[i]?.x ?? p.x) - p.x;
      const dy = (before[i]?.y ?? p.y) - p.y;
      const size = Math.hypot(dx, dy);
      if (size > 0.5 && !lost) { this.stats.corrections++; this.stats.maxFix = Math.max(this.stats.maxFix, size); }
      if (lost || size > SNAP) { o.x = 0; o.y = 0; } else { o.x += dx; o.y += dy; }
    });
  }

  /** To samo zdarzenie widzimy kilka razy (predykcja, odtworzenie, serwer). Grać ma raz. */
  fire(e, tick) {
    const key = `${e.type}:${e.k ?? ''}`;
    if (this.fired.some((f) => f.key === key && Math.abs(f.tick - tick) <= DEDUPE_TICKS)) return;
    this.fired.push({ key, tick });
    if (this.fired.length > 80) this.fired.shift();
    this.onEvent(e);
  }

  get info() { return this.confirmed; }
}
