import assert from 'node:assert/strict';
import { TRIO } from '../shared/cup.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { bot, createBotMemory } from '../games/siatkogluty/bot.js';
import * as sim from '../games/siatkogluty/sim.js';
import { NetSession } from '../public/core/session.js';
import { Stage } from '../public/core/stage.js';
import { ROOT } from '../server/app.js';
import { discoverGames } from '../server/games.js';
import { lanAddresses } from '../server/lan.js';
import { Room } from '../server/room.js';
import { Tally } from '../server/tally.js';
import { playersOf } from '../shared/constants.js';

const games = [{ id: 'siatkogluty' }, { id: 'grupowa', players: { min: 2, max: 4 } }];
/** Najprostsza gra grupowa: kto trzyma przycisk, ten zbiera punkty. */
const party = {
  sim: {
    WORLD: { w: 100, h: 100, margin: 0 },
    create: (seed, n) => ({ score: Array(n).fill(0), winner: null, at: Array.from({ length: n }, (_, i) => ({ x: i, y: 0 })) }),
    step(s, inputs) {
      const out = [];
      inputs.forEach((b, i) => {
        if (b & 1) s.at[i].x -= 1;
        if (b & 2) s.at[i].x += 1;
        if (s.winner === null && s.at[i].x >= 1000) { s.score[i] = 1; s.winner = i; out.push({ type: 'win', k: i, sure: true }); }
      });
      return out;
    },
    tracked: (s) => s.at,
  },
  bot: { createBotMemory: () => ({}), bot: () => 0 },
};
const flush = () => new Promise((r) => setImmediate(r));
/** Czas płynie po milisekundzie, tak jak naprawdę. */
const run = async (ms) => { for (let i = 0; i < ms; i++) { mock.timers.tick(1); if (i % 20 === 0) await flush(); } };
const file = () => join(mkdtempSync(join(tmpdir(), 'gorlicjada-')), 'data', 'tally.json');
const timers = (t) => { mock.timers.enable({ apis: ['setTimeout', 'Date'] }); t.after(() => mock.timers.reset()); };

function setup(tally = new Tally(file())) {
  const room = new Room({ games, tally, loadGame: async (id) => (id === 'grupowa' ? party : { sim, bot: { bot, createBotMemory } }), now: () => Date.now() });
  const join_ = (name, token = `token-${name}`) => {
    const box = [];
    const c = room.connect((m) => box.push(JSON.parse(JSON.stringify(m))), () => {});
    room.message(c, { t: 'hello', name, token });
    return { c, box, say: (m) => room.message(c, m), last: (t) => box.findLast((m) => m.t === t), lobby: () => box.findLast((m) => m.t === 'lobby') };
  };
  return { room, join: join_, tally };
}

const load = async (...players) => {
  await flush();
  for (const p of players) p.say({ t: 'loaded', id: p.last('start').id });
};

async function startMatch(room, a, b) {
  a.say({ t: 'propose', game: 'siatkogluty' });
  b.say({ t: 'accept' });
  await load(a, b);
  assert.ok(room.session.match);
}

test('miejsca, piąta osoba i zwalnianie miejsca', () => {
  const { room, join } = setup();
  const [a, , , , e] = ['Ala', 'Ala', 'Ola', 'Ela', 'Iga'].map((name, i) => join(name, `token-${i}-aaaa`));
  assert.equal(a.lobby().seat, 0);
  assert.equal(e.lobby().seat, null);
  assert.deepEqual(e.lobby().players.map((p) => p.name), ['Ala', 'Ala 2', 'Ola', 'Ela']);
  e.say({ t: 'propose', game: 'siatkogluty' });
  assert.equal(room.proposal, null);
  room.disconnect(a.c);
  assert.equal(e.lobby().seat, 0);
});

test('nowa karta tej samej przeglądarki przejmuje miejsce', () => {
  const { join } = setup();
  const a = join('Ala', 'token-aaaa');
  const again = join('Ala', 'token-aaaa');
  assert.ok(a.last('replaced'));
  assert.equal(again.lobby().seat, 0);
  assert.equal(again.lobby().players[1], null);
});

