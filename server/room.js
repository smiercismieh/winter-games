import { randomUUID } from 'node:crypto';
import { BOT_NAMES, MAX_SEATS, TICK_MS, playersOf, stageFor } from '../shared/constants.js';
import { CUP, cupById, cupOver, newCup, nextCup, scoreCup, standings } from '../shared/cup.js';
import { Match } from '../shared/match.js';

const MAX_AHEAD = 120; // tyle ticków w przód przyjmujemy wejścia
const SILENCE_TICKS = 20; // po tylu tickach bez wejścia uznajemy, że gracz nic nie wciska
const MAX_CATCHUP = 15;
const CLOGGED_TICKS = 18; // tyle niepotwierdzonych migawek oznacza zator w sieci
const CLOGGED_EVERY = 6; // wtedy wysyłamy co szóstą, żeby kolejka się rozładowała
const MAX_EVENT_LOG = 300;

/** Stan łącza jednego gracza w meczu. */
const freshLink = () => ({ inputs: new Map(), last: 0, used: 0, lastK: -1, change: [-1, 0], margin: Infinity, ack: -1, sent: -99, log: [] });

/**
 * Jeden serwer = jeden pokój, do czterech osób. Pokój trzyma miejsca, zaproszenie i mecz.
 * Miejsce (seat) należy do osoby w pokoju, pozycja (slot) do gracza w meczu: człowieka albo bota.
 * Serwer jest jedynym źródłem prawdy o stanie meczu.
 */
export class Room {
  constructor({ games, tally, loadGame, now = () => performance.now(), log = () => {}, version = '' }) {
    Object.assign(this, { games, tally, loadGame, now, log, version });
    this.clients = new Set();
    this.seats = Array(MAX_SEATS).fill(null); // { token, name, client | null }
    this.proposal = null; // { game, by, bots, yes, no }, a przy turnieju jeszcze short, a w grze z trasami stage
    this.session = null; // trwający mecz
    this.sessions = 0;
    this.timer = null;
  }

  // ---------- połączenia ----------

  /** send: pewny kanał, fast: szybki kanał do danych z meczu (może gubić). */
  connect(send, close, fast = send) {
    const client = { send, close, fast, token: null, name: '', seat: null };
    this.clients.add(client);
    return client;
  }

  disconnect(client) {
    this.clients.delete(client);
    if (client.seat === null) return;
    const { seat } = client;
    this.seats[seat].client = null;
    this.withdraw(seat);
    if (this.slotOf(seat)) this.hold(seat);
    else this.freeSeat(seat);
    this.fillSeats();
    this.broadcastLobby();
  }

  freeSeat(seat) {
    this.seats[seat] = null;
    // Zwolniło się imię, np. gdy ktoś przeszedł z przeglądarki do ikony na telefonie.
    this.seats.forEach((p, i) => { if (p?.client) p.name = this.uniqueName(p.client.name, i); });
  }

  /** Gracz zniknął w trakcie meczu: miejsce czeka na niego, mecz stoi. */
  hold(seat) {
    this.suspend(seat);
    if (!this.humans().some((s) => this.seats[s.seat]?.client)) this.endSession();
  }

  suspend(seat) {
    const s = this.session;
    const slot = this.slotOf(seat);
    if (!slot) return;
    slot.loaded = false;
    slot.rematch = false;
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
      case 'i': return this.input(seat, msg);
      case 'p': return client.fast({ t: 'p', x: Number(msg.x) || 0 });
      case 'q': return this.quality(seat, msg);
      case 'propose': return this.propose(seat, msg.game, msg.bots, msg.short, msg.stage);
      case 'accept': return this.accept(seat);
      case 'decline': return this.decline(seat);
      case 'cancel': return this.cancel(seat);
      case 'go': return this.go(seat);
      case 'loaded': return this.loaded(seat, msg.id);
      case 'pause': return this.pause(seat);
      case 'resume': return this.resume();
      case 'rematch': return this.rematch(seat);
      case 'drop': return this.drop(seat);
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
          this.suspend(other.seat);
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
    if (client.seat !== null) this.sendStart(this.slotOf(client.seat));
  }

  sit(client, seat) {
    client.seat = seat;
    this.seats[seat] = { token: client.token, client, name: this.uniqueName(client.name, seat) };
  }

