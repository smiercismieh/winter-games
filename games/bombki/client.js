// Bombki: rysowanie i dźwięk. Nocne podwórko widziane z góry, oświetlone lampkami i wybuchami.
// Plansza rysuje się rzędami, żeby choinki zasłaniały to, co za nimi.
import { Look } from '/core/cinema.js';
import { Fireworks, NearSnow, Particles, Snowfall, Spring, Sprites, bigText, glowSprite, rgb, rounded, seeded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { BLAST, CELL, COLS, FUSE, OX, OY, READY, ROWS, STORM, WORLD, at, cx, cy, rowOf, stormCell } from './sim.js';

const TAU = Math.PI * 2;
const INK = '#3a1c10';
const DOUGH = ['#e3a05c', '#c77a38', '#9a5421'];
const SHADE = ['#a81f3d', '#0b7470', '#b87205', '#5a3fb0'];
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const WRAPS = [['#d8344f', '#ffd257'], ['#2f8f6a', '#fff1d0'], ['#3c6fd1', '#ffffff'], ['#8f4fc4', '#ffd257'], ['#f0a92e', '#c22b43']];
const ITEM = { b: '#ff4d68', f: '#ff9d2b', s: '#3fa9ff', h: '#3ecf95' };
const wrapOf = (c, r) => (c * 3 + r * 7 + c * r) % WRAPS.length;
const W = COLS * CELL;
const H = ROWS * CELL;
const GLOW = PLAYER_COLORS.map((c) => rgb(c).map((v) => v * 1.25));
const LAMPS = [OX - 44, OX + W + 44].flatMap((x) => [OY + 96, OY + H - 60].map((y) => [x, y]));
const COTTAGE = [OX - 128, OY + 330];
const SLED = [OX + W + 128, OY + 372];
const STRING = ['#ffc84a', '#ff5a66', '#5ad1ff', '#6fe39a']; // lampki
const STRING_GLOW = STRING.map(rgb);

/** Lampki dookoła płotu: [x, y]. */
const BULBS = (() => {
  const out = [];
  for (let i = 0; i <= 24; i++) out.push([OX + (W * i) / 24, OY + H + 14]);
  for (let i = 17; i >= 0; i--) out.push([OX + W + 15, OY + (H * i) / 18]);
  for (let i = 0; i < 18; i++) out.push([OX - 15, OY + (H * i) / 18]);
  return out;
})();

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const sprites = new Sprites();
  const fx = new Particles(520);
  const snow = new Snowfall(0.6);
  const warm = glowSprite('rgba(255,190,96,.85)');
  const hot = PLAYER_COLORS.map((c) => glowSprite(c, 96));
  const faces = PLAYER_COLORS.map(() => ({ squash: new Spring(300, 13), step: 0, blink: 2 + Math.random() * 3, joy: 0 }));
  const falls = new Map(); // świeże zaspy spadają z góry
  const near = new NearSnow(14);
  const works = new Fireworks();
  const lamp = STRING.map((c) => glowSprite(c, 64));
  const look = new Look({
    ambient: [0.42, 0.5, 0.84], peak: 0.22, bloom: 0.68, threshold: 0.9, glint: 1.5, mist: [-900, -600, 0.2, 0.05], mistColor: [0.45, 0.55, 0.85],
    shadows: [0.012, 0, 0.05], highlights: [0.025, 0.01, 0], saturation: 1.14, contrast: 1.08, vignette: 0.5,
  });
  let prints = []; // ślady na śniegu
  let burns = []; // stopiony śnieg po wybuchach
  let souls = []; // rozbite pierniki ulatują do nieba
  let champion = null;
  let banner = null;

  const pan = (x) => (x / WORLD.w) * 2 - 1;
  const say = (text, i, life = 2.1) => { banner = { text, color: i === null ? '#8fb7ff' : PLAYER_COLORS[i], light: i === null ? '#e4efff' : LIGHT[i], age: 0, life }; };

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintYard(g, cam, warm);
    sprites.reset(cam.px);
    snow.resize(cam);
  }

  const sheens = {};
  const sheen = (color) => (sheens[color] ??= glowSprite(color, 96));
  let namesNow = [];
  function event(e) {
    const x = e.c === undefined ? e.x : cx(e.c);
    const y = e.r === undefined ? e.y : cy(e.r);
    switch (e.type) {
      case 'place':
        audio.tone({ freq: 300, to: 520, dur: 0.09, type: 'triangle', gain: 0.22, pan: pan(x) });
        audio.bell(1320, 0.03, 0.05, 0.3);
        break;
      case 'boom':
        look.jolt(0.62);
        look.wave(x, y, 1.1, 190 + Math.max(...e.arms) * 34);
        look.flash(x, y, 330, [1.4, 1.0, 0.5], 0.55, 0.42);
        burns.push({ c: e.c, r: e.r, arms: e.arms, o: e.o, age: 0 });
        if (burns.length > 14) burns.shift();
        audio.tone({ freq: 150, to: 42, dur: 0.38, type: 'sine', gain: 0.5, pan: pan(x) });
        audio.noise({ freq: 700, dur: 0.28, gain: 0.3, type: 'lowpass', pan: pan(x) });
        for (let i = 0; i < 4; i++) audio.bell(1500 + Math.random() * 1700, 0.03 + i * 0.05, 0.035, 0.4);
        fx.burst(26, { x, y, spread: TAU, speed: 430, drag: 2.6, size: 6, life: 0.8, colors: [PLAYER_COLORS[e.o], LIGHT[e.o], '#fff4c4', '#ffffff'] });
        fx.burst(9, { x, y, spread: TAU, speed: 250, g: 500, size: 11, life: 0.8, shape: 'paper', colors: [PLAYER_COLORS[e.o], LIGHT[e.o], '#ffffff'] });
        break;
      case 'gift': {
        const wrap = WRAPS[wrapOf(e.c, e.r)];
        fx.burst(13, { x, y, spread: TAU, speed: 230, g: 620, size: 13, life: 0.75, shape: 'paper', colors: [...wrap, '#fff'] });
        audio.noise({ freq: 2100, dur: 0.12, gain: 0.12, pan: pan(x) });
        break;
      }
      case 'item':
        faces[e.o].squash.v += 5;
        look.flash(x, y, 190, [1.1, 0.95, 0.5], 0.8, 0.4);
        [659, 880, 1175].forEach((f, i) => audio.bell(f, i * 0.06, 0.09, 0.4));
        fx.burst(12, { x, y, spread: TAU, speed: 170, size: 5, life: 0.6, colors: ['#ffe28a', '#ffffff', LIGHT[e.o]] });
        break;
      case 'saved':
        look.flash(x, y, 240, [0.6, 1, 1.5], 1, 0.4);
        look.wave(x, y, 0.7, 130);
        audio.tone({ freq: 900, to: 300, dur: 0.25, type: 'triangle', gain: 0.25, pan: pan(x) });
        fx.burst(18, { x, y: y - 14, spread: TAU, speed: 240, size: 7, life: 0.6, colors: ['#bfe4ff', '#ffffff'] });
        break;
      case 'die':
        look.jolt(0.8);
        look.punch(0.05, x, y);
        look.flash(x, y, 260, GLOW[e.k], 1.1, 0.6);
        souls.push({ i: e.k, x, y, age: 0 });
        audio.tone({ freq: 520, to: 90, dur: 0.5, type: 'triangle', gain: 0.3, pan: pan(x) });
        audio.noise({ freq: 900, dur: 0.2, gain: 0.2, pan: pan(x) });
        fx.burst(26, { x, y: y - 14, spread: TAU, speed: 300, g: 760, size: 9, life: 0.95, colors: [DOUGH[0], DOUGH[1], DOUGH[2], '#ffffff', PLAYER_COLORS[e.k]] });
        break;
      case 'snow':
        falls.set(e.k, 0);
        look.jolt(0.24);
        fx.burst(5, { x, y: y + 16, spread: TAU, speed: 130, drag: 3, size: 8, life: 0.45, colors: ['#ffffff', '#cfe0ff'] });
        audio.noise({ freq: 300, dur: 0.12, gain: 0.16, type: 'lowpass', pan: pan(x) });
        break;
      case 'point':
        faces[e.k].joy = 2.4;
        say(namesNow[e.k] ? `Runda dla: ${namesNow[e.k]}` : 'Koniec rundy', e.k);
        [523, 659, 784].forEach((f, i) => audio.bell(f, i * 0.1, 0.13));
        break;
      case 'draw':
        say('Remis!', null);
        audio.bell(392, 0, 0.12);
        audio.bell(370, 0.16, 0.12);
        break;
      case 'win':
        champion = e.k;
        works.start(calm ? 3 : 14, [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#8fe3ff'], { l: OX + 40, r: OX + W - 40, t: 90, b: 380, floor: WORLD.h });
        [523, 659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.3 + i * 0.12, 0.15, 1));
        for (let i = 0; i < 5; i++) fx.burst(24, { x: OX + (W * (i + 0.5)) / 5, y: OY + H, angle: -Math.PI / 2, spread: 0.9, speed: 980, g: 760, drag: 0.6, size: 13, life: 2.4, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
        break;
      default:
    }
  }

  function draw(ctx, s, frame) {
    const { dt, time, cam, ui } = frame;
    namesNow = frame.names;
    const storm = s.phase === 'play' && s.t > STORM ? 1 : 0;
    look.mist[2] += ((storm ? 0.62 : 0.2) - look.mist[2]) * Math.min(1, dt * 0.8);
    look.mist[3] = storm ? 0.16 : 0.05;
    works.update(dt, (x, y, color) => {
      look.flash(x, y, 520, rgb(color), 0.9, 0.7);
      audio.noise({ freq: 260, dur: 0.5, gain: 0.2, type: 'lowpass', pan: pan(x) });
    });
    if (champion !== null) look.follow(s.players[champion].x, s.players[champion].y - 20, 1.35);
    lightUp(s, time);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    drawTracks(ctx, s, dt);
    drawBulbs(ctx, time);

    for (const [k, age] of falls) { if (age > 0.4) falls.delete(k); else falls.set(k, age + dt); }
    if (s.phase === 'play' && s.t > STORM - 120) drawWarning(ctx, s, time);
    for (const b of s.blasts) drawBlast(ctx, b, time);

    const order = s.players.map((p, i) => i).sort((a, b) => s.players[a].y - s.players[b].y);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = s.grid[at(c, r)];
        if (ch !== '.') drawCell(ctx, ch, c, r, time);
      }
      for (const b of s.bombs) if (b.r === r) drawBomb(ctx, b, time);
      for (const i of order) if (rowOf(s.players[i].y) === r) drawPlayer(ctx, s, i, dt, time, frame);
    }

    fx.update(dt);
    fx.draw(ctx);
    drawSouls(ctx, dt);
    works.draw(ctx);

    // Zamieć gęstnieje, gdy śnieg zasypuje planszę
    snow.draw(ctx, cam, dt * (calm ? 0.5 : 1 + storm * 1.4), time, storm * 90);
    near.draw(ctx, cam, dt * (calm ? 0.4 : 1 + storm), time, 30 + storm * 260);
    if (!frame.hub) {
      s.players.forEach((p, i) => { if (p.a) drawName(ui, s, p, i, frame); });
      frame.still((c) => drawBanner(c, s, frame));
    }
  }

  /** Najpierw to, co ważne w grze, na końcu lampki na choinkach. */
  function lightUp(s, time) {
    for (const b of s.blasts) {
      const k = Math.min(1, (b.t / BLAST) * 1.6);
      look.light(cx(b.c), cy(b.r), 190, [1.5, 1.05, 0.5], 0.42 * k);
      b.arms.forEach((n, d) => {
        if (n) look.light(cx(b.c) + [0, -1, 0, 1][d] * n * CELL * 0.8, cy(b.r) + [1, 0, -1, 0][d] * n * CELL * 0.8, 150 + n * 14, GLOW[b.o], 0.55 * k);
      });
    }
    for (const b of s.bombs) {
      const left = b.t / FUSE;
      const beat = 0.5 + 0.5 * Math.sin((1 - left) * (1 - left) * 46);
      look.light(cx(b.c), cy(b.r) - 8, 110 + (1 - left) * 70, GLOW[b.o], 0.35 + (1 - left) * 0.75 * beat);
    }
    s.players.forEach((p, i) => { if (p.a) look.light(p.x, p.y, 165, [1.05, 0.9, 0.72].map((v, j) => v * 0.65 + GLOW[i][j] * 0.35), 0.62); });
    LAMPS.forEach(([x, y], i) => look.light(x, y - 40, 400, [1.4, 0.78, 0.3], 0.6 * (calm ? 1 : 0.95 + 0.05 * Math.sin(time * 5 + i * 2))));
    look.light(COTTAGE[0], COTTAGE[1] - 20, 210, [1.4, 0.8, 0.36], 0.6);
    for (let r = 1; r < ROWS; r += 2) {
      for (let c = 1; c < COLS; c += 2) {
        if (s.grid[at(c, r)] !== '#') continue;
        const i = (c + r * 3) >> 1;
        look.light(cx(c), cy(r) - 6, 104, STRING_GLOW[i % 4], calm ? 0.46 : 0.46 + 0.16 * Math.sin(time * 1.7 + i * 1.9));
      }
    }
  }

  function drawBulbs(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    LAMPS.forEach(([x, y], i) => {
      const r = 74 + (calm ? 0 : Math.sin(time * 5 + i * 2) * 4);
      ctx.drawImage(warm, x - r, y - 60 - r, r * 2, r * 2);
      ctx.drawImage(warm, x - 26, y - 86, 52, 52);
    });
    for (const x of [-24, 24]) ctx.drawImage(warm, COTTAGE[0] + x - 34, COTTAGE[1] + 6 - 34, 68, 68);
    ctx.restore();
    BULBS.forEach(([x, y], i) => {
      const on = calm ? 0.8 : champion !== null ? (Math.sin(time * 14 + i * 1.7) > 0 ? 1 : 0.25) : 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.2 - i * 0.42)) ** 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + on * 0.75;
      ctx.drawImage(lamp[i % 4], x - 26, y - 26, 52, 52);
      ctx.restore();
      ctx.fillStyle = on > 0.7 ? '#fffbe6' : STRING[i % 4];
      ctx.beginPath();
      ctx.arc(x, y, 4.4, 0, TAU);
      ctx.fill();
    });
  }

  /** Ślady stóp i stopiony śnieg. Nic nie znaczą w grze, ale plansza pamięta, co się na niej działo. */
  function drawTracks(ctx, s, dt) {
    burns = burns.filter((b) => (b.age += dt) < 7 && s.round === (b.round ??= s.round));
    for (const b of burns) {
      ctx.globalAlpha = Math.min(1, (7 - b.age) / 4) * 0.42;
      ctx.fillStyle = '#5c78bd';
      flame(ctx, cx(b.c), cy(b.r), b.arms, 24, b.c * 7 + b.r, 0);
      ctx.fill();
      ctx.fillStyle = '#86a2dc';
      flame(ctx, cx(b.c), cy(b.r), b.arms, 14, b.r * 5 + b.c, 1);
      ctx.fill();
    }
    ctx.fillStyle = '#6f8fd0';
    prints = prints.filter((q) => (q.age += dt) < 6);
    for (const q of prints) {
      ctx.globalAlpha = Math.min(1, (6 - q.age) / 3) * 0.5;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, q.side ? 6 : 4, q.side ? 3.4 : 5, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSouls(ctx, dt) {
    souls = souls.filter((g) => (g.age += dt) < 2);
    for (const g of souls) {
      const k = g.age / 2;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 6) * (1 - k) * 0.75;
      ctx.translate(g.x + Math.sin(g.age * 4) * 9, g.y + 20 - k * 120);
      ctx.fillStyle = '#eaf4ff';
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(d * 8, -24);
        ctx.quadraticCurveTo(d * 34, -58 - Math.sin(g.age * 16) * 9, d * 42, -30);
        ctx.quadraticCurveTo(d * 30, -20, d * 8, -16);
        ctx.fill();
      }
      paintCookie(ctx, g.i, 0, 0, true, false);
      ctx.strokeStyle = '#ffe9a0';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, -90, 14, 5, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWarning(ctx, s, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 9);
    for (let i = s.fill; i < Math.min(COLS * ROWS, s.fill + 5); i++) {
      const [c, r] = stormCell(s, i);
      if (s.grid[at(c, r)] === '#') continue;
      ctx.fillStyle = `rgba(45,84,170,${(0.34 - (i - s.fill) * 0.05) * (0.6 + pulse * 0.4)})`;
      ctx.beginPath();
      ctx.ellipse(cx(c), cy(r) + 6, 25, 20, 0, 0, TAU);
      ctx.fill();
    }
  }

  function drawCell(ctx, ch, c, r, time) {
    const x = cx(c);
    const y = cy(r);
    if (ch === '#') sprites.draw(ctx, `t${(c * 3 + r) % 2}`, [-40, -72, 40, 36], (g) => paintTree(g, (c * 3 + r) % 2), x, y);
    else if (ch === 'x') {
      const v = wrapOf(c, r);
      sprites.draw(ctx, `g${v}`, [-34, -44, 34, 34], (g) => paintGift(g, WRAPS[v]), x, y);
    } else if (ch === '%') {
      const age = falls.get(at(c, r));
      const k = age === undefined ? 1 : Math.min(1, age / 0.16);
      sprites.draw(ctx, 's', [-38, -44, 38, 36], paintPile, x, y - (1 - k) * 90);
    } else {
      const bob = Math.sin(time * 3.4 + c + r) * 3;
      const hue = ITEM[ch];
      ctx.fillStyle = 'rgba(18,30,84,.4)';
      ctx.beginPath();
      ctx.ellipse(x, y + 23, 17 - bob, 6, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 4 + c);
      ctx.drawImage(sheen(hue), x - 50, y - 55 + bob, 100, 100);
      ctx.restore();
      sprites.draw(ctx, `i${ch}`, [-28, -28, 28, 28], (g) => paintItem(g, ch), x, y - 5 + bob);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y - 5 + bob, 20.5, time * 2.4 + c, time * 2.4 + c + 0.8);
      ctx.stroke();
    }
  }

  function drawBomb(ctx, b, time) {
    const x = cx(b.c);
    const left = b.t / FUSE;
    const beat = Math.sin((1 - left) * (1 - left) * 46);
    const k = 1 + beat * 0.07;
    const y = cy(b.r) + 2;
    ctx.fillStyle = 'rgba(18,30,84,.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 22, 21, 7, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, 0.25 + (1 - left) * (0.6 + beat * 0.4));
    const halo = 50 + (1 - left) * 34;
    ctx.drawImage(hot[b.o], x - halo, y - halo, halo * 2, halo * 2);
    ctx.restore();
    sprites.draw(ctx, `b${b.o}`, [-28, -34, 28, 28], (g) => paintBauble(g, 0, 2, 22, PLAYER_COLORS[b.o], SHADE[b.o], LIGHT[b.o]), x, y, k);
    // Iskra na loncie zbliża się do bombki
    const sx = x + 12 * left + Math.sin(time * 30) * 1.2;
    const sy = y - 28 * k - 12 * left;
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 25 * k);
    ctx.quadraticCurveTo(x + 2, sy, sx, sy);
    ctx.stroke();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(warm, sx - 26, sy - 26, 52, 52);
    ctx.restore();
    if (!calm && Math.random() < 0.3) fx.add({ x: sx, y: sy, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 90, g: 380, size: 2.6, life: 0.35, color: '#ffe28a' });
    ctx.fillStyle = '#fff6cf';
    star(ctx, sx, sy, 6.5 + beat, 2.4, 4, time * 6);
    ctx.fill();
  }

  function drawBlast(ctx, b, time) {
    const life = b.t / BLAST;
    const k = Math.sin(Math.min(1, (1 - life) * 3.4 + 0.25) * 1.57) * Math.min(1, life * 2.6);
    const x = cx(b.c);
    const y = cy(b.r);
    const [down, left, up, right] = b.arms;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, k) * 0.42;
    const cells = [[0, 0], ...[[0, down, 1], [-1, left, 0], [0, up, -1], [1, right, 0]].flatMap(([dx, n, dy]) => Array.from({ length: n }, (_, i) => [dx * (i + 1), dy * (i + 1)]))];
    for (const [dx, dy] of cells) ctx.drawImage(hot[b.o], x + dx * CELL - 62, y + dy * CELL - 62, 124, 124);
    ctx.restore();
    const beat = Math.floor(time * 24);
    [[30, PLAYER_COLORS[b.o]], [22, '#ffb52e'], [15, '#ffe98a'], [8, '#ffffff']].forEach(([w, color], i) => {
      if (w * k < 1) return;
      ctx.fillStyle = color;
      flame(ctx, x, y, b.arms, w * k, b.c * 3 + b.r + beat * 1.3, i * 0.6);
      ctx.fill();
    });
  }

  function drawPlayer(ctx, s, i, dt, time, frame) {
    const p = s.players[i];
    if (!p.a) return;
    const f = faces[i];
    f.joy = Math.max(0, f.joy - dt);
    f.blink -= dt;
    if (f.blink < -0.12) f.blink = 1.5 + Math.random() * 3.5;
    if (p.m) {
      const was = Math.floor(f.step / Math.PI);
      f.step += dt * (9 + p.s * 1.6);
      const now = Math.floor(f.step / Math.PI);
      if (now !== was) {
        const side = p.d % 2;
        const off = now % 2 ? 6 : -6;
        prints.push({ x: p.x + (side ? 0 : off), y: p.y + 24 + (side ? off * 0.5 : 0), side, age: 0 });
        if (prints.length > 150) prints.shift();
      }
    }
    const sq = f.squash.update(dt, 0) * 0.12;
    const own = frame.slot === i;
    const hop = f.joy > 0 ? Math.abs(Math.sin(time * 9)) * 13 : p.m ? Math.abs(Math.sin(f.step)) * 4 : 0;

    ctx.fillStyle = 'rgba(18,30,84,.42)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 24, 20 - hop * 0.3, 7, 0, 0, TAU);
    ctx.fill();
    if (own && !frame.hub) {
      ctx.strokeStyle = PLAYER_COLORS[i];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 24, 26, 10, 0, 0, TAU);
      ctx.stroke();
    }
    // Postać rzuca cień w stronę przeciwną do najbliższej latarni
    const away = Math.max(-1, Math.min(1, (p.x - WORLD.w / 2) / (W / 2)));
    ctx.fillStyle = 'rgba(18,30,84,.2)';
    ctx.beginPath();
    ctx.ellipse(p.x - away * 26, p.y + 23, 38, 8, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y + 25 - hop);
    ctx.scale(1 + sq, 1 - sq);
    ctx.rotate(p.m ? Math.sin(f.step) * 0.07 : 0);
    if (p.i > 0 && ((p.i >> 2) & 1)) ctx.globalAlpha = 0.45;
    paintCookie(ctx, i, p.d, p.m ? Math.sin(f.step) : 0, f.blink < 0, f.joy > 0);
    ctx.restore();
    if (p.h || p.i > 0) {
      ctx.strokeStyle = `rgba(150,214,255,${0.65 + Math.sin(time * 5) * 0.2})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 4 - hop, 27, 34, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(190,230,255,.16)';
      ctx.fill();
    }
  }

  /** Na początku rundy każdy szuka siebie. */
  function drawName(ctx, s, p, i, frame) {
    const show = s.phase === 'ready' ? 1 : s.phase === 'play' ? 1 - (s.t - 60) / 30 : 0;
    if (show <= 0 || !frame.names[i]) return;
    ctx.globalAlpha = Math.min(1, show);
    label(ctx, frame.slot === i ? 'Ty' : frame.names[i], p.x, p.y - (p.y < OY + 80 ? -58 : 66), SHADE[i], 20);
    ctx.globalAlpha = 1;
  }

  function drawBanner(ctx, s, { dt }) {
    const y = WORLD.h / 2 + 20;
    if (s.phase === 'ready' && s.t < READY && s.round > 1) bigText(ctx, `Runda ${s.round}`, WORLD.w / 2, y, { size: 96, color: '#8fb7ff', light: '#e4efff', age: s.t / 60, life: READY / 60 });
    if (!banner) return;
    banner.age += dt;
    if (banner.age > banner.life) { banner = null; return; }
    bigText(ctx, banner.text, WORLD.w / 2, y, { size: 84, ...banner });
  }

  return { resize, event, draw, look };
}

// ---------- rysunki ----------

/** Napis na jasnej tabliczce, czytelny na każdym tle. */
function label(ctx, text, x, y, color, size) {
  ctx.font = `900 ${size}px Grandstander, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + size * 0.9;
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  rounded(ctx, x - w / 2, y - size * 0.68, w, size * 1.36, size * 0.42);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + size * 0.1);
}

