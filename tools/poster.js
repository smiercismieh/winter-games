// Plakaty gier do menu: node tools/poster.js [id-gry …]. Zbliżenie z prawdziwego meczu botów, zapisane w games/<id>/poster.jpg.
//
// Kadr ustawia pole poster w game.json: { "seed": który mecz, "at": sekunda, "w": szerokość kadru w jednostkach świata,
// "who": numer gracza w środku kadru albo "x", "y": środek kadru }. Bez nich kadr obejmuje środek grupy.
// Ten sam seed daje ten sam mecz.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { createApp, ROOT } from '../server/app.js';

const SIZE = { width: 640, height: 376 };

export async function shoot(browser, port, id, { seed = 1, at = 8, w, x, y, who } = {}, path) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 }, deviceScaleFactor: 2 });
  await page.addInitScript(([game, start]) => {
    let s = start * 7919;
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
    localStorage.setItem('gorlicjada.name', 'Plakat');
    localStorage.setItem('gorlicjada.game', game);
  }, [id, seed]);
  await page.goto(`http://localhost:${port}`);
  await page.waitForFunction(() => window.__app?.attract);
  await page.evaluate((skip) => {
    const { view, session } = window.__app.attract;
    document.head.append(Object.assign(document.createElement('style'), { textContent: '#hub, #labels, #overlay, #toast { display: none !important }' }));
    window.__app.stage.show(view, session ? session.sim.WORLD : { w: 1360, h: 800, margin: 0 });
    for (let i = 0; i < skip; i++) session?.stepMatch(session.drivers.map((d) => d(session.match.state)));
  }, Math.max(0, at - 2) * 60);
  await page.waitForTimeout(2000);
  const clip = await page.evaluate(([width, cx, cy, one, ratio]) => {
    const { attract, stage } = window.__app;
    const { cam } = stage;
    const scale = innerWidth / (cam.right - cam.left);
    const sim = attract.session?.sim;
    const group = sim ? sim.tracked(attract.session.match.state).slice(0, attract.session.drivers.length) : [];
    const people = one === null ? group : [group[one]];
    const mid = (k) => people.reduce((a, p) => a + p[k], 0) / people.length;
    const cw = Math.min(innerWidth, (width ?? cam.right - cam.left) * scale);
    const ch = cw / ratio;
    const px = ((cx ?? (sim ? mid('x') : 680)) - cam.left) * scale;
    const py = ((cy ?? (sim ? mid('y') : 400)) - cam.top) * scale;
    return { x: Math.max(0, Math.min(innerWidth - cw, px - cw / 2)), y: Math.max(0, Math.min(innerHeight - ch, py - ch / 2)), width: cw, height: Math.min(ch, innerHeight) };
  }, [w, x, y, who ?? null, SIZE.width / SIZE.height]);
  const png = await page.screenshot({ clip });
  // Zmniejszenie do rozmiaru karty robi przeglądarka, żeby nie dokładać biblioteki do obrazków
  const jpg = await page.evaluate(async ([b64, size]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), size);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, size.width, size.height);
    return c.toDataURL('image/jpeg', 0.86).split(',')[1];
  }, [png.toString('base64'), SIZE]);
  await page.close();
  await writeFile(path, Buffer.from(jpg, 'base64'));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createApp({ port: 0, tallyFile: null, udp: 'off' });
  const wanted = process.argv.slice(2);
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
  for (const { id, poster } of [...server.games, { id: 'turniej', poster: { w: 900, y: 420 } }]) {
    if (wanted.length && !wanted.includes(id)) continue;
    const path = id === 'turniej' ? join(ROOT, 'public', 'turniej.jpg') : join(ROOT, 'games', id, 'poster.jpg');
    await shoot(browser, server.port, id, poster, path);
    console.log(`  ${path}`);
  }
  await browser.close();
  await server.close();
  process.exit();
}
