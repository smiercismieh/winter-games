// Wersja solo w prawdziwej przeglądarce: node tools/e2e.js solo
// Plik otwarty z dysku, bez internetu i bez serwera. Serwer działa tylko po to, żeby przenieść z niego postępy.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SOLO_FILE } from './solo.js';

export async function soloScenario({ browser, server, out, errors, shot, status, focused, log }) {
  // Sam plik w innym folderze: niczego obok siebie nie potrzebuje
  const dir = join(out, 'inny folder');
  mkdirSync(dir);
  const copy = join(dir, 'Graj solo.html');
  copyFileSync(SOLO_FILE, copy);

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await context.setOffline(true);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`solo: ${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`solo: ${m.text()}`); });
  page.on('websocket', (ws) => errors.push(`solo łączy się z ${ws.url()}`));
  page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && r.url() !== pathToFileURL(copy).href) errors.push(`solo pobiera ${r.url().slice(0, 120)}`); });
  await page.goto(pathToFileURL(copy).href);
  await page.waitForSelector('#field');
  await page.keyboard.type('Ania');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__app.attract);
  assert.ok(await page.evaluate(() => document.fonts.check('900 40px Grandstander') && [...document.fonts].some((f) => f.status === 'loaded')), 'font jest w pliku');
  await page.waitForTimeout(2500);
  await shot(page, '01-solo-menu');

  const tiles = () => page.evaluate(() => [...document.querySelectorAll('#games .tile')].map((x) => x.textContent));
  const goTo = (title) => page.evaluate((x) => [...document.querySelectorAll('#games .tile')].find((t) => t.textContent === x).focus(), title);
  const buttons = () => page.evaluate(() => [...document.querySelectorAll('#actions .btn')].map((x) => x.textContent));
  const toMenu = async () => {
    await page.evaluate(() => [...document.querySelectorAll('#overlay .btn')].at(-1).focus());
    await page.keyboard.press('Enter');
    await page.waitForSelector('#hub:not([hidden])');
  };

  const play = async (title) => {
    await goTo(title);
    assert.deepEqual(await buttons(), ['Zagraj solo'], `${title}: tylko gra solo`);
    await page.evaluate(() => document.querySelector('#actions .btn').focus());
    await page.keyboard.press('Enter');
    await page.waitForSelector('#overlay .btn');
    await page.keyboard.press('Enter');
    if (title === 'Turniej') await page.keyboard.press('Enter'); // po długości turnieju jest poziom botów
    if (['Turniej', 'Trójbój'].includes(title)) {
      await page.waitForFunction(() => window.__app.play?.intro);
      await page.waitForTimeout(200);
      await page.keyboard.press('Enter');
    }
    await status(page, 'playing');
    await page.waitForTimeout(700);
    assert.ok(await page.evaluate(() => window.__app.play.session.match.tick) > 5, `${title}: mecz idzie`);
    await shot(page, `02-${title.normalize('NFD').replace(/[^\w]/g, '').toLowerCase()}`);
    await page.keyboard.press('KeyP');
    await status(page, 'paused');
    await toMenu();
  };
  const front = await tiles();
  for (const title of front.filter((t) => t !== 'Arcade')) await play(title);
  await goTo('Arcade');
  await page.evaluate(() => document.querySelector('#actions .btn').focus());
  await page.keyboard.press('Enter');
  const shelf = await tiles();
  assert.equal(front.length - 2 + shelf.length - 1, server.games.length);
  for (const title of shelf) await play(title);
  assert.doesNotMatch(await page.evaluate(() => document.querySelector('#hub').innerText), /Wi-Fi|klawiatura|serwerem gry|2-4|osoby/);
  log('każda gra rusza z dysku, bez internetu i bez grania z innymi');

  // Postępy z gry na serwerze przechodzą do pliku
  const wins = { kluska: [11, 6] };
  const other = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const rivals = server.games.find((g) => g.rivals);
  for (const r of rivals.rivals) wins[r.id] = [11, 9];
  await other.addInitScript(([id, data]) => {
    localStorage.setItem('gorlicjada.name', 'Ania');
    localStorage.setItem('gorlicjada.game', id);
    localStorage.setItem(`gorlicjada.rivals.${id}`, data);
  }, [rivals.id, JSON.stringify(wins)]);
  const host = await other.newPage();
  host.on('pageerror', (e) => errors.push(`serwer: ${e.stack}`));
  await host.goto(`http://localhost:${server.port}`);
  await host.waitForFunction(() => window.__app?.attract && window.__app.joined);
  await host.waitForTimeout(800);
  await shot(host, '03-serwer-menu');
  await host.getByRole('button', { name: 'przenieś postępy' }).click();
  await host.waitForTimeout(300);
  await shot(host, '04-serwer-przenies');
  assert.match(await focused(host), /Zapisz do pliku/);
  const [download] = await Promise.all([host.waitForEvent('download'), host.keyboard.press('Enter')]);
  assert.equal(download.suggestedFilename(), 'gorlicjada-postepy.json');
  const saved = join(out, 'postepy.json');
  await download.saveAs(saved);
  await other.close();

  const locked = () => page.evaluate(() => [...document.querySelectorAll('.card')].filter((c) => c.disabled).length);
  await page.keyboard.press('Escape');
  await goTo(rivals.title);
  await page.getByRole('button', { name: 'Zagraj solo' }).click();
  await page.waitForSelector('.card');
  assert.equal(await locked(), rivals.rivals.length - 1);
  await page.keyboard.press('Escape');
  const load = async (files) => {
    await page.getByRole('button', { name: 'przenieś postępy' }).click();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Wczytaj z pliku' }).click()]);
    await chooser.setFiles(files);
    await page.waitForFunction(() => document.querySelector('#toast').classList.contains('on'));
    return page.evaluate(() => document.querySelector('#toast').textContent);
  };
  assert.match(await load({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') }), /To nie jest/);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(3200);
  assert.equal(await load(saved), 'Postępy wczytane');
  await page.reload();
  await page.waitForFunction(() => window.__app?.attract);
  await page.getByRole('button', { name: 'Zagraj solo' }).click();
  await page.waitForSelector('.card');
  assert.equal(await locked(), 0, 'wszyscy rywale odkryci także po ponownym otwarciu pliku');
  await page.waitForTimeout(500);
  await shot(page, '05-solo-rywale');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 1512, height: 830 });
  await page.waitForTimeout(500);
  await shot(page, '06-solo-macbook');
  log('postępy z serwera wczytane do pliku i zapamiętane');
  await context.close();
}