/** Krzyż wybuchu z falującym brzegiem. arms: ile pól w dół, w lewo, w górę i w prawo. */
function flame(ctx, x, y, arms, w, seed, shift) {
  ctx.beginPath();
  ctx.arc(x, y, w * 1.25, 0, TAU);
  arms.forEach((n, d) => {
    if (!n) return;
    const [dx, dy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][d];
    const len = n * CELL + 12 + w * 0.6;
    const steps = 3 + n * 3;
    const put = (i, side) => {
      const q = i / steps;
      const h = w * Math.sqrt(Math.max(0, 1 - q ** 7)) * (0.94 + 0.17 * Math.sin(i * 2.1 + seed * 1.7 + side * 1.3 + d + shift)) * side;
      ctx.lineTo(x + dx * len * q - dy * h, y + dy * len * q + dx * h);
    };
    ctx.moveTo(x, y);
    for (let i = 0; i <= steps; i++) put(i, 1);
    for (let i = steps; i >= 0; i--) put(i, -1);
    ctx.closePath();
  });
}

function star(ctx, x, y, r1, r2, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n - Math.PI / 2;
    const r = i % 2 ? r2 : r1;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

function paintBauble(g, x, y, r, color, dark, light) {
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grad.addColorStop(0, light);
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  g.strokeStyle = 'rgba(40,16,30,.75)';
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = r * 0.14;
  g.beginPath();
  for (let i = -5; i <= 5; i++) g.lineTo(x + (i * r) / 5, y + r * 0.22 + (i % 2 ? r * 0.14 : -r * 0.14));
  g.stroke();
  g.restore();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.beginPath();
  g.ellipse(x - r * 0.38, y - r * 0.45, r * 0.22, r * 0.13, -0.7, 0, TAU);
  g.fill();
  g.fillStyle = '#ffd257';
  g.strokeStyle = '#8a5a12';
  g.lineWidth = r * 0.09;
  rounded(g, x - r * 0.26, y - r * 1.22, r * 0.52, r * 0.32, r * 0.08);
  g.fill();
  g.stroke();
}

function paintTree(g, kind) {
  g.fillStyle = 'rgba(18,30,84,.4)';
  g.beginPath();
  g.ellipse(2, 25, 28, 9, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#6b4327';
  g.fillRect(-6, 14, 12, 14);
  const tiers = [[29, 20, -16], [24, 0, -36], [17, -20, -58]];
  for (const [w, base, top] of tiers) {
    const grad = g.createLinearGradient(-w, 0, w, 0);
    grad.addColorStop(0, kind ? '#3f9a72' : '#38906f');
    grad.addColorStop(1, kind ? '#1d5b46' : '#195447');
    g.fillStyle = grad;
    g.strokeStyle = '#123c33';
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, top);
    g.quadraticCurveTo(w * 0.35, base - 14, w, base);
    g.quadraticCurveTo(0, base + 9, -w, base);
    g.quadraticCurveTo(-w * 0.35, base - 14, 0, top);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(0, top);
    g.quadraticCurveTo(w * 0.3, base - 16, w * 0.62, base - 9);
    g.quadraticCurveTo(w * 0.2, base - 15, 0, base - 8);
    g.quadraticCurveTo(-w * 0.24, base - 17, -w * 0.62, base - 9);
    g.quadraticCurveTo(-w * 0.3, base - 16, 0, top);
    g.fill();
  }
  const dots = kind ? [[-13, 16, 0], [10, 18, 2], [-3, -3, 1], [11, -6, 3]] : [[13, 15, 1], [-9, 18, 3], [4, 0, 0], [-11, -5, 2]];
  for (const [x, y, c] of dots) {
    g.fillStyle = PLAYER_COLORS[c];
    g.beginPath();
    g.arc(x, y, 3.6, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#ffd257';
  g.strokeStyle = '#a86a10';
  g.lineWidth = 1.5;
  star(g, 0, -60, 9, 4, 5);
  g.fill();
  g.stroke();
}

function paintGift(g, [paper, ribbon]) {
  g.fillStyle = 'rgba(18,30,84,.4)';
  rounded(g, -26, 8, 56, 24, 10);
  g.fill();
  g.strokeStyle = 'rgba(35,18,40,.8)';
  g.lineWidth = 2.5;
  const body = g.createLinearGradient(0, -16, 0, 28);
  body.addColorStop(0, paper);
  body.addColorStop(1, paper);
  g.fillStyle = body;
  rounded(g, -26, -12, 52, 40, 5);
  g.fill();
  const round = g.createLinearGradient(-26, 0, 26, 0);
  round.addColorStop(0, 'rgba(255,255,255,.3)');
  round.addColorStop(0.35, 'rgba(255,255,255,0)');
  round.addColorStop(1, 'rgba(16,6,50,.42)');
  g.fillStyle = round;
  g.fill();
  g.fillStyle = 'rgba(20,10,50,.2)';
  rounded(g, -26, -12, 52, 12, 4);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)';
  for (const [x, y] of [[-17, 8], [-17, 21], [17, 8], [17, 21]]) { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); }
  g.fillStyle = ribbon;
  g.fillRect(-5, -12, 10, 40);
  rounded(g, -26, -12, 52, 40, 5);
  g.stroke();
  g.fillStyle = paper;
  rounded(g, -29, -24, 58, 16, 5);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)';
  rounded(g, -29, -24, 58, 6, 4);
  g.fill();
  g.fillStyle = ribbon;
  g.fillRect(-6, -24, 12, 16);
  rounded(g, -29, -24, 58, 16, 5);
  g.stroke();
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, -24);
    g.bezierCurveTo(d * 6, -44, d * 24, -40, d * 18, -28);
    g.quadraticCurveTo(d * 12, -22, 0, -24);
    g.fill();
    g.stroke();
  }
}