test('zaproszenie można odrzucić i odwołać', () => {
  const { room, join } = setup();
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  a.say({ t: 'propose', game: 'siatkogluty', bots: 2 });
  assert.deepEqual(b.lobby().proposal, { game: 'siatkogluty', by: 0, bots: null, yes: [], no: [] });
  b.say({ t: 'decline' });
  assert.equal(a.lobby().proposal, null);
  a.say({ t: 'propose', game: 'siatkogluty' });
  a.say({ t: 'cancel' });
  assert.equal(b.lobby().proposal, null);
  a.say({ t: 'propose', game: 'nie-ma-takiej' });
  assert.equal(room.proposal, null);
});

test('do gry dla dwóch osób wchodzi pierwszy chętny, reszta zostaje w menu', async () => {
  const { room, join } = setup();
  const [a, b, c] = ['Ala', 'Ola', 'Ela'].map((n) => join(n));
  a.say({ t: 'propose', game: 'siatkogluty' });
  c.say({ t: 'accept' });
  await load(a, c);
  assert.deepEqual(room.session.slots.map((s) => s.name), ['Ala', 'Ela']);
  assert.equal(b.last('start'), undefined);
  assert.deepEqual([a, c].map((p) => p.last('start').slot), [0, 1]);
  b.say({ t: 'pause' });
  b.say({ t: 'leave' });
  assert.equal(room.session.match.status, 'countdown', 'widz niczego nie psuje');
  room.endSession();
});

test('gra grupowa czeka na odpowiedzi, a wolne miejsca zajmują boty', async () => {
  const { room, join } = setup();
  const [a, b, c, d] = ['Ala', 'Ola', 'Ela', 'Iga'].map((n) => join(n));
  a.say({ t: 'propose', game: 'grupowa', bots: 1 });
  b.say({ t: 'accept' });
  assert.equal(room.session, null);
  c.say({ t: 'decline' });
  assert.equal(room.session, null);
  room.disconnect(d.c);
  await flush();
  assert.deepEqual(room.session.slots.map((s) => [s.seat, s.name]), [[0, 'Ala'], [1, 'Ola'], [null, 'Bałwan'], [null, 'Renifer']]);
  assert.deepEqual(a.last('start').players, 4);
  await load(a, b);
  assert.ok(room.session.match);
  room.endSession();

  a.say({ t: 'propose', game: 'grupowa', bots: null });
  a.say({ t: 'go' });
  assert.equal(room.session, null, 'sam nie zacznie');
  b.say({ t: 'accept' });
  a.say({ t: 'go' });
  assert.equal(room.session.slots.length, 2);
  room.endSession();
});

test('w większej grze można wyjść albo zniknąć, a pozostali grają dalej', async (t) => {
  timers(t);
  const { room, join, tally } = setup();
  const [a, b, c] = ['Ala', 'Ola', 'Ela'].map((n) => join(n));
  a.say({ t: 'propose', game: 'grupowa' });
  b.say({ t: 'accept' });
  c.say({ t: 'accept' });
  await load(a, b, c);
  await run(4000);
  c.say({ t: 'leave' });
  assert.equal(c.last('stop').reason, null);
  assert.match(a.last('note').text, /Ela wychodzi/);
  assert.equal(room.session.match.status, 'playing');
  assert.equal(room.session.slots[2].name, 'Bałwan');
  room.disconnect(b.c);
  assert.equal(room.session.match.status, 'paused');
  a.say({ t: 'drop' });
  assert.equal(room.session.match.status, 'countdown');
  assert.equal(a.lobby().players[1], null);
  assert.deepEqual(a.lobby().match.slots.map((s) => s.name), ['Ala', 'Renifer', 'Bałwan']);

  // Mecz z samymi botami też ma koniec, wygraną i rewanż
  await run(3500);
  room.session.match.state.at[0].x = 999;
  const k = room.session.match.tick + 1;
  a.say({ t: 'i', n: room.session.n, k, b: [2] });
  await run(100);
  assert.equal(room.session.match.state.winner, 0);
  assert.equal(tally.get('Ala'), 1);
  const before = room.session.id;
  a.say({ t: 'rematch' });
  await flush();
  assert.notEqual(room.session.id, before);
  assert.equal(room.session.slots.length, 3, 'ostatnia osoba gra dalej z botami');
  room.endSession();
});

/** Kończy trwającą grę wygraną wskazanej pozycji. */
async function finish(room, slot) {
  await run(3300);
  const { match } = room.session;
  match.state.at[slot].x = 1000;
  await run(60);
  assert.equal(match.status, 'over');
}

