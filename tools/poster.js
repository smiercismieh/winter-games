// Plakaty gier do menu: node tools/poster.js [id-gry …]. Zbliżenie z prawdziwego meczu botów, zapisane w games/<id>/poster.jpg.
//
// Kadr ustawia pole poster w game.json: { "seed": który mecz, "at": sekunda, "w": szerokość kadru w jednostkach świata,
// "who": numer gracza w środku kadru albo "x", "y": środek kadru }. Bez nich kadr obejmuje środek grupy.
// "stage": numer trasy w grze z trasami. Ten sam seed daje ten sam mecz.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { createApp, ROOT } from '../server/app.js';
import { ARCADE, TRIO } from '../shared/cup.js';

const SIZE = { width: 640, height: 376 };
/** Który kawałek plakatu widać w pasie trójboju: 0 lewy brzeg, 1 prawy. */
const TRIO_PARTS = { siatkogluty: 0.25, skoki: 0.36, figle: 0.49 };

export async function shoot(browser, port, id, { seed = 1, at = 8, w, x, y, who, stage } = {}, path) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 }, deviceScaleFactor: 2 });
  await page.addInitScript(([game, start]) => {
    let s = start * 7919;
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
    localStorage.setItem('gorlicjada.name', 'Plakat');
    localStorage.setItem('gorlicjada.game', game);
  }, [id, seed]);
  await page.goto(`http://localhost:${port}`);
  await page.waitForFunction(() => window.__app?.attract);
  await page.evaluate(([skip, stage, seed]) => {
    const { view, session } = window.__app.attract;
    if (stage !== undefined) session.match.state = session.sim.create(seed, session.drivers.length, { stage });
    document.head.append(Object.assign(document.createElement('style'), { textContent: '#hub, #labels, #overlay, #toast { display: none !important }' }));
    window.__app.stage.show(view, session ? session.sim.WORLD : { w: 1360, h: 800, margin: 0 });
    for (let i = 0; i < skip; i++) session?.stepMatch(session.drivers.map((d) => d(session.match.state)));
  }, [Math.max(0, at - 2) * 60, stage, seed]);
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

/** Karta trójboju: trzy ukośne pasy z plakatów jego konkurencji. */
async function triptych(browser, path, at) {
  const page = await browser.newPage({ viewport: SIZE });
  const strips = await Promise.all(TRIO.games.map(async (id) => [at[id], (await readFile(join(ROOT, 'games', id, 'poster.jpg'))).toString('base64')]));
  await page.setContent('<body style="margin:0"><canvas></canvas>');
  const jpg = await page.evaluate(async ([list, { width, height }]) => {
    const c = Object.assign(document.querySelector('canvas'), { width, height });
    const g = c.getContext('2d');
    const [strip, slant] = [width / list.length, 46];
    for (const [i, [part, b64]] of list.entries()) {
      const img = new Image();
      img.src = `data:image/jpeg;base64,${b64}`;
      await img.decode();
      const l = i ? i * strip : -slant;
      const r = i < list.length - 1 ? (i + 1) * strip : width + slant;
      const path = new Path2D(`M${l + slant / 2} 0L${r + slant / 2} 0L${r - slant / 2} ${height}L${l - slant / 2} ${height}Z`);
      g.save();
      g.clip(path);
      g.drawImage(img, (i + 0.5) * strip - part * width, 0);
      g.restore();
      if (i) { g.strokeStyle = '#fff6e4'; g.lineWidth = 9; g.beginPath(); g.moveTo(l + slant / 2, -5); g.lineTo(l - slant / 2, height + 5); g.stroke(); }
    }
    return c.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, [strips, SIZE]);
  await page.close();
  await writeFile(path, Buffer.from(jpg, 'base64'));
}

/** Karta Arcade: przechylona ściana plakatów gier, które za nią stoją. */
async function wall(browser, path, games) {
  const page = await browser.newPage({ viewport: SIZE });
  const posters = await Promise.all(games.map(async ({ id }) => (await readFile(join(ROOT, 'games', id, 'poster.jpg'))).toString('base64')));
  await page.setContent('<body style="margin:0"><canvas></canvas>');
  const jpg = await page.evaluate(async ([list, { width, height }]) => {
    const c = Object.assign(document.querySelector('canvas'), { width, height });
    const g = c.getContext('2d');
    g.fillStyle = '#131a45';
    g.fillRect(0, 0, width, height);
    const [w, h, gap] = [262, 154, 13];
    g.translate(width / 2, height * 0.4);
    g.rotate(-0.13);
    const images = await Promise.all(list.map(async (b64) => { const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode(); return img; }));
    // Rzędy po cztery karty wychodzą poza kadr, więc ściana nie ma końca
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const n = images.length;
        const img = images[(((row * 3 + col + (row & 1 ? 1 : 0)) % n) + n) % n];
        const x = (col - 0.5 + (row & 1 ? 0.5 : 0)) * (w + gap);
        const y = (row - 0.5) * (h + gap);
        g.save();
        g.beginPath(); g.roundRect(x, y, w, h, 15); g.clip();
        g.drawImage(img, x, y, w, h);
        g.restore();
        g.strokeStyle = 'rgba(255, 246, 228, .92)'; g.lineWidth = 5; g.beginPath(); g.roundRect(x, y, w, h, 15); g.stroke();
      }
    }
    return c.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, [posters, SIZE]);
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
  if (!wanted.length || wanted.includes(TRIO.id)) {
    const path = join(ROOT, 'public', `${TRIO.id}.jpg`);
    await triptych(browser, path, TRIO_PARTS);
    console.log(`  ${path}`);
  }
  const side = server.games.filter((g) => g.group === ARCADE.id);
  if (side.length && (!wanted.length || wanted.includes(ARCADE.id))) {
    const path = join(ROOT, 'public', `${ARCADE.id}.jpg`);
    await wall(browser, path, side);
    console.log(`  ${path}`);
  }
  await browser.close();
  await server.close();
  process.exit();
}
