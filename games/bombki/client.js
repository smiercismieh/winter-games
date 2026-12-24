// Bombki: rysowanie i dźwięk. Plansza z góry, lekko pod kątem, rysowana rzędami, żeby choinki zasłaniały to, co za nimi.
import { Particles, Snowfall, Spring, Sprites, glowSprite, rounded, seeded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { BLAST, CELL, COLS, FUSE, OX, OY, READY, ROWS, STORM, WORLD, at, cx, cy, rowOf, stormCell } from './sim.js';

const TAU = Math.PI * 2;
const INK = '#3a1c10';
const DOUGH = ['#e3a05c', '#c77a38', '#9a5421'];
const SHADE = ['#a81f3d', '#0b7470', '#b87205', '#5a3fb0'];
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const WRAPS = [['#d8344f', '#ffd257'], ['#2f8f6a', '#fff1d0'], ['#3c6fd1', '#ffffff'], ['#8f4fc4', '#ffd257'], ['#f0a92e', '#c22b43']];
const wrapOf = (c, r) => (c * 3 + r * 7 + c * r) % WRAPS.length;
const W = COLS * CELL;
const H = ROWS * CELL;

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const sprites = new Sprites();
  const fx = new Particles(520);
  const snow = new Snowfall(0.6);
  const warm = glowSprite('rgba(255,190,96,.85)');
  const hot = PLAYER_COLORS.map((c) => glowSprite(c, 96));
  const faces = PLAYER_COLORS.map(() => ({ squash: new Spring(300, 13), step: 0, blink: 2 + Math.random() * 3, joy: 0 }));
  const falls = new Map(); // świeże zaspy spadają z góry
  let shake = 0;
  let banner = null;

  const pan = (x) => (x / WORLD.w) * 2 - 1;
  const say = (text, color, life = 1.9) => { banner = { text, color, age: 0, life }; };

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintYard(g, cam, warm);
    sprites.reset(cam.px);
    snow.resize(cam);
  }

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
        shake = calm ? 0 : Math.min(1, shake + 0.55);
        audio.tone({ freq: 150, to: 42, dur: 0.38, type: 'sine', gain: 0.5, pan: pan(x) });
        audio.noise({ freq: 700, dur: 0.28, gain: 0.3, type: 'lowpass', pan: pan(x) });
        for (let i = 0; i < 4; i++) audio.bell(1500 + Math.random() * 1700, 0.03 + i * 0.05, 0.035, 0.4);
        fx.burst(16, { x, y, spread: TAU, speed: 330, drag: 2.4, size: 6, life: 0.7, colors: [PLAYER_COLORS[e.o], LIGHT[e.o], '#fff4c4', '#ffffff'] });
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
        [659, 880, 1175].forEach((f, i) => audio.bell(f, i * 0.06, 0.09, 0.4));
        fx.burst(12, { x, y, spread: TAU, speed: 170, size: 5, life: 0.6, colors: ['#ffe28a', '#ffffff', LIGHT[e.o]] });
        break;
      case 'saved':
        audio.tone({ freq: 900, to: 300, dur: 0.25, type: 'triangle', gain: 0.25, pan: pan(x) });
        fx.burst(18, { x, y: y - 14, spread: TAU, speed: 240, size: 7, life: 0.6, colors: ['#bfe4ff', '#ffffff'] });
        break;
      case 'die':
        audio.tone({ freq: 520, to: 90, dur: 0.5, type: 'triangle', gain: 0.3, pan: pan(x) });
        audio.noise({ freq: 900, dur: 0.2, gain: 0.2, pan: pan(x) });
        fx.burst(26, { x, y: y - 14, spread: TAU, speed: 300, g: 760, size: 9, life: 0.95, colors: [DOUGH[0], DOUGH[1], DOUGH[2], '#ffffff', PLAYER_COLORS[e.k]] });
        break;
      case 'snow':
        falls.set(e.k, 0);
        audio.noise({ freq: 300, dur: 0.12, gain: 0.16, type: 'lowpass', pan: pan(x) });
        break;
      case 'point':
        faces[e.k].joy = 2.4;
        say(namesNow[e.k] ? `Runda dla: ${namesNow[e.k]}` : 'Koniec rundy', SHADE[e.k]);
        [523, 659, 784].forEach((f, i) => audio.bell(f, i * 0.1, 0.13));
        break;
      case 'draw':
        say('Remis!', '#1b2a4a');
        audio.bell(392, 0, 0.12);
        audio.bell(370, 0.16, 0.12);
        break;
      case 'win':
        [523, 659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.3 + i * 0.12, 0.15, 1));
        for (let i = 0; i < 5; i++) fx.burst(24, { x: OX + (W * (i + 0.5)) / 5, y: OY + H, angle: -Math.PI / 2, spread: 0.9, speed: 980, g: 760, drag: 0.6, size: 13, life: 2.4, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
        break;
      default:
    }
  }

  function draw(ctx, s, frame) {
    const { dt, time, cam } = frame;
    namesNow = frame.names;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    shake = Math.max(0, shake - dt * 3.4);
    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(time * 71) * 5 * shake * shake, Math.cos(time * 63) * 5 * shake * shake);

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
    ctx.restore();

    // Zamieć gęstnieje, gdy śnieg zasypuje planszę
    const storm = s.phase === 'play' && s.t > STORM ? 1 : 0;
    snow.draw(ctx, cam, dt * (calm ? 0.5 : 1 + storm * 1.4), time, storm * 90);
    if (!frame.hub) drawBanner(ctx, s, frame);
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
      ctx.fillStyle = 'rgba(48,72,130,.22)';
      ctx.beginPath();
      ctx.ellipse(x, y + 21, 17 - bob, 6, 0, 0, TAU);
      ctx.fill();
      sprites.draw(ctx, `i${ch}`, [-26, -26, 26, 26], (g) => paintItem(g, ch), x, y - 5 + bob);
    }
  }

  function drawBomb(ctx, b, time) {
    const x = cx(b.c);
    const left = b.t / FUSE;
    const beat = Math.sin((1 - left) * (1 - left) * 46);
    const k = 1 + beat * 0.07;
    const y = cy(b.r) + 2;
    ctx.fillStyle = 'rgba(48,72,130,.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 22, 21, 7, 0, 0, TAU);
    ctx.fill();
    if (left < 0.45) {
      ctx.globalAlpha = (0.45 - left) * 1.6 * (0.6 + beat * 0.4);
      ctx.drawImage(hot[b.o], x - 52, y - 52, 104, 104);
      ctx.globalAlpha = 1;
    }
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
    ctx.drawImage(warm, sx - 17, sy - 17, 34, 34);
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
    const flick = 1 + Math.sin(time * 50 + b.c) * 0.05;
    for (const [w, color] of [[27, PLAYER_COLORS[b.o]], [21, '#ffc94f'], [12, '#fff8dc']]) {
      const h = w * k * flick;
      if (h < 1) continue;
      ctx.fillStyle = color;
      rounded(ctx, x - left * CELL - h, y - h, (left + right) * CELL + 2 * h, 2 * h, h);
      ctx.fill();
      rounded(ctx, x - h, y - up * CELL - h, 2 * h, (up + down) * CELL + 2 * h, h);
      ctx.fill();
    }
  }

  function drawPlayer(ctx, s, i, dt, time, frame) {
    const p = s.players[i];
    if (!p.a) return;
    const f = faces[i];
    f.joy = Math.max(0, f.joy - dt);
    f.blink -= dt;
    if (f.blink < -0.12) f.blink = 1.5 + Math.random() * 3.5;
    if (p.m) f.step += dt * (9 + p.s * 1.6);
    const sq = f.squash.update(dt, 0) * 0.12;
    const own = frame.slot === i;
    const hop = f.joy > 0 ? Math.abs(Math.sin(time * 9)) * 13 : p.m ? Math.abs(Math.sin(f.step)) * 4 : 0;

    ctx.fillStyle = 'rgba(48,72,130,.28)';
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
    // Na początku rundy każdy szuka siebie
    const show = s.phase === 'ready' ? 1 : s.phase === 'play' ? 1 - (s.t - 60) / 30 : 0;
    if (!frame.hub && show > 0 && frame.names[i]) {
      ctx.globalAlpha = Math.min(1, show);
      label(ctx, own ? 'Ty' : frame.names[i], p.x, p.y - (p.y < OY + 80 ? -58 : 56), SHADE[i], 20);
      ctx.globalAlpha = 1;
    }
  }

  function drawBanner(ctx, s, { dt }) {
    if (s.phase === 'ready' && s.t < READY && s.round > 1) {
      const k = Math.min(1, s.t / 10) * Math.min(1, (READY - s.t) / 12);
      ctx.globalAlpha = k;
      label(ctx, `Runda ${s.round}`, WORLD.w / 2, WORLD.h / 2 + 20 - (1 - k) * 20, '#1b2a4a', 58);
      ctx.globalAlpha = 1;
    }
    if (!banner) return;
    banner.age += dt;
    if (banner.age > banner.life) { banner = null; return; }
    const k = Math.min(1, banner.age * 6) * Math.min(1, (banner.life - banner.age) * 4);
    ctx.globalAlpha = k;
    label(ctx, banner.text, WORLD.w / 2, WORLD.h / 2 + 20 - (1 - k) * 24, banner.color, 52);
    ctx.globalAlpha = 1;
  }

  return { resize, event, draw };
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
  g.fillStyle = 'rgba(48,72,130,.25)';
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
  g.fillStyle = 'rgba(48,72,130,.25)';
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
  g.fillStyle = 'rgba(48,72,130,.25)';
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
  const color = { b: '#d8344f', f: '#e58a13', s: '#2b7fd0', h: '#2f8f6a' }[ch];
  g.fillStyle = '#ffffff';
  g.strokeStyle = color;
  g.lineWidth = 4;
  rounded(g, -21, -21, 42, 42, 13);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  g.strokeStyle = color;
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
  const { left, right, top, bottom } = cam;
  const ground = g.createLinearGradient(0, top, 0, bottom);
  ground.addColorStop(0, '#6d86c9');
  ground.addColorStop(0.5, '#90a8df');
  ground.addColorStop(1, '#a9bdea');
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
  g.fillStyle = '#dfe9fd';
  g.fillRect(OX - 6, OY - 6, W + 12, H + 12);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      g.fillStyle = (c + r) % 2 ? '#e9f1ff' : '#d3e0fa';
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

  // Lampki na płocie
  const bulbs = ['#ffd36b', '#ff7d7d', '#8fe3ff', '#9df0b0'];
  for (let i = 0, x = OX - 4; x <= OX + W + 6; x += 40, i++) {
    g.globalAlpha = 0.55;
    g.drawImage(warm, x - 15, OY + H + 1, 30, 30);
    g.globalAlpha = 1;
    g.fillStyle = bulbs[i % 4];
    g.beginPath();
    g.arc(x, OY + H + 15, 4.6, 0, TAU);
    g.fill();
  }

  // Las i latarnie po bokach
  const trees = [];
  for (const [from, to] of [[left - 20, OX - 62], [OX + W + 62, right + 20]]) {
    const span = to - from;
    if (span < 8) continue;
    const count = Math.ceil((span / 74) * ((bottom - top) / 92));
    for (let i = 0; i < count; i++) trees.push([from + rand() * span, top + 40 + rand() * (bottom - top + 20), 1.05 + rand() * 0.65, i % 2]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k, kind] of trees) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    paintTree(g, kind);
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