test('turniej: zaproszenie, punkty, następne gry, puchar i kolejny turniej', async (t) => {
  timers(t);
  const { room, join, tally } = setup();
  room.games = ['jeden', 'dwa', 'trzy', 'cztery'].map((id) => ({ id, players: { min: 2, max: 4 } }));
  room.loadGame = async () => party;
  const [a, b, c] = ['Ala', 'Ola', 'Ela'].map((n) => join(n));
  a.say({ t: 'propose', game: 'turniej', short: true });
  assert.equal(b.lobby().proposal.short, true);
  b.say({ t: 'accept' });
  c.say({ t: 'accept' });
  await flush();
  const { cup } = a.lobby().match;
  assert.equal(new Set(cup.games).size, 3, 'trzy różne gry');
  assert.equal(a.last('start').game, cup.games[0]);
  assert.equal(a.lobby().match.started, false);
  await load(a, b, c);
  assert.equal(a.lobby().match.started, true);

  await finish(room, 1);
  assert.deepEqual(a.lobby().match.cup.points, [1, 3, 1], 'remis na drugim miejscu daje wszystkim to samo');
  for (const p of [a, b]) p.say({ t: 'rematch' });
  assert.equal(room.session.game, cup.games[0], 'czekamy na wszystkich');
  c.say({ t: 'leave' });
  await load(a, b);
  assert.equal(room.session.game, cup.games[1]);
  assert.deepEqual(room.session.slots.map((s) => s.name), ['Ala', 'Ola', 'Bałwan'], 'bot kończy turniej za osobę, która wyszła');

  await finish(room, 0);
  for (const p of [a, b]) p.say({ t: 'rematch' });
  await load(a, b);
  assert.equal(tally.get('Ala', 'cups'), 0);
  await finish(room, 0);
  assert.deepEqual(a.lobby().match.cup.points, [10, 6, 4], 'ostatnia gra liczy się podwójnie');
  assert.equal(tally.get('Ala', 'cups'), 1);
  assert.equal(a.lobby().players[0].cups, 1);
  assert.equal(tally.get('Ola'), 1);

  for (const p of [a, b]) p.say({ t: 'rematch' });
  await flush();
  assert.deepEqual([room.session.cup.at, room.session.cup.points, room.session.cup.gain], [0, [0, 0, 0], null]);
  room.endSession();
});

test('śmieci w wiadomościach nie wywracają serwera', async (t) => {
  timers(t);
  const { room, join } = setup();
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  await startMatch(room, a, b);
  const { n } = room.session;
  for (const m of [null, 5, 'x', [], {}, { t: 'i' }, { t: 'i', n, k: 1e12, b: [1] }, { t: 'i', n, k: NaN, b: NaN }, { t: 'i', n, k: 5, b: [1e9, null, 'x', {}] }, { t: 'i', n, k: 5, b: Array(5000).fill(1) },
    { t: 'i', n, k: 5, b: [1], a: 1e15 }, { t: 'name', name: {} }, { t: 'loaded' }, { t: 'propose', game: {}, bots: {} }, { t: 'drop' }, { t: 'go' }, { t: 'accept' }, { t: '__proto__' }]) a.say(m);
  await run(5000);
  assert.equal(room.session.match.status, 'playing');
  room.endSession();
});

test('rozłączenie wstrzymuje mecz, powrót go wznawia, a wyjście kończy', async (t) => {
  timers(t);
  const { room, join } = setup();
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  await startMatch(room, a, b);
  await run(4000);
  room.session.match.state.score = [4, 2];
  room.disconnect(b.c);
  assert.equal(room.session.match.status, 'paused');
  assert.equal(a.lobby().match.slots[1].online, false);
  a.say({ t: 'resume' });
  a.say({ t: 'drop' });
  assert.equal(room.session.match.status, 'paused', 'sam nie wznowi');

  const back = join('Ola');
  back.say({ t: 'loaded', id: back.last('start').id });
  assert.equal(room.session.match.status, 'countdown');
  assert.deepEqual(room.session.match.state.score, [4, 2]);

  back.say({ t: 'leave' });
  assert.equal(room.session, null);
  assert.match(a.last('stop').reason, /Ola/);
});

