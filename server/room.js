import { randomUUID } from 'node:crypto';
import { TICK_MS } from '../shared/constants.js';
import { Match } from '../shared/match.js';

const MAX_BUFFERED_INPUTS = 120;
const SILENCE_TICKS = 20; // po tylu tickach bez wejścia uznajemy, że gracz nic nie wciska
const MAX_CATCHUP = 15;
const CLOGGED_TICKS = 18; // tyle niepotwierdzonych migawek oznacza zator w sieci
const CLOGGED_EVERY = 6; // wtedy wysyłamy co szóstą, żeby kolejka się rozładowała

/**
 * Jeden serwer = jeden pokój = dwa miejsca. Pokój trzyma lobby, propozycję gry i mecz.
 * Serwer jest jedynym źródłem prawdy o stanie meczu.
 */
export class Room {
  constructor({ games, tally, loadSim, now = () => performance.now(), log = () => {}, version = '' }) {
    this.log = log;
    this.version = version;
    this.games = games;
    this.tally = tally;
    this.loadSim = loadSim;
    this.now = now;
    this.clients = new Set();
    this.seats = [null, null]; // { token, name, client | null, ...wejścia }
    this.proposal = null; // { game, by }
    this.session = null; // trwający mecz
    this.timer = null;
  }

  // ---------- połączenia ----------

  connect(send, close) {
    const client = { send, close, token: null, name: '', seat: null };
    this.clients.add(client);
    return client;
  }

  disconnect(client) {
    this.clients.delete(client);
    if (client.seat === null) return;
    const { seat } = client;
    this.seats[seat].client = null;
    if (this.proposal?.by === seat) this.proposal = null;
    if (this.session) this.hold(seat);
    else {
      this.seats[seat] = null;
      // Zwolniło się imię, np. gdy ktoś przeszedł z przeglądarki do ikony na telefonie.
      const other = this.seats[1 - seat];
      if (other?.client) other.name = this.uniqueName(other.client.name, 1 - seat);
    }
    this.fillSeats();
    this.broadcastLobby();
  }

  /** Gracz zniknął w trakcie meczu: miejsce czeka na niego, mecz stoi. */
  hold(seat) {
    this.suspend(seat);
    if (!this.seats.some((x) => x?.client)) this.endSession();
  }

  suspend(seat) {
    const s = this.session;
    s.loaded[seat] = false;
    s.rematch[seat] = false;
    s.match?.pause();
    s.pausedBy = null;
  }

  message(client, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello') return this.hello(client, msg);
    if (client.token === null) return;
    if (msg.t === 'name') return this.rename(client, msg.name);
    if (client.seat === null) return;
    const { seat } = client;
    switch (msg.t) {
      case 'i': return this.input(seat, msg.k, msg.b, msg.a);
      case 'p': return client.send({ t: 'p', x: Number(msg.x) || 0 });
      case 'q': return this.quality(seat, msg);
      case 'propose': return this.propose(seat, msg.game);
      case 'cancel': return this.cancel();
      case 'loaded': return this.loaded(seat, msg.id);
      case 'pause': return this.pause(seat);
      case 'resume': return this.resume();
      case 'rematch': return this.rematch(seat);
      case 'leave': return this.leave(seat);
      default:
    }
  }

  hello(client, { token, name }) {
    if (client.token !== null) return;
    client.token = typeof token === 'string' && token.length >= 8 && token.length <= 64 ? token : randomUUID();
    client.name = cleanName(name);
    // Ta sama przeglądarka w nowej karcie przejmuje miejsce po starej.
    for (const other of this.clients) {
      if (other !== client && other.token === client.token) {
        other.send({ t: 'replaced' });
        this.clients.delete(other);
        if (other.seat !== null) {
          this.seats[other.seat].client = null;
          if (this.session) this.suspend(other.seat);
        }
        other.seat = null;
        other.close();
      }
    }
    const held = this.seats.findIndex((s) => s?.token === client.token);
    if (held >= 0) this.sit(client, held);
    else this.fillSeats();
    client.send({ t: 'welcome', token: client.token, v: this.version });
    this.broadcastLobby();
    if (this.session && client.seat !== null) this.sendStart(client.seat);
  }

  sit(client, seat) {
    client.seat = seat;
    this.seats[seat] = { token: client.token, client, name: this.uniqueName(client.name, seat), ...freshInput() };
  }

