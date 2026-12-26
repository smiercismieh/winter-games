// Fizyka odbicia: na ziemi liczy się tylko miejsce trafienia, a w wyskoku także ruch gluta.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, createBotMemory } from '../games/siatkogluty/bot.js';
import { BLOB, BALL_R, GROUND, HIT_V, NET, WORLD, create, moveBall, step } from '../games/siatkogluty/sim.js';
import { BTN } from '../shared/constants.js';
import { createHuman, human } from './siatkogluty-human.js';

const REACH = BLOB.headR + BALL_R;

// Wynik i długość meczów z botem średnim. Każda szóstka policzona w dniu oddania; nowych rywali dopisuj, starych nie zmieniaj
const SCORES = {
  kluska: ['11:2 7992', '11:2 8185', '11:3 9833'],
  babcia: ['11:6 18325', '11:4 12108', '11:0 8061'],
  cwaniak: ['11:9 11991', '9:11 15684', '11:6 11618'],
  mur: ['13:11 45824', '5:11 30920', '6:11 28147'],
  taran: ['5:11 8715', '11:8 7585', '5:11 9133'],
  halny: ['3:11 7584', '3:11 8401', '2:11 6405'],
  kominiarz: ['4:11 7429', '2:11 5167', '0:11 4391'],
  bandzior: ['4:11 14971', '2:11 12135', '3:11 10273'],
  zawiadowca: ['1:11 5079', '1:11 4692', '1:11 4419'],
  dzwonnik: ['2:11 4764', '0:11 3991', '1:11 5416'],
  lis: ['2:11 5123', '0:11 3806', '0:11 4053'],
  zima: ['1:11 6048', '0:11 4156', '0:11 4499'],
  turon: ['3:11 6729', '2:11 5181', '1:11 4606'],
  gwiazdor: ['2:11 5791', '0:11 5304', '1:11 4669'],
  smierc: ['0:11 3918', '0:11 3647', '0:11 4327'],
  diabel: ['4:11 5433', '0:11 4525', '0:11 5142'],
  aniol: ['0:11 4440', '0:11 4294', '4:11 5928'],
  herod: ['0:11 5304', '0:11 4696', '0:11 4802'],
};

/** Jedno odbicie głową. toNet i up: gdzie jest piłka względem głowy, push: dokąd napiera glut (1 do siatki). */
function hit({ side = 0, up = 0.2, height = 300, push = 0, phase = 'rally', x }) {
  const s = create(1);
  const dir = side ? -1 : 1;
  const b = s.blobs[side];
  Object.assign(b, { x: x ?? NET.x - dir * 300, y: GROUND - height, vy: 0, vx: 0, push: push * dir });
  s.phase = phase;
  s.timer = 0;
  const reach = REACH - 3;
  Object.assign(s.ball, { x: b.x + dir * Math.sqrt(1 - up * up) * reach, y: b.y - BLOB.headY - up * reach, vx: 0, vy: 0 });
  const input = push === 0 ? 0 : push * dir > 0 ? BTN.right : BTN.left;
  const events = [];
  for (let i = 0; i < 3 && !events.some((e) => e.type === 'hit'); i++) events.push(...step(s, side ? [0, input] : [input, 0]));
  const e = events.find((q) => q.type === 'hit');
  assert.ok(e, 'glut nie trafił w piłkę');
  return { speed: Math.hypot(s.ball.vx, s.ball.vy), angle: Math.atan2(s.ball.vy, s.ball.vx * dir), f: e.f, forward: s.ball.vx * dir };
}

const near = (a, b, slack) => assert.ok(Math.abs(a - b) <= slack, `${a} zamiast ok. ${b}`);

for (const side of [0, 1]) {
  test(`siatkogluty, strona ${side}: lot na piłkę to ścięcie, a cofanie to kiwka`, () => {
    const plain = hit({ side });
    const smash = hit({ side, push: 1 });
    const drop = hit({ side, push: -1 });
    near(plain.speed, HIT_V, 30);
    assert.ok(smash.speed > HIT_V * 1.35, `ścięcie za słabe: ${smash.speed}`);
    assert.ok(smash.angle > plain.angle + 0.2, 'ścięcie ma lecieć bardziej w dół');
    assert.ok(drop.speed < HIT_V * 0.6 && drop.forward > 0, `kiwka: ${drop.speed}`);
  });
}

