// Turniej albo trójbój w prawdziwej przeglądarce: node tools/e2e.js turniej (trojboj)
// Najpierw cały krótki turniej solo z klawiatury, potem we dwoje po sieci. Mecze są przyspieszone, ostatni punkt gra się naprawdę.
import assert from 'node:assert/strict';

export async function cupScenario({ server, open, shot, status, focused, log, trio = false }) {
  const what = trio ? 'trójbój' : 'turniej';
  const dialogTitle = (page) => page.evaluate(() => document.querySelector('#dlg-title')?.textContent ?? '');
  const waitTitle = (page, text) => page.waitForFunction((x) => document.querySelector('#dlg-title')?.textContent.includes(x), text, { timeout: 60000 });
  const cupOf = (page) => page.evaluate(() => { const { play, lobby } = window.__app; return play.mode === 'net' ? lobby.match.cup : play.cup; });
  const botFor = (id) => import(`../games/${id}/bot.js`);

  // ---------- solo ----------
  const a = await open('Maciek', { viewport: { width: 1512, height: 830 } });
  await a.waitForTimeout(1500);
  await shot(a, '01-menu');
  await a.keyboard.press('Enter');
  if (!trio) {
    await waitTitle(a, 'Turniej');
    await a.waitForTimeout(350);
    await shot(a, '02-dlugosc');
    await a.keyboard.press('Enter');
  }
  await waitTitle(a, 'Zagraj solo');
  await a.keyboard.press('Enter');
  await waitTitle(a, 'Na początek');
  await a.waitForTimeout(400);
  await shot(a, '03-zasady');
  assert.match(await focused(a), /Gramy/);
  await a.keyboard.press('Enter');
  const plan = (await cupOf(a)).games;
  assert.equal(plan.length, 3);
  if (trio) assert.deepEqual(plan, ['siatkogluty', 'skoki', 'figle']);
  for (let at = 0; at < 3; at++) {
    await status(a, 'playing');
    const cup = await cupOf(a);
    assert.equal(cup.at, at);
    assert.equal(await a.evaluate(() => window.__app.play.game.id), plan[at]);
    await a.waitForTimeout(500);
    await a.evaluate(async (id) => {
      const { bot, createBotMemory } = await import(`/games/${id}/bot.js`);
      const { session } = window.__app.play;
      const memory = createBotMemory(77, 1);
      session.drivers[0] = (s) => bot(s, 0, memory);
      while (session.match.state.winner === null) for (const e of session.stepMatch(session.drivers.map((d) => d(session.match.state)))) if (e.type === 'win') session.onEvent(e);
    }, plan[at]);
    if (at < 2) {
      await waitTitle(a, 'wygrywa');
      await a.waitForTimeout(350);
      await shot(a, `04-tabela-${at + 1}`);
      assert.match(await focused(a), /Następna gra/);
      await a.keyboard.press('Enter');
    }
  }
  await a.waitForFunction(() => window.__app.play.podium, null, { timeout: 15000 });
  await a.waitForTimeout(1500);
  await shot(a, '05-podium');
  await waitTitle(a, 'Puchar zdobywa');
  await a.waitForTimeout(600);
  await shot(a, '06-puchar');
  const done = await cupOf(a);
  if (trio) assert.ok(Math.max(...done.gain) === 100 && Math.max(...done.points) <= 300, 'sto punktów za wygraną konkurencję');
  else assert.ok(Math.max(...done.gain) === 8 && Math.max(...done.points) >= 8, 'finał za podwójne punkty');
  await a.keyboard.press('Enter');
  await waitTitle(a, 'Na początek');
  assert.deepEqual((await cupOf(a)).points, trio ? [0, 0] : [0, 0, 0, 0]);
  await a.keyboard.press('ArrowDown');
  await a.keyboard.press('Enter');
  await a.waitForSelector('#hub:not([hidden])');
  log(`krótki ${what} solo z klawiatury, podium i kolejny ${what}`);

  // ---------- we dwoje po sieci ----------
  const b = await open('Brat', { viewport: { width: 1440, height: 900 } });
  await a.waitForFunction(() => window.__app.lobby.players.filter((p) => p?.online).length === 2);
  await a.evaluate(() => document.querySelector('#actions .btn').focus());
  if (!trio) {
    for (const title of ['Turniej', 'Dobrać boty']) { await a.keyboard.press('Enter'); await waitTitle(a, title); }
    await a.waitForTimeout(300);
    await shot(a, '07-boty');
  }
  await a.keyboard.press('Enter');
  await waitTitle(b, 'chce zagrać');
  await b.waitForTimeout(300);
  await shot(b, '08-zaproszenie');
  await b.keyboard.press('Enter');
  await Promise.all([a, b].map((p) => waitTitle(p, 'Na początek')));
  await b.waitForTimeout(300);
  await shot(b, '09-zasady-po-sieci');
  await b.keyboard.press('Enter');
  await b.waitForTimeout(300);
  await shot(b, '10-czekam');
  assert.match(await b.evaluate(() => document.querySelector('#overlay').textContent), /Czekam na: Maciek/);
  await a.keyboard.press('Enter');
  for (let at = 0; at < 3; at++) {
    await Promise.all([a, b].map((p) => status(p, 'playing')));
    const { session } = server.room;
    assert.equal(session.cup.at, at);
    assert.equal(session.slots.length, 2, 'we dwoje bez botów');
    await a.waitForTimeout(400);
    const mod = await botFor(session.game);
    const { match } = session;
    const copy = (x) => JSON.parse(JSON.stringify(x));
    const start = [copy(match.state), mod.createBotMemory(3, 2), mod.createBotMemory(4, 0)];
    const play = ([state, ...memory]) => match.sim.step(state, memory.map((m, i) => mod.bot(state, i, m)));
    // Boty rozgrywają mecz na sucho, a potem serwer przeskakuje do ostatnich dwóch sekund i gra je na oczach obu przeglądarek
    const dry = copy(start);
    let ticks = 0;
    while (dry[0].winner === null) { play(dry); ticks++; }
    for (let i = 0; i < ticks - 120; i++) play(start);
    match.state = start[0];
    const step = match.step.bind(match);
    match.step = () => step(start.slice(1).map((m, i) => mod.bot(match.state, i, m)));
    if (at < 2) {
      await Promise.all([a, b].map((p) => waitTitle(p, 'wygrywa')));
      await a.waitForTimeout(350);
      if (at === 0) await shot(a, '11-tabela-po-sieci');
      await a.keyboard.press('Enter');
      await a.waitForTimeout(250);
      if (at === 0) await shot(a, '12-czekam-na-brata');
      await b.keyboard.press('Enter');
    }
  }
  await Promise.all([a, b].map((p) => waitTitle(p, 'Puchar zdobywa')));
  await a.waitForTimeout(500);
  await Promise.all([shot(a, '13-podium-a'), shot(b, '13-podium-b')]);
  const cups = await a.evaluate(() => window.__app.lobby.players.reduce((n, p) => n + (p?.cups ?? 0), 0));
  assert.equal(cups, 1, 'puchar zapisany raz');
  assert.equal(await dialogTitle(a), await dialogTitle(b));
  log(`${what} we dwoje po sieci, jeden puchar`);

  await b.context().close();
  await waitTitle(a, 'utracone połączenie');
  await a.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
  await a.keyboard.press('Enter');
  await a.waitForSelector('#hub:not([hidden])');
  await a.waitForTimeout(1200);
  await shot(a, '14-menu-po-turnieju');
  assert.match(await a.evaluate(() => document.querySelector('#room').textContent), /puchary: 1|wygrane/);
  log('wyjście drugiej osoby po ostatniej grze');

  // ---------- telefon ----------
  const c = await open('Telefon', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await c.waitForTimeout(800);
  await shot(c, '15-telefon-menu');
  await c.getByRole('button', { name: /solo/ }).tap();
  if (!trio) await c.getByRole('button', { name: /Długi/ }).tap();
  await c.getByRole('button', { name: /Łatw/ }).tap();
  await waitTitle(c, 'Na początek');
  await c.waitForTimeout(400);
  await shot(c, '16-telefon-zasady');
  await c.getByRole('button', { name: /Gramy/ }).tap();
  await status(c, 'playing');
  log(`${what} na telefonie`);
}
