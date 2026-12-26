// Test w prawdziwej przeglądarce: node tools/e2e.js [id-gry | turniej | trojboj | solo]
// Dwa okna, sama klawiatura, pełny mecz po sieci. Zrzuty ekranu trafiają do .e2e/.
import assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createApp, ROOT } from '../server/app.js';
import { cupScenario } from './e2e-cup.js';
import { soloScenario } from './e2e-solo.js';

const out = join(ROOT, '.e2e');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);

const server = await createApp({ port: 0, tallyFile: join(out, 'tally.json'), udp: 'always' });
const url = `http://localhost:${server.port}`;
const gameId = process.argv[2] ?? server.games.at(-1).id;
const many = (server.games.find((g) => g.id === gameId)?.players?.max ?? 2) > 2; // gra dla więcej niż dwóch osób
const rivals = server.games.find((g) => g.id === gameId)?.rivals; // solo z rywalami zamiast poziomów bota
const { stages, garage, field, records } = server.games.find((g) => g.id === gameId) ?? {}; // solo to kariera na kolejnych trasach
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const errors = [];
const log = (msg) => console.log(`  ok  ${msg}`);

async function open(name, options) {
  const context = await browser.newContext(options);
  await context.addInitScript((id) => localStorage.setItem('gorlicjada.game', id), gameId);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|WebSocket/.test(m.text())) errors.push(`${name}: ${m.text()}`); });
  await page.goto(url);
  await page.waitForSelector('#field');
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__app.attract);
  return page;
}

const shot = (page, name) => page.screenshot({ path: join(out, `${name}.png`) });
const info = (page) => page.evaluate(() => { const s = window.__app.play?.session; return s && { ...s.info, tick: s.match.tick, stats: s.stats }; });
const status = (page, st) => page.waitForFunction((x) => window.__app.play?.session.info.status === x, st, { timeout: 15000 });
const focused = (page) => page.evaluate(() => (document.activeElement?.matches('button') ? document.activeElement.textContent : ''));

/** Wciska klawisze za gracza: bot gry steruje przez to samo wejście co człowiek. */
const autopilot = (page, level) => page.evaluate(async ({ id, level }) => {
  const { bot, createBotMemory } = await import(`/games/${id}/bot.js`);
  const app = window.__app;
  const memory = createBotMemory(Math.floor(Math.random() * 1e6), level);
  app.input.read = () => (app.play ? bot(app.play.session.match.state, app.play.slot, memory) : 0);
}, { id: gameId, level });

/** Gdy świat ma `crop`, jego boki leżą na brzegach ekranu, a resztę zbyt szerokiego okna zasłaniają kurtyny. */
async function wallsAtEdges(page) {
  const box = await page.evaluate(() => {
    const { cam, world } = window.__app.stage;
    const scale = innerWidth / (cam.right - cam.left);
    const curtain = parseFloat(getComputedStyle(document.querySelector('#game'), '::before').width) || 0;
    return world.crop && { left: -cam.left * scale, right: (cam.right - world.w) * scale, curtain, share: (world.w * scale) / innerWidth };
  });
  if (!box) return;
  assert.ok(Math.abs(box.left - box.curtain) < 1 && Math.abs(box.right - box.curtain) < 1, `ściany boiska to brzegi obrazu: ${JSON.stringify(box)}`);
  assert.ok(box.share > (page.viewportSize().height < 500 ? 0.75 : 0.999), `boisko wypełnia ekran: ${JSON.stringify(box)}`);
}