  fillSeats() {
    if (this.session) return;
    for (const client of this.clients) {
      if (client.token === null || client.seat !== null) continue;
      const free = this.seats.indexOf(null);
      if (free < 0) return;
      this.sit(client, free);
    }
  }

  uniqueName(name, seat) {
    const base = name || `Gracz ${seat + 1}`;
    const other = this.seats[1 - seat]?.name;
    return other && other.toLocaleLowerCase('pl') === base.toLocaleLowerCase('pl') ? `${base} 2` : base;
  }

  rename(client, name) {
    client.name = cleanName(name);
    if (client.seat !== null) this.seats[client.seat].name = this.uniqueName(client.name, client.seat);
    this.broadcastLobby();
  }

  // ---------- lobby ----------

  propose(seat, game) {
    if (this.session || !this.games.some((g) => g.id === game)) return;
    // Drugi gracz wybrał to samo: obaj chcą, więc gramy.
    if (this.proposal && this.proposal.by !== seat && this.proposal.game === game) return this.start(game);
    if (!this.seats[1 - seat]) return;
    this.proposal = { game, by: seat };
    this.broadcastLobby();
  }

  cancel() {
    this.proposal = null;
    this.broadcastLobby();
  }

  lobbyState() {
    const s = this.session;
    return {
      players: this.seats.map((p) => p && { name: p.name, online: !!p.client, wins: this.tally.get(p.name) }),
      proposal: this.proposal,
      match: s && { game: s.game, pausedBy: s.pausedBy, rematch: s.rematch, loaded: s.loaded },
    };
  }

  broadcastLobby() {
    const state = this.lobbyState();
    for (const c of this.clients) if (c.token !== null) c.send({ t: 'lobby', seat: c.seat, ...state });
  }

  // ---------- mecz ----------

  async start(game) {
    this.proposal = null;
    const session = { id: randomUUID(), game, sim: null, match: null, loaded: [false, false], rematch: [false, false], pausedBy: null, counted: false };
    this.session = session;
    this.broadcastLobby();
    try {
      session.sim = await this.loadSim(game);
    } catch (e) {
      console.error(`Gra ${game} nie wczytała się na serwerze:`, e);
      if (this.session === session) this.endSession('Gra nie wczytała się na serwerze.');
      return;
    }
    if (this.session !== session) return;
    for (const seat of [0, 1]) this.sendStart(seat);
  }

  sendStart(seat) {
    const s = this.session;
    if (!s.sim) return;
    this.seats[seat]?.client?.send({ t: 'start', id: s.id, game: s.game, seat });
  }

  loaded(seat, id) {
    const s = this.session;
    if (!s?.sim || s.id !== id) return;
    s.loaded[seat] = true;
    if (s.loaded[0] && s.loaded[1]) {
      this.resetInputs();
      if (!s.match) s.match = new Match(s.sim, Math.floor(Math.random() * 2 ** 31));
      else s.match.resume();
      this.run();
    }
    this.broadcastLobby();
  }

  resetInputs() {
    for (const p of this.seats) {
      if (!p) continue;
      Object.assign(p, freshInput());
    }
  }

  input(seat, k, b, ack) {
    const m = this.session?.match;
    if (!m || !Number.isInteger(k) || !Number.isInteger(b)) return;
    const p = this.seats[seat];
    if (k <= p.lastK || k > m.tick + MAX_BUFFERED_INPUTS) return;
    const bits = b & 63;
    // Zmianę przycisków przekazujemy drugiemu graczowi od razu, bez czekania na migawkę.
    if (bits !== p.last) this.seats[1 - seat]?.client?.send({ t: 'o', k, b: bits });
    p.lastK = k;
    p.last = bits;
    p.margin = Math.min(p.margin, k - m.tick);
    if (Number.isInteger(ack)) p.ack = Math.max(p.ack, Math.min(ack, m.tick));
    if (k > m.tick) p.inputs.set(k, p.last);
  }

  /** Pomiary z przeglądarki, do podsumowania w terminalu po meczu. */
  quality(seat, { rtt, worst, fps }) {
    if (![rtt, worst, fps].every(Number.isFinite)) return;
    const q = (this.seats[seat].quality ??= { rtt: [], peaks: [], fps: [] });
    q.rtt.push(rtt);
    q.fps.push(fps);
    q.peaks.push(worst); // najgorszy pomiar z każdych pięciu sekund
    if (q.rtt.length > 500) for (const list of [q.rtt, q.peaks, q.fps]) list.shift();
  }