function paintPile(g) {
  g.fillStyle = 'rgba(18,30,84,.4)';
  g.beginPath();
  g.ellipse(2, 26, 33, 9, 0, 0, TAU);
  g.fill();
  const grad = g.createLinearGradient(0, -36, 0, 32);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#a9c1ef');
  g.fillStyle = grad;
  g.strokeStyle = '#7b98d2';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-32, 28);
  g.bezierCurveTo(-36, 0, -26, -26, -8, -28);
  g.bezierCurveTo(2, -40, 22, -32, 24, -16);
  g.bezierCurveTo(34, -8, 34, 14, 32, 28);
  g.quadraticCurveTo(0, 34, -32, 28);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.beginPath();
  g.ellipse(-8, -16, 11, 6, -0.4, 0, TAU);
  g.fill();
}

function paintItem(g, ch) {
  const color = ITEM[ch];
  const orb = g.createRadialGradient(-7, -9, 2, 0, 0, 23);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.25, color);
  orb.addColorStop(1, '#141d4d');
  g.fillStyle = orb;
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 21, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ffffff';
  g.lineJoin = 'round';
  if (ch === 'b') paintBauble(g, 0, 2, 11, '#ee4a63', '#a81f3d', '#ff9aa8');
  else if (ch === 'f') { star(g, 0, 0, 15, 6, 4); g.fill(); star(g, 0, 0, 9, 4, 4, 0.785); g.fill(); }
  else if (ch === 's') { g.beginPath(); for (const [x, y] of [[4, -15], [-10, 3], [-1, 3], [-4, 15], [10, -4], [1, -4]]) g.lineTo(x, y); g.closePath(); g.fill(); }
  else { g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(7, -9, 13, -10); g.quadraticCurveTo(13, 8, 0, 15); g.quadraticCurveTo(-13, 8, -13, -10); g.quadraticCurveTo(-7, -9, 0, -14); g.fill(); }
}