/** F działa tylko poza grą, a Esc, które zabrała przeglądarka, i tak pauzuje i nie wyrzuca z pełnego ekranu na dobre. */
async function fullscreenScenario(page) {
  const full = (on) => page.waitForFunction((x) => !!document.fullscreenElement === x, on, { timeout: 5000 });
  const esc = () => page.evaluate(() => document.exitFullscreen()); // tyle widzi strona, gdy Esc zabierze przeglądarka
  const solo = () => page.evaluate(() => [...document.querySelectorAll('#actions .btn')].find((x) => /solo/.test(x.textContent)).focus());
  await page.keyboard.press('KeyF');
  await full(true);
  await solo();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#overlay .btn');
  await esc();
  await page.waitForSelector('#overlay', { state: 'hidden' });
  await page.keyboard.press('Enter');
  await full(true);
  await page.keyboard.press('Enter');
  await status(page, 'playing');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(300);
  await full(true);
  assert.equal((await info(page)).status, 'playing', 'F w trakcie gry nic nie robi');
  await page.keyboard.press('KeyP');
  await status(page, 'paused');
  await page.keyboard.press('KeyP');
  await status(page, 'playing');
  await full(true);
  await esc();
  await status(page, 'paused');
  await page.keyboard.press('Escape');
  assert.equal((await info(page)).status, 'paused', 'drugie Esc od razu po pierwszym nie wznawia');
  await page.waitForTimeout(300);
  await shot(page, '04-pauza-esc');
  assert.match(await focused(page), /Graj dalej/);
  await page.keyboard.press('Enter');
  await full(true);
  await status(page, 'playing');
  await esc();
  await status(page, 'paused');
  await page.getByRole('button', { name: 'Zostań w oknie' }).click();
  await page.evaluate(() => document.querySelector('#overlay .btn').focus());
  await page.keyboard.press('Enter');
  await status(page, 'playing');
  await full(false);
  await page.keyboard.press('KeyP');
  await page.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await page.keyboard.press('Enter');
  await page.waitForSelector('#hub:not([hidden])');
  log('pełny ekran, F i Esc');
}

/** Wygrana z pierwszym rywalem odsłania drugiego, a postęp zostaje po odświeżeniu strony. */
async function rivalScenario(page) {
  const solo = () => page.evaluate(() => [...document.querySelectorAll('#actions .btn')].find((x) => /solo/.test(x.textContent)).focus());
  const locked = () => page.evaluate(() => [...document.querySelectorAll('.card')].filter((c) => c.disabled).length);
  await solo();
  await page.keyboard.press('Enter');
  assert.match(await focused(page), new RegExp(rivals[0].name));
  assert.equal(await locked(), rivals.length - 1);
  await page.keyboard.press('ArrowRight');
  assert.match(await focused(page), new RegExp(rivals[0].name), 'zakrytego rywala nie da się wybrać');
  await page.keyboard.press('Enter');
  await status(page, 'playing');
  await autopilot(page, 2);
  await page.evaluate(() => { window.__app.play.session.match.state.score = [10, 0]; }); // siatkówka: do wygranej jeden punkt
  await page.waitForFunction(() => window.__app.play?.showResult, null, { timeout: 120000 });
  await page.waitForTimeout(300);
  await shot(page, '15-rywal-wynik');
  assert.match(await focused(page), /Następny rywal/);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.card');
  await page.waitForTimeout(400);
  await shot(page, '16-rywale');
  await page.reload();
  await page.waitForFunction(() => window.__app?.attract);
  await solo();
  await page.keyboard.press('Enter');
  assert.match(await focused(page), new RegExp(rivals[1].name), 'po odświeżeniu czeka drugi rywal');
  assert.equal(await locked(), rivals.length - 2);
  await page.keyboard.press('Enter');
  await status(page, 'countdown');
  await page.waitForTimeout(1200);
  await shot(page, '17-rywal-start');
  assert.equal(await page.evaluate(() => document.querySelector('.side.right .name').textContent), rivals[1].name);
  await status(page, 'playing');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#overlay .btn');
  await page.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await page.keyboard.press('Enter');
  await page.waitForSelector('#hub:not([hidden])');
  log('rywale po kolei i zapamiętany postęp');
  if (server.games.find((g) => g.id === gameId).sides) await sideScenario(page, solo);
}

