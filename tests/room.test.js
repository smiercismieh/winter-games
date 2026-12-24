import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { bot, createBotMemory } from '../games/siatkogluty/bot.js';
import * as sim from '../games/siatkogluty/sim.js';
import { NetSession } from '../public/core/session.js';
import { lanAddresses } from '../server/lan.js';
import { Room } from '../server/room.js';
import { Tally } from '../server/tally.js';

const games = [{ id: 'siatkogluty' }];
const flush = () => new Promise((r) => setImmediate(r));
/** Czas płynie po milisekundzie, tak jak naprawdę. */
const run = async (ms) => { for (let i = 0; i < ms; i++) { mock.timers.tick(1); if (i % 20 === 0) await flush(); } };
const file = () => join(mkdtempSync(join(tmpdir(), 'gorlicjada-')), 'data', 'tally.json');

function setup(tally = new Tally(file())) {
  const room = new Room({ games, tally, loadSim: async () => sim, now: () => Date.now() });
  const join_ = (name, token) => {
    const box = [];
    const c = room.connect((m) => box.push(JSON.parse(JSON.stringify(m))), () => {});
    room.message(c, { t: 'hello', name, token });
    return { c, box, say: (m) => room.message(c, m), last: (t) => box.findLast((m) => m.t === t) };
  };
  return { room, join: join_, tally };
}

async function startMatch(room, a, b) {
  a.say({ t: 'propose', game: 'siatkogluty' });
  b.say({ t: 'propose', game: 'siatkogluty' });
  await flush();
  for (const p of [a, b]) p.say({ t: 'loaded', id: p.last('start').id });
  assert.ok(room.session.match);
}

test('miejsca, trzecia osoba i zwalnianie miejsca', () => {
  const { room, join } = setup();
  const a = join('Ala', 'token-aaaa');
  const b = join('Ala', 'token-bbbb');
  const c = join('Ola', 'token-cccc');
  assert.deepEqual([a, b, c].map((p) => p.last('lobby').seat), [0, 1, null]);
  assert.deepEqual(c.last('lobby').players.map((p) => p.name), ['Ala', 'Ala 2']);
  c.say({ t: 'propose', game: 'siatkogluty' });
  assert.equal(room.proposal, null);
  room.disconnect(a.c);
  assert.equal(c.last('lobby').seat, 0);
});

test('nowa karta tej samej przeglądarki przejmuje miejsce', () => {
  const { join } = setup();
  const a = join('Ala', 'token-aaaa');
  const again = join('Ala', 'token-aaaa');
  assert.ok(a.last('replaced'));
  assert.equal(again.last('lobby').seat, 0);
  assert.equal(again.last('lobby').players[1], null);
});

test('zaproszenie można odrzucić', () => {
  const { room, join } = setup();
  const a = join('Ala', 'token-aaaa');
  const b = join('Ola', 'token-bbbb');
  a.say({ t: 'propose', game: 'siatkogluty' });
  assert.deepEqual(b.last('lobby').proposal, { game: 'siatkogluty', by: 0 });
  b.say({ t: 'cancel' });
  assert.equal(a.last('lobby').proposal, null);
  a.say({ t: 'propose', game: 'nie-ma-takiej' });
  assert.equal(room.proposal, null);
});

test('śmieci w wiadomościach nie wywracają serwera', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  t.after(() => mock.timers.reset());
  const { room, join } = setup();
  const a = join('Ala', 'token-aaaa');
  const b = join('Ola', 'token-bbbb');
  await startMatch(room, a, b);
  for (const m of [null, 5, 'x', [], {}, { t: 'i' }, { t: 'i', k: 1e12, b: 1 }, { t: 'i', k: NaN, b: NaN }, { t: 'i', k: 5, b: 1e9 }, { t: 'name', name: {} }, { t: 'loaded' }, { t: '__proto__' }]) a.say(m);
  await run(5000);
  assert.equal(room.session.match.status, 'playing');
  room.endSession();
});

test('rozłączenie wstrzymuje mecz, powrót go wznawia, a wyjście kończy', async (t) => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  t.after(() => mock.timers.reset());
  const { room, join } = setup();
  const a = join('Ala', 'token-aaaa');
  const b = join('Ola', 'token-bbbb');
  await startMatch(room, a, b);
  await run(4000);
  room.session.match.state.score = [4, 2];
  room.disconnect(b.c);
  assert.equal(room.session.match.status, 'paused');
  assert.equal(a.last('lobby').players[1].online, false);
  a.say({ t: 'resume' });
  assert.equal(room.session.match.status, 'paused', 'sam nie wznowi');

  const back = join('Ola', 'token-bbbb');
  back.say({ t: 'loaded', id: back.last('start').id });
  assert.equal(room.session.match.status, 'countdown');
  assert.deepEqual(room.session.match.state.score, [4, 2]);

  back.say({ t: 'leave' });
  assert.equal(room.session, null);
  assert.match(a.last('stop').reason, /Ola/);
});