  fillSeats() {
    for (const client of this.clients) {
      if (client.token === null || client.seat !== null) continue;
      const free = this.seats.indexOf(null);
      if (free < 0) return;
      this.sit(client, free);
    }
  }

  uniqueName(name, seat) {
    const base = name || `Gracz ${seat + 1}`;
    const low = (x) => x.toLocaleLowerCase('pl');
    const taken = this.seats.filter((p, i) => p && i !== seat).map((p) => low(p.name));
    if (!taken.includes(low(base))) return base;
    let n = 2;
    while (taken.includes(low(`${base} ${n}`))) n++;
    return `${base} ${n}`;
  }

  rename(client, name) {
    client.name = cleanName(name);
    if (client.seat !== null) this.seats[client.seat].name = this.uniqueName(client.name, client.seat);
    this.broadcastLobby();
  }

  // ---------- zaproszenia ----------

  /** Osoby, które mogą odpowiedzieć na zaproszenie. */
  invited() {
    return this.seats.map((_, i) => i).filter((i) => this.seats[i]?.client && i !== this.proposal?.by);
  }

  /** Turniej i trójbój zachowują się jak gry. */
  find(gameId) {
    return cupById(gameId) ?? this.games.find((g) => g.id === gameId);
  }

  propose(seat, gameId, bots, short, stage) {
    const game = this.find(gameId);
    if (this.session || !game) return;
    // Druga osoba wybrała to samo: obie chcą, więc gramy.
    if (this.proposal && this.proposal.by !== seat && this.proposal.game === gameId) return this.accept(seat);
    if (this.proposal && this.proposal.by !== seat) return;
    if (!this.seats.some((p, i) => p?.client && i !== seat)) return;
    const level = playersOf(game).max > 2 && [0, 1, 2].includes(bots) ? bots : null;
    this.proposal = { game: gameId, by: seat, bots: level, ...(game === CUP && { short: !!short }), ...(game.stages && { stage: Number.isInteger(stage) && game.stages[stage] ? stage : null }), yes: [], no: [] };
    this.broadcastLobby();
  }

  accept(seat) {
    const p = this.proposal;
    if (!p || p.by === seat || this.session) return;
    p.no = p.no.filter((s) => s !== seat);
    if (!p.yes.includes(seat)) p.yes.push(seat);
    this.settle();
  }

  decline(seat) {
    const p = this.proposal;
    if (!p || p.by === seat) return;
    p.yes = p.yes.filter((s) => s !== seat);
    if (!p.no.includes(seat)) p.no.push(seat);
    this.settle();
  }

  cancel(seat) {
    if (this.proposal?.by !== seat) return this.decline(seat);
    this.proposal = null;
    this.broadcastLobby();
  }

  /** Ktoś wyszedł z pokoju. */
  withdraw(seat) {
    const p = this.proposal;
    if (!p) return;
    if (p.by === seat) { this.proposal = null; return; }
    p.yes = p.yes.filter((s) => s !== seat);
    p.no = p.no.filter((s) => s !== seat);
    this.settle();
  }

  /** Startujemy, gdy jest komplet albo wszyscy odpowiedzieli. */
  settle() {
    const p = this.proposal;
    const { max } = playersOf(this.find(p.game));
    const waiting = this.invited().filter((s) => !p.yes.includes(s) && !p.no.includes(s));
    if (p.yes.length + 1 >= max || (!waiting.length && p.yes.length)) return this.start(p, [p.by, ...p.yes].slice(0, max));
    if (!waiting.length) this.proposal = null;
    this.broadcastLobby();
  }

  go(seat) {
    const p = this.proposal;
    if (p?.by === seat && p.yes.length) this.start(p, [p.by, ...p.yes]);
  }

  // ---------- stan dla przeglądarek ----------

  lobbyState() {
    const s = this.session;
    return {
      players: this.seats.map((p) => p && { name: p.name, online: !!p.client, wins: this.tally.get(p.name), cups: this.tally.get(p.name, 'cups') }),
      proposal: this.proposal,
      match: s && {
        game: s.game,
        pausedBy: s.pausedBy,
        started: !!s.match,
        cup: s.cup,
        slots: s.slots.map((x) => ({ seat: x.seat, name: x.name, loaded: x.loaded, rematch: x.rematch, online: x.seat === null || !!this.seats[x.seat]?.client })),
      },
    };
  }