test('siatkogluty: na ziemi ruch nie zmienia siły odbicia', () => {
  for (const push of [-1, 0, 1]) near(hit({ height: 0, push }).speed, HIT_V, 30);
});

test('siatkogluty: piłka nad głową odbija się tak samo, niezależnie od ruchu', () => {
  for (const push of [-1, 0, 1]) near(hit({ up: 0.99, push }).speed, HIT_V, HIT_V * 0.05);
});

test('siatkogluty: zagrywki nie da się ściąć', () => {
  near(hit({ push: 1, phase: 'serve' }).speed, HIT_V, 30);
});

test('siatkogluty: przy samej siatce też można ściąć', () => {
  const s = create(1);
  s.phase = 'rally';
  s.blobs[0].x = WORLD.w; // krok symulacji odsunie go do granicy pola
  Object.assign(s.ball, { x: 200, y: 100 });
  for (let i = 0; i < 20; i++) step(s, [BTN.right, 0]);
  assert.equal(s.blobs[0].vx, 0);
  assert.ok(s.blobs[0].push > 0.95, `napór przy siatce: ${s.blobs[0].push}`);
});

/**
 * Jak rywal gra przeciwko innemu botowi: udział ścięć i kiwek w odbiciach, długość wymian,
 * jaką część ścięć blokuje, ile dotknięć zużywa na akcję, jaką część akcji gra od ściany i jak często zmienia zdanie w locie.
 */
function styleOf(id, foe = 1) {
  const count = { hits: 0, smash: 0, drop: 0, points: 0, foeSmash: 0, block: 0, plays: 0, bank: 0, air: 0, turn: 0, high: 0 };
  for (let seed = 0; seed < 6; seed++) {
    const s = create(seed);
    const memory = [createBotMemory(seed + 5, id), createBotMemory(seed + 50, foe)];
    let last = null;
    let bank = false;
    for (let i = 0; i < 36000 && s.winner === null; i++) {
      const input = memory.map((m, k) => bot(s, k, m));
      const turned = !!memory[0].air?.turn;
      for (const e of step(s, input)) {
        if (e.type === 'point') { count.points++; last = null; bank = false; }
        if (e.type === 'wall' && e.k === 1 && last?.k === 0 && e.y < GROUND - 236) bank = true;
        if (e.type !== 'hit') continue;
        if (e.k === 1) {
          if (e.f > 0.35) count.foeSmash++;
          if (last?.k === 0) { count.plays++; if (bank) count.bank++; }
        } else {
          count.hits++;
          if (e.f > 0.35) count.smash++;
          if (e.f < -0.25) count.drop++;
          if (e.air) { count.air++; count.high += GROUND - e.y; if (turned) count.turn++; }
          if (e.air && last?.k === 1 && s.t - last.t < 22 && Math.abs(e.x - NET.x) < 150) count.block++;
        }
        last = { k: e.k, t: s.t };
        bank = false;
      }
    }
  }
  const { hits, points, plays, air } = count;
  return { smash: count.smash / hits, drop: count.drop / hits, rally: hits / points, block: count.block / count.foeSmash, touches: hits / plays, bank: count.bank / plays, turn: count.turn / air, high: count.high / air };
}

test('siatkogluty: każdy rywal gra po swojemu', (t) => {
  const style = Object.fromEntries(['kluska', 'babcia', 'cwaniak', 'mur', 'taran', 'halny'].map((id) => [id, styleOf(id)]));
  t.diagnostic(Object.entries(style).map(([id, q]) => `${id}: ścięcia ${Math.round(q.smash * 100)}%, kiwki ${Math.round(q.drop * 100)}%, odbić na punkt ${q.rally.toFixed(1)}`).join('; '));
  assert.equal(style.kluska.smash + style.babcia.smash, 0, 'Kluska i Babcia nie atakują z wyskoku');
  assert.ok(style.cwaniak.drop > 0.08, 'Cwaniak kiwa');
  assert.ok(style.taran.smash > 0.4, 'Taran ścina');
  assert.ok(style.mur.rally > style.taran.rally * 1.5, 'Mur przeciąga wymiany');
  assert.ok(style.halny.smash > 0.2 && style.halny.drop > 0, 'Halny umie jedno i drugie');
});

