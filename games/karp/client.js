// Łap karpia: rysowanie i dźwięk. Kuchnię maluje scene.js.
import { Particles, Spring, Sprites, glowSprite, rounded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { LAMPS, POTS, WINDOW, paintCurtains, paintKitchen, paintTub } from './scene.js';
import { DISH, GRAN, POUNCE, TUB, WORLD, dishes, target } from './sim.js';

const TAU = Math.PI * 2;
const SHADE = ['#a81f3d', '#0b7470', '#a86400', '#5a3fb0'];
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
/** Futro: podstawa, cień, pyszczek. */
const FUR = [['#f3a552', '#cf7a2c', '#fff0da'], ['#a3abc0', '#737c96', '#f2f4fa'], ['#4a4658', '#2d2a3a', '#ffffff'], ['#f7e8d2', '#d8bd9c', '#ffffff']];
const INK = '#3a2030';

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const fx = new Particles(420);
  const sprites = new Sprites();
  const halo = glowSprite('rgba(255,214,120,.9)');
  const cats = PLAYER_COLORS.map(() => ({ squash: new Spring(280, 12), lean: new Spring(130, 12), step: 0, blink: 1 + Math.random() * 3, joy: 0, purr: 0 }));
  const flakes = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), z: 0.5 + Math.random() }));
  const plates = PLAYER_COLORS.map(() => new Spring(220, 9));
  let rings = [];
  let pops = []; // „+1” nad miską
  let shake = 0;
  let banner = null;
  let names = [];
  let granStep = 0;

  const pan = (x) => (x / WORLD.w) * 2 - 1;
  const say = (text, color, life = 1.7) => { banner = { text, color, age: 0, life }; };
  const meow = (x, high = 1, gain = 0.13) => {
    audio.tone({ freq: 430 * high, to: 760 * high, dur: 0.12, type: 'triangle', gain, pan: pan(x), attack: 0.02 });
    audio.tone({ freq: 760 * high, to: 380 * high, dur: 0.22, type: 'triangle', gain, delay: 0.11, pan: pan(x) });
  };
  const splash = (x, y, k) => {
    rings.push({ x, y, age: 0, k });
    fx.burst(8 + k * 20, { x, y, angle: -Math.PI / 2, spread: 1.7, speed: 140 + k * 260, g: 800, size: 4 + k * 4, life: 0.4 + k * 0.35, colors: ['#ffffff', '#bfe9ff', '#6db9e8'] });
  };

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintKitchen(g, cam);
    sprites.reset(cam.px);
  }

  function event(e) {
    switch (e.type) {
      case 'leap':
        splash(TUB.x, TUB.y - 30, 1);
        audio.noise({ freq: 1300, dur: 0.35, gain: 0.24, type: 'lowpass' });
        audio.tone({ freq: 300, to: 900, dur: 0.22, type: 'triangle', gain: 0.16 });
        if (e.gold) { say('Złoty karp za 2 punkty!', '#a86400'); [1046, 1318, 1568].forEach((f, i) => audio.bell(f, 0.1 + i * 0.07, 0.09, 0.5)); }
        break;
      case 'flop':
      case 'plop':
        splash(e.x, e.y, 0.16);
        audio.noise({ freq: 700, dur: 0.07, gain: 0.11, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 210, to: 130, dur: 0.07, gain: 0.1, pan: pan(e.x) });
        break;
      case 'catch':
        cats[e.k].squash.v += 7;
        fx.burst(8, { x: e.x, y: e.y - 30, spread: TAU, speed: 150, size: 5, life: 0.4, colors: ['#ffffff', '#bfe9ff', LIGHT[e.k]] });
        meow(e.x, 1.1 + e.k * 0.09);
        break;
      case 'toss':
        cats[e.k].squash.v -= 7;
        audio.tone({ freq: 260, to: 680, dur: 0.18, type: 'triangle', gain: 0.17, pan: pan(e.x) });
        audio.noise({ freq: 1600, dur: 0.16, gain: 0.1, attack: 0.03, pan: pan(e.x) });
        break;
      case 'slip':
        cats[e.k].squash.v += 5;
        splash(e.x, e.y - 40, 0.4);
        audio.tone({ freq: 900, to: 260, dur: 0.24, type: 'sine', gain: 0.18, pan: pan(e.x) });
        break;
      case 'pounce':
        cats[e.k].squash.v -= 6;
        fx.burst(7, { x: e.x, y: e.y + 4, angle: Math.atan2(-e.dy, -e.dx), spread: 1.2, speed: 150, drag: 3, size: 6, life: 0.4, colors: ['rgba(255,240,214,.9)'] });
        audio.noise({ freq: 1100, dur: 0.14, gain: 0.11, attack: 0.02, pan: pan(e.x) });
        break;
      case 'bonk':
        shake = calm ? 0 : Math.max(shake, e.fish ? 0.7 : 0.4);
        cats[e.k].squash.v += 9;
        fx.burst(13, { x: e.x, y: e.y - 34, spread: TAU, speed: 240, drag: 2, size: 7, life: 0.5, colors: ['#ffffff', '#ffe28a', LIGHT[e.k]] });
        audio.tone({ freq: 190, to: 90, dur: 0.16, type: 'triangle', gain: 0.32, pan: pan(e.x) });
        meow(e.x, 1.5 + e.k * 0.1, 0.09);
        break;
      case 'warn':
        say('Babcia idzie!', '#6d2f8f', 1.5);
        for (let i = 0; i < 4; i++) audio.noise({ freq: 420, dur: 0.07, gain: 0.2, type: 'lowpass', delay: i * 0.26, pan: -e.k * 0.8 });
        [196, 185, 174].forEach((f, i) => audio.tone({ freq: f, to: f * 0.92, dur: 0.16, type: 'square', gain: 0.05, delay: 0.1 + i * 0.2 }));
        break;
      case 'point':
        plates[e.k].v += 9;
        cats[e.k].joy = 1.6;
        splash(e.x, e.y - 8, 0.8);
        pops.push({ x: e.x, y: e.y - 40, age: 0, text: `+${e.worth}`, color: SHADE[e.k] });
        if (e.from >= 0 && e.from !== e.k && names[e.k]) say(`Prezent dla: ${names[e.k]}`, SHADE[e.k], 1.4);
        audio.noise({ freq: 900, dur: 0.25, gain: 0.2, type: 'lowpass', pan: pan(e.x) });
        [659, 880].forEach((f, i) => audio.bell(f, i * 0.09, 0.13, 0.6));
        break;
      case 'win':
        cats[e.k].joy = 60;
        [523, 659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.3 + i * 0.12, 0.15, 1));
        for (let i = 0; i < 5; i++) fx.burst(24, { x: 230 + i * 225, y: 790, angle: -Math.PI / 2, spread: 0.9, speed: 980, g: 760, drag: 0.6, size: 13, life: 2.4, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
        break;
      default:
    }
  }

  function draw(ctx, s, frame) {
    const { dt, time } = frame;
    names = frame.names;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    drawWallLife(ctx, dt, time);
    shake = Math.max(0, shake - dt * 3);
    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(time * 67) * 6 * shake * shake, Math.cos(time * 59) * 5 * shake * shake);

    for (const q of s.puddles) drawPuddle(ctx, q, time);
    if (s.gran.t > 0 && s.gran.t < GRAN.warn) drawLane(ctx, s.gran, time);
    rings = rings.filter((r) => (r.age += dt) < 0.7);
    for (const r of rings) {
      const k = r.age / 0.7;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - k) * 0.8})`;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, (12 + k * 60) * (0.4 + r.k * 0.6), (12 + k * 60) * (0.4 + r.k * 0.6) * 0.5, 0, 0, TAU); ctx.stroke();
    }
    const home = dishes(s.players.length);
    s.players.forEach((p, i) => {
      if (frame.hub || !s.carps.some((c) => c.h === i && c.w === 0) || !(frame.slot === i || (frame.slot === null && i < 2))) return;
      drawAim(ctx, p, i, time);
    });

    const things = [
      { y: TUB.y + 34, paint: () => drawTub(ctx, s, time) },
      ...home.map((d, i) => ({ y: d.y + 10, paint: () => drawDish(ctx, d, i, s.score[i], dt, frame) })),
      ...s.players.map((p, i) => ({ y: p.y, paint: () => drawCat(ctx, s, p, i, dt, time, frame) })),
      ...s.carps.filter((c) => c.w === 0).map((c) => ({ y: c.h >= 0 ? s.players[c.h].y + 0.5 : c.y, paint: () => drawCarp(ctx, c, dt, time) })),
    ];
    if (s.gran.t === 0) things.push({ y: s.gran.y + 6, paint: () => drawGran(ctx, s.gran, dt, time) });
    things.sort((a, b) => a.y - b.y);
    for (const t of things) t.paint();
    fx.update(dt);
    fx.draw(ctx);
    pops = pops.filter((p) => (p.age += dt) < 1.1);
    for (const p of pops) {
      ctx.globalAlpha = Math.min(1, (1.1 - p.age) * 3);
      label(ctx, p.text, p.x, p.y - p.age * 46, p.color, 34);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (!frame.hub) drawBanner(ctx, s, dt);
  }

  /** Śnieg za oknem, para nad garnkami i lampki. */
  function drawWallLife(ctx, dt, time) {
    ctx.save();
    ctx.beginPath(); ctx.rect(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h); ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (const f of flakes) {
      f.y = (f.y + dt * 0.2 * f.z) % 1;
      const x = WINDOW.x + ((f.x + Math.sin(time * 0.6 + f.z * 9) * 0.02) % 1) * WINDOW.w;
      ctx.moveTo(x + 2, WINDOW.y + f.y * WINDOW.h);
      ctx.arc(x, WINDOW.y + f.y * WINDOW.h, 1 + f.z, 0, TAU);
    }
    ctx.fill();
    ctx.restore();
    sprites.draw(ctx, 'curtains', [WINDOW.x - 32, WINDOW.y - 28, WINDOW.x + WINDOW.w + 32, WINDOW.y + WINDOW.h + 18], paintCurtains, 0, 0);
    if (dt > 0 && !calm) for (const p of POTS) if (Math.random() < dt * 3) fx.add({ x: p.x + (Math.random() - 0.5) * 20, y: p.y - 38, vx: (Math.random() - 0.5) * 14, vy: -26, size: 7 + Math.random() * 5, life: 1.5, color: 'rgba(255,244,236,.34)' });
    LAMPS.forEach((l, i) => {
      const k = calm ? 0.8 : 0.55 + Math.sin(time * 2.4 + i * 1.9) * 0.45;
      ctx.globalAlpha = 0.35 * k;
      ctx.drawImage(halo, l.x - 14, l.y - 14, 28, 28);
      ctx.globalAlpha = 0.55 + k * 0.45;
      ctx.fillStyle = l.c;
      ctx.beginPath(); ctx.arc(l.x, l.y, 4, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawPuddle(ctx, q, time) {
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.globalAlpha = Math.min(1, q.t / 60) * 0.85;
    ctx.scale(1, 0.58);
    const r = q.r * 0.92;
    ctx.fillStyle = 'rgba(122,186,226,.6)';
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU;
      const w = r * (1 + Math.sin(a * 3 + q.x) * 0.09 + Math.sin(a * 5 + q.y) * 0.05);
      ctx.lineTo(Math.cos(a) * w, Math.sin(a) * w);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 3.5 + Math.sin(time) * 0.1, 4.6); ctx.moveTo(r * 0.3, r * 0.42); ctx.arc(0, 0, r * 0.52, 0.95, 1.4); ctx.stroke();
    ctx.restore();
  }

  /** Strzałki tam, którędy zaraz przejdzie babcia. */
  function drawLane(ctx, g, time) {
    const k = 1 - g.t / GRAN.warn;
    ctx.save();
    ctx.globalAlpha = 0.25 + k * 0.45;
    ctx.fillStyle = 'rgba(122,47,143,.24)';
    ctx.fillRect(58, g.y - GRAN.reach, WORLD.w - 116, GRAN.reach * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const move = (time * 170) % 130;
    ctx.beginPath();
    for (let x = 90 + move; x < WORLD.w - 80; x += 130) {
      const at = g.d > 0 ? x : WORLD.w - x;
      ctx.moveTo(at - g.d * 13, g.y - 22);
      ctx.lineTo(at + g.d * 9, g.y);
      ctx.lineTo(at - g.d * 13, g.y + 22);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawAim(ctx, p, i, time) {
    // Tu mniej więcej spadnie rzucony karp
    const [x, y] = [p.x + p.dx * 212, p.y + p.dy * 212];
    ctx.strokeStyle = PLAYER_COLORS[i];
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 4;
    ctx.setLineDash([4, 13]);
    ctx.lineCap = 'round';
    ctx.lineDashOffset = -time * 40;
    ctx.beginPath(); ctx.moveTo(p.x + p.dx * 42, p.y + p.dy * 42); ctx.lineTo(x - p.dx * 26, y - p.dy * 20); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(x, y, 25, 14, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawTub(ctx, s, time) {
    sprites.draw(ctx, 'tub', [-TUB.rx - 12, -76, TUB.rx + 22, TUB.ry + 24], paintTub, TUB.x, TUB.y);
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const x = TUB.x - 62 + i * 40 + Math.sin(time * 1.2 + i * 2) * 7;
      const y = TUB.y - 34 + ((i * 7) % 15);
      ctx.moveTo(x - 11, y);
      ctx.quadraticCurveTo(x, y - 5, x + 11, y);
    }
    ctx.stroke();
    // Następny karp już wystawia płetwę
    const next = s.carps.find((c) => c.w > 0 && c.w < 60);
    if (next) {
      const k = 1 - next.w / 60;
      const x = TUB.x + Math.sin(time * 5) * 34;
      ctx.fillStyle = '#c9802f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x - 13, TUB.y - 24); ctx.quadraticCurveTo(x - 3, TUB.y - 32 - k * 17, x + 9, TUB.y - 34 - k * 15); ctx.quadraticCurveTo(x + 5, TUB.y - 28, x + 13, TUB.y - 24); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  function drawDish(ctx, d, i, score, dt, frame) {
    const k = plates[i].update(dt) * 0.03;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(1 + k, 1 - k);
    // Ogonki tylu ryb, ile już złapał (najwyżej pięć widać)
    const caught = Math.min(5, score);
    sprites.draw(ctx, `dish${i}`, [-DISH - 12, -DISH, DISH + 12, DISH], (g) => paintDish(g, i), 0, 0);
    for (let j = 0; j < caught; j++) {
      ctx.save();
      ctx.translate(((j * 2 + 1) / (caught * 2) - 0.5) * 62, -5 + (j % 2) * 5);
      ctx.rotate(((j * 2 + 1) / (caught * 2) - 0.5) * 0.9);
      ctx.fillStyle = '#d08a34';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-5, 6); ctx.lineTo(-4, -12); ctx.lineTo(-13, -27); ctx.quadraticCurveTo(0, -20, 13, -27); ctx.lineTo(4, -12); ctx.lineTo(5, 6); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    sprites.draw(ctx, `rim${i}`, [-DISH - 12, -DISH, DISH + 12, DISH], (g) => paintRim(g, i), 0, 0);
    ctx.restore();
    if (!frame.hub && names[i]) label(ctx, frame.slot === i ? 'Ty' : names[i], d.x, d.y + 46, SHADE[i], 18);
  }

  function drawCat(ctx, s, p, i, dt, time, frame) {
    const c = cats[i];
    const speed = Math.hypot(p.vx, p.vy);
    const fish = s.carps.find((q) => q.h === i && q.w === 0);
    c.joy = Math.max(0, c.joy - dt);
    c.blink -= dt;
    if (c.blink < -0.12) c.blink = 1.5 + Math.random() * 3.5;
    c.step += dt * (3 + speed * 3.6);
    const lean = c.lean.update(dt, Math.max(-0.3, Math.min(0.3, p.vx * 0.05)));
    const sq = c.squash.update(dt) * 0.02;
    const own = frame.slot === i && !frame.hub;
    const hop = c.joy > 0 && !fish ? Math.abs(Math.sin(time * 9)) * 20 : 0;

    ctx.fillStyle = 'rgba(80,28,34,.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 27, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = PLAYER_COLORS[i];
    ctx.lineWidth = own ? 5 : 3;
    ctx.globalAlpha = own ? 1 : 0.6;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 32, 15, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(p.x, p.y + 4 - hop);
    if (p.p > 0) {
      // Skok: wyciągnięty jak struna
      const k = Math.sin((p.p / POUNCE) * Math.PI);
      ctx.translate(0, -k * 20);
      ctx.rotate(p.dx * 0.85);
      ctx.scale(0.94, 1.1);
    } else ctx.rotate(lean + Math.sin(c.step) * Math.min(0.08, speed * 0.02));
    if (p.z > 0) ctx.rotate(Math.sin(time * 22) * 0.12);
    ctx.scale(1 - sq, 1 + sq);
    paintCat(ctx, i, { dx: p.dx, dy: p.dy, step: c.step, run: Math.min(1, speed / 2.5), up: fish || p.p > 0 || c.joy > 0, blink: c.blink < 0, joy: c.joy > 0, dizzy: p.z > 0, time });
    ctx.restore();
    if (p.z > 0) {
      ctx.fillStyle = '#ffd257';
      for (let j = 0; j < 3; j++) { const a = time * 7 + (j * TAU) / 3; star(ctx, p.x + Math.cos(a) * 30, p.y - 88 + Math.sin(a) * 9, 7); }
    }
    if (!frame.hub && names[i] && s.t < 200) {
      ctx.globalAlpha = Math.min(1, (200 - s.t) / 30);
      label(ctx, own ? 'Ty' : names[i], p.x, p.y - 104, SHADE[i], 21);
      ctx.globalAlpha = 1;
    }
  }

  function drawCarp(ctx, c, dt, time) {
    const held = c.h >= 0;
    if (!held) {
      const k = Math.max(0.4, 1 - c.z / 160);
      ctx.fillStyle = 'rgba(80,28,34,.3)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 3, 30 * k, 11 * k, 0, 0, TAU); ctx.fill();
    }
    // Im bliżej wyślizgnięcia, tym mocniej się rzuca
    const panic = held ? 1 - Math.min(1, c.g / 90) : c.z > 0 ? 1 : 0.35;
    const wag = Math.sin(time * (12 + panic * 22) + c.k);
    ctx.save();
    ctx.translate(c.x, c.y - c.z - 9 + (held ? Math.sin(time * 9) * 2 : 0));
    const dir = held ? 1 : c.vx < 0 ? -1 : 1;
    ctx.scale(dir, 1);
    ctx.rotate(wag * (0.08 + panic * 0.22) + (held ? 0 : Math.max(-0.7, Math.min(0.7, -c.vz * 0.09))));
    paintCarp(ctx, wag, c.gold);
    ctx.restore();
    if (dt > 0 && c.gold && Math.random() < dt * 14) fx.add({ x: c.x + (Math.random() - 0.5) * 60, y: c.y - c.z - 10 + (Math.random() - 0.5) * 30, vy: -18, size: 4, life: 0.6, color: '#fff2b0' });
    if (dt > 0 && held && Math.random() < dt * (3 + panic * 16)) fx.add({ x: c.x + (Math.random() - 0.5) * 40, y: c.y - c.z, vx: (Math.random() - 0.5) * 80, vy: -40, g: 700, size: 4, life: 0.4, color: '#bfe9ff' });
  }

  function drawGran(ctx, g, dt, time) {
    granStep += dt;
    const sweep = Math.sin(granStep * 11);
    ctx.fillStyle = 'rgba(80,28,34,.34)';
    ctx.beginPath(); ctx.ellipse(g.x, g.y + 6, 46, 17, 0, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(g.x, g.y + 6 - Math.abs(Math.sin(granStep * 7)) * 5);
    ctx.scale(g.d, 1);
    ctx.rotate(Math.sin(granStep * 7) * 0.03);
    paintGran(ctx, sweep, granStep);
    ctx.restore();
    if (dt > 0 && Math.random() < dt * 40) fx.add({ x: g.x + g.d * 60, y: g.y + sweep * 34 + 8, vx: g.d * (60 + Math.random() * 90), vy: -30 - Math.random() * 30, drag: 3, size: 7 + Math.random() * 6, life: 0.5, color: 'rgba(255,238,210,.75)' });
    if (dt > 0 && Math.floor(granStep * 3.5) !== Math.floor((granStep - dt) * 3.5)) audio.noise({ freq: 2400, dur: 0.13, gain: 0.07, attack: 0.04, pan: pan(g.x) });
  }

  function drawBanner(ctx, s, dt) {
    if (s.t < 150) {
      ctx.globalAlpha = Math.min(1, (150 - s.t) / 25);
      label(ctx, `Do ${target(s.players.length)} punktów`, WORLD.w / 2, 676, '#6d2f8f', 38);
      ctx.globalAlpha = 1;
    }
    if (!banner) return;
    banner.age += dt;
    if (banner.age > banner.life) { banner = null; return; }
    const k = Math.min(1, banner.age * 6) * Math.min(1, (banner.life - banner.age) * 4);
    ctx.globalAlpha = k;
    label(ctx, banner.text, WORLD.w / 2, 268 - (1 - k) * 24, banner.color, 46);
    ctx.globalAlpha = 1;
  }

  return { resize, event, draw };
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

/** Miska: tył z wodą, a osobno przedni brzeg, żeby ryby siedziały w środku. */
function paintDish(g, i) {
  g.fillStyle = 'rgba(80,28,34,.3)';
  g.beginPath(); g.ellipse(4, 20, 52, 18, 0, 0, TAU); g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(0, -4, 50, 21, 0, 0, TAU); g.fill(); g.stroke();
  const water = g.createRadialGradient(-12, -8, 3, 0, -2, 44);
  water.addColorStop(0, '#d5f5ff');
  water.addColorStop(1, '#5aaad8');
  g.fillStyle = water;
  g.beginPath(); g.ellipse(0, -3, 42, 15, 0, 0, TAU); g.fill();
}

function paintRim(g, i) {
  g.strokeStyle = INK;
  g.lineWidth = 3;
  const c = g.createLinearGradient(-50, 0, 50, 0);
  c.addColorStop(0, LIGHT[i]);
  c.addColorStop(0.35, PLAYER_COLORS[i]);
  c.addColorStop(1, SHADE[i]);
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(-50, -4);
  g.bezierCurveTo(-46, 32, -26, 36, 0, 36);
  g.bezierCurveTo(26, 36, 46, 32, 50, -4);
  g.bezierCurveTo(42, 13, 22, 17, 0, 17);
  g.bezierCurveTo(-22, 17, -42, 13, -50, -4);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.9)';
  for (const [x, y] of [[-27, 20], [0, 26], [27, 20]]) { g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); }
}

function paintCarp(g, wag, gold) {
  const [top, mid, belly, fin] = gold ? ['#ffb91f', '#ffdc5a', '#fff6cf', '#ff9b1f'] : ['#a86a24', '#d99a45', '#fbe6bb', '#c4552e'];
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.fillStyle = fin;
  g.beginPath(); g.moveTo(-24, 0); g.lineTo(-45, -15 + wag * 6); g.quadraticCurveTo(-37, wag * 4, -45, 15 + wag * 6); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-16, -11); g.quadraticCurveTo(-4, -27, 14, -13); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-8, 11); g.lineTo(-14, 21); g.lineTo(4, 13); g.closePath(); g.fill(); g.stroke();
  const c = g.createLinearGradient(0, -16, 0, 16);
  c.addColorStop(0, top);
  c.addColorStop(0.5, mid);
  c.addColorStop(1, belly);
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(-28, 0);
  g.bezierCurveTo(-18, -19, 18, -20, 33, -3);
  g.quadraticCurveTo(36, 1, 33, 5);
  g.bezierCurveTo(18, 18, -18, 16, -28, 0);
  g.fill();
  g.stroke();
  // Łuski
  g.strokeStyle = gold ? 'rgba(180,110,0,.55)' : 'rgba(110,62,18,.5)';
  g.lineWidth = 1.8;
  g.beginPath();
  for (const [x, y] of [[-15, -4], [-6, -8], [-6, 2], [3, -4], [3, 6], [-15, 4]]) { g.moveTo(x + 4, y - 4); g.arc(x, y, 5.4, -0.8, 0.8); }
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath(); g.arc(13, 0, 12, -0.9, 0.9); g.stroke();
  // Wielkie oko i mięsisty pysk
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(23, -5, 5.6, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = INK;
  g.beginPath(); g.arc(24.5, -5, 2.5, 0, TAU); g.fill();
  g.fillStyle = '#f0836a';
  g.beginPath(); g.ellipse(34, 3 + wag, 4.4, 3.2, 0.3, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(30, 8); g.quadraticCurveTo(31, 14, 27, 16); g.stroke();
}

/** Kot na dwóch łapach: punkt (0, 0) między stopami, wysokość ok. 86. */
function paintCat(g, i, { dx, dy, step, run, up, blink, joy, dizzy, time }) {
  const [fur, dark, light] = FUR[i];
  const front = dy > -0.75;
  const side = dx * 7;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const tail = () => {
    const w = Math.sin(time * 4 + i) * 7;
    for (const [color, width] of [[INK, 12], [fur, 7.5]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath(); g.moveTo(-side * 1.2, -10); g.bezierCurveTo(-side * 3 - 26, -8, -side * 3 - 32 + w, -26, -side * 2 - 26 + w, -46); g.stroke();
    }
  };
  if (front) tail();
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.fillStyle = dark;
  for (const d of [-1, 1]) {
    const lift = Math.max(0, Math.sin(step + (d > 0 ? Math.PI : 0))) * 7 * run;
    g.beginPath(); g.ellipse(d * 10 + side * 0.3, -3 - lift, 9, 6, 0, 0, TAU); g.fill(); g.stroke();
  }
  // Sweter w kolorze gracza, w norweski wzór
  const knit = g.createLinearGradient(-20, 0, 20, 0);
  knit.addColorStop(0, LIGHT[i]);
  knit.addColorStop(0.3, PLAYER_COLORS[i]);
  knit.addColorStop(1, SHADE[i]);
  const arm = (d) => {
    g.save();
    g.translate(d * 17, -33);
    g.rotate(up ? d * -2.88 : d * (-0.35) + Math.sin(step + (d > 0 ? 0 : Math.PI)) * 0.6 * run);
    g.fillStyle = PLAYER_COLORS[i];
    rounded(g, -5.5, -3, 11, up ? 40 : 20, 5.5); g.fill(); g.stroke();
    g.fillStyle = fur;
    g.beginPath(); g.arc(0, up ? 39 : 18, 6.2, 0, TAU); g.fill(); g.stroke();
    g.restore();
  };
  if (!up) { arm(-1); arm(1); }
  g.fillStyle = knit;
  g.beginPath();
  g.moveTo(-14, -42);
  g.bezierCurveTo(-24, -30, -24, -8, -17, -6);
  g.quadraticCurveTo(0, -2, 17, -6);
  g.bezierCurveTo(24, -8, 24, -30, 14, -42);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  for (let x = -14; x <= 14; x += 7) { g.beginPath(); g.moveTo(x, -25); g.lineTo(x + 3.2, -21.5); g.lineTo(x, -18); g.lineTo(x - 3.2, -21.5); g.fill(); }
  g.fillRect(-18, -14, 36, 2.6);

  // Głowa z uszami
  const [hx, hy] = [side * 0.7, -56];
  for (const d of [-1, 1]) {
    g.fillStyle = fur;
    g.beginPath(); g.moveTo(hx + d * 24, hy - 5); g.lineTo(hx + d * 22, hy - 32); g.lineTo(hx + d * 5, hy - 18); g.closePath(); g.fill(); g.stroke();
    if (front) { g.fillStyle = '#ffb3b8'; g.beginPath(); g.moveTo(hx + d * 20, hy - 12); g.lineTo(hx + d * 19, hy - 25); g.lineTo(hx + d * 10, hy - 17); g.closePath(); g.fill(); }
  }
  const head = g.createRadialGradient(hx - 8, hy - 10, 4, hx, hy, 30);
  head.addColorStop(0, fur);
  head.addColorStop(0.75, fur);
  head.addColorStop(1, dark);
  g.fillStyle = head;
  g.beginPath(); g.ellipse(hx, hy, 27, 21, 0, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = dark;
  g.lineWidth = 3;
  g.beginPath(); for (const d of [-7, 0, 7]) { g.moveTo(hx + d, hy - 19); g.lineTo(hx + d * 0.8, hy - 12); } g.stroke();
  if (front) {
    const fx0 = hx + side * 0.6;
    g.fillStyle = light;
    g.beginPath(); g.ellipse(fx0, hy + 9, 12, 8.4, 0, 0, TAU); g.fill();
    for (const d of [-1, 1]) {
      const [x, y] = [fx0 + d * 10.5, hy - 1];
      g.strokeStyle = INK;
      g.lineWidth = 2.6;
      if (dizzy) { g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
      else if (blink || joy) { g.beginPath(); g.arc(x, y + 2, 4.6, Math.PI, 0); g.stroke(); }
      else {
        g.fillStyle = i === 2 ? '#ffe27a' : '#ffffff';
        g.beginPath(); g.ellipse(x, y, 5.6, 6.6, 0, 0, TAU); g.fill();
        g.lineWidth = 1.8; g.stroke();
        g.fillStyle = INK;
        g.beginPath(); g.ellipse(x + dx * 1.6, y + 0.6, 2.7, 4.6, 0, 0, TAU); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(x + dx * 1.6 + 1.2, y - 1.8, 1.4, 0, TAU); g.fill();
      }
    }
    g.fillStyle = '#ff8f9c';
    g.beginPath(); g.moveTo(fx0 - 3.6, hy + 5); g.lineTo(fx0 + 3.6, hy + 5); g.lineTo(fx0, hy + 9); g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(fx0 - 5, hy + 12); g.quadraticCurveTo(fx0 - 2, hy + 14.5, fx0, hy + 10); g.quadraticCurveTo(fx0 + 2, hy + 14.5, fx0 + 5, hy + 12); g.stroke();
    g.strokeStyle = 'rgba(58,32,48,.55)';
    g.lineWidth = 1.5;
    g.beginPath(); for (const d of [-1, 1]) for (const y of [6, 10]) { g.moveTo(fx0 + d * 13, hy + y); g.lineTo(fx0 + d * 28, hy + y + (y - 8) * 1.2); } g.stroke();
  } else tail();
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  if (up) { arm(-1); arm(1); }
}

/** Babcia z miotłą, idzie w prawo. Wysokość ok. 150. */
function paintGran(g, sweep, step) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  // Kapcie
  g.fillStyle = '#c2324a';
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 14 + 6 + Math.sin(step * 7 + d) * 6, -3, 14, 7, 0, 0, TAU); g.fill(); g.stroke(); }
  const skirt = g.createLinearGradient(-36, 0, 36, 0);
  skirt.addColorStop(0, '#5a8f5f');
  skirt.addColorStop(1, '#2c5a45');
  g.fillStyle = skirt;
  g.beginPath(); g.moveTo(-20, -74); g.quadraticCurveTo(-42, -34, -38, -9); g.quadraticCurveTo(0, -1, 38, -9); g.quadraticCurveTo(38, -40, 20, -74); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffd98a';
  for (const [x, y] of [[-28, -20], [-20, -40], [-31, -36], [30, -18], [27, -36]]) { g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); }
  g.fillStyle = '#fff8ea';
  g.beginPath(); g.moveTo(-6, -74); g.quadraticCurveTo(-13, -36, -10, -15); g.quadraticCurveTo(10, -10, 28, -15); g.quadraticCurveTo(28, -44, 18, -74); g.closePath(); g.fill(); g.stroke();
  // Chusta na ramionach
  const shawl = g.createLinearGradient(-28, 0, 28, 0);
  shawl.addColorStop(0, '#d65a78');
  shawl.addColorStop(1, '#8d2a52');
  g.fillStyle = shawl;
  g.beginPath(); g.moveTo(-14, -106); g.quadraticCurveTo(-34, -92, -31, -64); g.quadraticCurveTo(0, -54, 30, -66); g.quadraticCurveTo(32, -94, 14, -106); g.closePath(); g.fill(); g.stroke();
  // Miotła
  const by = sweep * 30;
  g.strokeStyle = INK;
  g.lineWidth = 9;
  g.beginPath(); g.moveTo(6, -98); g.lineTo(54, -16 + by); g.stroke();
  g.strokeStyle = '#c98f4e';
  g.lineWidth = 5;
  g.stroke();
  g.save();
  g.translate(54, -16 + by);
  g.rotate(-0.5);
  g.fillStyle = '#e8c06a';
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(-7, -6); g.quadraticCurveTo(-21, 12, -19, 28); g.lineTo(21, 28); g.quadraticCurveTo(21, 12, 8, -6); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#a87a2e';
  g.lineWidth = 2;
  g.beginPath(); for (const x of [-10, -2, 6, 13]) { g.moveTo(x * 0.5, 2); g.lineTo(x, 25); } g.stroke();
  g.fillStyle = '#c2324a';
  g.fillRect(-8, -5, 17, 6);
  g.restore();
  g.fillStyle = '#f7cfae';
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  for (const k of [0.2, 0.48]) { g.beginPath(); g.arc(6 + 48 * k, -98 + (82 + by) * k, 7, 0, TAU); g.fill(); g.stroke(); }
  // Głowa w chustce
  g.fillStyle = '#7a4fa8';
  g.beginPath(); g.arc(0, -124, 27, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ffd98a';
  for (const [x, y] of [[-14, -138], [-20, -122], [-3, -145], [12, -143], [-13, -107]]) { g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
  g.fillStyle = '#f7cfae';
  g.beginPath(); g.ellipse(9, -121, 18, 20, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#e9e4ee';
  g.beginPath(); g.ellipse(4, -137, 13, 6, -0.3, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 2.4;
  for (const x of [4, 18]) { g.beginPath(); g.arc(x, -122, 7, 0, TAU); g.fill(); g.stroke(); }
  g.fillStyle = INK;
  for (const x of [6, 20]) { g.beginPath(); g.arc(x, -121, 2.4, 0, TAU); g.fill(); }
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(-3, -134); g.lineTo(9, -130); g.moveTo(26, -134); g.lineTo(15, -130); g.stroke();
  g.fillStyle = '#eda98a';
  g.beginPath(); g.ellipse(13, -114, 5, 4, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(6, -106); g.quadraticCurveTo(13, -110, 20, -106); g.stroke();
}