/** Gra po prawej: strona zmienia się przyciskiem w oknie rywali, a wygrana zapisuje się tak samo jak po lewej. */
async function sideScenario(page, solo) {
  const flip = async (label) => {
    await page.keyboard.press('ArrowDown');
    while (!/Strona/.test(await focused(page))) await page.keyboard.press(/Wróć/.test(await focused(page)) ? 'ArrowLeft' : 'ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await focused(page), label, 'zaznaczenie zostaje na przycisku');
  };
  await solo();
  await page.keyboard.press('Enter');
  await flip('Strona: prawa');
  await page.waitForTimeout(300);
  await shot(page, '18-strona');
  await page.getByRole('button', { name: new RegExp(rivals[1].name) }).click();
  await status(page, 'countdown');
  await page.waitForTimeout(1200);
  await shot(page, '19-po-prawej');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.side .name')].map((x) => x.textContent)), [rivals[1].name, 'Maciek']);
  await status(page, 'playing');
  const moved = await page.evaluate(async () => {
    const { state } = window.__app.play.session.match;
    const before = state.blobs.map((b) => b.x);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
    await new Promise((r) => setTimeout(r, 250));
    dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight' }));
    return window.__app.play.session.match.state.blobs[1].x - before[1];
  });
  assert.ok(moved > 40, `strzałka rusza glutem po prawej: ${moved}`);
  await autopilot(page, 2);
  await page.evaluate(() => { window.__app.play.session.match.state.score = [0, 10]; });
  await page.waitForFunction(() => window.__app.play?.showResult, null, { timeout: 120000 });
  await page.waitForTimeout(300);
  await shot(page, '20-po-prawej-wynik');
  assert.match(await focused(page), /Następny rywal/, 'wygrana po prawej liczy się tak samo');
  const saved = await page.evaluate((id) => JSON.parse(localStorage.getItem(`gorlicjada.rivals.${id}`)), gameId);
  assert.ok(saved[rivals[1].id][0] >= 11 && saved[rivals[1].id][1] < saved[rivals[1].id][0], `zapis: mój wynik pierwszy, ${saved[rivals[1].id]}`);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.card');
  await flip('Strona: lewa');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#overlay', { state: 'hidden' });
  await page.reload(); // wyłącza autopilota
  await page.waitForFunction(() => window.__app?.attract);
  log('gra solo po prawej stronie');
}

/** Podium otwiera następną trasę, nagroda kupuje auto, a kariera zostaje po odświeżeniu strony. */
async function careerScenario(page) {
  const solo = () => page.evaluate(() => [...document.querySelectorAll('#actions .btn')].find((x) => /solo/.test(x.textContent)).focus());
  const locked = () => page.evaluate(() => [...document.querySelectorAll('.card')].filter((c) => c.disabled).length);
  await solo();
  await page.keyboard.press('Enter');
  assert.match(await focused(page), new RegExp(stages[0].name));
  assert.equal(await locked(), stages.length - 1);
  await page.keyboard.press('Enter');
  await status(page, 'playing');
  // Bot wygrywa wyścig na sucho, a przeglądarka dogrywa ostatnie sekundy
  await page.evaluate(async ({ id, field }) => {
    const { session } = window.__app.play;
    const { sim } = session;
    const { bot, createBotMemory } = await import(`/games/${id}/bot.js`);
    const race = (seed, limit = Infinity) => {
      const s = sim.create(seed, 1, { stage: 0, car: 0, career: true });
      const memory = createBotMemory(seed, 2);
      let t = 0;
      while (s.winner === null && t < limit) { sim.step(s, [bot(s, 0, memory)]); t++; }
      return { s, memory, t };
    };
    for (let seed = 1; ; seed++) {
      const { s, t } = race(seed);
      if (s.score[0] !== field - 1) continue;
      const last = race(seed, t - 150);
      session.match.state = last.s;
      session.drivers[0] = (state) => bot(state, 0, last.memory);
      return;
    }
  }, { id: gameId, field });
  await page.waitForFunction(() => window.__app.play?.showResult, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  await shot(page, '15-kariera-wynik');
  assert.match(await page.evaluate(() => document.querySelector('#dlg-title').textContent), /^1\. miejsce/);
  assert.match(await focused(page), new RegExp(stages[1].name));
  await page.keyboard.press('Enter');
  await status(page, 'playing');
  assert.equal(await page.evaluate(() => window.__app.play.session.match.state.m), 1);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#overlay .btn');
  await page.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await page.keyboard.press('Enter');
  await page.waitForSelector('#hub:not([hidden])');
  await page.reload();
  await page.waitForFunction(() => window.__app?.attract);
  await solo();
  await page.keyboard.press('Enter');
  assert.match(await focused(page), new RegExp(stages[1].name), 'po odświeżeniu czeka druga trasa');
  assert.equal(await locked(), stages.length - 2);
  await page.waitForTimeout(400);
  await shot(page, '16-kariera');
  if (records) assert.match(await page.evaluate(() => document.querySelector('.card').textContent), /rekord \d+(,\d)?\s\S+$/, 'karta pokazuje własny rekord');
  if (garage) {
    await page.keyboard.press('ArrowDown');
    assert.match(await focused(page), /Garaż/);
    await page.keyboard.press('Enter');
    assert.match(await focused(page), new RegExp(garage[0].name));
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await shot(page, '17-garaz');
    assert.match(await focused(page), new RegExp(`${garage[1].name}jedziesz`), 'nagroda za wygraną starcza na drugie auto');
    await page.keyboard.press('Escape');
  }
  await page.keyboard.press('Escape');
  assert.match(await focused(page), /solo/);
  log(`kariera: podium, następna trasa${garage ? ', garaż' : ''} i zapamiętany postęp`);
}

/** Kafel Arcade: Enter otwiera półkę, Esc wraca. */
async function arcadeScenario(page) {
  const tiles = () => page.evaluate(() => [...document.querySelectorAll('#games .tile')].map((x) => x.textContent));
  const goTo = (text) => page.evaluate((x) => [...document.querySelectorAll('#games .tile')].find((t) => t.textContent === x).focus(), text);
  const start = await page.evaluate(() => window.__app.selected.title);
  if (!(await tiles()).includes('Arcade')) await page.keyboard.press('Escape');
  const front = await tiles();
  assert.equal(front.at(-1), 'Arcade');
  await goTo('Arcade');
  await page.waitForTimeout(700);
  await shot(page, '18-arcade');
  await page.keyboard.press('Enter');
  const inside = await tiles();
  assert.deepEqual(inside, [...server.games.filter((g) => g.group === 'arcade').map((g) => g.title), 'Turniej']);
  assert.equal(await focused(page), inside[0]);
  await page.keyboard.press('ArrowRight');
  assert.equal(await focused(page), inside[1]);
  await page.waitForTimeout(700);
  await shot(page, '19-arcade-w-srodku');
  await page.keyboard.press('Escape');
  assert.equal(await focused(page), 'Arcade');
  assert.deepEqual(await tiles(), front);
  await page.keyboard.press('Enter');
  assert.equal(await focused(page), inside[1], 'półka pamięta ostatnią grę');
  if (!inside.includes(start)) await page.keyboard.press('Escape');
  await goTo(start);
  log('kafel Arcade');
}

async function gameScenario() {
  const a = await open('Maciek', { viewport: { width: 1440, height: 900 } });
  await a.reload();
  await a.waitForFunction(() => window.__app?.attract && window.__app.online);
  await a.waitForTimeout(2500);
  await shot(a, '01-menu-solo');
  assert.match(await focused(a), /solo/, 'po starcie zaznaczony jest pierwszy przycisk');

  // Solo, sama klawiatura
  await a.keyboard.press('Enter');
  await a.waitForTimeout(400);
  await shot(a, '02-poziom');
  if (!rivals && !stages) await a.keyboard.press('ArrowDown');
  await a.keyboard.press('Enter');
  await status(a, 'countdown');
  await a.waitForTimeout(700);
  await shot(a, '03-odliczanie');
  await status(a, 'playing');
  await a.keyboard.press('Escape');
  await status(a, 'paused');
  await shot(a, '04-pauza');
  await a.keyboard.press('ArrowUp');
  assert.match(await focused(a), /menu|dalej/i);
  await a.keyboard.press('Escape');
  await status(a, 'countdown');
  await a.keyboard.press('KeyP');
  await a.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await a.keyboard.press('Enter');
  await a.waitForSelector('#hub:not([hidden])');
  log('menu i solo z klawiatury');
  await fullscreenScenario(a);
  if (rivals) await rivalScenario(a);
  if (stages) await careerScenario(a);
  await arcadeScenario(a);

  // Dwie osoby na jednej klawiaturze: każda steruje swoją postacią
  await a.evaluate(() => [...document.querySelectorAll('#actions .btn')].find((x) => /klawiatura/.test(x.textContent)).focus());
  await a.keyboard.press('Enter');
  if (many) await a.keyboard.press('Enter'); // bez botów
  await status(a, 'playing');
  await a.waitForTimeout(300);
  await shot(a, '04-jedna-klawiatura');
  const inputs = await a.evaluate(() => {
    const seen = [];
    const { input } = window.__app;
    for (const code of ['KeyD', 'ArrowLeft']) {
      dispatchEvent(new KeyboardEvent('keydown', { code }));
      seen.push([input.held[0], input.held[1]]);
      dispatchEvent(new KeyboardEvent('keyup', { code }));
    }
    return seen;
  });
  assert.deepEqual(inputs, [[2, 0], [0, 1]]);
  await a.keyboard.press('Escape');
  await a.keyboard.press('ArrowUp');
  await a.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await a.keyboard.press('Enter');
  await a.waitForSelector('#hub:not([hidden])');
  log('dwie osoby na jednej klawiaturze');

  // Drugi gracz dołącza i gramy po sieci
  const b = await open('Brat', { viewport: { width: 1512, height: 830 } }); // MacBook z paskiem przeglądarki
  await a.waitForFunction(() => window.__app.lobby.players.filter((p) => p?.online).length === 2);
  await a.waitForTimeout(600);
  await shot(a, '05-menu-we-dwoje');
  await a.evaluate(() => document.querySelector('#actions .btn').focus());
  await a.keyboard.press('Enter');
  if (many) await a.keyboard.press('Enter'); // bez botów
  await b.waitForSelector('#overlay .btn');
  await b.waitForTimeout(300);
  await Promise.all([shot(a, '06-czekam'), shot(b, '06-zaproszenie')]);
  await b.keyboard.press('Enter');
  await Promise.all([status(a, 'playing'), status(b, 'playing')]);
  log('zaproszenie i start meczu');
  for (const page of [a, b]) await wallsAtEdges(page);

  await autopilot(a, 1);
  await autopilot(b, 0);
  await a.waitForTimeout(4000);
  for (let i = 1; i <= 4; i++) {
    await Promise.all([shot(a, `07-mecz-a${i}`), shot(b, `07-mecz-b${i}`)]);
    await a.waitForTimeout(1300);
  }
  const [ia, ib] = [await info(a), await info(b)];
  const channels = await Promise.all([a, b].map((p) => p.evaluate(() => window.__app.conn.fastLink.fresh)));
  assert.deepEqual(channels, [true, true], 'mecz idzie szybkim kanałem UDP');
  assert.ok(Math.abs(ia.tick - ib.tick) < 20, `zegary obu graczy są blisko: ${ia.tick} i ${ib.tick}`);
  if (!field) assert.deepEqual(ia.score, ib.score); // miejsca w stawce zmieniają się co chwilę
  console.log('      wyprzedzenie i poprawki predykcji:', JSON.stringify(ia.stats), JSON.stringify(ib.stats));
  log('oba okna widzą ten sam mecz');

  await b.keyboard.press('Escape');
  await Promise.all([status(a, 'paused'), status(b, 'paused')]);
  await a.waitForTimeout(300);
  await shot(a, '08-pauza-drugiego');
  await b.keyboard.press('Escape');
  await status(a, 'playing');
  log('pauza i wznowienie');

  await b.reload();
  await a.waitForTimeout(250);
  await Promise.all([status(a, 'playing'), status(b, 'playing')]);
  await autopilot(b, 0);
  log('powrót do meczu po odświeżeniu strony');

  // Do końca meczu, przyspieszonego przez serwer
  const { match } = server.room.session;
  const mod = await import(`../games/${gameId}/bot.js`);
  const memory = [mod.createBotMemory(11, 2), mod.createBotMemory(12, 0)];
  for (let i = 0; i < 400000 && match.state.winner === null; i++) {
    const inputs = [mod.bot(match.state, 0, memory[0]), mod.bot(match.state, 1, memory[1])];
    const again = JSON.parse(JSON.stringify(match.state));
    match.sim.step(match.state, inputs);
    if (match.state.winner !== null) { match.state = again; break; } // ostatni punkt rozgrywają przeglądarki
  }
  const end = Date.now() + 240000;
  while (Date.now() < end && !(await a.evaluate(() => window.__app.play?.showResult))) await a.waitForTimeout(400);
  await a.waitForTimeout(400);
  await Promise.all([shot(a, '09-wynik-a'), shot(b, '09-wynik-b')]);
  assert.equal((await info(a)).status, 'over');
  const wins = await a.evaluate(() => window.__app.lobby.players.map((p) => p?.wins ?? 0));
  assert.equal(wins[0] + wins[1], 1, 'wygrana zapisana raz');
  await a.keyboard.press('Enter');
  await b.waitForTimeout(400);
  await shot(b, '10-rewanz');
  await b.keyboard.press('Enter');
  await Promise.all([status(a, 'countdown'), status(b, 'countdown')]);
  assert.deepEqual((await info(a)).score, [0, 0]);
  log('koniec meczu, zapis wygranej i rewanż');

  await b.context().close();
  await a.waitForSelector('#overlay .btn');
  await a.waitForTimeout(300);
  await shot(a, '11-rozlaczony');
  if (many) {
    // W większej grze miejsce może przejąć bot, a mecz toczy się dalej
    await a.keyboard.press('Enter');
    await status(a, 'playing');
    await a.keyboard.press('Escape');
    await a.waitForSelector('#overlay .btn');
    await a.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  }
  await a.keyboard.press('Enter');
  await a.waitForSelector('#hub:not([hidden])');
  log('rozłączenie drugiego gracza');

  // Zaproszenie w trakcie gry solo wstrzymuje ją i przenosi do wspólnego meczu
  const d = await open('Brat', { viewport: { width: 1280, height: 720 } });
  await a.waitForFunction(() => window.__app.lobby.players.filter((p) => p?.online).length === 2);
  await d.evaluate(() => [...document.querySelectorAll('#actions .btn')].find((x) => /solo/.test(x.textContent)).focus());
  await d.keyboard.press('Enter');
  await d.keyboard.press('Enter');
  await status(d, 'playing');
  await a.evaluate(() => document.querySelector('#actions .btn').focus());
  await a.keyboard.press('Enter');
  if (many) await a.keyboard.press('Enter');
  await status(d, 'paused');
  assert.match(await focused(d), /Gramy/);
  await d.keyboard.press('Enter');
  await status(a, 'playing');
  assert.equal(await d.evaluate(() => window.__app.play.mode), 'net');
  await d.context().close();
  await a.waitForSelector('#overlay .btn');
  await a.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await a.keyboard.press('Enter');
  await a.waitForSelector('#hub:not([hidden])');
  log('zaproszenie w trakcie gry solo');

  // Telefon
  const c = await open('Telefon', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await c.waitForTimeout(1200);
  await shot(c, '12-telefon-menu');
  await c.getByRole('button', { name: /solo/ }).tap();
  await c.getByRole('button', { name: rivals ? rivals[0].name : stages ? new RegExp(stages[0].name.replace(/\s/g, '\\s')) : /Łatw/ }).tap();
  await status(c, 'playing');
  await wallsAtEdges(c);
  await c.waitForTimeout(600);
  await shot(c, '13-telefon-gra');
  // Gesty systemowe: stuknięcia i przytrzymanie nie mogą powiększać ani zaznaczać, a przyciski mają działać
  const gestures = await c.evaluate(() => {
    const blocked = (sel, type) => {
      const el = document.querySelector(sel);
      const touch = new Touch({ identifier: 1, target: el, clientX: 5, clientY: 5 });
      return !el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: [touch], targetTouches: [touch], changedTouches: [touch] }));
    };
    const css = (sel) => { const s = getComputedStyle(document.querySelector(sel)); return [s.touchAction, s.userSelect || s.webkitUserSelect]; };
    return {
      canvas: blocked('#stage', 'touchstart'), pad: blocked('.touch-key', 'touchstart'), end: blocked('.touch-key', 'touchend'), pause: blocked('#pause-btn', 'touchstart'),
      css: [css('#stage'), css('.touch-pad')],
      menu: !document.querySelector('#stage').dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true })),
    };
  });
  assert.deepEqual(gestures, { canvas: true, pad: true, end: true, pause: false, css: [['none', 'none'], ['none', 'none']], menu: true });
  await c.locator('.touch-actions .touch-key').first().tap();
  await c.locator('.touch-actions .touch-key').first().tap();
  assert.equal(await c.evaluate(() => visualViewport.scale), 1);
  await c.setViewportSize({ width: 390, height: 844 });
  await c.waitForTimeout(300);
  await shot(c, '14-telefon-pion');
  log('telefon i gesty systemowe');
}

try {
  if (['turniej', 'trojboj'].includes(gameId)) await cupScenario({ server, open, shot, status, focused, log, trio: gameId === 'trojboj' });
  else if (gameId === 'solo') await soloScenario({ browser, server, out, errors, shot, status, focused, log });
  else await gameScenario();
  assert.deepEqual(errors, []);
  console.log(`\nWszystko działa. Zrzuty: ${out}`);
} catch (e) {
  console.error('\nBŁĄD', e, errors);
  // Ostatni widok każdego okna, żeby było widać, na czym stanęło
  for (const [i, page] of browser.contexts().flatMap((x) => x.pages()).entries()) await shot(page, `blad-${i + 1}`).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
  process.exit(); // biblioteka UDP trzyma własne wątki
}