  broadcastLobby() {
    const state = this.lobbyState();
    for (const c of this.clients) if (c.token !== null) c.send({ t: 'lobby', seat: c.seat, ...state });
  }

  // ---------- mecz ----------

  humans() {
    return this.session ? this.session.slots.filter((x) => x.seat !== null) : [];
  }

  slotOf(seat) {
    return this.humans().find((x) => x.seat === seat) ?? null;
  }

  clientOf(slot) {
    return slot.seat === null ? null : this.seats[slot.seat]?.client ?? null;
  }

  start({ game: gameId, bots, short, stage = null }, seats) {
    this.proposal = null;
    const slots = [...seats].sort((a, b) => a - b).map((seat) => this.makeHuman(seat));
    if (bots !== null) while (slots.length < playersOf(this.find(gameId)).max) slots.push(this.makeBot(slots, bots));
    const kind = cupById(gameId);
    const cup = kind ? newCup(kind, this.games, slots.length, short) : null;
    return this.launch({ game: cup ? cup.games[0] : gameId, slots, bots, cup, pick: stage });
  }

  /** Rewanż albo następna gra turnieju, w tym samym składzie. */
  next() {
    const { game, bots, cup, slots, pick, stage } = this.session;
    const following = cup && nextCup(cup, this.games);
    // Bot, który wszedł za kogoś, zostaje, gdy boty są w umowie, trwa turniej albo nie byłoby z kim grać
    const keep = bots !== null || !!cup || this.humans().length < 2;
    const same = slots.filter((x) => x.seat !== null || keep)
      .map((x) => (x.seat === null ? { ...x, memory: null, loaded: true, rematch: true, ...freshLink() } : this.makeHuman(x.seat)));
    return this.launch({ game: following ? following.games[following.at] : game, slots: same, bots, cup: following, pick, last: stage });
  }

  makeHuman(seat) {
    return { seat, name: this.seats[seat].name, loaded: false, rematch: false, ...freshLink() };
  }

  /** pick: wybrana trasa albo null (losowa), last: trasa z poprzedniego meczu. */
  async launch({ game: gameId, slots, bots, cup, pick = null, last = null }) {
    const stage = stageFor(this.games.find((g) => g.id === gameId), pick, last);
    const session = { id: randomUUID(), n: ++this.sessions, game: gameId, bots, cup, pick, stage, mod: null, match: null, slots, pausedBy: null, counted: false };
    slots.forEach((s, i) => { s.index = i; });
    this.session = session;
    this.broadcastLobby();
    try {
      session.mod = await this.loadGame(gameId);
    } catch (e) {
      console.error(`Gra ${gameId} nie wczytała się na serwerze:`, e);
      if (this.session === session) this.endSession('Gra nie wczytała się na serwerze.');
      return;
    }
    if (this.session !== session) return;
    for (const slot of this.humans()) this.sendStart(slot);
  }

  makeBot(slots, level) {
    const name = BOT_NAMES.find((n) => !slots.some((s) => s.name === n));
    return { seat: null, name, level, memory: null, loaded: true, rematch: true, ...freshLink() };
  }

  sendStart(slot) {
    const s = this.session;
    if (!slot || !s?.mod) return;
    this.clientOf(slot)?.send({ t: 'start', id: s.id, n: s.n, game: s.game, slot: slot.index, players: s.slots.length, stage: s.stage });
  }

  loaded(seat, id) {
    const s = this.session;
    const slot = this.slotOf(seat);
    if (!slot || !s.mod || s.id !== id) return;
    Object.assign(slot, freshLink(), { loaded: true, change: [s.match?.tick ?? -1, 0] });
    if (s.slots.every((x) => x.loaded)) this.begin();
    this.broadcastLobby();
  }

  begin() {
    const s = this.session;
    if (!s.match) s.match = new Match(s.mod.sim, Math.floor(Math.random() * 2 ** 31), s.slots.length, { stage: s.stage });
    else s.match.resume();
    this.run();
  }