  report() {
    const mid = (a) => Math.round([...a].sort((x, y) => x - y)[a.length >> 1]);
    for (const p of this.seats) {
      if (!p?.quality?.rtt.length) continue;
      const { rtt, peaks, fps } = p.quality;
      const bad = peaks.filter((x) => x > 150).length;
      this.log(`  ${p.name}: opóźnienie ${mid(rtt)} ms, zwykłe skoki do ${mid(peaks)} ms, najgorszy ${Math.round(Math.max(...peaks))} ms, zacięcia ponad 150 ms: ${bad} na ${peaks.length} odcinków po 5 s, ${mid(fps)} kl./s`);
      p.quality = null;
    }
  }

  takeInput(p, tick) {
    if (!p) return 0;
    const exact = p.inputs.get(tick);
    p.inputs.delete(tick);
    if (exact !== undefined) {
      p.used = exact;
      return exact;
    }
    if (tick - p.lastK > SILENCE_TICKS) return 0;
    // Spóźnione wejście: trzymamy ostatni znany stan przycisków.
    return p.lastK < tick ? p.last : p.used;
  }

  run() {
    if (this.timer) return;
    let next = this.now() + TICK_MS;
    const loop = () => {
      const s = this.session;
      if (!s?.match) { this.timer = null; return; }
      const now = this.now();
      if (now - next > MAX_CATCHUP * TICK_MS) next = now; // np. laptop wybudzony z uśpienia
      const events = [];
      let ticks = 0;
      while (next <= now) {
        this.tick(events);
        next += TICK_MS;
        ticks++;
      }
      if (ticks) this.sendSnapshot(events);
      this.timer = setTimeout(loop, Math.max(1, next - this.now()));
    };
    this.timer = setTimeout(loop, TICK_MS);
  }

  tick(out) {
    const { match } = this.session;
    const tick = match.tick + 1;
    const events = match.step([this.takeInput(this.seats[0], tick), this.takeInput(this.seats[1], tick)]);
    for (const e of events) out.push([tick, e]);
    if (match.status === 'over' && !this.session.counted) {
      this.session.counted = true;
      this.tally.add(this.seats[match.state.winner].name);
      this.report();
      this.broadcastLobby();
    }
  }

  sendSnapshot(events) {
    const snap = this.session.match.snapshot();
    const inputs = this.seats.map((p) => p?.last ?? 0);
    for (const p of this.seats) {
      if (!p?.client) continue;
      p.events.push(...events);
      const clogged = p.ack >= 0 && snap.k - p.ack > CLOGGED_TICKS;
      if (clogged && snap.k - p.sent < CLOGGED_EVERY) continue;
      p.sent = snap.k;
      p.client.send({ t: 's', ...snap, i: inputs, e: p.events, m: Number.isFinite(p.margin) ? p.margin : null });
      p.events = [];
      p.margin = Infinity; // następna migawka niesie najgorszy zapas od tej chwili
    }
  }

  pause(seat) {
    const s = this.session;
    if (!s?.match || (s.match.status !== 'playing' && s.match.status !== 'countdown')) return;
    s.match.pause();
    s.pausedBy = seat;
    this.broadcastLobby();
  }

  resume() {
    const s = this.session;
    if (!s?.match || !s.loaded[0] || !s.loaded[1]) return;
    s.pausedBy = null;
    s.match.resume();
    this.broadcastLobby();
  }

  rematch(seat) {
    const s = this.session;
    if (s?.match?.status !== 'over') return;
    s.rematch[seat] = true;
    if (s.rematch[0] && s.rematch[1]) return this.start(s.game);
    this.broadcastLobby();
  }

  leave(seat) {
    if (this.session) this.endSession(`${this.seats[seat].name} wraca do menu.`, seat);
  }

  endSession(reason = null, by = null) {
    this.report();
    this.session = null;
    clearTimeout(this.timer);
    this.timer = null;
    this.seats.forEach((p, i) => {
      if (p?.client) p.client.send({ t: 'stop', reason: i === by ? null : reason });
      else this.seats[i] = null;
    });
    this.fillSeats();
    this.broadcastLobby();
  }
}

const freshInput = () => ({ inputs: new Map(), last: 0, used: 0, lastK: -1, margin: Infinity, ack: -1, sent: -99, events: [] });

export function cleanName(name) {
  return typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14) : '';
}