test('zmiana przycisków trafia do drugiego gracza od razu, a powtórki są pomijane', async (t) => {
  timers(t);
  const { room, join } = setup();
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  await startMatch(room, a, b);
  await run(100);
  const { n } = room.session;
  const k = room.session.match.tick + 2;
  a.say({ t: 'i', n, k, b: [0, 2] });
  a.say({ t: 'i', n, k: k + 1, b: [0, 2, 2] });
  a.say({ t: 'i', n, k, b: [0, 2] }); // spóźniony pakiet
  a.say({ t: 'i', n: n + 1, k: k + 9, b: [4] }); // z innego meczu
  assert.deepEqual(b.box.filter((m) => m.t === 'o'), [{ t: 'o', n, p: 0, c: [k, 2] }]);
  room.endSession();
});

test('przy zatorze serwer wysyła rzadziej, a zdarzenia powtarza aż do potwierdzenia', async (t) => {
  timers(t);
  const { room, join } = setup();
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  await startMatch(room, a, b);
  const { match, n } = room.session;
  a.say({ t: 'i', n, k: 1, b: [0], a: 0 }); // potwierdza start i milknie
  const count = async (p, ms) => { const from = p.box.length; await run(ms); return p.box.slice(from).filter((m) => m.t === 's').length; };
  await run(1000);
  const slow = await count(a, 1000);
  assert.ok(slow >= 8 && slow <= 12, `zator: ${slow} migawek na sekundę`);
  a.say({ t: 'i', n, k: match.tick + 1, b: [0], a: match.tick });
  const quick = await count(a, 200);
  assert.ok(quick >= 10, `po odetkaniu: ${quick}`);
  await run(3000);
  // Gracz milczy, więc zdarzenia zbierają się w każdej kolejnej migawce
  const { log } = room.session.slots[0];
  log.push([match.tick, { type: 'x', k: 1 }], [match.tick + 1, { type: 'y', k: 1 }]);
  const mark = match.tick;
  await run(500);
  assert.ok(a.last('s').e.some(([, e]) => e.type === 'x') && a.last('s').e.some(([, e]) => e.type === 'y'), 'niepotwierdzone zdarzenia czekają w migawce');
  a.say({ t: 'i', n, k: match.tick + 1, b: [0], a: mark });
  await run(100);
  assert.ok(!a.last('s').e.some(([, e]) => e.type === 'x'), 'potwierdzone znikają');
  assert.ok(a.last('s').e.some(([, e]) => e.type === 'y'), 'nowsze zostają');
  room.endSession();
});

test('jakość obrazu spada na słabym sprzęcie, ale nie na ekranie 30 Hz', () => {
  const stage = () => Object.assign(Object.create(Stage.prototype), { level: 0, samples: [], trial: null });
  const feed = (s, ms, n = 75) => { for (let i = 0; i < n; i++) s.measure(ms); };
  const slow = stage();
  feed(slow, 30);
  assert.equal(slow.level, 1);
  feed(slow, 17);
  feed(slow, 17);
  assert.equal(slow.level, 1);
  const capped = stage();
  for (let i = 0; i < 8; i++) feed(capped, 33);
  assert.equal(capped.level, 0);
  // Pomaga dopiero wyłączenie efektów na karcie graficznej
  const weak = stage();
  feed(weak, 40);
  feed(weak, 38);
  assert.equal(weak.level, 2);
  feed(weak, 17);
  feed(weak, 17);
  assert.equal(weak.level, 2);
});

test('raport po meczu rozróżnia typowe przerwy od jednego zacięcia', async (t) => {
  timers(t);
  const { room, join } = setup();
  const lines = [];
  room.log = (x) => lines.push(x);
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  await startMatch(room, a, b);
  for (const gap of [40, 45, 956, 50, 42]) b.say({ t: 'q', rtt: 28, gap, frame: 20, fps: 60, udp: true });
  b.say({ t: 'q', rtt: 'x', gap: null, fps: NaN });
  b.say({ t: 'leave' });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /Ola \[UDP\]: opóźnienie 28 ms, przerwy w odbiorze zwykle 45 ms, najdłuższa 956 ms, ponad 150 ms w 1 z 5 /);
});

test('wynik świąt przetrwa restart i nie rozróżnia wielkości liter', () => {
  const path = file();
  const t1 = new Tally(path);
  t1.add('Łukasz');
  t1.add('ŁUKASZ ');
  t1.add('Łukasz', 'cups');
  assert.equal(new Tally(path).get('łukasz'), 2);
  assert.equal(new Tally(path).get('łukasz', 'cups'), 1);
  assert.equal(new Tally(path).get('constructor'), 0);
});