  /** Wejście niesie kilka ostatnich ticków, więc zgubiony pakiet nadrabia następny. */
  input(seat, { n, k, b, a }) {
    const s = this.session;
    const slot = this.slotOf(seat);
    const m = s?.match;
    if (!slot || !m || n !== s.n || !Number.isInteger(k) || !Array.isArray(b) || b.length > 32 || k > m.tick + MAX_AHEAD) return;
    if (Number.isInteger(a) && a > slot.ack) {
      slot.ack = Math.min(a, m.tick);
      slot.log = slot.log.filter(([tick]) => tick > slot.ack);
    }
    let changed = false;
    b.forEach((raw, j) => {
      const tick = k - (b.length - 1 - j);
      if (tick <= slot.lastK || !Number.isInteger(raw)) return;
      const bits = raw & 63;
      if (bits !== slot.last) { slot.change = [tick, bits]; changed = true; }
      slot.lastK = tick;
      slot.last = bits;
      slot.margin = Math.min(slot.margin, tick - m.tick);
      if (tick > m.tick) slot.inputs.set(tick, bits);
    });
    if (changed) this.relay(slot);
  }

  /** Zmianę przycisków przekazujemy pozostałym od razu, bez czekania na migawkę. */
  relay(slot) {
    const { n, slots } = this.session;
    for (const other of slots) if (other !== slot) this.clientOf(other)?.fast({ t: 'o', n, p: slot.index, c: slot.change });
  }

  takeInput(slot, tick) {
    const exact = slot.inputs.get(tick);
    slot.inputs.delete(tick);
    if (exact !== undefined) {
      slot.used = exact;
      return exact;
    }
    if (tick - slot.lastK > SILENCE_TICKS) return 0;
    // Spóźnione wejście: trzymamy ostatni znany stan przycisków.
    return slot.lastK < tick ? slot.last : slot.used;
  }

  botInput(slot, tick) {
    const { mod, match } = this.session;
    if (match.status !== 'playing') return 0;
    slot.memory ??= mod.bot.createBotMemory(Math.floor(Math.random() * 2 ** 31), slot.level);
    const bits = mod.bot.bot(match.state, slot.index, slot.memory) & 63;
    if (bits !== slot.last) {
      slot.last = bits;
      slot.change = [tick, bits];
      this.relay(slot);
    }
    return bits;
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
    const s = this.session;
    const { match, slots } = s;
    const tick = match.tick + 1;
    const events = match.step(slots.map((x) => (x.seat === null ? this.botInput(x, tick) : this.takeInput(x, tick))));
    for (const e of events) out.push([tick, e]);
    if (match.status === 'over' && !s.counted) {
      s.counted = true;
      const winner = slots[match.state.winner];
      if (winner.seat !== null) this.tally.add(winner.name);
      if (s.cup) {
        s.cup = scoreCup(s.cup, match.state.score, match.state.winner, this.find(s.game).span);
        const champion = slots[standings(s.cup)[0]];
        if (cupOver(s.cup) && champion.seat !== null) this.tally.add(champion.name, 'cups');
      }
      this.report();
      this.broadcastLobby();
    }
  }

  sendSnapshot(events) {
    const { match, slots, n } = this.session;
    const snap = match.snapshot();
    const inputs = slots.map((x) => x.change);
    for (const slot of slots) {
      if (slot.seat === null) continue;
      slot.log.push(...events);
      if (slot.log.length > MAX_EVENT_LOG) slot.log.splice(0, slot.log.length - MAX_EVENT_LOG);
      const client = this.clientOf(slot);
      if (!client) continue;
      const clogged = slot.ack >= 0 && snap.k - slot.ack > CLOGGED_TICKS;
      if (clogged && snap.k - slot.sent < CLOGGED_EVERY) continue;
      slot.sent = snap.k;
      // Zdarzenia idą w każdej migawce, dopóki gracz nie potwierdzi, że je ma.
      client.fast({ t: 's', n, ...snap, i: inputs, e: slot.log, m: Number.isFinite(slot.margin) ? slot.margin : null });
      slot.margin = Infinity; // następna migawka niesie najgorszy zapas od tej chwili
    }
  }

  pause(seat) {
    const s = this.session;
    if (!this.slotOf(seat) || (s.match?.status !== 'playing' && s.match?.status !== 'countdown')) return;
    s.match.pause();
    s.pausedBy = seat;
    this.broadcastLobby();
  }

