// Kulig: rysowanie i dźwięk. Tło maluje scene.js.
import { Look } from '/core/cinema.js';
import { Fireworks, NearSnow, Particles, Snowfall, Sprites, Spring, bigText, glowSprite, rgb, ribbon, rounded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { paintScene, plan } from './scene.js';
import { BALL, BOOST, CARROT, LAPS, PRIZES, READY, SPIN, WORLD, ballSize } from './sim.js';
import { HALF, TRACKS, WALL, pointAt } from './track.js';

const TAU = Math.PI * 2;
const SHADE = ['#a81f3d', '#0b7470', '#a86400', '#5a3fb0'];
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
/** Maść: sierść, cień, grzywa. */
const HORSES = [['#b56a3c', '#8a4a26', '#4a2818'], ['#f2ece6', '#cfc3c0', '#9a8c92'], ['#6a4634', '#4a2d20', '#20140f'], ['#dfae69', '#b98543', '#fff0d2']];
const HERO = 1.12;
const GLOW = PLAYER_COLORS.map(rgb);
const FIRE = [1.4, 0.74, 0.28];
/** Każda trasa ma własną porę doby. torch i lamp to siła pochodni i latarni przy saniach. */
const MOODS = [
  { ambient: [0.56, 0.52, 0.84], sun: [1.35, 0.68, 0.36], sunny: 0.62, beam: 0.17, beamColor: [1, 0.62, 0.36], cloud: 0.14, torch: 0.62, lamp: 0.4, mist: 0.22, mistColor: [1, 0.78, 0.74] },
  { ambient: [0.27, 0.34, 0.72], sun: [0.55, 0.72, 1.2], sunny: 0.3, beam: 0.06, beamColor: [0.6, 0.75, 1], cloud: 0.2, torch: 1, lamp: 0.72, mist: 0.26, mistColor: [0.42, 0.52, 0.92] },
  { ambient: [0.72, 0.76, 0.98], sun: [1.25, 0.95, 0.52], sunny: 0.42, beam: 0.12, beamColor: [1, 0.86, 0.6], cloud: 0.46, torch: 0.26, lamp: 0.14, mist: 0.12, mistColor: [1, 0.97, 0.95] },
  { ambient: [0.46, 0.33, 0.62], sun: [1.45, 0.5, 0.26], sunny: 0.78, beam: 0.2, beamColor: [1, 0.42, 0.3], cloud: 0.16, torch: 0.85, lamp: 0.55, mist: 0.26, mistColor: [0.95, 0.5, 0.6] },
];

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const fx = new Particles(480);
  const snow = new Snowfall(0.3, '#fffaf4');
  const sprites = new Sprites();
  const flame = glowSprite('rgba(255,170,70,.9)');
  const sleds = PLAYER_COLORS.map(() => ({ tail: null, step: 0, squash: new Spring(240, 12), last: null, cheer: 0, clop: 0 }));
  let cam = null;
  let painted = -1;
  let scenery = null;
  const near = new NearSnow(10);
  const works = new Fireworks();
  const film = new Look({ peak: 0.3, bloom: 0.72, threshold: 0.95, glint: 2, shadows: [0.02, 0, 0.05], highlights: [0.03, 0.01, 0], saturation: 1.16, contrast: 1.1, vignette: 0.44 });
  const trails = PLAYER_COLORS.map(() => []);
  let mood = MOODS[0];
  let champion = null;
  let banner = null;
  let names = [];

  const pan = (x) => (x / WORLD.w) * 2 - 1;
  const say = (text, i, life = 1.8) => { banner = { text, color: PLAYER_COLORS[i], light: LIGHT[i], age: 0, life }; };

  function paint(map) {
    painted = map;
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    scenery = plan(TRACKS[map], cam);
    paintScene(g, cam, TRACKS[map], scenery);
    for (const s of sleds) s.last = null;
    for (const q of trails) q.length = 0;
    mood = MOODS[map % MOODS.length];
    Object.assign(film, {
      ambient: mood.ambient, cloud: mood.cloud, beam: [cam.left - 60, cam.top - 90, mood.beam, 900], beamColor: mood.beamColor,
      mist: [cam.top - 900, cam.top - 500, mood.mist, 0.045], mistColor: mood.mistColor,
    });
  }

  function resize(next) {
    cam = next;
    painted = -1;
    snow.resize(cam);
    sprites.reset(cam.px);
  }

  function event(e) {
    switch (e.type) {
      case 'go':
        [523, 659, 784].forEach((f, i) => audio.bell(f, i * 0.06, 0.13));
        for (const s of sleds) s.squash.v -= 5;
        break;
      case 'gift':
        film.flash(e.x, e.y, 150, [1.2, 0.95, 0.5], 0.7, 0.35);
        fx.burst(16, { x: e.x, y: e.y, spread: TAU, speed: 190, drag: 3, size: 7, life: 0.55, shape: 'paper', colors: ['#cf2747', '#ffd257', '#ffffff', '#17b3a3'] });
        audio.bell(e.item === CARROT ? 988 : 784, 0, 0.1, 0.3);
        audio.tone({ freq: 520, to: 940, dur: 0.12, type: 'triangle', gain: 0.12, pan: pan(e.x) });
        break;
      case 'use':
        sleds[e.k].squash.v -= 8;
        if (e.item === CARROT) {
          film.flash(e.x, e.y, 260, FIRE, 0.9, 0.5);
          film.wave(e.x, e.y, 0.7, 150);
          fx.burst(14, { x: e.x, y: e.y, spread: TAU, speed: 210, drag: 3, size: 8, life: 0.5, colors: ['#ffffff', '#ffe0b8'] });
          audio.tone({ freq: 330, to: 820, dur: 0.3, type: 'sawtooth', gain: 0.06, pan: pan(e.x) });
          audio.noise({ freq: 1500, dur: 0.35, gain: 0.16, attack: 0.04, pan: pan(e.x) });
          for (let i = 0; i < 4; i++) audio.bell(1568, i * 0.07, 0.05, 0.2);
        } else {
          audio.tone({ freq: 240, to: 120, dur: 0.25, type: 'triangle', gain: 0.24, pan: pan(e.x) });
          audio.noise({ freq: 500, dur: 0.3, gain: 0.2, type: 'lowpass', pan: pan(e.x) });
        }
        break;
      case 'hit':
        film.jolt(0.75);
        film.wave(e.x, e.y, 1.2, 210);
        film.flash(e.x, e.y, 210, [0.8, 0.9, 1.3], 0.45, 0.28);
        for (let i = 0; i < 6; i++) fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.5) * 420, drag: 3, size: 17, life: 0.6, shape: 'puff', color: 'rgba(238,242,255,.6)' });
        sleds[e.k].squash.v += 9;
        fx.burst(34, { x: e.x, y: e.y, spread: TAU, speed: 460, drag: 2.6, size: 9, life: 0.75, colors: ['#ffffff', '#eef0ff', '#cdd2f6'] });
        audio.noise({ freq: 800, dur: 0.3, gain: 0.36, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 700, to: 190, dur: 0.45, type: 'triangle', gain: 0.17, pan: pan(e.x) });
        break;
      case 'melt':
        fx.burst(14, { x: e.x, y: e.y, spread: TAU, speed: 170, drag: 3, size: 9, life: 0.5, colors: ['#ffffff', '#dfe2fb'] });
        audio.noise({ freq: 900, dur: 0.16, gain: 0.1, type: 'lowpass', pan: pan(e.x) });
        break;
      case 'bump':
        film.jolt(e.power * 0.5);
        film.flash(e.x, e.y, 110 + e.power * 90, [1.2, 1, 0.6], 0.35 + e.power * 0.4, 0.2);
        fx.burst(6 + e.power * 12, { x: e.x, y: e.y, spread: TAU, speed: 120 + e.power * 200, size: 6, drag: 2, life: 0.4, colors: ['#ffffff', '#ffe28a'] });
        audio.tone({ freq: 230, to: 100, dur: 0.12, type: 'triangle', gain: 0.14 + e.power * 0.2, pan: pan(e.x) });
        audio.noise({ freq: 1000, dur: 0.06, gain: 0.08 + e.power * 0.1, pan: pan(e.x) });
        break;
      case 'bank':
        fx.burst(8 + e.power * 12, { x: e.x, y: e.y, spread: TAU, speed: 130 + e.power * 160, drag: 3, size: 8, life: 0.5, colors: ['#ffffff', '#e6e4fa'] });
        audio.noise({ freq: 600, dur: 0.16, gain: 0.08 + e.power * 0.12, type: 'lowpass', pan: pan(e.x) });
        break;
      case 'lap':
        audio.bell(784, 0, 0.09, 0.4);
        audio.bell(1046, 0.1, 0.09, 0.4);
        if (e.lap === LAPS && names[e.o]) say(`Ostatnie okrążenie: ${names[e.o]}`, e.o, 1.7);
        break;
      case 'finish': {
        sleds[e.k].cheer = 3;
        const p = pointAt(TRACKS[Math.max(0, painted)], 0);
        if (e.place === 1) {
          film.flash(p.x, p.y, 420, GLOW[e.k], 1, 0.8);
          film.wave(p.x, p.y, 1, 260);
          film.punch(0.03, p.x, p.y);
          fx.burst(46, { x: p.x, y: p.y, spread: TAU, speed: 420, drag: 1.6, g: 160, size: 11, life: 1.5, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
          [659, 784, 1046].forEach((f, i) => audio.bell(f, i * 0.09, 0.14));
        } else audio.bell(659, 0, 0.09, 0.4);
        break;
      }
      case 'point':
        say(names[e.k] ? `Wyścig wygrywa ${names[e.k]}` : 'Meta', e.k, 2.8);
        break;
      case 'win':
        champion = e.k;
        works.start(calm ? 3 : 14, [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ff8a5a'], { l: 160, r: WORLD.w - 160, t: 110, b: 480, floor: WORLD.h });
        sleds[e.k].cheer = 60;
        [523, 659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.3 + i * 0.12, 0.15, 1));
        for (let i = 0; i < 5; i++) fx.burst(24, { x: 230 + i * 225, y: 790, angle: -Math.PI / 2, spread: 0.9, speed: 980, g: 760, drag: 0.6, size: 13, life: 2.4, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
        break;
      default:
    }
  }

  function draw(ctx, s, frame) {
    const { dt, time, ui } = frame;
    names = frame.names;
    if (painted !== s.map) paint(s.map);
    const track = TRACKS[s.map];
    works.update(dt, (x, y, color) => {
      film.flash(x, y, 520, rgb(color), 0.9, 0.7);
      audio.noise({ freq: 260, dur: 0.5, gain: 0.2, type: 'lowpass', pan: pan(x) });
    });
    if (champion !== null) film.follow(s.players[champion].x, s.players[champion].y, 1.45);
    lightUp(s, track, time);
    // Ślady płóz zostają na drodze do końca wyścigu
    if (dt > 0) leaveRuts(s);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    drawFlames(ctx, time, dt);
    track.gifts.forEach((g, j) => drawGift(ctx, g, s.gifts[j], j, time));
    drawTrails(ctx, s);
    s.balls.forEach((b, i) => { if (b.t > 0) drawBall(ctx, b, i, dt); });
    const ranks = ranking(s);
    s.players.forEach((p, i) => drawSled(ctx, s, p, i, dt, time, frame));
    fx.update(dt);
    fx.draw(ctx);
    drawGate(ctx, s, track, time, ranks);
    works.draw(ctx);
    snow.draw(ctx, cam, dt * (calm ? 0.5 : 1), time, 20);
    near.draw(ctx, cam, calm ? dt * 0.4 : dt, time, 60);
    if (frame.hub) return;
    s.players.forEach((p, i) => drawTag(ui, s, p, i, ranks, frame));
    frame.still((c) => drawBanner(c, s, dt, ranks));
  }

  /** Słońce albo księżyc z lewego górnego rogu, latarnie przy saniach, okna i pochodnie. */
  function lightUp(s, track, time) {
    film.light(cam.left, cam.top, 1250, mood.sun, mood.sunny, 1);
    s.players.forEach((p, i) => {
      const [dx, dy] = [Math.cos(p.a), Math.sin(p.a)];
      film.light(p.x + dx * 74, p.y + dy * 74, 118, FIRE, mood.lamp * 0.75);
      film.light(p.x, p.y, 125, GLOW[i].map((v, j) => v * 0.6 + FIRE[j] * 0.35), mood.lamp + 0.12);
      if (p.b > 0) film.light(p.x - dx * 46, p.y - dy * 46, 170, FIRE, 0.85);
    });
    s.balls.forEach((b, i) => { if (b.t > 0) film.light(b.x, b.y, 115, GLOW[i], 0.6); });
    const gate = pointAt(track, 0);
    film.light(gate.x, gate.y - 50, 190, [1.3, 0.8, 0.5], mood.torch * 0.5);
    for (const h of scenery.houses) film.light(h.x, h.y - 6, 135, FIRE, mood.torch * 0.62);
    track.gifts.forEach((g, j) => { if (!(s.gifts[j] > 0)) film.light(g.x, g.y, 78, [1.1, 0.9, 0.6], 0.16 + mood.torch * 0.22); });
    scenery.torches.forEach((q, i) => {
      const k = calm ? 1 : 0.9 + Math.sin(time * 11 + i * 2.3) * 0.07 + Math.sin(time * 23 + i) * 0.04;
      film.light(q.x, q.y - 18, 225, FIRE, mood.torch * 0.72 * k);
    });
  }

  /** Marchewka zostawia za saniami ognistą wstęgę. */
  function drawTrails(ctx, s) {
    s.players.forEach((p, i) => {
      const path = trails[i];
      if (p.b > 0) path.push({ x: p.x - Math.cos(sleds[i].tail ?? p.a) * 30, y: p.y - Math.sin(sleds[i].tail ?? p.a) * 30 });
      if (path.length > 22 || (p.b <= 0 && path.length)) path.shift();
      ribbon(ctx, path, 24, [['#ff6a1f', 1, 0.4], [LIGHT[i], 0.62, 0.45], ['#fff6d0', 0.26, 0.8]]);
    });
  }

  function ranking(s) {
    if (s.phase === 'end') return s.order;
    return s.players.map((_, i) => i).sort((a, b) => (s.players[a].f || 9) - (s.players[b].f || 9) || s.players[b].n - s.players[a].n);
  }

  function leaveRuts(s) {
    const g = back.getContext('2d');
    g.lineCap = 'round';
    s.players.forEach((p, i) => {
      const look = sleds[i];
      const a = look.tail ?? p.a;
      const spots = [-1, 1].map((d) => ({ x: p.x - Math.cos(a) * 30 - Math.sin(a) * d * 11, y: p.y - Math.sin(a) * 30 + Math.cos(a) * d * 11 }));
      if (look.last && Math.hypot(spots[0].x - look.last[0].x, spots[0].y - look.last[0].y) < 40) {
        g.strokeStyle = 'rgba(132,138,208,.22)';
        g.lineWidth = 3;
        g.beginPath();
        spots.forEach((q, j) => { g.moveTo(look.last[j].x, look.last[j].y); g.lineTo(q.x, q.y); });
        g.stroke();
      }
      look.last = spots;
    });
  }

  function drawFlames(ctx, time, dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    scenery.torches.forEach((t, i) => {
      const k = calm ? 1 : 0.85 + Math.sin(time * 11 + i * 2.3) * 0.1 + Math.sin(time * 23 + i) * 0.05;
      ctx.globalAlpha = 0.75 * k;
      ctx.drawImage(flame, t.x - 50, t.y - 84, 100, 100);
    });
    ctx.restore();
    scenery.torches.forEach((t, i) => {
      const sway = calm ? 0 : Math.sin(time * 9 + i * 1.7) * 2.4;
      const h = 17 + (calm ? 0 : Math.sin(time * 13 + i * 2.9) * 2.5);
      for (const [w, tall, color] of [[7, h, '#ff8a2b'], [4.4, h * 0.66, '#ffd35c'], [2.2, h * 0.36, '#fff8da']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(t.x - w, t.y - 27);
        ctx.quadraticCurveTo(t.x - w, t.y - 27 - tall * 0.5, t.x + sway, t.y - 27 - tall);
        ctx.quadraticCurveTo(t.x + w, t.y - 27 - tall * 0.5, t.x + w, t.y - 27);
        ctx.quadraticCurveTo(t.x, t.y - 22, t.x - w, t.y - 27);
        ctx.fill();
      }
    });
    if (calm || dt === 0) return;
    for (const q of scenery.torches) if (Math.random() < dt * 1.6) fx.add({ x: q.x, y: q.y - 34, vx: (Math.random() - 0.3) * 26, vy: -34 - Math.random() * 30, size: 2.4, life: 1.1, color: '#ffc45a' });
    for (const h of scenery.houses) if (Math.random() < dt * 2.2) fx.add({ x: h.x + 29, y: h.y - 102, vx: 9 + Math.random() * 7, vy: -20, size: 13 + Math.random() * 7, life: 3, shape: 'puff', color: 'rgba(224,214,240,.8)' });
  }

  function drawGift(ctx, g, wait, j, time) {
    if (wait > 0) {
      if (wait > 20) return;
      ctx.globalAlpha = 1 - wait / 20;
    }
    const bob = calm ? 0 : Math.sin(time * 4 + j) * 3;
    ctx.fillStyle = 'rgba(100,106,186,.3)';
    ctx.beginPath(); ctx.ellipse(g.x + 5, g.y + 11, 15, 6, 0, 0, TAU); ctx.fill();
    sprites.draw(ctx, `gift${j % 3}`, [-17, -24, 17, 16], (c) => paintGift(c, j % 3), g.x, g.y - 4 + bob);
    ctx.globalAlpha = 1;
  }

  function drawBall(ctx, b, i, dt) {
    const r = ballSize(b);
    ctx.fillStyle = 'rgba(100,106,186,.34)';
    ctx.beginPath(); ctx.ellipse(b.x + 8, b.y + 10, r * 1.05, r * 0.8, 0.3, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(b.x, b.y);
    const c = ctx.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r);
    c.addColorStop(0, '#ffffff');
    c.addColorStop(0.7, '#e9e8fa');
    c.addColorStop(1, '#b9bbe6');
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = PLAYER_COLORS[i];
    ctx.stroke();
    ctx.rotate(b.t * 0.3);
    ctx.strokeStyle = 'rgba(128,132,204,.6)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0.3, 1.7); ctx.moveTo(-r * 0.4, -r * 0.2); ctx.arc(-r * 0.1, -r * 0.2, r * 0.3, Math.PI, 4.4); ctx.stroke();
    ctx.restore();
    if (dt > 0) fx.add({ x: b.x + (Math.random() - 0.5) * r, y: b.y + (Math.random() - 0.5) * r, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, size: 5, life: 0.35, color: '#ffffff' });
  }

  function drawSled(ctx, s, p, i, dt, time, frame) {
    const look = sleds[i];
    const speed = Math.hypot(p.vx, p.vy);
    look.cheer = Math.max(0, look.cheer - dt);
    look.step += dt * (speed * 3.4);
    look.tail ??= p.a;
    // Sanie zarzucają za koniem
    let diff = (p.a - look.tail) % TAU;
    if (diff > Math.PI) diff -= TAU;
    if (diff < -Math.PI) diff += TAU;
    look.tail += Math.max(-0.95, Math.min(0.95, diff)) - Math.max(-0.95, Math.min(0.95, diff)) * Math.exp(-dt * (p.z > 0 ? 5 : 9));
    if (Math.abs(diff) > 0.95) look.tail = p.a - Math.sign(diff) * 0.95;
    const sq = look.squash.update(dt) * 0.02;
    const own = frame.slot === i && !frame.hub;

    if (own && speed > 1 && s.phase === 'race' && dt > 0) {
      look.clop += dt * speed;
      if (look.clop > 1.05) {
        look.clop = 0;
        audio.noise({ freq: 340, dur: 0.05, gain: 0.05, type: 'lowpass', pan: pan(p.x) });
        audio.bell(2093, 0.02, 0.008, 0.12);
      }
    }
    if (dt > 0 && speed > 2 && Math.random() < speed * 0.12) {
      const a = look.tail;
      fx.add({ x: p.x - Math.cos(a) * 40 + (Math.random() - 0.5) * 24, y: p.y - Math.sin(a) * 40 + (Math.random() - 0.5) * 24, vx: -p.vx * 9, vy: -p.vy * 9, drag: 3, size: p.b > 0 ? 9 : 5, life: 0.45, color: '#ffffff' });
    }
    if (p.b > 0 && dt > 0) fx.add({ x: p.x - p.vx * 5 + (Math.random() - 0.5) * 16, y: p.y - p.vy * 5 + (Math.random() - 0.5) * 16, size: 5, life: 0.4, color: ['#ffb14a', '#ffe28a', LIGHT[i]][(Math.random() * 3) | 0] });

    // Długi cień o świcie
    for (const [x, y, a] of [[p.x + Math.cos(p.a) * 22, p.y + Math.sin(p.a) * 22, p.a], [p.x - Math.cos(look.tail) * 20, p.y - Math.sin(look.tail) * 20, look.tail]]) {
      ctx.fillStyle = 'rgba(96,102,184,.34)';
      ctx.beginPath(); ctx.ellipse(x + 9, y + 11, 25, 13, a, 0, TAU); ctx.fill();
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    if (own && s.phase !== 'end') {
      ctx.strokeStyle = PLAYER_COLORS[i];
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -time * 22;
      ctx.beginPath(); ctx.arc(0, 0, 47, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    ctx.scale(HERO * (1 + sq), HERO * (1 - sq));
    paintSledge(ctx, i, look.tail, look.cheer > 0 ? Math.sin(time * 14) : 0);
    paintHorse(ctx, i, p.a, look.step, p.b > 0);
    ctx.restore();
    if (p.z > 0) drawStars(ctx, p, time);
  }

  function drawStars(ctx, p, time) {
    ctx.fillStyle = '#ffd257';
    for (let j = 0; j < 4; j++) {
      const a = time * 7 + (j * TAU) / 4;
      star(ctx, p.x + Math.cos(a) * 34, p.y - 8 + Math.sin(a) * 17, 7);
    }
  }

  /** Plakietka nad saniami: miejsce w wyścigu i to, co leży w saniach. */
  function drawTag(ctx, s, p, i, ranks, frame) {
    if (s.phase === 'end') return;
    const own = frame.slot === i;
    const y = p.y - 58;
    if (s.phase === 'ready' || frame.status === 'countdown') { if (names[i]) drawName(ctx, TRACKS[s.map], p, own ? 'Ty' : names[i], SHADE[i]); return; }
    const w = p.i ? 58 : 32;
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    rounded(ctx, p.x - w / 2, y - 16, w, 32, 11);
    ctx.fill();
    const tx = p.i ? p.x - 13 : p.x;
    ctx.fillStyle = SHADE[i];
    ctx.font = '900 23px Grandstander, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ranks.indexOf(i) + 1, tx, y + 2);
    if (p.i) sprites.draw(ctx, `item${p.i}`, [-13, -13, 13, 13], (c) => paintItem(c, p.i), p.x + 13, y);
  }

  /** Imiona na starcie odsunięte na pobocza, żeby na siebie nie wchodziły. */
  function drawName(ctx, track, p, text, color) {
    const w = ((p.n % track.n) + track.n) % track.n;
    const [nx, ny] = [-track.dy[w], track.dx[w]];
    const side = Math.sign((p.x - track.x[w]) * nx + (p.y - track.y[w]) * ny) || 1;
    ctx.font = '900 21px Grandstander, sans-serif';
    const half = ctx.measureText(text).width / 2 + 10;
    const row = p.n < -8 ? 1 : 0;
    const inside = (x) => Math.max(cam.left + half + 6, Math.min(cam.right - half - 6, x));
    if (Math.abs(nx) > 0.6) label(ctx, text, inside(p.x + Math.sign(nx * side) * (34 + half)), p.y + 4, color, 21);
    else label(ctx, text, p.x, p.y + Math.sign(ny * side) * (48 + row * 32), color, 21);
  }

  /** Brama startowa z lampkami i tablicą okrążeń. */
  function drawGate(ctx, s, track, time, ranks) {
    const [a, b] = [-1, 1].map((d) => pointAt(track, 0, d * (WALL + 4))).sort((p, q) => p.x - q.x || p.y - q.y);
    const h = 74;
    ctx.lineCap = 'round';
    for (const p of [a, b]) {
      ctx.strokeStyle = '#5b3622';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
      ctx.fillStyle = '#fffaf4';
      ctx.beginPath(); ctx.ellipse(p.x, p.y - h - 2, 8, 5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 12, 5, 0, 0, TAU); ctx.fill();
    }
    const at = (k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - h + 6 + Math.sin(k * Math.PI) * 13 });
    ctx.strokeStyle = '#2f6b52';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) { const p = at(k / 10); ctx.lineTo(p.x, p.y); }
    ctx.stroke();
    for (let k = 1; k < 10; k++) {
      const p = at(k / 10);
      ctx.fillStyle = ['#ffd257', '#ff6b7f', '#6fe3d3'][(k + (calm ? 0 : Math.floor(time * 2))) % 3];
      ctx.beginPath(); ctx.arc(p.x, p.y + 4, 4.5, 0, TAU); ctx.fill();
    }
    const lead = s.players[ranks[0]];
    const lap = Math.max(1, Math.min(LAPS, Math.floor(lead.n / track.n) + 1));
    const m = at(0.5);
    ctx.fillStyle = '#6d4228';
    rounded(ctx, m.x - 29, m.y - 4, 58, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#442413';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff3dc';
    ctx.font = '900 23px Grandstander, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${lap}/${LAPS}`, m.x, m.y + 15);
  }

  function drawBanner(ctx, s, dt, ranks) {
    if (s.phase === 'ready') {
      bigText(ctx, TRACKS[s.map].name, WORLD.w / 2, 124, { size: 74, color: '#ffb05a', light: '#fff0d2', age: s.t / 60 });
      if (s.round > 1) {
        // Trzy lampy zapalają się po kolei i ruszamy
        const lit = Math.min(3, Math.floor(s.t / (READY / 4)));
        for (let j = 0; j < 3; j++) {
          const x = WORLD.w / 2 + (j - 1) * 88;
          ctx.fillStyle = '#1a1733';
          ctx.beginPath(); ctx.arc(x, 400, 38, 0, TAU); ctx.fill();
          if (j < lit) ctx.drawImage(flame, x - 78, 322, 156, 156);
          ctx.fillStyle = j < lit ? '#ffe08a' : '#4a4468';
          ctx.beginPath(); ctx.arc(x, 400, 27, 0, TAU); ctx.fill();
        }
      }
    }
    if (s.phase === 'end' && s.t > 40) drawResults(ctx, s, ranks);
    if (!banner) return;
    banner.age += dt;
    if (banner.age > banner.life) { banner = null; return; }
    bigText(ctx, banner.text, WORLD.w / 2, 214, { size: s.phase === 'end' ? 74 : 56, ...banner });
  }

  function drawResults(ctx, s, ranks) {
    const n = ranks.length;
    const [w, row] = [400, 52];
    const x = WORLD.w / 2 - w / 2;
    const y = 290;
    ctx.globalAlpha = Math.min(1, (s.t - 40) / 12);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    rounded(ctx, x, y, w, n * row + 24, 24);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ranks.forEach((i, place) => {
      const cy = y + 12 + row * (place + 0.5);
      ctx.fillStyle = PLAYER_COLORS[i];
      ctx.beginPath(); ctx.arc(x + 38, cy, 17, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 21px Grandstander, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(place + 1, x + 38, cy + 2);
      ctx.fillStyle = '#1b2a4a';
      ctx.textAlign = 'left';
      ctx.font = '700 25px Grandstander, sans-serif';
      ctx.fillText(names[i] ?? '', x + 68, cy + 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = SHADE[i];
      ctx.font = '900 27px Grandstander, sans-serif';
      ctx.fillText(`+${PRIZES[n][place]}`, x + w - 26, cy + 2);
    });
    ctx.globalAlpha = 1;
  }

  return { resize, event, draw, look: film };
}

// ---------- rysunki ----------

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

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fill();
}

function paintGift(g, look) {
  const [box, dark, ribbon] = [['#d8385a', '#a01f3e', '#ffe08a'], ['#2a9d8f', '#166b62', '#ffffff'], ['#6f5bd0', '#4b3a9c', '#ffd257']][look];
  g.lineJoin = 'round';
  g.strokeStyle = '#3a2440';
  g.lineWidth = 2.4;
  g.fillStyle = dark;
  rounded(g, -13, -8, 26, 22, 4); g.fill(); g.stroke();
  g.fillStyle = box;
  rounded(g, -15, -12, 30, 10, 4); g.fill(); g.stroke();
  g.fillStyle = ribbon;
  g.fillRect(-3.5, -11, 7, 24);
  g.beginPath(); g.ellipse(-6, -16, 6.5, 4.4, 0.5, 0, TAU); g.ellipse(6, -16, 6.5, 4.4, -0.5, 0, TAU); g.fill(); g.stroke();
}

function paintItem(g, item) {
  g.lineJoin = 'round';
  g.strokeStyle = '#3a2440';
  g.lineWidth = 1.8;
  if (item === BALL) {
    const c = g.createRadialGradient(-3, -4, 1, 0, 0, 10);
    c.addColorStop(0, '#ffffff');
    c.addColorStop(1, '#b4b8e4');
    g.fillStyle = c;
    g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.stroke();
    return;
  }
  g.rotate(0.7);
  g.fillStyle = '#3f9a4f';
  for (const d of [-0.5, 0, 0.5]) { g.save(); g.translate(0, -5); g.rotate(d); g.beginPath(); g.ellipse(0, -5, 2.4, 5.5, 0, 0, TAU); g.fill(); g.restore(); }
  g.fillStyle = '#f5862e';
  g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(0, -8, 6, -4); g.quadraticCurveTo(4, 6, 0, 12); g.quadraticCurveTo(-4, 6, -6, -4); g.fill(); g.stroke();
}

/** Koń od góry, zwrócony wzdłuż kąta a. */
function paintHorse(g, i, a, step, rush) {
  const [coat, dark, mane] = HORSES[i];
  g.save();
  g.rotate(a);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#2c1a1c';
  g.lineWidth = 2;
  // Nogi w galopie
  g.fillStyle = dark;
  for (const [x, d, shift] of [[31, -1, 0], [31, 1, 1.2], [11, -1, 3], [11, 1, 4.2]]) {
    g.beginPath(); g.ellipse(x + Math.sin(step + shift) * 7, d * 8, 6, 3, 0, 0, TAU); g.fill(); g.stroke();
  }
  // Ogon, tułów, szyja, głowa
  g.strokeStyle = mane;
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(-3, Math.sin(step) * 3, -8, Math.sin(step * 0.7) * 6); g.stroke();
  g.strokeStyle = '#2c1a1c';
  g.lineWidth = 2.2;
  const body = g.createLinearGradient(0, -10, 0, 10);
  body.addColorStop(0, coat);
  body.addColorStop(1, dark);
  g.fillStyle = body;
  g.beginPath(); g.ellipse(21, 0, 18, 10, 0, 0, TAU); g.fill(); g.stroke();
  const nod = Math.sin(step) * 1.5 + (rush ? 3 : 0);
  g.beginPath(); g.ellipse(41 + nod, 0, 12, 6.5, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(51 + nod, 0, 6, 5, 0, 0, TAU); g.fill(); g.stroke();
  g.lineWidth = 1.5;
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(35.5 + nod, d * 6.2, 4.4, 2.3, d * 2.5, 0, TAU); g.fill(); g.stroke(); }
  g.strokeStyle = mane;
  g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(27, 0); g.lineTo(43 + nod, 0); g.stroke();
  // Derka i uprząż w kolorze gracza
  g.fillStyle = PLAYER_COLORS[i];
  g.strokeStyle = SHADE[i];
  g.lineWidth = 2;
  rounded(g, 10, -10.5, 14, 21, 5); g.fill(); g.stroke();
  g.fillStyle = '#ffd257';
  for (const d of [-7, 0, 7]) { g.beginPath(); g.arc(29, d, 2.4, 0, TAU); g.fill(); }
  g.restore();
}

/** Sanie z woźnicą i pasażerem, ustawione wzdłuż kąta a. */
function paintSledge(g, i, a, cheer) {
  g.save();
  g.rotate(a);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#4a2a1a';
  g.lineWidth = 3;
  g.beginPath();
  for (const d of [-1, 1]) { g.moveTo(-14, d * 8); g.lineTo(22, d * 11); }
  g.stroke();
  // Płozy zawinięte z przodu
  g.strokeStyle = '#6b3f22';
  g.lineWidth = 4;
  g.beginPath();
  for (const d of [-1, 1]) { g.moveTo(-46, d * 14); g.lineTo(-10, d * 14); g.quadraticCurveTo(-2, d * 14, -4, d * 8); }
  g.stroke();
  const body = g.createLinearGradient(0, -13, 0, 13);
  body.addColorStop(0, LIGHT[i]);
  body.addColorStop(0.35, PLAYER_COLORS[i]);
  body.addColorStop(1, SHADE[i]);
  g.fillStyle = body;
  g.strokeStyle = '#2c1a2c';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-44, -12);
  g.quadraticCurveTo(-28, -15, -12, -11);
  g.quadraticCurveTo(-5, 0, -12, 11);
  g.quadraticCurveTo(-28, 15, -44, 12);
  g.quadraticCurveTo(-49, 0, -44, -12);
  g.fill();
  g.stroke();
  g.fillStyle = '#f7ead2';
  rounded(g, -41, -9, 26, 18, 6);
  g.fill();
  // Dwie osoby: ramiona, czapka i pompon
  [[-22, SHADE[i], PLAYER_COLORS[i]], [-35, '#5a4a7a', '#fff3dc']].forEach(([x, coat, hat], j) => {
    g.fillStyle = coat;
    g.strokeStyle = '#2c1a2c';
    g.lineWidth = 1.8;
    const up = cheer * (j ? -2 : 2);
    g.beginPath(); g.ellipse(x, 0, 6, 9 + up, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = hat;
    g.beginPath(); g.arc(x + 1, 0, 5.8, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x, 0, 2.6, 0, TAU); g.fill();
  });
  g.restore();
}
