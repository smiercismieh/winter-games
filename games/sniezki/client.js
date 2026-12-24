// Śnieżna bitwa: rysowanie i dźwięk.
import { Look } from '/core/cinema.js';
import { Fireworks, NearSnow, Particles, Snowfall, Spring, Sprites, bigText, glowSprite, rgb, ribbon, rounded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { BRICK, CHARGE, GRAVITY, GROUND, MAX_AMMO, MIDDLE, PACK, WALL_COLS, WALL_ROWS, WORLD, brickX, brickY, handOf, throwOf } from './sim.js';
import { CABIN, CHIMNEY, HORIZON, SUN, paintScene } from './scene.js';

const TAU = Math.PI * 2;
const INK = '#1c2747';
const SHADE = ['#a81f3d', '#0b7470'];
const LIGHT = ['#ff9aa8', '#8ff0e2'];
const GLOW = PLAYER_COLORS.map(rgb);
const HATS = [['#2f6fc4', '#1d4684'], ['#f0932b', '#b05f10']];

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const sprites = new Sprites();
  const fx = new Particles(420);
  const snow = new Snowfall(0.45);
  const sun = glowSprite('rgba(255,236,170,.95)', 128);
  const kids = [0, 1].map(() => ({ squash: new Spring(300, 14), hat: new Spring(90, 7), low: 0, arm: 0, step: 0, blink: 2, joy: 0, sad: 0 }));
  const near = new NearSnow(9);
  const works = new Fireworks();
  const look = new Look({
    sky: 'day', horizon: HORIZON, sun: [SUN[0], SUN[1], 27, 0.8], ambient: [0.84, 0.89, 1], peak: 0.3, bloom: 0.62, threshold: 0.98, glint: 2.4, cloud: 0.2,
    mist: [HORIZON - 60, GROUND + 60, 0.3, 0.05], mistColor: [1, 0.95, 0.92], beam: [SUN[0], SUN[1], 0.13, 760], beamColor: [1, 0.8, 0.52],
    shadows: [0, 0.008, 0.05], highlights: [0.03, 0.015, -0.01], saturation: 1.14, contrast: 1.1, vignette: 0.32,
  });
  const trails = new Map(); // smugi za śnieżkami
  let champion = null;
  let smoke = [];
  let rise = 1; // murki wyrastają z ziemi
  let hits = []; // napisy +1

  const pan = (x) => (x / WORLD.w) * 2 - 1;

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintScene(g, cam, sun);
    sprites.reset(cam.px);
    snow.resize(cam);
  }

  function event(e) {
    switch (e.type) {
      case 'throw':
        kids[e.k].arm = 1;
        kids[e.k].squash.v += 3;
        audio.noise({ freq: 900 + e.power * 1500, dur: 0.16, gain: 0.13, pan: pan(e.x), attack: 0.02 });
        audio.tone({ freq: 320, to: 620 + e.power * 300, dur: 0.12, type: 'triangle', gain: 0.12, pan: pan(e.x) });
        break;
      case 'splat': {
        const big = e.r > 20;
        const n = big ? 34 : 18;
        look.flash(e.x, e.y, big ? 210 : 130, [0.9, 0.95, 1.2], 0.5, 0.22);
        if (big) { look.jolt(0.45); look.wave(e.x, e.y, 0.9, 190); }
        for (let i = 0; i < (big ? 6 : 3); i++) fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 130, vy: -20 - Math.random() * 70, drag: 2, size: big ? 30 : 19, life: 0.7, shape: 'puff' });
        fx.burst(n, { x: e.x, y: e.y, spread: TAU, speed: big ? 340 : 250, g: 620, size: e.r * 0.5, life: 0.6, floor: GROUND + 4, colors: ['#ffffff', '#e3efff', '#c4daf8'] });
        audio.noise({ freq: e.what === 'wall' ? 520 : 760, dur: 0.12, gain: e.what === 'ground' ? 0.12 : 0.24, type: 'lowpass', pan: pan(e.x) });
        audio.noise({ freq: 2600, dur: 0.05, gain: 0.07, pan: pan(e.x) });
        break;
      }
      case 'clash':
        look.wave(e.x, e.y, 1, 200);
        look.jolt(0.35);
        look.flash(e.x, e.y, 240, [1.3, 1.1, 0.6], 1, 0.35);
        for (let i = 0; i < 5; i++) fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 190, vy: (Math.random() - 0.5) * 150, drag: 2, size: 26, life: 0.8, shape: 'puff' });
        fx.burst(22, { x: e.x, y: e.y, spread: TAU, speed: 260, g: 300, size: 6, life: 0.6, colors: ['#ffffff', '#ffe28a', '#cfe4ff'] });
        audio.bell(1175, 0, 0.12, 0.4);
        audio.noise({ freq: 1500, dur: 0.1, gain: 0.2, pan: pan(e.x) });
        break;
      case 'brick':
        fx.burst(12, { x: e.x, y: e.y, spread: TAU, speed: 200, g: 800, size: 9, life: 0.7, floor: GROUND + 4, colors: ['#ffffff', '#b9d3f6'] });
        audio.tone({ freq: 170, to: 70, dur: 0.16, type: 'triangle', gain: 0.25, pan: pan(e.x) });
        break;
      case 'packed':
        kids[e.o].squash.v += 2;
        audio.tone({ freq: 480 + (e.k % 4) * 90, to: 700 + (e.k % 4) * 90, dur: 0.07, type: 'triangle', gain: 0.13, pan: pan(e.x) });
        break;
      case 'hit':
        look.jolt(0.8);
        look.wave(e.x, e.y, 1.3, 250);
        look.punch(0.04, e.x, e.y);
        look.flash(e.x, e.y, 330, GLOW[1 - e.k].map((v) => v + 0.35), 0.9, 0.45);
        kids[e.k].squash.v -= 9;
        kids[e.k].hat.v += 14;
        kids[e.k].sad = 1.1;
        kids[1 - e.k].joy = 1.1;
        hits.push({ x: e.x, y: e.y - 46, age: 0, k: 1 - e.k });
        fx.burst(9, { x: e.x, y: e.y, spread: TAU, speed: 250, size: 7, life: 0.6, colors: ['#ffe28a', '#ffc44d'] });
        audio.tone({ freq: 250, to: 90, dur: 0.2, type: 'triangle', gain: 0.42, pan: pan(e.x) });
        audio.bell(e.k ? 659 : 587, 0.05, 0.14, 0.6);
        audio.bell(e.k ? 988 : 880, 0.14, 0.12, 0.7);
        break;
      case 'jump':
        kids[e.k].squash.v += 4.4;
        fx.burst(6, { x: e.x, y: GROUND, spread: 2.6, speed: 140, g: 500, size: 6, life: 0.4 });
        audio.tone({ freq: 230, to: 440, dur: 0.11, gain: 0.11, pan: pan(e.x) });
        break;
      case 'land':
        kids[e.k].squash.v -= 4;
        fx.burst(8, { x: e.x, y: GROUND, spread: 2.9, speed: 160, g: 620, size: 6, life: 0.45 });
        audio.noise({ freq: 420, dur: 0.09, gain: 0.09, type: 'lowpass', pan: pan(e.x) });
        break;
      case 'sleigh':
        look.flash(MIDDLE, 90, 700, [1.1, 0.85, 0.5], 0.4, 0.9);
        for (let i = 0; i < 10; i++) audio.bell(i % 2 ? 2093 : 2349, i * 0.13, 0.05, 0.3);
        break;
      case 'gift':
        kids[e.o].squash.v += 5;
        kids[e.o].joy = 0.7;
        [659, 880, 1175].forEach((f, i) => audio.bell(f, i * 0.06, 0.1, 0.4));
        fx.burst(16, { x: e.x, y: e.y, spread: TAU, speed: 220, g: 500, size: 11, life: 0.8, shape: 'paper', colors: [PLAYER_COLORS[e.o], '#ffd257', '#ffffff'] });
        break;
      case 'walls':
        rise = 0;
        audio.tone({ freq: 140, to: 300, dur: 0.4, type: 'triangle', gain: 0.2 });
        audio.noise({ freq: 500, dur: 0.4, gain: 0.16, type: 'lowpass' });
        break;
      case 'win':
        champion = e.k;
        works.start(calm ? 3 : 12, [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257'], { l: 180, r: WORLD.w - 180, t: 70, b: 300, floor: GROUND });
        kids[e.k].joy = 60;
        kids[1 - e.k].sad = 60;
        [523, 659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.2 + i * 0.12, 0.15, 1));
        for (let i = 0; i < 4; i++) fx.burst(30, { x: (e.k ? MIDDLE + 140 : 100) + i * 140, y: GROUND, angle: -Math.PI / 2, spread: 0.8, speed: 960, g: 760, drag: 0.6, size: 13, life: 2.4, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
        break;
      default:
    }
  }

  function draw(ctx, s, frame) {
    const { dt, time, cam, ui } = frame;
    works.update(dt, (x, y, color) => {
      look.flash(x, y, 560, rgb(color), 0.55, 0.7);
      audio.noise({ freq: 260, dur: 0.5, gain: 0.2, type: 'lowpass', pan: pan(x) });
    });
    if (champion !== null) look.follow(s.players[champion].x, GROUND - 150, 1.22);
    lightUp(s, time);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    drawSmoke(ctx, dt);
    works.draw(ctx);
    if (s.sleigh) {
      if (Math.random() < dt * 50) fx.add({ x: s.sleigh.x - s.sleigh.d * (30 + Math.random() * 60), y: s.sleigh.y + 30, vx: (Math.random() - 0.5) * 40, vy: 20 + Math.random() * 40, g: 40, size: 4, life: 1.1, color: ['#ffe28a', '#ffffff', '#ffc44d'][(Math.random() * 3) | 0] });
      drawSleigh(ctx, s.sleigh, time);
    }
    for (const g of s.gifts) if (g.w === 'lump') drawLumpShadow(ctx, g);

    rise = Math.min(1, rise + dt * 2.4);
    s.players.forEach((p, i) => drawKid(ctx, s, p, i, dt, time, frame));
    [0, 1].forEach((side) => drawWall(ctx, s.walls[side], side));
    for (const g of s.gifts) (g.w === 'lump' ? drawLump : drawGift)(ctx, g, time);
    drawTrails(ctx, s);
    for (const b of s.balls) drawBall(ctx, b, dt);
    s.players.forEach((p, i) => drawAim(ctx, p, i));
    if (!frame.hub) s.players.forEach((p, i) => drawAmmo(ui, p, i, time));
    fx.update(dt);
    fx.draw(ctx);
    snow.draw(ctx, cam, dt * (calm ? 0.5 : 1), time, 12);
    near.draw(ctx, cam, calm ? dt * 0.4 : dt, time, 40);
    hits = hits.filter((h) => (h.age += dt) < 1);
    for (const h of hits) bigText(ui, '+1', h.x, h.y - h.age * 60, { size: 74, color: PLAYER_COLORS[h.k], light: LIGHT[h.k], age: h.age, life: 1 });
    if (!frame.hub && frame.slot !== null && frame.status === 'countdown' && s.t < 5) drawName(ui, s.players[frame.slot], frame.slot);
  }

  function lightUp(s, time) {
    look.light(SUN[0], SUN[1] + 60, 760, [1, 0.72, 0.42], 0.3);
    look.light(CABIN.x, CABIN.y - 10, 190, [1.3, 0.7, 0.28], calm ? 0.35 : 0.35 + 0.03 * Math.sin(time * 6));
    s.players.forEach((p, i) => { if (p.c) look.light(handOf(p, i).x, handOf(p, i).y, 120 + p.c * 1.6, GLOW[i], (p.c / CHARGE) * 0.6); });
    if (s.sleigh) look.light(s.sleigh.x, s.sleigh.y, 300, [1.2, 0.8, 0.4], 0.5);
    for (const g of s.gifts) if (g.w !== 'lump') look.light(g.x, g.y, 130, [1.3, 0.75, 0.2], 0.45);
  }

  function drawTrails(ctx, s) {
    const live = new Set();
    for (const b of s.balls) {
      live.add(b.i);
      let path = trails.get(b.i);
      const last = path?.at(-1);
      if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 130) trails.set(b.i, path = []);
      path.push({ x: b.x, y: b.y });
      if (path.length > 14) path.shift();
      ribbon(ctx, path, b.r * 1.1, [['#5f9bff', 1, 0.22], ['#ffffff', 0.7, 0.34], ['#ffffff', 0.3, 0.5]]);
    }
    for (const k of trails.keys()) if (!live.has(k)) trails.delete(k);
  }

  function drawName(ctx, p, i) {
    ctx.font = '900 24px Grandstander, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    rounded(ctx, p.x - 26, p.y - 172, 52, 34, 10);
    ctx.fill();
    ctx.fillStyle = SHADE[i];
    ctx.fillText('Ty', p.x, p.y - 146);
  }

  function drawSmoke(ctx, dt) {
    if (Math.random() < dt * 3) smoke.push({ x: CHIMNEY[0], y: CHIMNEY[1], age: 0, s: Math.random() });
    smoke = smoke.filter((p) => (p.age += dt) < 4);
    for (const p of smoke) {
      ctx.globalAlpha = 0.34 * (1 - p.age / 4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x + p.age * 15 + Math.sin(p.age * 2 + p.s * 6) * 6, p.y - p.age * 30, 7 + p.age * 8, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawWall(ctx, wall, side) {
    const lift = (1 - rise) * (1 - rise) * 150;
    ctx.save();
    ctx.beginPath();
    ctx.rect(brickX(side, side ? 0 : WALL_COLS - 1) - 60, 0, WALL_COLS * BRICK + 120, GROUND + 3);
    ctx.clip();
    for (let r = 0; r < WALL_ROWS; r++) {
      for (let c = 0; c < WALL_COLS; c++) {
        const hp = wall[c * WALL_ROWS + r];
        if (hp === '0') continue;
        const top = r === WALL_ROWS - 1 || wall[c * WALL_ROWS + r + 1] === '0';
        sprites.draw(ctx, `w${hp}${top}`, [-4, -12, BRICK + 4, BRICK + 4], (g) => paintBrick(g, hp === '1', top), brickX(side, c), brickY(r) + lift);
      }
    }
    ctx.restore();
  }

  function drawBall(ctx, b, dt) {
    if (dt > 0 && Math.random() < 0.6) fx.add({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, g: 300, size: b.r * 0.28, life: 0.5, color: '#ffffff' });
    sprites.draw(ctx, `b${b.r}`, [-b.r - 3, -b.r - 3, b.r + 3, b.r + 3], (g) => paintBall(g, b.r), b.x, b.y);
  }

  function drawLumpShadow(ctx, g) {
    const k = Math.max(0, Math.min(1, (g.y - 90) / (GROUND - 90)));
    ctx.fillStyle = `rgba(40,70,140,${0.12 + k * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(g.x, GROUND + 4, 14 + k * 20, 5 + k * 4, 0, 0, TAU);
    ctx.fill();
  }

  function drawLump(ctx, g) {
    sprites.draw(ctx, 'lump', [-27, -27, 27, 27], (c) => paintBall(c, 23), g.x, g.y);
  }

  function drawGift(ctx, g, time) {
    const falling = g.y < GROUND - 21;
    const sway = falling ? Math.sin(time * 2.4 + g.k) * 0.12 : 0;
    if (!falling && g.t > 60 * 7 && ((time * 8) | 0) % 2) return; // zaraz zniknie
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(sway);
    if (falling) {
      ctx.strokeStyle = 'rgba(28,39,71,.7)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (const d of [-30, -10, 10, 30]) { ctx.moveTo(0, -18); ctx.lineTo(d, -62); }
      ctx.stroke();
      sprites.draw(ctx, 'para', [-42, -104, 42, -54], paintParachute, 0, 0);
    }
    sprites.draw(ctx, `gift${g.w}`, [-26, -32, 26, 24], (c) => paintGift(c, g.w), 0, 0);
    ctx.restore();
  }

  function drawAim(ctx, p, side) {
    if (!p.c) return;
    const power = p.c / CHARGE;
    const hand = handOf(p, side);
    const v = throwOf(side, power);
    // Kilka kropek łuku: kierunek widać, a odległość trzeba wyczuć
    let [x, y, vy] = [hand.x, hand.y, v.vy];
    const step = v.vx + p.vx * 0.25;
    for (let i = 1; i <= 15; i++) {
      vy += GRAVITY;
      x += step;
      y += vy;
      if (i % 3) continue;
      ctx.globalAlpha = 1 - i / 17;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = SHADE[side];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 6 - i * 0.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const [bx, by] = [p.x - 34, p.y - 148];
    ctx.fillStyle = 'rgba(28,39,71,.75)';
    rounded(ctx, bx, by, 68, 13, 6.5);
    ctx.fill();
    ctx.fillStyle = power > 0.98 ? '#ffffff' : PLAYER_COLORS[side];
    rounded(ctx, bx + 2.5, by + 2.5, Math.max(8, 63 * power), 8, 4);
    ctx.fill();
  }

  function drawAmmo(ctx, p, side, time) {
    const x0 = p.x - ((MAX_AMMO - 1) * 26) / 2;
    for (let i = 0; i < MAX_AMMO; i++) {
      const x = x0 + i * 26;
      const y = GROUND + 34;
      const special = i < p.n && i >= p.n - Math.max(p.big, p.tri);
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, TAU);
      ctx.fillStyle = i < p.n ? '#ffffff' : 'rgba(70,104,170,.22)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = i < p.n ? (special ? '#f0932b' : PLAYER_COLORS[side]) : 'rgba(70,104,170,.35)';
      ctx.stroke();
      if (special) {
        ctx.fillStyle = '#f0932b';
        ctx.beginPath();
        if (p.big) ctx.arc(x, y, 5.5, 0, TAU);
        else for (const d of [-3.4, 0, 3.4]) { ctx.moveTo(x + d + 1.6, y); ctx.arc(x + d, y, 1.6, 0, TAU); }
        ctx.fill();
      }
      if (i === p.n && p.p > 0) {
        ctx.strokeStyle = PLAYER_COLORS[side];
        ctx.beginPath();
        ctx.arc(x, y, 9, -Math.PI / 2, -Math.PI / 2 + (p.p / PACK) * TAU);
        ctx.stroke();
      }
    }
  }

  function drawKid(ctx, s, p, i, dt, time, frame) {
    const k = kids[i];
    k.joy = Math.max(0, k.joy - dt);
    k.sad = Math.max(0, k.sad - dt);
    k.arm = Math.max(0, k.arm - dt * 4);
    k.blink -= dt;
    if (k.blink < -0.12) k.blink = 1.5 + Math.random() * 3.5;
    k.low += ((p.low ? 1 : 0) - k.low) * Math.min(1, dt * 18);
    if (Math.abs(p.vx) > 0.4 && p.y >= GROUND) k.step += dt * Math.abs(p.vx) * 3.2;
    const sq = k.squash.update(dt, 0) * 0.05;
    const hat = k.hat.update(dt, -p.vx * 0.25 + p.vy * 0.2);
    const air = GROUND - p.y;
    const hop = k.joy > 0 && s.winner === i ? Math.abs(Math.sin(time * 8)) * 26 : 0;
    // Niskie słońce rzuca długi cień w stronę widza
    const far = (p.x - SUN[0]) * 0.2;
    ctx.fillStyle = `rgba(56,96,196,${0.24 - Math.min(0.16, air / 700)})`;
    ctx.beginPath();
    ctx.moveTo(p.x - 24, GROUND + 4);
    ctx.quadraticCurveTo(p.x + far * 0.6 - 30, GROUND + 40, p.x + far - 13, GROUND + 74 - k.low * 26);
    ctx.quadraticCurveTo(p.x + far + 2, GROUND + 88 - k.low * 26, p.x + far + 17, GROUND + 72 - k.low * 26);
    ctx.quadraticCurveTo(p.x + far * 0.6 + 30, GROUND + 38, p.x + 24, GROUND + 4);
    ctx.fill();
    ctx.fillStyle = `rgba(40,70,150,${0.36 - Math.min(0.24, air / 420)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, GROUND + 5, 34 - Math.min(14, air * 0.1), 8, 0, 0, TAU);
    ctx.fill();
    if (p.h > 0 && k.sad <= 0.2 && ((time * 14) | 0) % 2 && s.winner === null) ctx.globalAlpha = 0.5;
    ctx.save();
    ctx.translate(p.x, p.y + 4 - hop);
    ctx.scale((i ? -1 : 1) * (1 + sq), 1 - sq);
    paintKid(ctx, i, {
      low: k.low, swing: air > 2 ? 0.9 : Math.sin(k.step) * Math.min(1, Math.abs(p.vx) / 3), air: air > 2, charge: p.c / CHARGE, arm: k.arm, hat,
      blink: k.blink < 0, joy: k.joy > 0, sad: k.sad > 0, pack: p.p > 0 ? Math.sin(time * 16) : 0, ball: p.n > 0, big: p.big > 0,
    });
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { resize, event, draw, look };
}

// ---------- rysunki ----------

function paintBall(g, r) {
  const grad = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.6, '#eaf2ff');
  grad.addColorStop(1, '#a9c4ee');
  g.fillStyle = grad;
  g.strokeStyle = '#5f82c0';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(95,130,192,.35)';
  for (const [x, y, k] of [[0.35, 0.25, 0.12], [-0.2, 0.45, 0.09], [0.1, -0.3, 0.08]]) { g.beginPath(); g.arc(x * r, y * r, k * r, 0, TAU); g.fill(); }
}

function paintBrick(g, cracked, top) {
  const grad = g.createLinearGradient(0, 0, 0, BRICK);
  grad.addColorStop(0, cracked ? '#e4eefe' : '#f7fbff');
  grad.addColorStop(1, cracked ? '#a9c3ea' : '#bdd4f5');
  g.fillStyle = grad;
  g.strokeStyle = '#6f92cd';
  g.lineWidth = 2.4;
  rounded(g, 0.5, 0.5, BRICK - 1, BRICK - 1, 7);
  g.fill();
  g.stroke();
  if (top) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(-3, 6);
    g.quadraticCurveTo(-2, -8, 9, -5);
    g.quadraticCurveTo(19, -12, 27, -5);
    g.quadraticCurveTo(38, -6, 37, 6);
    g.quadraticCurveTo(30, 12, 24, 6);
    g.quadraticCurveTo(16, 13, 10, 7);
    g.quadraticCurveTo(3, 12, -3, 6);
    g.fill();
  }
  if (cracked) {
    g.strokeStyle = '#5577b4';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(9, 8); g.lineTo(16, 17); g.lineTo(11, 25); g.moveTo(16, 17); g.lineTo(27, 21);
    g.stroke();
  }
}

function paintParachute(g) {
  g.strokeStyle = INK;
  g.lineWidth = 2.4;
  const parts = 5;
  g.beginPath();
  g.moveTo(-38, -60);
  g.bezierCurveTo(-34, -112, 34, -112, 38, -60);
  g.closePath();
  g.save();
  g.clip();
  for (let i = 0; i < parts; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#d8344f'; g.fillRect(-38 + (76 / parts) * i, -104, 76 / parts + 1, 50); }
  g.restore();
  g.stroke();
}

function paintGift(g, what) {
  g.strokeStyle = INK;
  g.lineWidth = 2.4;
  g.fillStyle = '#f0932b';
  rounded(g, -20, -16, 40, 36, 5);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fillRect(-20, -16, 40, 7);
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -16); g.bezierCurveTo(d * 4, -30, d * 18, -28, d * 13, -19); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath();
  if (what === 'big') g.arc(0, 5, 9.5, 0, TAU);
  else for (const d of [-9, 0, 9]) { g.moveTo(d + 4.4, 5); g.arc(d, 5, 4.4, 0, TAU); }
  g.fill();
}

/** Dziecko w kombinezonie, zwrócone w prawo. Punkt (0, 0) między butami. */
function paintKid(g, i, { low, swing, air, charge, arm, hat, blink, joy, sad, pack, ball, big }) {
  const color = PLAYER_COLORS[i];
  const dark = SHADE[i];
  const drop = low * 24; // o tyle zniża się tułów w kucki
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;

  // Nogi i buty
  for (const d of [-1, 1]) {
    const x = d * 11 + swing * d * 11 + low * d * 8;
    const lift = air ? (d > 0 ? 12 : 4) : Math.max(0, swing * d) * 7;
    g.strokeStyle = INK;
    g.lineWidth = 19;
    g.beginPath();
    g.moveTo(d * 8, -38 + low * 20);
    g.quadraticCurveTo(d * (10 + low * 16), -26 + low * 6, x, -10 - lift);
    g.stroke();
    g.strokeStyle = dark;
    g.lineWidth = 14;
    g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 2.6;
    g.fillStyle = '#5a3a2a';
    rounded(g, x - 10, -11 - lift, 25, 12, 6);
    g.fill();
    g.stroke();
  }

  g.save();
  g.translate(low * 5 - charge * 6 + arm * 8, drop);
  g.rotate(low * 0.14 - charge * 0.14 + arm * 0.18);
  g.scale(1 + low * 0.07, 1 - low * 0.2);

  // Tylna ręka
  const limb = (x0, y0, x1, y1, front) => {
    g.strokeStyle = INK;
    g.lineWidth = 17;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = front ? color : dark;
    g.lineWidth = 12;
    g.stroke();
    g.fillStyle = HATS[i][0];
    g.strokeStyle = INK;
    g.lineWidth = 2.6;
    g.beginPath(); g.arc(x1, y1, 9, 0, TAU); g.fill(); g.stroke();
  };
  if (joy) limb(-13, -62, -27, -90, false);
  else limb(-12, -60, -20 + pack * 5 + low * 34, -40 + low * 12, false);

  // Kurtka
  const coat = g.createLinearGradient(-24, 0, 26, 0);
  coat.addColorStop(0, dark);
  coat.addColorStop(0.45, color);
  coat.addColorStop(1, LIGHT[i]);
  g.fillStyle = coat;
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-17, -70);
  g.bezierCurveTo(-28, -56, -26, -34, -21, -28);
  g.quadraticCurveTo(0, -21, 21, -28);
  g.bezierCurveTo(27, -36, 27, -56, 17, -70);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(6, -66); g.quadraticCurveTo(9, -46, 7, -27);
  g.stroke();

  // Głowa
  g.save();
  g.translate(3, -84);
  g.rotate(sad ? 0.16 : 0);
  g.fillStyle = '#ffd9b8';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, 0, 20, 18.5, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(238,96,96,.5)';
  g.beginPath(); g.arc(13, 6, 4.2, 0, TAU); g.arc(-3, 7, 4, 0, TAU); g.fill();
  g.fillStyle = INK;
  for (const x of [2, 13]) {
    g.beginPath();
    if (sad) { g.lineWidth = 2.6; g.moveTo(x - 3, -4); g.lineTo(x + 3, 1); g.moveTo(x + 3, -4); g.lineTo(x - 3, 1); g.stroke(); }
    else if (joy || blink) { g.lineWidth = 2.6; g.arc(x, 0, 3.4, Math.PI, 0); g.stroke(); }
    else { g.ellipse(x, -1, 2.7, 4, 0, 0, TAU); g.fill(); }
  }
  g.lineWidth = 2.6;
  g.beginPath();
  if (sad) g.arc(7, 13, 4, Math.PI + 0.3, -0.3);
  else if (charge > 0) { g.moveTo(4, 9); g.lineTo(11, 8); }
  else g.arc(7, 6, joy ? 5.5 : 4.4, 0.3, Math.PI - 0.5);
  g.stroke();
  // Czapka
  g.fillStyle = HATS[i][0];
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-21, -5);
  g.bezierCurveTo(-23, -34, 17, -36, 19, -8);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.save();
  g.rotate(0.04);
  rounded(g, -23, -13, 44, 10, 5);
  g.fill();
  g.lineWidth = 2.4;
  g.stroke();
  g.restore();
  g.beginPath();
  g.arc(-4 + Math.max(-9, Math.min(9, hat * 1.6)), -33, 8, 0, TAU);
  g.fill();
  g.stroke();
  g.restore();

  // Szalik
  g.fillStyle = HATS[i][0];
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  rounded(g, -17, -72, 36, 10, 5);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(-13, -66);
  g.quadraticCurveTo(-28 - Math.abs(hat) * 2, -62 + hat, -33 - Math.abs(hat) * 2, -50 + hat * 2);
  g.lineTo(-22, -48 + hat);
  g.quadraticCurveTo(-18, -56, -6, -62);
  g.closePath();
  g.fill();
  g.stroke();

  // Przednia ręka: zamach, rzut albo lepienie
  let hand = [24, -42];
  if (low > 0.5) hand = [25 - pack * 6, -44];
  else if (charge > 0) hand = [-24 - charge * 10, -86 - charge * 8];
  else if (arm > 0) hand = [38, -84 + (1 - arm) * 36];
  else if (joy) hand = [30, -92];
  limb(charge > 0 ? -7 : 12, -61, hand[0], hand[1], true);
  if (charge > 0 && ball) { g.save(); g.translate(hand[0] - 4, hand[1] - 10); paintBall(g, big ? 19 : 12); g.restore(); }
  else if (low > 0.5 && pack) { g.save(); g.translate(hand[0] + 8, hand[1] + 6); paintBall(g, 10); g.restore(); }
  g.restore();
}