  resume() {
    const s = this.session;
    if (!s?.match || !s.slots.every((x) => x.loaded)) return;
    s.pausedBy = null;
    s.match.resume();
    this.broadcastLobby();
  }

  rematch(seat) {
    const s = this.session;
    const slot = this.slotOf(seat);
    if (!slot || s.match?.status !== 'over') return;
    slot.rematch = true;
    if (s.slots.every((x) => x.rematch)) return this.next();
    this.broadcastLobby();
  }

  /** Zamienia człowieka w bota, żeby reszta mogła grać dalej. */
  toBot(slot) {
    const { seat } = slot;
    Object.assign(slot, { seat: null, level: this.session.bots ?? 1, memory: null, loaded: true, rematch: true, last: 0, change: [this.session.match?.tick ?? -1, 0] });
    slot.name = BOT_NAMES.find((n) => !this.session.slots.some((s) => s !== slot && s.name === n));
    return seat;
  }

  canReplace() {
    return playersOf(this.games.find((g) => g.id === this.session.game)).max > 2;
  }

  /** Pozostali nie chcą czekać na rozłączonych. */
  drop(seat) {
    if (!this.slotOf(seat) || !this.canReplace()) return;
    for (const slot of this.humans()) if (!this.clientOf(slot)) this.freeSeat(this.toBot(slot));
    this.fillSeats();
    const s = this.session;
    if (s.slots.every((x) => x.loaded)) {
      if (s.match) this.resume();
      else this.begin();
    }
    this.broadcastLobby();
  }

  leave(seat) {
    const slot = this.slotOf(seat);
    if (!slot) return;
    const stay = this.humans().filter((x) => x !== slot && this.clientOf(x));
    if (stay.length < 2 || !this.canReplace()) return this.endSession(`${slot.name} wraca do menu.`, seat);
    const { name } = slot;
    this.toBot(slot);
    this.seats[seat].client.send({ t: 'stop', reason: null });
    for (const x of stay) this.clientOf(x).send({ t: 'note', text: `${name} wychodzi, dalej gra bot` });
    const s = this.session;
    if (s.match?.status === 'over' && s.slots.every((x) => x.rematch)) return this.next();
    if (!s.match && s.mod && s.slots.every((x) => x.loaded)) this.begin();
    this.broadcastLobby();
  }

  endSession(reason = null, by = null) {
    this.report();
    const humans = this.humans();
    this.session = null;
    clearTimeout(this.timer);
    this.timer = null;
    for (const { seat } of humans) {
      const p = this.seats[seat];
      if (p?.client) p.client.send({ t: 'stop', reason: seat === by ? null : reason });
      else this.freeSeat(seat);
    }
    this.fillSeats();
    this.broadcastLobby();
  }

  // ---------- pomiary ----------

  /** Pomiary z przeglądarki, do podsumowania w terminalu po meczu. */
  quality(seat, { rtt, gap, frame, fps, udp }) {
    const slot = this.slotOf(seat);
    if (!slot || ![rtt, gap, frame, fps].every(Number.isFinite)) return;
    slot.quality ??= [];
    slot.quality.push({ rtt, gap, frame, fps, udp: !!udp });
    if (slot.quality.length > 500) slot.quality.shift();
  }

  report() {
    for (const slot of this.humans()) {
      const q = slot.quality;
      if (!q?.length) continue;
      const mid = (key) => Math.round(q.map((x) => x[key]).sort((x, y) => x - y)[q.length >> 1]);
      const top = (key) => Math.round(Math.max(...q.map((x) => x[key])));
      const channel = q.at(-1).udp ? 'UDP' : 'TCP';
      this.log(`  ${slot.name} [${channel}]: opóźnienie ${mid('rtt')} ms, przerwy w odbiorze zwykle ${mid('gap')} ms, najdłuższa ${top('gap')} ms, ponad 150 ms w ${q.filter((x) => x.gap > 150).length} z ${q.length} odcinków po 5 s; ${mid('fps')} kl./s, najdłuższa klatka ${top('frame')} ms`);
      slot.quality = null;
    }
  }
}

export function cleanName(name) {
  return typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14) : '';
}