test('wynik świąt przetrwa restart i nie rozróżnia wielkości liter', () => {
  const path = file();
  const t1 = new Tally(path);
  t1.add('Łukasz');
  t1.add('ŁUKASZ ');
  assert.equal(new Tally(path).get('łukasz'), 2);
  assert.equal(new Tally(path).get('constructor'), 0);
});

test('adres sieci lokalnej: karty wirtualne na końcu', () => {
  const ip = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  assert.deepEqual(lanAddresses({
    lo0: ip('127.0.0.1', true), 'vEthernet (WSL)': ip('172.20.0.1'), utun4: ip('10.8.0.2'), en7: ip('169.254.3.3'), 'Wi-Fi': ip('192.168.0.12'),
  })[0], '192.168.0.12');
});

// Pełny mecz dwóch przeglądarek przez sieć z opóźnieniami, w wirtualnym czasie.
for (const net of [{ name: 'dobre Wi-Fi', base: 2, jitter: 6, spike: 0 }, { name: 'kiepskie Wi-Fi', base: 8, jitter: 25, spike: 0.004 }]) {
  test(`mecz po sieci: ${net.name}`, async (t) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    t.after(() => mock.timers.reset());
    let seed = 42;
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    /** Jak TCP: opóźnia, ale nie zmienia kolejności. */
    const wire = (deliver) => {
      let last = 0;
      return (m) => {
        const text = JSON.stringify(m);
        const at = Math.max(last, Date.now() + net.base + rand() * net.jitter + (rand() < net.spike ? 90 : 0));
        last = at;
        setTimeout(() => deliver(JSON.parse(text)), Math.max(0, at - Date.now()));
      };
    };
    const { room, tally } = setup();
    const players = [0, 1].map((seat) => {
      const p = { seat, session: null, events: [], ownFix: 0, memory: createBotMemory(seat + 5, 1), frames: 0 };
      const client = room.connect(wire((m) => {
        if (m.t === 'start') {
          p.session = new NetSession({ sim, seat, send: p.send, onEvent: (e) => p.events.push(e) });
          p.send({ t: 'loaded', id: m.id });
        } else if (m.t === 's') p.session.receive(m);
      }), () => {});
      p.send = wire((m) => room.message(client, m));
      return p;
    });
    players.forEach((p, i) => p.send({ t: 'hello', name: `G${i}`, token: `token-net-${i}` }));
    await run(400);
    players[0].send({ t: 'propose', game: 'siatkogluty' });
    await run(400);
    players[1].send({ t: 'propose', game: 'siatkogluty' });
    await run(400);
    await run(400);

    let points = 0;
    let over = 0;
    const frame = 1000 / 60;
    let acc = 0;
    for (let ms = 0; ms < 60 * 60 * 1000 && over < 120; ms++) {
      mock.timers.tick(1);
      acc++;
      if (acc < frame) continue;
      acc -= frame;
      for (const p of players) {
        const own = () => p.session.match.state.blobs[p.seat].x;
        const before = own();
        p.session.reconcile();
        if (p.frames++ > 300) p.ownFix = Math.max(p.ownFix, Math.abs(own() - before));
        p.session.advance(frame, () => bot(p.session.match.state, p.seat, p.memory));
      }
      if (room.session.match.status === 'over') over++;
    }
    const { state } = room.session.match;
    points = state.score[0] + state.score[1];
    assert.notEqual(state.winner, null, 'mecz się skończył');
    assert.equal(tally.get(`G${state.winner}`), 1);
    for (const p of players) {
      assert.deepEqual(p.session.info.score, state.score);
      assert.equal(p.events.filter((e) => e.type === 'point').length, points, 'każdy punkt ogłoszony dokładnie raz');
      assert.equal(p.events.filter((e) => e.type === 'win').length, 1);
      t.diagnostic(`gracz ${p.seat}: wyprzedzenie ${p.session.lead.toFixed(1)} ticka, największa korekta własnej postaci ${p.ownFix.toFixed(1)}`);
      if (!net.spike) {
        assert.ok(p.ownFix < 12, `własna postać nie szarpie (${p.ownFix})`);
        assert.ok(p.session.lead < 5, `małe wyprzedzenie (${p.session.lead})`);
      }
    }
    room.endSession();
  });
}
