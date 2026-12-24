// Kraksa: rysowanie i dźwięk. Tafla jest w stanie płaska, a tu oglądamy ją pod kątem.
import { Look } from '/core/cinema.js';
import { Fireworks, NearSnow, Particles, Snowfall, Spring, glowSprite, rgb, ribbon, rounded, seeded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { CHARGE, MID, READY, WARN, CRACK_EVERY, WORLD, sizeOf } from './sim.js';

const TAU = Math.PI * 2;
const TILT = 0.6;
const CENTER = 492; // wysokość środka tafli na ekranie
const HORIZON = 208;
const SHADE = ['#a81f3d', '#0b7470', '#b87205', '#5a3fb0'];
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const DEPTH = 46; // grubość lodu
const GLOW = PLAYER_COLORS.map(rgb);
const MOON = [1196, 60];
const EDGES = 72;

const px = (x) => x;
const py = (y) => CENTER + (y - MID.y) * TILT;

/** Poszarpany brzeg: ten sam kształt dla tej samej kry, więc nic nie drga. */
function shore(floe) {
  const rand = seeded(Math.round(floe.x * 7 + floe.y * 13 + floe.r * 3));
  const waves = Array.from({ length: 5 }, (_, i) => [3 + i * 4, rand() * TAU, (4.5 - i * 0.6) * (0.4 + floe.r / 520)]);
  return Array.from({ length: EDGES }, (_, i) => {
    const a = (i / EDGES) * TAU;
    let r = floe.r + 10;
    for (const [n, shift, size] of waves) r += Math.sin(a * n + shift) * size * 0.5;
    r = Math.max(0, r);
    return [floe.x + Math.cos(a) * r, floe.y + Math.sin(a) * r];
  });
}

function trace(ctx, points, dy = 0) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(px(x), py(y) + dy);
  ctx.closePath();
}

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const fx = new Particles(420);
  const snow = new Snowfall(0.7);
  const halo = glowSprite('rgba(255,226,150,.8)');
  const auroras = [glowSprite('rgba(92,240,190,.55)', 128), glowSprite('rgba(150,120,255,.5)', 128)];
  const birds = PLAYER_COLORS.map(() => ({ squash: new Spring(280, 12), lean: new Spring(120, 12), step: 0, blink: 1 + Math.random() * 3, joy: 0, dizzy: 0 }));
  const near = new NearSnow(12);
  const works = new Fireworks();
  const look = new Look({
    sky: 'polar', horizon: HORIZON, sun: [MOON[0], MOON[1], 27, 1], ambient: [0.5, 0.6, 0.8], bloom: 0.62, threshold: 1, glint: 1.3,
    mist: [HORIZON - 40, HORIZON + 150, 0.45, 0.04], mistColor: [0.35, 0.62, 0.78], shadows: [0, 0.012, 0.045], highlights: [0, 0.012, 0.01], saturation: 1.1, contrast: 1.08, vignette: 0.44,
  });
  const trails = PLAYER_COLORS.map(() => []);
  let champion = null;
  let ripples = [];
  let pieces = []; // odłamane kawałki kry
  let ghosts = []; // pingwiny w wodzie
  let banner = null;
  let names = [];
  let cached = { key: '', points: [], floe: MID };
  let cachedNext = { key: '', points: [] };

  const pan = (x) => (x / WORLD.w) * 2 - 1;
  const say = (text, color) => { banner = { text, color, age: 0, life: 1.9 }; };
  const points = (floe, box) => {
    const key = `${floe.x},${floe.y},${floe.r}`;
    if (box.key !== key) { box.key = key; box.floe = floe; box.points = shore(floe); }
    return box.points;
  };

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintSea(g, cam, halo);
    snow.resize(cam);
  }

  function event(e) {
    const [x, y] = e.x === undefined ? [0, 0] : [px(e.x), py(e.y)];
    switch (e.type) {
      case 'slide':
        birds[e.k].squash.v -= 4 + e.power * 3;
        fx.burst(8 + e.power * 12, { x, y: y + 14, angle: Math.atan2(-e.dy * TILT, -e.dx), spread: 1.3, speed: 200 + e.power * 240, drag: 2, g: 260, size: 6, life: 0.55, colors: ['#ffffff', '#cfe9ff'] });
        audio.noise({ freq: 1400 + e.power * 900, dur: 0.22 + e.power * 0.2, gain: 0.12 + e.power * 0.1, pan: pan(e.x), attack: 0.02 });
        audio.tone({ freq: 260, to: 620 + e.power * 260, dur: 0.16, type: 'triangle', gain: 0.13, pan: pan(e.x) });
        break;
      case 'bump':
        look.jolt(e.power * 0.85);
        look.flash(e.x, y - 20, 170 + e.power * 190, [1.2, 1.1, 0.8], 0.5 + e.power * 0.9, 0.3);
        if (e.power > 0.35) { look.wave(e.x, y - 14, e.power * 1.2, 230); look.punch(e.power * 0.04, e.x, y); }
        for (const i of [e.a, e.b]) { birds[i].squash.v += 3 + e.power * 6; if (e.power > 0.6) birds[i].dizzy = 0.8; }
        fx.burst(6 + e.power * 16, { x, y: y - 20, spread: TAU, speed: 130 + e.power * 260, size: 6 + e.power * 3, drag: 2, life: 0.5, colors: ['#ffffff', '#ffe28a', LIGHT[e.a], LIGHT[e.b]] });
        audio.tone({ freq: 210 - e.power * 60, to: 80, dur: 0.16, type: 'triangle', gain: 0.22 + e.power * 0.3, pan: pan(e.x) });
        audio.noise({ freq: 900, dur: 0.07, gain: 0.1 + e.power * 0.16, pan: pan(e.x) });
        if (e.power > 0.45) audio.tone({ freq: 760, to: 520, dur: 0.12, type: 'square', gain: 0.035, delay: 0.04, pan: pan(e.x) });
        break;
      case 'eat':
        birds[e.o].squash.v += 6;
        fx.burst(9, { x, y: y - 16, spread: TAU, speed: 140, size: 5, life: 0.5, colors: ['#9fd8ff', '#ffffff'] });
        [440, 587, 740].forEach((f, i) => audio.tone({ freq: f, to: f * 1.1, dur: 0.09, type: 'triangle', gain: 0.16, delay: i * 0.06, pan: pan(e.x) }));
        break;
      case 'fish':
        audio.tone({ freq: 700, to: 1250, dur: 0.1, gain: 0.07, pan: pan(e.x) });
        splash(e.x, e.y, 0.3);
        break;
      case 'crack':
        audio.noise({ freq: 3200, dur: 0.06, gain: 0.24 });
        audio.noise({ freq: 1900, dur: 0.12, gain: 0.2, delay: 0.09 });
        audio.noise({ freq: 2600, dur: 0.05, gain: 0.16, delay: 0.24 });
        break;
      case 'break': {
        look.jolt(1);
        look.wave(e.x, py(e.y), 1.4, 620);
        const old = shore({ x: e.x, y: e.y, r: e.r });
        for (let i = 0; i < 9; i++) {
          const from = Math.floor((i / 9) * EDGES);
          const arc = Array.from({ length: 7 }, (_, j) => old[(from + j) % EDGES]);
          const a = ((from + 3) / EDGES) * TAU;
          const mid = [e.x + Math.cos(a) * (e.r - 28), e.y + Math.sin(a) * (e.r - 28)];
          pieces.push({ x: mid[0], y: mid[1], a, age: 0, shape: [...arc, ...arc.map(([ax, ay]) => [ax - Math.cos(a) * 50, ay - Math.sin(a) * 50]).reverse()].map(([ax, ay]) => [ax - mid[0], ay - mid[1]]) });
        }
        audio.tone({ freq: 95, to: 36, dur: 0.6, gain: 0.5 });
        audio.noise({ freq: 520, dur: 0.5, gain: 0.3, type: 'lowpass' });
        break;
      }
      case 'fall':
        splash(e.x, e.y, 1);
        look.jolt(0.5);
        look.wave(e.x, y + 8, 1, 210);
        look.flash(e.x, y, 260, [0.6, 1.3, 1.5], 0.9, 0.5);
        ghosts.push({ i: e.k, x: e.x, y: e.y, age: 0, a: Math.atan2(e.y - cached.floe.y, e.x - cached.floe.x) });
        audio.noise({ freq: 1100, dur: 0.45, gain: 0.34, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 620, to: 120, dur: 0.42, type: 'triangle', gain: 0.2, pan: pan(e.x) });
        break;
      case 'point':
        birds[e.k].joy = 2.4;
        say(names[e.k] ? `Runda dla: ${names[e.k]}` : 'Koniec rundy', SHADE[e.k]);
        [523, 659, 784].forEach((f, i) => audio.bell(f, i * 0.1, 0.13));
        break;
      case 'win':
        birds[e.k].joy = 60;
        champion = e.k;
        works.start(calm ? 3 : 14, [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#9ff5d8'], { l: 160, r: WORLD.w - 160, t: 40, b: 230, floor: 420 });
        [523, 659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.3 + i * 0.12, 0.15, 1));
        for (let i = 0; i < 5; i++) fx.burst(24, { x: 230 + i * 225, y: 780, angle: -Math.PI / 2, spread: 0.9, speed: 980, g: 760, drag: 0.6, size: 13, life: 2.4, shape: 'paper', colors: [PLAYER_COLORS[e.k], LIGHT[e.k], '#ffd257', '#ffffff'] });
        break;
      default:
    }
  }

  function splash(x, y, k) {
    ripples.push({ x, y, age: 0, k });
    fx.burst(10 + k * 24, { x: px(x), y: py(y), angle: -Math.PI / 2, spread: 1.3, speed: 180 + k * 330, g: 900, size: 5 + k * 5, life: 0.5 + k * 0.4, colors: ['#ffffff', '#a9dcff', '#5fa9e0'] });
  }

  function draw(ctx, s, frame) {
    const { dt, time, cam } = frame;
    names = frame.names;
    const { ui } = frame;
    works.update(dt, (x, y, color) => {
      look.flash(x, y, 640, rgb(color), 0.8, 0.7);
      audio.noise({ freq: 260, dur: 0.5, gain: 0.2, type: 'lowpass', pan: pan(x) });
    });
    if (champion !== null) look.follow(px(s.players[champion].x), py(s.players[champion].y) - 40, 1.3);
    lightUp(s, time);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    if (!cam.film) drawSky(ctx, cam, time);
    works.draw(ctx);
    ctx.save();
    drawWater(ctx, dt, time, cam.film);
    // Kto jest za krą, chowa się pod jej tylnym brzegiem
    ghosts = ghosts.filter((g) => (g.age += dt) < 1.5);
    for (const g of ghosts) if (g.y < s.floe.y) drawGhost(ctx, g);
    drawFloe(ctx, s, time);
    for (const g of ghosts) if (g.y >= s.floe.y) drawGhost(ctx, g);

    const things = [...s.fish.map((f) => ({ y: f.y, f })), ...s.players.map((p, i) => ({ y: p.y, i }))].sort((a, b) => a.y - b.y);
    for (const t of things) {
      if (t.f) drawFish(ctx, t.f, time);
      else if (s.players[t.i].a) drawBird(ctx, s, t.i, dt, time, frame);
    }
    fx.update(dt);
    fx.draw(ctx);
    ctx.restore();
    snow.draw(ctx, cam, dt * (calm ? 0.5 : 1), time, 26);
    near.draw(ctx, cam, calm ? dt * 0.4 : dt, time, 90);
    if (!frame.hub) {
      s.players.forEach((p, i) => { if (p.a) drawName(ui, s, p, i, frame); });
      drawBanner(ui, s, dt);
    }
  }

  /** Zorza przesuwa się po lodzie zielonym i fioletowym światłem, a krę podświetla od spodu woda. */
  function lightUp(s, time) {
    const { floe } = s;
    if (floe.r > 1) {
      const t = calm ? 0 : time;
      for (let i = 0; i < 4; i++) {
        const a = t * (0.13 + i * 0.03) + i * 1.7;
        const at = [px(floe.x + Math.cos(a) * floe.r * 0.55), py(floe.y + Math.sin(a * 1.3) * floe.r * 0.6)];
        look.light(at[0], at[1], floe.r * 0.95, [[0.1, 0.62, 0.4], [0.42, 0.2, 0.75], [0.06, 0.5, 0.62], [0.12, 0.6, 0.34]][i], 0.34 + 0.16 * Math.sin(t * 0.7 + i * 2), 1.5);
      }
      look.light(px(floe.x), py(floe.y + floe.r) + DEPTH * 0.7, floe.r * 0.9, [0.15, 0.7, 0.9], 0.4, 3);
    }
    s.players.forEach((p, i) => { if (p.a) look.light(px(p.x), py(p.y) - 20, 150 + p.c * 2.4, GLOW[i], 0.2 + (p.c / CHARGE) * 0.5 + (p.s > 0 ? 0.3 : 0), 1.25); });
    for (const f of s.fish) look.light(px(f.x), py(f.y) - 6, 95, [0.5, 1, 1.3], 0.55, 1.3);
  }

  function drawSky(ctx, cam, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const t = calm ? 0 : time * 0.16;
    for (let i = 0; i < 9; i++) {
      const x = cam.left + ((i + 0.5) / 9) * (cam.right - cam.left);
      const y = 66 + Math.sin(i * 0.9 + t * 2) * 26;
      const h = 150 + Math.sin(i * 1.7 + t * 3) * 44;
      ctx.globalAlpha = 0.5 + Math.sin(i * 2.1 + t * 4) * 0.22;
      ctx.drawImage(auroras[i % 2], x - 190, y - h / 2, 380, h);
    }
    ctx.restore();
  }

  function drawWater(ctx, dt, time, film) {
    if (!film) drawWaves(ctx, time);
    drawRipples(ctx, dt);
  }

  function drawWaves(ctx, time) {
    ctx.strokeStyle = 'rgba(190,226,255,.28)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 34; i++) {
      const y = HORIZON + 26 + ((i * 137) % 560);
      const k = 0.4 + (y - HORIZON) / 560;
      const x = ((i * 311) % 1700) - 170 + Math.sin(time * 0.7 + i) * 14 * k;
      const w = (22 + ((i * 53) % 36)) * k;
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x, y - 6 * k, x + w, y);
    }
    ctx.stroke();
  }

  function drawRipples(ctx, dt) {
    ripples = ripples.filter((r) => (r.age += dt) < 1.4);
    for (const r of ripples) {
      for (let j = 0; j < 2; j++) {
        const k = r.age / 1.4 - j * 0.16;
        if (k <= 0) continue;
        ctx.strokeStyle = `rgba(255,255,255,${(1 - k) * 0.7})`;
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath();
        ctx.ellipse(px(r.x), py(r.y) + 14, (18 + k * 110) * (0.5 + r.k * 0.5), (18 + k * 110) * TILT * (0.5 + r.k * 0.5), 0, 0, TAU);
        ctx.stroke();
      }
    }
    pieces = pieces.filter((p) => (p.age += dt) < 2.6);
    for (const p of pieces) {
      const k = p.age / 2.6;
      ctx.save();
      ctx.translate(px(p.x + Math.cos(p.a) * p.age * 34), py(p.y + Math.sin(p.a) * p.age * 34) + 8 + k * k * 46);
      ctx.rotate(Math.sin(p.a * 3) * k * 0.3);
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      for (const [dy, color] of [[24, '#4f94cf'], [0, '#dff0ff']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const [x, y] of p.shape) ctx.lineTo(x, y * TILT + dy * (1 - k));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloe(ctx, s, time) {
    if (s.floe.r <= 1) return;
    const edge = points(s.floe, cached);
    const bob = calm ? 0 : Math.sin(time * 1.1) * 2;
    ctx.save();
    ctx.translate(0, bob);
    // Podwodna część kry świeci spod powierzchni
    for (const [dy, color] of [[DEPTH + 54, 'rgba(46,170,214,.16)'], [DEPTH + 34, 'rgba(76,206,236,.24)'], [DEPTH + 16, 'rgba(130,232,250,.32)']]) {
      ctx.fillStyle = color;
      trace(ctx, edge, dy);
      ctx.fill();
    }
    // Boczna ściana: warstwy lodu od najciemniejszej
    for (let i = 8; i >= 1; i--) {
      const k = i / 8;
      ctx.fillStyle = `rgb(${190 - k * 158},${236 - k * 104},${255 - k * 46})`;
      trace(ctx, edge, DEPTH * k);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(232,252,255,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 1; i < EDGES / 2; i += 2) {
      const [x, y] = edge[i];
      const h = DEPTH * (0.4 + ((i * 37) % 10) / 18);
      ctx.moveTo(px(x), py(y) + 5);
      ctx.lineTo(px(x) + ((i * 13) % 7) - 3, py(y) + h);
    }
    ctx.stroke();
    const top = ctx.createRadialGradient(px(s.floe.x) - s.floe.r * 0.2, py(s.floe.y) - s.floe.r * 0.16, s.floe.r * 0.06, px(s.floe.x), py(s.floe.y), s.floe.r);
    top.addColorStop(0, '#eaf6ff');
    top.addColorStop(0.5, '#c4e0f5');
    top.addColorStop(0.86, '#93c3e6');
    top.addColorStop(1, '#d9f1ff');
    ctx.fillStyle = top;
    trace(ctx, edge);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.save();
    ctx.clip();
    // Bąble i pęknięcia uwięzione głęboko w lodzie
    ctx.fillStyle = 'rgba(94,166,214,.2)';
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996;
      const r = 24 * Math.sqrt(i + 1) * 2.5;
      ctx.beginPath();
      ctx.ellipse(px(MID.x + Math.cos(a) * r), py(MID.y + Math.sin(a) * r), 4 + (i % 5) * 3.4, 2.2 + (i % 5) * 1.9, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70,146,204,.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.2;
      let [x, y] = [MID.x + Math.cos(a) * 60, MID.y + Math.sin(a) * 60];
      ctx.moveTo(px(x), py(y));
      for (let j = 0; j < 6; j++) {
        const b = a + Math.sin(i * 5.3 + j * 2.1) * 0.9;
        x += Math.cos(b) * 48;
        y += Math.sin(b) * 48;
        ctx.lineTo(px(x), py(y));
      }
    }
    ctx.stroke();
    // Smugi po łyżwach i zaspy
    ctx.strokeStyle = 'rgba(120,170,220,.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const r = 60 + ((i * 97) % 330);
      const [x, y] = [px(MID.x + Math.cos(a) * r), py(MID.y + Math.sin(a) * r)];
      ctx.moveTo(x - 34, y);
      ctx.quadraticCurveTo(x, y - 9 + (i % 3) * 6, x + 38, y - 3);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 9; i++) {
      const a = i * 1.9 + 1;
      const r = 110 + ((i * 131) % 270);
      ctx.beginPath();
      ctx.ellipse(px(MID.x + Math.cos(a) * r), py(MID.y + Math.sin(a) * r), 44 + (i % 3) * 14, 13, 0, 0, TAU);
      ctx.fill();
    }
    if (s.next) {
      // To, co odpadnie, ciemnieje i pęka
      const beat = 1 - (CRACK_EVERY - (s.t % CRACK_EVERY)) / WARN;
      const inner = points(s.next, cachedNext);
      ctx.beginPath();
      for (const [x, y] of edge) ctx.lineTo(px(x), py(y));
      ctx.closePath();
      if (s.next.r > 1) { inner.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y)))); ctx.closePath(); }
      ctx.fillStyle = `rgba(56,120,190,${0.16 + beat * 0.26 + Math.sin(time * 16) * 0.05})`;
      ctx.fill('evenodd');
      if (s.next.r > 1) {
        ctx.strokeStyle = '#2f74b5';
        ctx.lineWidth = 2 + beat * 4;
        ctx.lineJoin = 'round';
        trace(ctx, inner);
        ctx.stroke();
      }
      ctx.lineWidth = 2 + beat * 2;
      ctx.beginPath();
      for (let i = 0; i < EDGES; i += 6) {
        const [x0, y0] = inner[i];
        const [x1, y1] = edge[i];
        ctx.moveTo(px(x0), py(y0));
        ctx.lineTo(px((x0 + x1) / 2 + ((i * 7) % 11) - 5), py((y0 + y1) / 2 + ((i * 5) % 13) - 6));
        ctx.lineTo(px(x1), py(y1));
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawFish(ctx, f, time) {
    const x = px(f.x);
    const y = py(f.y);
    const flop = Math.sin(time * 9 + f.k);
    ctx.fillStyle = 'rgba(60,110,170,.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 24, 8, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y - 7 - Math.max(0, flop) * 7);
    ctx.rotate(flop * 0.22);
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1c3f66';
    const g = ctx.createLinearGradient(0, -13, 0, 13);
    g.addColorStop(0, '#5aa8ea');
    g.addColorStop(1, '#e8f5ff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-29, -11 + flop * 3);
    ctx.lineTo(-26, 0);
    ctx.lineTo(-29, 11 + flop * 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(3, 0, 21, 12, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(14, -3, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14263f';
    ctx.beginPath(); ctx.arc(15, -3, 2.1, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawGhost(ctx, g) {
    const k = g.age / 1.5;
    // Wypada poza krę, a z bliższej strony spada jeszcze o grubość lodu
    const out = Math.min(1, k * 4) * 34;
    const x = px(g.x + Math.cos(g.a) * out);
    const y = py(g.y + Math.sin(g.a) * out) + Math.max(0, Math.sin(g.a)) * DEPTH * Math.min(1, k * 4);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 130, y - 260, 260, 276);
    ctx.clip();
    ctx.translate(x, y + 10 + (k < 0.2 ? -Math.sin((k / 0.2) * Math.PI) * 34 : ((k - 0.2) / 0.8) ** 1.6 * 110));
    ctx.rotate(Math.sin(k * 14) * 0.12);
    paintPenguin(ctx, g.i, { dx: 0, dy: 1, size: 1, step: g.age * 24, flap: 1, blink: false, joy: false, dizzy: true });
    ctx.restore();
  }

  function drawBird(ctx, s, i, dt, time, frame) {
    const p = s.players[i];
    const b = birds[i];
    const size = sizeOf(p) / 34;
    const speed = Math.hypot(p.vx, p.vy);
    b.joy = Math.max(0, b.joy - dt);
    b.dizzy = Math.max(0, b.dizzy - dt);
    b.blink -= dt;
    if (b.blink < -0.12) b.blink = 1.5 + Math.random() * 3.5;
    b.step += dt * (4 + speed * 2.4);
    const lean = b.lean.update(dt, Math.max(-0.4, Math.min(0.4, p.vx * 0.045)));
    const sq = b.squash.update(dt, p.c ? (-1.6 * p.c) / CHARGE : 0) * 0.1;
    const x = px(p.x);
    const y = py(p.y);
    const own = frame.slot === i && !frame.hub;
    const hop = b.joy > 0 ? Math.abs(Math.sin(time * 9)) * 22 : 0;

    ctx.fillStyle = 'rgba(52,96,156,.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 33 * size, 15 * size, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PLAYER_COLORS[i];
    ctx.lineWidth = own ? 5 : 3;
    ctx.globalAlpha = own ? 1 : 0.55;
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 38 * size, 18 * size, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (p.c > 0) {
      // Strzałka rośnie z ładowaniem ślizgu
      const k = p.c / CHARGE;
      const a = Math.atan2(p.dy * TILT, p.dx);
      const len = 46 * size + k * 74;
      ctx.save();
      ctx.translate(x, y + 6);
      ctx.rotate(a);
      ctx.fillStyle = k >= 1 && ((time * 12) | 0) % 2 ? '#ffffff' : PLAYER_COLORS[i];
      ctx.strokeStyle = 'rgba(16,34,72,.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const [ax, ay] of [[42 * size, -6], [len, -8], [len, -19], [len + 24, 0], [len, 19], [len, 8], [42 * size, 6]]) ctx.lineTo(ax, ay);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    const trail = trails[i];
    trail.push({ x, y: y - 24 * size });
    if (trail.length > 13) trail.shift();
    if (p.s > 0 && speed > 4) ribbon(ctx, trail, 30 * size, [[PLAYER_COLORS[i], 1, 0.3], [LIGHT[i], 0.55, 0.4], ['#ffffff', 0.2, 0.5]]);
    // Odbicie w wypolerowanym lodzie
    ctx.save();
    ctx.translate(x, y + 10);
    ctx.scale(size, -size * 0.72);
    ctx.globalAlpha = 0.17;
    paintPenguin(ctx, i, { dx: p.dx, dy: p.dy, step: b.step, flap: 0, blink: false, joy: false, dizzy: false });
    ctx.restore();
    if (p.s > 0 && speed > 4) fx.add({ x: x - p.vx * 2, y: y + 8, vx: -p.vx * 8, vy: -20, g: 160, size: 6, life: 0.35, color: '#ffffff' });

    ctx.save();
    ctx.translate(x, y + 8 - hop);
    if (p.s > 0) {
      // Ślizg na brzuchu
      ctx.rotate(p.dx * 0.95);
      ctx.translate(0, Math.abs(p.dx) * 14);
      if (Math.abs(p.dx) < 0.3) ctx.scale(1.08, 0.78);
    } else ctx.rotate(lean + Math.sin(b.step) * Math.min(0.09, speed * 0.02) + (p.c ? Math.sin(time * 60) * 0.02 * (p.c / CHARGE) : 0));
    ctx.scale(size * (1 - sq), size * (1 + sq));
    paintPenguin(ctx, i, { dx: p.dx, dy: p.dy, step: b.step, flap: p.c / CHARGE || (p.s > 0 ? 1 : 0) || (b.joy > 0 ? 0.5 + Math.sin(time * 18) * 0.5 : 0), blink: b.blink < 0, joy: b.joy > 0, dizzy: b.dizzy > 0 });
    ctx.restore();

  }

  function drawName(ctx, s, p, i, frame) {
    const show = s.phase === 'ready' ? 1 : s.phase === 'play' ? 1 - (s.t - 60) / 30 : 0;
    if (show <= 0 || !names[i]) return;
    ctx.globalAlpha = Math.min(1, show);
    label(ctx, frame.slot === i ? 'Ty' : names[i], px(p.x), py(p.y) - 98 * (sizeOf(p) / 34), SHADE[i], 21);
    ctx.globalAlpha = 1;
  }

  function drawBanner(ctx, s, dt) {
    if (s.phase === 'ready' && s.round > 1) {
      const k = Math.min(1, s.t / 10) * Math.min(1, (READY - s.t) / 12);
      ctx.globalAlpha = Math.max(0, k);
      label(ctx, `Runda ${s.round}`, WORLD.w / 2, CENTER - 20 - (1 - k) * 20, '#1b2a4a', 60);
      ctx.globalAlpha = 1;
    }
    if (!banner) return;
    banner.age += dt;
    if (banner.age > banner.life) { banner = null; return; }
    const k = Math.min(1, banner.age * 6) * Math.min(1, (banner.life - banner.age) * 4);
    ctx.globalAlpha = k;
    label(ctx, banner.text, WORLD.w / 2, 186 - (1 - k) * 24, banner.color, 54);
    ctx.globalAlpha = 1;
  }

  return { resize, event, draw, look };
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

/** Pingwin: punkt (0, 0) między stopami, wysokość ok. 80. */
function paintPenguin(g, i, { dx, dy, step, flap, blink, joy, dizzy }) {
  const face = dy > -0.75; // tyłem, gdy idzie w górę ekranu
  const side = dx * 8;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#0d1830';
  // Stopy
  g.fillStyle = '#f59a23';
  g.lineWidth = 2.5;
  for (const d of [-1, 1]) {
    const up = Math.max(0, Math.sin(step + (d > 0 ? Math.PI : 0))) * 5;
    g.beginPath();
    g.ellipse(d * 13 + side * 0.4, -2 - up, 11, 6, 0, 0, TAU);
    g.fill();
    g.stroke();
  }
  // Skrzydła
  g.fillStyle = '#1f3158';
  for (const d of [-1, 1]) {
    g.save();
    g.translate(d * 25, -42);
    g.rotate(-d * (0.35 + flap * 1.25 + Math.sin(step) * 0.08));
    g.beginPath();
    g.ellipse(d * 3, 13, 8, 19, 0, 0, TAU);
    g.fill();
    g.stroke();
    g.restore();
  }
  const coat = g.createLinearGradient(-30, 0, 30, 0);
  coat.addColorStop(0, '#2f4577');
  coat.addColorStop(0.6, '#1f3158');
  coat.addColorStop(1, '#16233f');
  g.fillStyle = coat;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, -78);
  g.bezierCurveTo(25, -78, 29, -52, 31, -30);
  g.bezierCurveTo(34, -6, 20, 0, 0, 0);
  g.bezierCurveTo(-20, 0, -34, -6, -31, -30);
  g.bezierCurveTo(-29, -52, -25, -78, 0, -78);
  g.fill();
  g.stroke();
  if (face) {
    g.save();
    g.clip();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(side * 0.8, -22, 22, 24, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(side - 8, -56, 11, 13, 0, 0, TAU);
    g.ellipse(side + 8, -56, 11, 13, 0, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = '#0d1830';
    g.strokeStyle = '#0d1830';
    for (const d of [-1, 1]) {
      const [x, y] = [side * 1.25 + d * 8, -57];
      if (dizzy) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
      else if (blink || joy) { g.lineWidth = 2.6; g.beginPath(); g.arc(x, y + 1, 4, Math.PI, 0); g.stroke(); }
      else { g.beginPath(); g.ellipse(x, y, 3.6, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 1.2, y - 1.8, 1.4, 0, TAU); g.fill(); g.fillStyle = '#0d1830'; }
    }
    g.fillStyle = '#f59a23';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(side * 1.5 - 7, -50);
    g.quadraticCurveTo(side * 1.5, -54, side * 1.5 + 7, -50);
    g.quadraticCurveTo(side * 1.9, joy ? -36 : -40, side * 1.5 - 7, -50);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,130,130,.55)';
    for (const d of [-1, 1]) { g.beginPath(); g.arc(side * 1.1 + d * 16, -48, 3.8, 0, TAU); g.fill(); }
  }
  // Szalik i czapka w kolorze gracza
  g.fillStyle = PLAYER_COLORS[i];
  g.strokeStyle = SHADE[i];
  g.lineWidth = 2.4;
  rounded(g, -27, -42, 54, 9, 5);
  g.fill();
  g.stroke();
  rounded(g, side < 0 ? 9 : -20, -38, 10, 21, 4);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(-22, -67);
  g.bezierCurveTo(-20, -96, 20, -96, 22, -67);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.strokeStyle = 'rgba(30,40,80,.4)';
  g.lineWidth = 1.6;
  rounded(g, -25, -73, 50, 10, 5);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(0, -92, 7.5, 0, TAU);
  g.fill();
  g.stroke();
}

/** Noc polarna, morze i góry lodowe. Rysowane raz na rozmiar okna. */
function paintSea(g, cam, halo) {
  const { left, right, top, bottom } = cam;
  const width = right - left;
  const rand = seeded(77);
  if (!cam.film) paintStill(g, cam, halo, rand);
  // Góry lodowe na horyzoncie
  for (let x = left - 40; x < right + 60;) {
    const w = 90 + rand() * 190;
    const h = 34 + rand() * 96;
    berg(g, x, HORIZON + 5, w, h, rand, 0.9);
    x += w * (0.7 + rand() * 0.7);
  }
  // Bliższe, z boku kadru
  for (const [x, y, w, h] of [[left + width * 0.015, 384, 200, 158], [right - width * 0.155, 364, 224, 146], [left + width * 0.045, 760, 180, 100], [right - width * 0.105, 750, 190, 108]]) berg(g, x, y, w, h, rand, 1);
}

/** Niebo i woda bez karty graficznej. */
function paintStill(g, { left, right, top, bottom }, halo, rand) {
  const width = right - left;
  const sky = g.createLinearGradient(0, top, 0, HORIZON);
  sky.addColorStop(0, '#0d1c4d');
  sky.addColorStop(0.55, '#254a8e');
  sky.addColorStop(1, '#7fb4d8');
  g.fillStyle = sky;
  g.fillRect(left, top, width, HORIZON - top + 2);
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.65})`;
    g.beginPath();
    g.arc(left + rand() * width, top + rand() * (HORIZON - top - 40), 0.7 + rand() * 1.5, 0, TAU);
    g.fill();
  }
  g.drawImage(halo, 1096, top * 0.3 - 40, 200, 200);
  g.fillStyle = '#fff4d2';
  g.beginPath();
  g.arc(1196, top * 0.3 + 60, 30, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(224,205,160,.5)';
  for (const [x, y, r] of [[-9, -6, 6], [8, 5, 8], [6, -13, 4]]) { g.beginPath(); g.arc(1196 + x, top * 0.3 + 60 + y, r, 0, TAU); g.fill(); }

  const sea = g.createLinearGradient(0, HORIZON, 0, bottom);
  sea.addColorStop(0, '#4d93c4');
  sea.addColorStop(0.3, '#2b6bab');
  sea.addColorStop(1, '#123a78');
  g.fillStyle = sea;
  g.fillRect(left, HORIZON, width, bottom - HORIZON);

}

function berg(g, x, y, w, h, rand, alpha) {
  const peaks = [[0, 0]];
  const n = 3 + ((rand() * 3) | 0);
  for (let i = 1; i <= n; i++) peaks.push([(i / (n + 1)) * w + (rand() - 0.5) * 16, -h * (0.45 + rand() * 0.55)]);
  peaks.push([w, 0]);
  g.globalAlpha = alpha * 0.35;
  g.fillStyle = '#bfe3fb';
  g.beginPath();
  for (const [a, b] of peaks) g.lineTo(x + a, y - b * 0.32);
  g.closePath();
  g.fill();
  g.globalAlpha = alpha;
  const grad = g.createLinearGradient(0, y - h, 0, y);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#8fc4ea');
  g.fillStyle = grad;
  g.beginPath();
  for (const [a, b] of peaks) g.lineTo(x + a, y + b);
  g.closePath();
  g.fill();
  // Ściany w cieniu i turkusowe światło u podstawy
  const foot = g.createLinearGradient(0, y - h * 0.4, 0, y);
  foot.addColorStop(0, 'rgba(70,220,230,0)');
  foot.addColorStop(1, 'rgba(70,220,230,.45)');
  g.fillStyle = foot;
  g.fill();
  g.fillStyle = 'rgba(38,92,164,.42)';
  for (let i = 1; i < peaks.length - 1; i++) {
    const [a, b] = peaks[i];
    g.beginPath();
    g.moveTo(x + a, y + b);
    g.lineTo(x + peaks[i + 1][0], y + peaks[i + 1][1]);
    g.lineTo(x + a + (w / n) * 0.35, y);
    g.lineTo(x + a + 5, y);
    g.closePath();
    g.fill();
  }
  g.globalAlpha = 1;
}