test('adres sieci lokalnej: karty wirtualne na końcu', () => {
  const ip = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  assert.deepEqual(lanAddresses({
    lo0: ip('127.0.0.1', true), 'vEthernet (WSL)': ip('172.20.0.1'), utun4: ip('10.8.0.2'), en7: ip('169.254.3.3'), 'Wi-Fi': ip('192.168.0.12'),
  })[0], '192.168.0.12');
});

// Pełne mecze przez sieć z opóźnieniami, w wirtualnym czasie. Każda gra w najgorszych warunkach i w komplecie graczy.
const real = await Promise.all(discoverGames(ROOT).map(async (game) => ({
  ...game, sim: await import(join(ROOT, 'games', game.id, 'sim.js')), bot: await import(join(ROOT, 'games', game.id, 'bot.js')),
})));
const NETS = [
  { name: 'dobre Wi-Fi', base: 2, jitter: 6 },
  { name: 'kiepskie Wi-Fi, TCP', base: 8, jitter: 25, spike: 0.004 },
  { name: 'Wi-Fi gubiące 8% pakietów, UDP', base: 6, jitter: 25, loss: 0.08, udp: true },
];
const CASES = [...NETS.map((net) => ({ net, game: real.find((g) => g.id === 'siatkogluty') })), ...real.filter((g) => g.id !== 'siatkogluty').map((game) => ({ net: NETS[2], game }))];
for (const { net, game } of CASES) {
  const n = playersOf(game).max;
  test(`mecz po sieci, ${game.id} (${n} os.): ${net.name}`, async (t) => {
    timers(t);
    let seed = 42;
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    /** ordered: jak TCP, opóźnia, ale nie zmienia kolejności. Inaczej jak UDP: gubi i miesza. */
    const wire = (deliver, ordered = true) => {
      let last = 0;
      return (m) => {
        if (!ordered && rand() < net.loss) return;
        const text = JSON.stringify(m);
        let at = Date.now() + net.base + rand() * net.jitter + (rand() < (net.spike ?? 0) ? 90 : 0);
        if (ordered) { at = Math.max(last, at); last = at; }
        setTimeout(() => deliver(JSON.parse(text)), Math.max(0, at - Date.now()));
      };
    };
    const tally = new Tally(file());
    const room = new Room({ games: real, tally, loadGame: async (id) => real.find((g) => g.id === id), now: () => Date.now() });
    const players = Array.from({ length: n }, (_, slot) => {
      const p = { slot, session: null, sure: [], ownFix: 0, memory: game.bot.createBotMemory(slot + 5, 1), frames: 0 };
      const receive = (m) => {
        if (m.t === 'start') {
          p.session = new NetSession({ sim: game.sim, slot: m.slot, players: m.players, n: m.n, setup: { stage: m.stage }, send: p.fast, onEvent: (e) => { if (e.sure) p.sure.push(`${e.type}:${e.k}`); } });
          p.send({ t: 'loaded', id: m.id });
        } else if (m.t === 's') p.session.receive(m, Date.now());
        else if (m.t === 'o' && m.n === p.session.n) p.session.opponent(m.p, m.c);
      };
      const client = room.connect(wire(receive), () => {}, wire(receive, !net.udp));
      p.send = wire((m) => room.message(client, m));
      p.fast = wire((m) => room.message(client, m), !net.udp);
      return p;
    });
    for (const [i, p] of players.entries()) { p.send({ t: 'hello', name: `G${i}`, token: `token-net-${i}` }); await run(60); }
    players[0].send({ t: 'propose', game: game.id });
    await run(200);
    for (const p of players.slice(1)) p.send({ t: 'accept' });
    await run(60);
    const truth = [];
    while (!room.session?.match) await run(1);
    const { match } = room.session;
    const step = match.step.bind(match);
    match.step = (inputs) => { const events = step(inputs); for (const e of events) if (e.sure) truth.push(`${e.type}:${e.k}`); return events; };
    await run(300);

    let over = 0;
    const frame = 1000 / 60;
    let acc = 0;
    for (let ms = 0; ms < 60 * 60 * 1000 && over < 120; ms++) {
      mock.timers.tick(1);
      acc++;
      if (acc < frame) continue;
      acc -= frame;
      for (const p of players) {
        const own = () => game.sim.tracked(p.session.match.state)[p.slot].x;
        const before = own();
        p.session.reconcile();
        if (p.frames++ > 300) p.ownFix = Math.max(p.ownFix, Math.abs(own() - before));
        p.session.advance(frame, () => game.bot.bot(p.session.match.state, p.slot, p.memory));
      }
      if (match.status === 'over') over++;
    }
    const { state } = match;
    assert.notEqual(state.winner, null, 'mecz się skończył');
    assert.equal(tally.get(`G${state.winner}`), 1);
    for (const p of players) {
      assert.deepEqual(p.session.info.score, state.score);
      assert.deepEqual(p.sure, truth, 'każde pewne zdarzenie dociera dokładnie raz i po kolei');
      assert.ok(p.session.lead < 7, `małe wyprzedzenie (${p.session.lead})`);
      if (game.id === 'siatkogluty' && !net.spike) assert.ok(p.ownFix < (net.loss ? 25 : 12), `własna postać nie szarpie (${p.ownFix})`);
    }
    t.diagnostic(`wyprzedzenie ${players.map((p) => p.session.lead.toFixed(1)).join(' / ')} ticka, największa korekta własnej postaci ${players.map((p) => p.ownFix.toFixed(0)).join(' / ')}`);
    room.endSession();
  });
}