function drawSleigh(ctx, sl, time) {
  ctx.save();
  ctx.translate(sl.x, sl.y + Math.sin(time * 4) * 5);
  ctx.scale(sl.d, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Zaprzęg
  ctx.strokeStyle = '#7a4a1c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(46, 4); ctx.lineTo(196, 0);
  ctx.stroke();
  for (const [x, n] of [[118, 0], [188, 1]]) {
    const run = Math.sin(time * 13 + n * 1.6);
    ctx.strokeStyle = '#5c351b';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    for (const [lx, d] of [[-15, 1], [-10, -1], [12, 1], [17, -1]]) { ctx.moveTo(x + lx, 12); ctx.lineTo(x + lx + run * d * 12, 31); }
    ctx.stroke();
    ctx.fillStyle = '#9a6236';
    ctx.strokeStyle = '#3c2110';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(x, 4, 24, 12, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 27, -15, 11, 8, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#9a6236';
    ctx.beginPath(); ctx.moveTo(x + 17, -2); ctx.lineTo(x + 23, -12); ctx.stroke();
    ctx.strokeStyle = '#3c2110';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x + 22, -22); ctx.lineTo(x + 16, -38); ctx.moveTo(x + 19, -30); ctx.lineTo(x + 27, -37); ctx.stroke();
    ctx.fillStyle = n ? '#ee3b3b' : '#2a160a';
    ctx.beginPath(); ctx.arc(x + 38, -13, n ? 4.4 : 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8344f';
    ctx.fillRect(x + 11, -7, 5, 20);
  }
  // Worek, Mikołaj i sanie
  ctx.strokeStyle = '#3a1420';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#b57a45';
  ctx.beginPath(); ctx.ellipse(-30, -18, 26, 27, -0.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8344f';
  ctx.beginPath(); ctx.ellipse(10, -16, 17, 20, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd9b8';
  ctx.beginPath(); ctx.arc(14, -41, 11, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(16, -33, 11, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8344f';
  ctx.beginPath(); ctx.moveTo(3, -47); ctx.quadraticCurveTo(8, -68, -14, -60); ctx.quadraticCurveTo(-4, -70, 14, -62); ctx.quadraticCurveTo(24, -56, 25, -47); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-14, -58, 5, 0, TAU); ctx.fill(); ctx.stroke();
  rounded(ctx, 0, -51, 28, 7, 3.5); ctx.fill(); ctx.stroke();
  const body = ctx.createLinearGradient(0, -16, 0, 22);
  body.addColorStop(0, '#e8475f');
  body.addColorStop(1, '#a51d38');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-60, -22); ctx.quadraticCurveTo(-56, 20, -34, 20); ctx.lineTo(34, 20); ctx.quadraticCurveTo(54, 16, 50, -14);
  ctx.quadraticCurveTo(38, 2, 20, 0); ctx.lineTo(-30, -2); ctx.quadraticCurveTo(-46, -6, -60, -22);
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#e3a92e';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-54, 33); ctx.lineTo(48, 33); ctx.quadraticCurveTo(66, 32, 62, 17); ctx.moveTo(-28, 21); ctx.lineTo(-28, 32); ctx.moveTo(26, 21); ctx.lineTo(26, 32); ctx.stroke();
  ctx.restore();
}