/** Piernik: punkt (0, 0) między stopami. */
function paintCookie(g, i, dir, swing, blink, joy) {
  const side = dir === 1 ? -1 : dir === 3 ? 1 : 0;
  const rear = dir === 2;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const limb = (x0, y0, x1, y1, w) => {
    g.strokeStyle = INK;
    g.lineWidth = w + 5;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = DOUGH[1];
    g.lineWidth = w;
    g.stroke();
    // Lukrowa opaska
    g.strokeStyle = '#fff7ec';
    g.lineWidth = 3;
    const [mx, my] = [x0 + (x1 - x0) * 0.72, y0 + (y1 - y0) * 0.72];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [nx, ny] = [(-(y1 - y0) / len) * w * 0.42, ((x1 - x0) / len) * w * 0.42];
    g.beginPath(); g.moveTo(mx - nx, my - ny); g.lineTo(mx + nx, my + ny); g.stroke();
  };
  limb(-7, -14, -8 + swing * 3, -4 - Math.max(0, swing) * 4, 11);
  limb(7, -14, 8 + swing * 3, -4 - Math.max(0, -swing) * 4, 11);
  const armY = joy ? -40 : -18;
  limb(-11, -25, -22, armY + swing * 4, 9);
  limb(11, -25, 22, armY - swing * 4, 9);
  const grad = g.createRadialGradient(-5, -30, 3, 0, -22, 26);
  grad.addColorStop(0, DOUGH[0]);
  grad.addColorStop(1, DOUGH[1]);
  g.fillStyle = grad;
  g.strokeStyle = INK;
  g.lineWidth = 2.8;
  g.beginPath();
  g.ellipse(0, -21, 14, 14, 0, 0, TAU);
  g.fill();
  g.stroke();
  if (!rear) for (const [y, c] of [[-18, '#fff7ec'], [-11, '#fff7ec']]) { g.fillStyle = c; g.beginPath(); g.arc(side * 3, y, 2.3, 0, TAU); g.fill(); }
  // Głowa
  const head = g.createRadialGradient(-6, -52, 3, 0, -45, 21);
  head.addColorStop(0, DOUGH[0]);
  head.addColorStop(1, DOUGH[1]);
  g.fillStyle = head;
  g.strokeStyle = INK;
  g.beginPath();
  g.ellipse(0, -44, 19, 17, 0, 0, TAU);
  g.fill();
  g.stroke();
  // Szalik
  g.fillStyle = PLAYER_COLORS[i];
  g.strokeStyle = SHADE[i];
  g.lineWidth = 2;
  rounded(g, -13, -32, 26, 8, 4);
  g.fill();
  g.stroke();
  rounded(g, side < 0 ? 5 : -12, -28, 7, 14, 3);
  g.fill();
  g.stroke();
  if (!rear) {
    g.fillStyle = '#2a120a';
    const ex = side * 6;
    for (const d of [-1, 1]) {
      g.beginPath();
      if (joy || blink) { g.lineWidth = 2.6; g.strokeStyle = '#2a120a'; g.arc(ex + d * 7, -43, 3.2, Math.PI, 0); g.stroke(); }
      else { g.ellipse(ex + d * 7, -44, 2.9, 4, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + d * 7 + 1, -45.6, 1.1, 0, TAU); g.fill(); g.fillStyle = '#2a120a'; }
    }
    g.strokeStyle = '#fff7ec';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(ex * 0.8, -39, joy ? 5.5 : 4.5, 0.25, Math.PI - 0.25);
    g.stroke();
    g.fillStyle = 'rgba(238,92,92,.55)';
    for (const d of [-1, 1]) { g.beginPath(); g.arc(ex + d * 12, -38, 3, 0, TAU); g.fill(); }
  }
  // Czapka z pomponem
  g.fillStyle = PLAYER_COLORS[i];
  g.strokeStyle = SHADE[i];
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(-17, -53);
  g.bezierCurveTo(-15, -74, 15, -74, 17, -53);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#fff';
  rounded(g, -19, -57, 38, 8, 4);
  g.fill();
  g.strokeStyle = 'rgba(60,40,70,.35)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, -71, 6, 0, TAU);
  g.fill();
  g.stroke();
}