test('siatkogluty: rywale za Halnym różnią się stylem, a nie tylko siłą', (t) => {
  const ids = ['kominiarz', 'bandzior', 'zawiadowca', 'dzwonnik', 'lis', 'zima'];
  const style = Object.fromEntries(ids.map((id) => [id, styleOf(id, 'halny')]));
  const pc = (x) => `${Math.round(x * 100)}%`;
  t.diagnostic(ids.map((id) => `${id}: blokuje ${pc(style[id].block)} ścięć, od ściany ${pc(style[id].bank)} akcji, dotknięć na akcję ${style[id].touches.toFixed(1)}, zmiana w locie ${pc(style[id].turn)}`).join('; '));
  const rest = (id, key) => Math.max(...ids.filter((x) => x !== id).map((x) => style[x][key]));
  assert.ok(style.kominiarz.block > 0.18 && style.kominiarz.block > rest('kominiarz', 'block') * 2, 'Kominiarz blokuje');
  assert.ok(style.bandzior.bank > 0.35 && style.bandzior.bank > rest('bandzior', 'bank') * 2, 'Bandzior gra od ściany');
  assert.ok(ids.every((id) => id === 'zawiadowca' || style[id].smash < style.zawiadowca.smash), 'Zawiadowca atakuje od razu, więc ścina najczęściej');
  assert.ok(ids.every((id) => id === 'dzwonnik' || style[id].high < style.dzwonnik.high), 'Dzwonnik uderza z najwyższego miejsca');
  assert.ok(Math.min(style.lis.turn, style.zima.turn) > 0.25, 'Lis i Pani Zima zmieniają zdanie w locie');
  assert.ok(Math.max(...ids.slice(0, 4).map((id) => style[id].turn)) < 0.25, 'reszta trzyma się planu');
});

test('siatkogluty: oddani już rywale grają dokładnie tak jak wtedy, gdy powstawały zapisane wyniki', () => {
  // Użytkownik chce, żeby jego wyniki z nimi były nadal ważne. Kto zmienia fizykę, bot.js albo master.js, zmienia też ich siłę.
  const scores = {};
  for (const id of Object.keys(SCORES)) {
    scores[id] = [4, 5, 6].map((seed) => {
      const s = create(seed);
      const memory = [createBotMemory(seed + 5, 1), createBotMemory(seed + 50, id)];
      while (s.winner === null) step(s, memory.map((m, k) => bot(s, k, m)));
      return `${s.score.join(':')} ${s.t}`;
    });
  }
  assert.deepEqual(scores, SCORES);
});

const CAROLERS = ['turon', 'gwiazdor', 'smierc', 'diabel', 'aniol', 'herod'];

/** Mecze modelu człowieka z rywalem. hole: strefa, której człowiek nie broni. Zwraca udział jego punktów i to, jak gra rywal. */
function meet(id, { matches = 8, style, hole } = {}) {
  const c = { mine: 0, all: 0, hops: 0, plays: 0, sky: 0, cord: 0, near: 0 };
  for (let g = 0; g < matches; g++) {
    const me = g & 1;
    const s = create(g * 7 + (g >> 1));
    const h = createHuman(g * 31 + 5, style);
    const m = createBotMemory(g * 17 + 9, id);
    let shot = null; // ostatnie zagranie rywala
    let hop = false;
    while (s.winner === null) {
      assert.ok(s.t < 60 * 60 * 15, `${id}: mecz bez końca`);
      const input = [];
      input[1 - me] = bot(s, 1 - me, m);
      input[me] = human(s, me, h);
      if (hole && s.phase === 'rally' && shot && hole(shot.land)) input[me] = 0;
      if (m.air?.fake !== undefined && !hop) c.hops++;
      hop = m.air?.fake !== undefined;
      for (const e of step(s, input)) {
        if (e.type === 'net' && e.y === NET.top && shot) shot.cord = true;
        if (e.type === 'point') { c.all++; if (e.k === me) c.mine++; }
        if (shot && (e.type === 'ground' || (e.type === 'hit' && e.k === me)) && (e.x > NET.x ? 1 : 0) === me) {
          c.plays++;
          if (shot.cord) c.cord++;
          if (shot.top < 110) c.sky++;
          if (shot.land < 200) c.near++;
        }
        if (e.type === 'ground' || e.type === 'hit') shot = null;
        if (e.type === 'hit' && e.k !== me) shot = { top: s.ball.vy < 0 ? s.ball.y - s.ball.vy ** 2 / 4000 : s.ball.y, land: landing(s.ball) };
      }
    }
  }
  return { points: c.mine / c.all, hops: c.hops / c.all, sky: c.sky / c.plays, cord: c.cord / c.plays, near: c.near / c.plays };
}