test('trójbój: tylko we dwoje, stała kolejność i procent wyniku dla przegranego', async (t) => {
  timers(t);
  const { room, join, tally } = setup();
  room.games = TRIO.games.map((id) => ({ id, players: { min: 2, max: 4 } }));
  room.loadGame = async () => party;
  const [a, b, c] = ['Ala', 'Ola', 'Ela'].map((n) => join(n));
  a.say({ t: 'propose', game: 'trojboj' });
  b.say({ t: 'accept' });
  await flush();
  assert.deepEqual(room.session.slots.map((s) => s.name), ['Ala', 'Ola'], 'trzecia osoba nie wchodzi');
  assert.equal(c.lobby().match.cup.kind, 'trojboj');
  for (let at = 0; at < 3; at++) {
    assert.equal(room.session.game, TRIO.games[at]);
    await load(a, b);
    await finish(room, at === 1 ? 1 : 0);
    if (at < 2) { for (const p of [a, b]) p.say({ t: 'rematch' }); await flush(); }
  }
  const { cup } = a.lobby().match;
  assert.equal(cup.gain[0], 100);
  assert.ok(cup.points[0] >= 200 && cup.points[1] >= 100 && cup.points[1] < 200);
  assert.equal(tally.get('Ala', 'cups'), 1);
});

test('trasa: wybrana zostaje na rewanż, a losowa zmienia się co mecz', async (t) => {
  timers(t);
  const { room, join } = setup();
  room.games = [{ id: 'trasy', players: { min: 2, max: 4 }, stages: [{}, {}, {}] }];
  const seen = [];
  room.loadGame = async () => ({ ...party, sim: { ...party.sim, create: (seed, n, { stage }) => { seen.push(stage); return party.sim.create(seed, n); } } });
  const [a, b] = ['Ala', 'Ola'].map((n) => join(n));
  const play = async (stage, times) => {
    a.say({ t: 'propose', game: 'trasy', stage });
    const said = b.lobby().proposal.stage;
    b.say({ t: 'accept' });
    await flush();
    const stages = [];
    for (let i = 0; i < times; i++) {
      await load(a, b);
      stages.push(a.last('start').stage);
      assert.equal(b.last('start').stage, stages[i]);
      assert.equal(seen.at(-1), stages[i], 'serwer gra tę samą trasę, którą widać w przeglądarce');
      await finish(room, 0);
      for (const p of [a, b]) p.say({ t: 'rematch' });
      await flush();
    }
    a.say({ t: 'leave' });
    await flush();
    return [said, stages];
  };
  assert.deepEqual(await play(2, 3), [2, [2, 2, 2]]);
  for (const odd of [undefined, 7, -1, 1.5, 'length', {}]) {
    const [said, stages] = await play(odd, 6);
    assert.equal(said, null);
    assert.ok(stages.every((x, i) => [0, 1, 2].includes(x) && x !== stages[i - 1]), `kolejne trasy: ${stages}`);
  }
});