/** Podwórko dookoła planszy, rysowane raz na rozmiar okna. */
function paintYard(g, cam, warm) {
  const { film } = cam;
  const { left, right, top, bottom } = cam;
  const ground = g.createLinearGradient(0, top, 0, bottom);
  ground.addColorStop(0, film ? '#7f98da' : '#6d86c9');
  ground.addColorStop(0.5, film ? '#9db3e8' : '#90a8df');
  ground.addColorStop(1, film ? '#b3c5f0' : '#a9bdea');
  g.fillStyle = ground;
  g.fillRect(left, top, right - left, bottom - top);
  const rand = seeded(24);
  for (let i = 0; i < 46; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(58,84,160,.10)';
    g.beginPath();
    g.ellipse(left + rand() * (right - left), top + rand() * (bottom - top), 60 + rand() * 120, 16 + rand() * 26, 0, 0, TAU);
    g.fill();
  }

  // Płotek z ośnieżonych desek
  g.fillStyle = 'rgba(38,58,120,.35)';
  rounded(g, OX - 24, OY - 14, W + 56, H + 52, 26);
  g.fill();
  g.fillStyle = '#7a4a2c';
  g.strokeStyle = '#3f2215';
  g.lineWidth = 4;
  rounded(g, OX - 24, OY - 24, W + 48, H + 48, 24);
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(40,18,8,.35)';
  g.lineWidth = 2;
  for (let x = OX + 10; x < OX + W; x += 46) { g.beginPath(); g.moveTo(x, OY + H + 2); g.lineTo(x, OY + H + 22); g.stroke(); }
  g.fillStyle = '#ffffff';
  rounded(g, OX - 26, OY - 28, W + 52, 15, 8);
  g.fill();
  for (let x = OX - 10; x < OX + W; x += 60 + rand() * 60) { g.beginPath(); g.ellipse(x, OY - 16, 18 + rand() * 18, 8, 0, 0, TAU); g.fill(); }
  rounded(g, OX - 26, OY - 26, 11, H + 44, 6);
  g.fill();
  rounded(g, OX + W + 15, OY - 26, 11, H + 44, 6);
  g.fill();

  // Ubity śnieg w kratkę
  g.save();
  rounded(g, OX - 6, OY - 6, W + 12, H + 12, 10);
  g.clip();
  g.fillStyle = film ? '#9fb0dc' : '#dfe9fd';
  g.fillRect(OX - 6, OY - 6, W + 12, H + 12);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      g.fillStyle = (c + r) % 2 ? (film ? '#b3c1e6' : '#e9f1ff') : film ? '#98aadb' : '#d3e0fa';
      g.fillRect(OX + c * CELL, OY + r * CELL, CELL, CELL);
      if (rand() < 0.3) {
        g.fillStyle = 'rgba(120,150,215,.18)';
        g.beginPath();
        g.ellipse(OX + (c + 0.2 + rand() * 0.6) * CELL, OY + (r + 0.2 + rand() * 0.6) * CELL, 7 + rand() * 8, 3 + rand() * 3, 0, 0, TAU);
        g.fill();
      }
    }
  }
  const inner = g.createLinearGradient(0, OY - 6, 0, OY + 34);
  inner.addColorStop(0, 'rgba(50,74,140,.4)');
  inner.addColorStop(1, 'rgba(50,74,140,0)');
  g.fillStyle = inner;
  g.fillRect(OX - 6, OY - 6, W + 12, 40);
  g.restore();

  // Las i latarnie po bokach
  const trees = [];
  for (const [from, to] of [[left - 20, OX - 62], [OX + W + 62, right + 20]]) {
    const span = to - from;
    if (span < 8) continue;
    const count = Math.ceil((span / 74) * ((bottom - top) / 92));
    for (let i = 0; i < count; i++) {
      const [x, y] = [from + rand() * span, top + 40 + rand() * (bottom - top + 20)];
      const clear = ([a, b]) => Math.abs(x - a) > 96 || y < b - 60 || y > b + 128;
      if (clear(COTTAGE) && clear(SLED)) trees.push([x, y, 1.05 + rand() * 0.65, i % 2]);
    }
  }
  trees.push([COTTAGE[0], COTTAGE[1] + 40, 1, 'dom'], [SLED[0], SLED[1] + 20, 1, 'sanie']);
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k, kind] of trees) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    if (kind === 'dom') paintCottage(g);
    else if (kind === 'sanie') paintSled(g);
    else paintTree(g, kind);
    g.restore();
  }
  for (const x of [OX - 44, OX + W + 44]) {
    for (const y of [OY + 96, OY + H - 60]) {
      g.drawImage(warm, x - 100, y - 160, 200, 200);
      g.strokeStyle = '#26314f';
      g.lineWidth = 7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y + 30);
      g.lineTo(x, y - 46);
      g.stroke();
      g.fillStyle = '#ffe9ac';
      g.strokeStyle = '#26314f';
      g.lineWidth = 4;
      rounded(g, x - 13, y - 76, 26, 32, 7);
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(x, y - 78, 19, 8, 0, 0, TAU);
      g.fill();
    }
  }
}