/** Jak daleko od siatki spadnie piłka. */
function landing(ball) {
  const p = { ...ball };
  for (let k = 0; k < 600 && p.y < GROUND - BALL_R; k++) moveBall(p, null);
  return Math.abs(p.x - NET.x);
}

test('siatkogluty: kolędnicy radzą sobie z blokiem, a dla człowieka są co najmniej tak trudni jak Bandzior', (t) => {
  const ids = ['bandzior', 'zima', ...CAROLERS];
  const q = Object.fromEntries(ids.map((id) => [id, meet(id)]));
  const pc = (x) => `${Math.round(x * 100)}%`;
  t.diagnostic(`punkty człowieka, który blokuje: ${ids.map((id) => `${id} ${pc(q[id].points)}`).join(', ')}`);
  assert.ok(q.zima.points > 0.52, 'model człowieka umie blokować');
  assert.ok(q.bandzior.points < q.zima.points - 0.1, 'model potwierdza ocenę użytkownika: Bandzior jest trudniejszy od Pani Zimy');
  for (const id of CAROLERS) assert.ok(q[id].points > 0.2 && q[id].points < 0.45, `${id}: ${pc(q[id].points)} punktów`);
  assert.ok((q.aniol.points + q.herod.points) / 2 < (q.turon.points + q.gwiazdor.points) / 2, 'na końcu jest trudniej niż na początku');

  t.diagnostic(CAROLERS.map((id) => `${id}: podskoki na punkt ${q[id].hops.toFixed(2)}, pod niebo ${pc(q[id].sky)}, po taśmie ${pc(q[id].cord)}`).join('; '));
  const rest = (id, key) => Math.max(...CAROLERS.filter((x) => x !== id && x !== 'herod').map((x) => q[x][key]));
  assert.ok(q.turon.hops > 0.2 && rest('turon', 'hops') === 0, 'Turoń skacze na niby');
  assert.ok(q.gwiazdor.sky > 0.18 && q.gwiazdor.sky > rest('gwiazdor', 'sky') * 2, 'Gwiazdor gra pod niebo');
  assert.ok(q.diabel.cord > 0.17 && q.diabel.cord > rest('diabel', 'cord') * 1.4, 'Diabeł gra po taśmie');
});

test('siatkogluty: kolędnicy nie potykają się na zwykłej grze, bez bloków', (t) => {
  // Diabeł miał kiedyś tak dużą słabość do taśmy, że ledwo wygrywał ze średnim botem, a pomiar z blokiem tego nie pokazał
  const report = CAROLERS.map((id) => {
    const won = [1, 'halny'].map((foe) => {
      let n = 0;
      for (let g = 0; g < 10; g++) {
        const s = create(g);
        const me = g & 1;
        const memory = [createBotMemory(g * 5 + 1, me ? foe : id), createBotMemory(g * 5 + 2, me ? id : foe)];
        while (s.winner === null) step(s, memory.map((m, k) => bot(s, k, m)));
        if (s.winner === me) n++;
      }
      return n;
    });
    assert.ok(won[0] >= 9 && won[1] >= 7, `${id}: z botem średnim ${won[0]}/10, z Halnym ${won[1]}/10`);
    return `${id} ${won.join(' i ')}`;
  });
  t.diagnostic(`wygrane z botem średnim i z Halnym na 10: ${report.join(', ')}`);
});

test('siatkogluty: Anioł gra tam, gdzie gracz nie broni', (t) => {
  const front = meet('aniol', { style: { block: false }, hole: (x) => x < 200 });
  const deep = meet('aniol', { style: { block: false }, hole: (x) => x > 460 });
  t.diagnostic(`piłki pod siatkę: ${Math.round(front.near * 100)}%, gdy nie broni przodu, ${Math.round(deep.near * 100)}%, gdy nie broni tyłu`);
  assert.ok(front.near > deep.near * 1.8);
});