/** Chatka z piernika przy płocie. */
function paintCottage(g) {
  g.lineJoin = 'round';
  g.fillStyle = 'rgba(18,30,84,.4)';
  g.beginPath();
  g.ellipse(4, 6, 76, 16, 0, 0, TAU);
  g.fill();
  const wall = g.createLinearGradient(-50, 0, 50, 0);
  wall.addColorStop(0, '#d99150');
  wall.addColorStop(1, '#a35f2a');
  g.fillStyle = wall;
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.fillRect(-48, -66, 96, 70);
  g.strokeRect(-48, -66, 96, 70);
  g.fillStyle = '#8d4a26';
  g.fillRect(24, -138, 18, 44);
  g.strokeRect(24, -138, 18, 44);
  const roof = g.createLinearGradient(0, -132, 0, -56);
  roof.addColorStop(0, '#ffffff');
  roof.addColorStop(1, '#c4d5fb');
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(0, -136);
  g.quadraticCurveTo(44, -96, 70, -62);
  g.quadraticCurveTo(56, -44, 40, -58);
  g.quadraticCurveTo(26, -42, 12, -58);
  g.quadraticCurveTo(-4, -40, -18, -58);
  g.quadraticCurveTo(-34, -42, -46, -57);
  g.quadraticCurveTo(-60, -46, -70, -62);
  g.quadraticCurveTo(-44, -96, 0, -136);
  g.fill();
  g.stroke();
  ['#ff5a66', '#ffc84a', '#6fe39a', '#5ad1ff', '#c3b0ff'].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(-36 + i * 18, -76 - Math.sin((i / 4) * Math.PI) * 22, 5, 0, TAU);
    g.fill();
  });
  for (const x of [-34, 14]) {
    g.fillStyle = '#ffe28f';
    g.fillRect(x, -44, 20, 20);
    g.strokeStyle = '#fff7ec';
    g.lineWidth = 3.5;
    g.strokeRect(x, -44, 20, 20);
    g.beginPath();
    g.moveTo(x + 10, -44); g.lineTo(x + 10, -24);
    g.moveTo(x, -34); g.lineTo(x + 20, -34);
    g.stroke();
  }
  g.fillStyle = '#7a3a20';
  g.strokeStyle = '#fff7ec';
  g.lineWidth = 3;
  rounded(g, -9, -36, 18, 40, 8);
  g.fill();
  g.stroke();
}

/** Sanie z workiem prezentów. */
function paintSled(g) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.fillStyle = 'rgba(18,30,84,.4)';
  g.beginPath();
  g.ellipse(2, 8, 72, 14, 0, 0, TAU);
  g.fill();
  for (const [x, y, k, v] of [[-26, -42, 0.9, 1], [20, -46, 1, 3], [-4, -74, 0.8, 0]]) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    paintGift(g, WRAPS[v]);
    g.restore();
  }
  g.strokeStyle = '#e9b64a';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-56, 4);
  g.lineTo(44, 4);
  g.bezierCurveTo(72, 4, 78, -26, 58, -30);
  g.moveTo(-36, 4); g.lineTo(-36, -12);
  g.moveTo(28, 4); g.lineTo(28, -12);
  g.stroke();
  const side = g.createLinearGradient(0, -34, 0, -8);
  side.addColorStop(0, '#e2415c');
  side.addColorStop(1, '#93192f');
  g.fillStyle = side;
  g.strokeStyle = '#4a0d1c';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(-60, -44);
  g.quadraticCurveTo(-48, -24, -20, -26);
  g.lineTo(44, -26);
  g.quadraticCurveTo(52, -14, 40, -9);
  g.lineTo(-44, -9);
  g.quadraticCurveTo(-62, -18, -60, -44);
  g.fill();
  g.stroke();
}
