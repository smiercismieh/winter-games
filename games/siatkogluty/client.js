// Siatkogluty: rysowanie i dźwięk. Nie zmienia stanu gry, tylko go pokazuje.
import { Look } from '/core/cinema.js';
import { Fireworks, NearSnow, Particles, Spring, bigText, glowSprite, rgb, ribbon } from '/core/fx.js';
import { BALL_R, BLOB, GROUND, HIT_V, HOME, MAX_TOUCHES, NET, RUN_V, WORLD } from './sim.js';
import { ballSprite } from './ball.js';
import { chimneys, paintScene, villageLights } from './scene.js';

const SKINS = [
  { light: '#ff9aa8', base: '#ee4a63', dark: '#a81f3d', line: '#7d1230', hat: '#1f8a5b', hatDark: '#12603f', confetti: ['#ee4a63', '#ff9aa8', '#ffc44d', '#ffffff'] },
  { light: '#8ff0e2', base: '#17b3a3', dark: '#0b7470', line: '#07504f', hat: '#d92b46', hatDark: '#9c1530', confetti: ['#17b3a3', '#8ff0e2', '#ffc44d', '#ffffff'] },
];
const BULBS = ['#ffd36b', '#ff7d7d', '#8fe3ff', '#9df0b0'];
const TAU = Math.PI * 2;
const VILLAGE = villageLights(WORLD.w, GROUND);
const SMOKE = chimneys(WORLD.w, GROUND);
const GLOW = SKINS.map((s) => rgb(s.base));
const BULB_GLOW = BULBS.map(rgb);
const ICE = GROUND + 15; // tu zaczyna się tafla z odbiciami
const SMASHED = 0.35; // od tej siły odbicie brzmi i wygląda jak ścięcie

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const fx = new Particles(420);
  const glows = BULBS.map((c) => glowSprite(c));
  const skinGlow = SKINS.map((s) => glowSprite(s.base));
  const warm = glowSprite('rgba(255,196,110,.9)');
  const faces = SKINS.map(() => ({
    squash: new Spring(320, 15), lean: new Spring(140, 14), hat: new Spring(90, 7), dive: new Spring(210, 20),
    blink: 2 + Math.random() * 3, mood: 0, moodT: 0, pvx: 0,
  }));
  const near = new NearSnow(6);
  const works = new Fireworks();
  const look = new Look({
    sky: 'dusk', horizon: GROUND - 144, sun: [1086, 146, 27, 1], ambient: [0.62, 0.6, 0.84], peak: 0.3, bloom: 0.42, threshold: 1, glint: 0.8,
    mist: [GROUND - 250, GROUND - 30, 0.5, 0.05], mistColor: [0.72, 0.62, 0.9], shadows: [0.012, 0.004, 0.05], highlights: [0.03, 0.008, -0.02], saturation: 1.12, contrast: 1.07, vignette: 0.42,
  });
  let flakes = [];
  let ballAngle = 0;
  let ballSquash = 0;
  let ballNormal = 0;
  let trail = [];
  let winner = null;
  let flash = null;
  let note = null;
  let netWobble = 0;
  let serveAge = 1;

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintScene(g, cam, { ground: GROUND, width: WORLD.w, warm });
    const n = Math.min(170, Math.round(((cam.right - cam.left) * (cam.bottom - cam.top)) / 9000));
    flakes = Array.from({ length: n }, () => ({
      x: cam.left + Math.random() * (cam.right - cam.left), y: cam.top + Math.random() * (cam.bottom - cam.top),
      z: 0.35 + Math.random() ** 2 * 0.9, s: Math.random() * TAU,
    }));
  }

  function event(e) {
    const pan = e.x === undefined ? 0 : (e.x / WORLD.w) * 2 - 1;
    switch (e.type) {
      case 'jump':
        faces[e.k].squash.v += 4.6;
        fx.burst(7, { x: e.x, y: GROUND, spread: 2.6, speed: 150, g: 500, size: 6, life: 0.45, colors: ['#ffffff', '#dfe7f8'] });
        audio.tone({ freq: 210 + e.k * 40, to: 430 + e.k * 60, dur: 0.12, type: 'sine', gain: 0.12, pan });
        break;
      case 'land':
        faces[e.k].squash.v -= Math.min(7, e.v / 230);
        fx.burst(10, { x: e.x, y: GROUND, spread: 2.9, speed: 190, g: 620, size: 7, life: 0.5, colors: ['#ffffff', '#dfe7f8'] });
        audio.noise({ freq: 420, dur: 0.1, gain: 0.1, type: 'lowpass', pan });
        break;
      case 'hit':
        // f: 1 to ścięcie z całym rozpędem, -1 kiwka
        faces[e.k].squash.v -= 3.4 + e.f * 1.6;
        faces[e.k].hat.v += e.nx * (9 + e.f * 5) + 4;
        ballSquash = 1 + e.f * 0.2;
        ballNormal = Math.atan2(e.ny, e.nx);
        // Odbicie pada co sekundę, więc ma nie błyskać: wystarczą ugięcie, śnieg i dźwięk
        look.flash(e.x, e.y, 150, GLOW[e.k], 0.22, 0.3);
        fx.burst(9, { x: e.x, y: e.y, angle: ballNormal, spread: 2.4, speed: 260, g: 500, size: 6, life: 0.45, colors: ['#ffffff', SKINS[e.k].light] });
        audio.tone({ freq: (e.k ? 250 : 215) * (e.air ? 1.25 : 1) * (1 - Math.min(0, e.f) * 0.3), to: 105, dur: 0.17, type: 'triangle', gain: 0.5 + Math.min(0, e.f) * 0.25, pan });
        audio.noise({ freq: 1500, dur: 0.05, gain: 0.16 + Math.min(0, e.f) * 0.1, pan });
        if (e.f > SMASHED) {
          // Ścięcie: suchy trzask, niski dół i świst za piłką, a smuga zaczyna się od nowa
          trail.splice(0, trail.length - 2);
          audio.noise({ freq: 2600, dur: 0.06, gain: 0.2 * e.f, pan });
          audio.tone({ freq: 150, to: 52, dur: 0.2, type: 'sine', gain: 0.42 * e.f, pan });
          audio.noise({ freq: 900, dur: 0.3, gain: 0.1 * e.f, attack: 0.05, delay: 0.03, pan });
          fx.burst(12, { x: e.x, y: e.y, angle: ballNormal, spread: 0.9, speed: 520, g: 620, size: 6, life: 0.5, colors: ['#ffffff', SKINS[e.k].light, '#ffe2b0'] });
        }
        break;
      case 'wall':
        fx.burst(6, { x: e.x, y: e.y, angle: e.k ? Math.PI : 0, spread: 1.8, speed: 160, g: 420, size: 5, life: 0.5 });
        audio.tone({ freq: 300, to: 170, dur: 0.09, type: 'triangle', gain: 0.2, pan });
        break;
      case 'net':
        netWobble = 1;
        look.flash(NET.x, NET.top, 120, [1, 0.7, 0.7], 0.25, 0.3);
        fx.burst(8, { x: e.x, y: NET.top - 8, spread: 2.6, speed: 150, g: 520, size: 5, life: 0.6 });
        audio.bell(523, 0, 0.1, 0.4);
        break;
      case 'ground':
        look.jolt(0.25);
        fx.burst(14, { x: e.x, y: GROUND - 2, spread: 1.1, speed: 620, g: 1100, size: 7, life: 0.9, colors: ['#ffffff', '#d8e4fb'] });
        fx.burst(18, { x: e.x, y: GROUND - 4, spread: 2.7, speed: 430, g: 900, size: 10, life: 0.8, colors: ['#ffffff', '#e6edfb', '#cbd8f1'] });
        audio.noise({ freq: 260, dur: 0.24, gain: 0.5, type: 'lowpass', pan });
        audio.tone({ freq: 130, to: 45, dur: 0.22, gain: 0.5, pan });
        break;
      case 'serve':
        serveAge = 0;
        trail = [];
        audio.tone({ freq: 1250, to: 1320, dur: 0.1, type: 'square', gain: 0.035 });
        audio.tone({ freq: 1250, to: 1330, dur: 0.16, type: 'square', gain: 0.035, delay: 0.13 });
        break;
      case 'point': {
        setMood(e.k, 1);
        setMood(1 - e.k, -1);
        flash = { side: e.k, t: 0 };
        if (e.why === 'touches') note = { text: 'Za dużo odbić!', side: 1 - e.k, t: 0 };
        look.flash(HOME[e.k], GROUND - 160, 480, GLOW[e.k], 0.25, 1.2);
        confetti(e.k, calm ? 8 : 16);
        [659, 784].forEach((f, i) => audio.bell(f * (e.k ? 1.122 : 1), 0.08 + i * 0.11, 0.17));
        break;
      }
      case 'win':
        faces[e.k].moodT = 99;
        faces[1 - e.k].moodT = 99;
        confetti(e.k, calm ? 20 : 80);
        winner = e.k;
        works.start(calm ? 3 : 7, SKINS[e.k].confetti, { l: 160, r: WORLD.w - 160, t: 70, b: 300, floor: GROUND - 60 });
        // Refren „Jingle Bells” (domena publiczna)
        [[659, 0], [659, 1], [659, 2], [659, 4], [659, 5], [659, 6], [659, 8], [784, 9], [523, 10], [587, 11], [659, 12]]
          .forEach(([f, beat]) => audio.bell(f, 0.45 + beat * 0.17, 0.2, 0.6));
        break;
      default:
    }
  }

  function setMood(i, mood) {
    faces[i].mood = mood;
    faces[i].moodT = 1.5;
  }

  function confetti(side, n) {
    fx.burst(n, { x: HOME[side], y: GROUND - 270, angle: -Math.PI / 2, spread: 2.4, speed: 620, g: 620, drag: 1.3, size: 15, life: 2.2, shape: 'paper', colors: SKINS[side].confetti, floor: GROUND + 14 });
  }

  function update(state, dt) {
    fx.update(dt);
    serveAge += dt;
    netWobble = Math.max(0, netWobble - dt * 2.5);
    ballSquash = Math.max(0, ballSquash - dt * 7);
    ballAngle += (state.ball.vx / BALL_R) * dt * 0.8;
    if (flash && (flash.t += dt) > 1.4) flash = null;
    if (note && (note.t += dt) > 1.5) note = null;
    faces.forEach((f, i) => {
      const b = state.blobs[i];
      const air = b.y < GROUND - 1;
      f.squash.update(dt, air ? Math.max(-0.05, Math.min(0.13, Math.abs(b.vy) / 9000)) : 0);
      f.lean.update(dt, b.vx / RUN_V);
      f.dive.update(dt, air ? b.push : 0); // w locie kładzie się w stronę, w którą napiera
      f.hat.update(dt, -b.vx / RUN_V - (i ? -0.35 : 0.35));
      f.blink -= dt;
      if (f.blink < -0.13) f.blink = 1.5 + Math.random() * 3.5;
      if (f.moodT > 0 && (f.moodT -= dt) <= 0) f.mood = 0;
    });
    trail.push({ x: state.ball.x, y: state.ball.y });
    if (trail.length > 16) trail.shift();
    works.update(dt, (x, y, color) => {
      look.flash(x, y, 420, rgb(color), 0.22, 0.9);
      audio.noise({ freq: 260, dur: 0.5, gain: 0.2, type: 'lowpass', pan: (x / WORLD.w) * 2 - 1 });
      audio.noise({ freq: 3800, dur: 0.5, gain: 0.05, delay: 0.12, attack: 0.1 });
    });
    if (winner !== null) look.follow(state.blobs[winner].x, GROUND - 190, 1.1);
    if (dt > 0 && !calm) for (const c of SMOKE) if (Math.random() < dt * 2.4) fx.add({ x: c.x, y: c.y, vx: 7 + Math.random() * 9, vy: -17 * c.s, size: (5 + Math.random() * 5) * c.s, life: 3.4, color: 'rgba(226,206,228,.3)' });
  }

  /** Po punkcie girlanda nad zdobywcą raz łagodnie się rozjaśnia, bez mrugania. */
  const party = (side) => (flash && flash.side === side ? Math.sin((flash.t / 1.4) * Math.PI) : 0);

  /** Światła na tę klatkę: girlanda, okna wsi, choinka i sami gracze. */
  function lightUp(state, time) {
    for (let i = 0; i < 9; i++) {
      const p = garlandPoint((i + 0.5) / 9, time);
      const k = party(i < 4.5 ? 0 : 1);
      look.light(p.x, p.y + 14, 240 + k * 40, BULB_GLOW[i % 4], 0.42 + k * 0.18);
    }
    VILLAGE.forEach(([x, y, r, k], i) => look.light(x, y, r, [1.3, 0.74, 0.34], 0.62 * k * (calm ? 1 : 0.92 + 0.08 * Math.sin(time * (3 + i) + i * 2))));
    state.blobs.forEach((b, i) => look.light(b.x, b.y - 40, 270, GLOW[i], 0.3));
    look.light(state.ball.x, state.ball.y, 190, [1, 0.92, 0.8], 0.2);
  }

  function draw(ctx, state, { dt, time, cam, hub, ui }) {
    update(state, dt);
    lightUp(state, time);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    works.draw(ctx);
    drawGarland(ctx, time);
    drawFlakes(ctx, cam, dt, time, false);
    drawMirror(ctx, state, time, cam);
    drawShadows(ctx, state);
    drawNet(ctx, time);
    state.blobs.forEach((b, i) => drawBlob(ctx, b, i, state, time));
    drawBall(ctx, state, time);
    fx.draw(ctx);
    if (!hub) drawTouches(ui, state);
    drawFlakes(ctx, cam, dt, time, true);
    near.draw(ctx, cam, calm ? dt * 0.4 : dt, time, 40);
    if (!hub) drawOffscreen(ui, state.ball, cam);
    if (note) drawNote(ui);
  }

  /** Odbicia w tafli przed boiskiem. */
  function drawMirror(ctx, state, time, cam) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cam.left, ICE + 3, cam.right - cam.left, cam.bottom - ICE);
    ctx.clip();
    ctx.translate(0, ICE * 2 - 6);
    ctx.scale(1, -1);
    ctx.globalAlpha = 0.34;
    drawNet(ctx, time);
    state.blobs.forEach((b, i) => { ctx.globalAlpha = 0.42; drawBlob(ctx, b, i, state, time, 0.42); });
    ctx.globalAlpha = 0.4;
    ctx.drawImage(ballSprite(), state.ball.x - BALL_R, state.ball.y - BALL_R, BALL_R * 2, BALL_R * 2);
    ctx.restore();
  }

  // ---------- elementy sceny ----------

  function garlandPoint(t, time) {
    const sag = 112 + Math.sin(time * 0.8) * 5;
    return { x: -10 + (WORLD.w + 20) * t, y: 118 + Math.sin(t * Math.PI) ** 0.8 * sag };
  }

  function drawGarland(ctx, time) {
    const count = 24;
    ctx.strokeStyle = 'rgba(20,29,60,.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const p = garlandPoint(i / 48, time);
      if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
    ctx.stroke();
    for (let i = 0; i < count; i++) {
      const p = garlandPoint((i + 0.5) / count, time);
      const c = i % BULBS.length;
      const k = party(i < count / 2 ? 0 : 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, 0.4 + 0.08 * Math.sin(time * 1.1 + i * 2.1) + k * 0.25);
      const r = 28 + k * 8;
      ctx.drawImage(glows[c], p.x - r, p.y + 9 - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#1b2647';
      ctx.fillRect(p.x - 3, p.y - 2, 6, 6);
      ctx.fillStyle = BULBS[c];
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 10, 5, 7.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath();
      ctx.arc(p.x - 1.5, p.y + 8, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  function drawFlakes(ctx, cam, dt, time, front) {
    const w = cam.right - cam.left;
    ctx.fillStyle = '#fff';
    for (const f of flakes) {
      if (f.z > 0.95 !== front) continue;
      f.y += (26 + f.z * 58) * dt;
      f.x += Math.sin(time * 0.7 + f.s) * 14 * f.z * dt + 7 * dt;
      if (f.y > cam.bottom + 5) { f.y = cam.top - 5; f.x = cam.left + Math.random() * w; }
      if (f.x > cam.right + 5) f.x = cam.left - 5;
      ctx.globalAlpha = front ? 0.6 : 0.3 + f.z * 0.45;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.z * 3.1, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShadows(ctx, state) {
    const spot = (x, h, r) => {
      const k = Math.max(0.25, 1 - h / 620);
      ctx.fillStyle = `rgba(24,32,88,${0.5 * k})`;
      ctx.beginPath();
      ctx.ellipse(x, GROUND + 7, r * (0.6 + 0.4 * k), 8 * k + 1, 0, 0, TAU);
      ctx.fill();
    };
    for (const b of state.blobs) spot(b.x, GROUND - b.y, 56);
    spot(state.ball.x, GROUND - state.ball.y, 42);
  }

  function drawNet(ctx, time) {
    ctx.save();
    ctx.translate(NET.x, GROUND + 6);
    ctx.rotate(Math.sin(time * 42) * netWobble * 0.012);
    const h = GROUND + 6 - NET.top;
    const r = NET.r;
    // Laska cukrowa
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-r, -h - r, r * 2, h + r, [r, r, 0, 0]);
    ctx.fillStyle = '#fffaf4';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#d92b46';
    for (let y = -h - 40; y < 20; y += 34) {
      ctx.beginPath();
      ctx.moveTo(-r - 2, y + 16);
      ctx.lineTo(r + 2, y);
      ctx.lineTo(r + 2, y + 16);
      ctx.lineTo(-r - 2, y + 32);
      ctx.fill();
    }
    const shade = ctx.createLinearGradient(-r, 0, r, 0);
    shade.addColorStop(0, 'rgba(255,255,255,.4)');
    shade.addColorStop(0.45, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(40,30,80,.42)');
    ctx.fillStyle = shade;
    ctx.fillRect(-r, -h - r, r * 2, h + r);
    ctx.restore();
    // Czapa śniegu i zaspa u podstawy
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-r - 3, -h + 1);
    ctx.quadraticCurveTo(-r - 4, -h - r - 5, 0, -h - r - 5);
    ctx.quadraticCurveTo(r + 4, -h - r - 5, r + 3, -h + 3);
    ctx.quadraticCurveTo(r - 2, -h + 7, r - 5, -h + 1);
    ctx.quadraticCurveTo(0, -h - 2, -3, -h + 5);
    ctx.quadraticCurveTo(-r + 1, -h + 8, -r - 3, -h + 1);
    ctx.fill();
    ctx.fillStyle = '#f5f8fe';
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 11, 0, Math.PI, TAU);
    ctx.fill();
    ctx.restore();
  }

  function blobPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.bezierCurveTo(-54, -3, -52, -44, -43, -66);
    ctx.bezierCurveTo(-38, -78, -38, -84, -35.5, -95);
    ctx.bezierCurveTo(-32, -117, -17, -126, 0, -126);
    ctx.bezierCurveTo(17, -126, 32, -117, 35.5, -95);
    ctx.bezierCurveTo(38, -84, 38, -78, 43, -66);
    ctx.bezierCurveTo(52, -44, 54, -3, 34, 0);
    ctx.closePath();
  }

  function drawBlob(ctx, b, i, state, time, alpha = 1) {
    const s = SKINS[i];
    const f = faces[i];
    const breathe = Math.sin(time * 2.2 + i * 2) * 0.012;
    const joy = f.mood > 0 && b.y >= GROUND ? Math.abs(Math.sin(time * 9)) * 0.07 : 0;
    const sy = Math.max(0.62, Math.min(1.3, 1 + f.squash.value + breathe + joy));
    const sx = 1 / Math.sqrt(sy);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.transform(1, 0, -f.lean.value * 0.09, 1, 0, 0);
    ctx.translate(0, -BLOB.bodyY);
    ctx.rotate(f.dive.value * 0.15);
    ctx.translate(0, BLOB.bodyY);
    ctx.scale(sx, sy);

    // Galaretka: ciemniejsza przy brzegu, podświetlona od spodu
    blobPath(ctx);
    const body = ctx.createLinearGradient(0, -126, 0, 0);
    body.addColorStop(0, s.base);
    body.addColorStop(0.5, s.dark);
    body.addColorStop(0.74, s.base);
    body.addColorStop(1, s.light);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * alpha;
    ctx.drawImage(skinGlow[i], -58, -62, 116, 92);
    ctx.globalAlpha = 0.42 * alpha;
    ctx.drawImage(skinGlow[i], -52, -142, 84, 84);
    // Pęcherzyki powoli płyną w górę
    ctx.fillStyle = s.light;
    for (let j = 0; j < 7; j++) {
      const k = (time * (0.06 + j * 0.011) + j * 0.37) % 1;
      const w = 34 - k * 14;
      ctx.globalAlpha = 0.5 * Math.sin(k * Math.PI) * alpha;
      ctx.beginPath();
      ctx.arc(Math.sin(j * 2.6 + time * 0.5) * w, -8 - k * 104, 2.2 + (j % 3) * 1.7, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Grubość ścianki: cień przy brzegu i jasny kontur od środka
    ctx.globalAlpha = 0.34 * alpha;
    ctx.strokeStyle = s.line;
    ctx.lineWidth = 19;
    blobPath(ctx);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * alpha;
    const rim = ctx.createLinearGradient(-50, 0, 50, 0);
    rim.addColorStop(0, s.light);
    rim.addColorStop(0.35, 'rgba(255,255,255,0)');
    rim.addColorStop(0.72, 'rgba(255,190,130,0)');
    rim.addColorStop(1, '#ffc59a');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 8;
    blobPath(ctx);
    ctx.stroke();
    ctx.restore();

    ctx.globalAlpha = 0.85 * alpha;
    blobPath(ctx);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = s.line;
    ctx.stroke();
    ctx.globalAlpha = alpha;

    // Mokry połysk: długi refleks i dwa ostre odblaski
    const shine = ctx.createLinearGradient(-38, -96, -24, -18);
    shine.addColorStop(0, 'rgba(255,255,255,.95)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.moveTo(-29, -104);
    ctx.bezierCurveTo(-34, -86, -43, -62, -42, -34);
    ctx.bezierCurveTo(-41, -20, -37, -16, -35, -26);
    ctx.bezierCurveTo(-36, -52, -30, -76, -23, -98);
    ctx.quadraticCurveTo(-25, -108, -29, -104);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath();
    ctx.ellipse(34, -30, 3.4, 9, 0.12, 0, TAU);
    ctx.ellipse(31, -48, 2, 3.4, 0.2, 0, TAU);
    ctx.fill();

    drawFace(ctx, b, i, state, f, s);
    drawHat(ctx, f, s, i);
    ctx.restore();
  }

  function drawFace(ctx, b, i, state, f, s) {
    const dx = state.ball.x - b.x;
    const dy = state.ball.y - (b.y - 92);
    const d = Math.hypot(dx, dy) || 1;
    const look = Math.max(-1, Math.min(1, dx / 170));
    const cx = look * 7;
    const eyeY = -88;
    const shut = f.blink < 0;
    const happy = f.mood > 0;
    const sad = f.mood < 0;
    // Zmarszczone brwi: glut leci do piłki przed sobą i zaraz zetnie
    const fierce = !happy && !sad && state.phase === 'rally' && b.y < GROUND - 60 && d < 280 && b.push * dx > 30;

    ctx.fillStyle = 'rgba(255,255,255,.2)';
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + k * 24, -71, 7, 4.5, 0, 0, TAU);
      ctx.fill();
    }
    for (const k of [-1, 1]) {
      const ex = cx + k * 13;
      if (shut || happy) {
        ctx.strokeStyle = s.line;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (happy) ctx.arc(ex, eyeY + 4, 7.5, Math.PI * 1.1, Math.PI * 1.9);
        else { ctx.moveTo(ex - 7, eyeY); ctx.lineTo(ex + 7, eyeY); }
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 10, 12.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1b1f3a';
      ctx.beginPath();
      ctx.arc(ex + (dx / d) * 4.2, eyeY + (dy / d) * 5.5, 5.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex + (dx / d) * 4.2 - 1.8, eyeY + (dy / d) * 5.5 - 2.2, 1.8, 0, TAU);
      ctx.fill();
      if (sad || fierce) {
        const tilt = sad ? 2.5 : -3.5;
        ctx.strokeStyle = s.line;
        ctx.lineWidth = sad ? 3 : 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - k * 7, eyeY - 14.5 - tilt);
        ctx.lineTo(ex + k * 8, eyeY - 14.5 + tilt);
        ctx.stroke();
      }
    }
    const my = -64;
    ctx.strokeStyle = s.line;
    ctx.fillStyle = s.line;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (happy) {
      ctx.arc(cx, my - 5, 10, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
    } else if (sad) {
      ctx.arc(cx, my + 7, 8, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else if (state.phase === 'rally' && d < 190) {
      ctx.ellipse(cx, my, 5, 6.5, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.arc(cx, my - 5, 8, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }

  /** Miękka czapka z pomponem. Opada na tył głowy, więc nie udaje, że odbija piłkę. */
  function drawHat(ctx, f, s, i) {
    const back = i ? 1 : -1;
    const flop = Math.max(-1.2, Math.min(1.2, f.hat.value));
    const tipX = back * 30 + flop * 22;
    const tipY = -128 + Math.abs(flop) * 9;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-29, -110);
    ctx.bezierCurveTo(-24, -140, back * 6 + flop * 6 - 6, -154, tipX, tipY - 8);
    ctx.quadraticCurveTo(tipX + 2, tipY + 2, tipX - back * 6, tipY + 5);
    ctx.bezierCurveTo(back * 18 + flop * 6, -134, 26, -126, 29, -110);
    ctx.closePath();
    const g = ctx.createLinearGradient(-back * 26, -146, back * 30, -112);
    g.addColorStop(0, s.hat);
    g.addColorStop(1, s.hatDark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,44,.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = 'rgba(60,60,110,.3)';
    ctx.beginPath();
    ctx.moveTo(-33, -106);
    ctx.quadraticCurveTo(0, -124, 33, -106);
    ctx.quadraticCurveTo(37, -113, 31, -118);
    ctx.quadraticCurveTo(0, -135, -31, -118);
    ctx.quadraticCurveTo(-37, -113, -33, -106);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tipX, tipY, 8.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawBall(ctx, state, time) {
    const { ball } = state;
    const speed = Math.hypot(ball.vx, ball.vy);
    const waiting = state.phase === 'serve';
    const blaze = Math.max(0, Math.min(1, (speed - HIT_V * 1.12) / (HIT_V * 0.3))); // tylko po ścięciu

    if (speed > 500) {
      const heat = Math.min(1, (speed - 500) / 900);
      ribbon(ctx, trail, BALL_R, [['#a99bff', 0.8, 0.07 + heat * 0.07], ['#fff0dc', 0.4, 0.07 + heat * 0.1]]);
      if (blaze > 0) ribbon(ctx, trail, BALL_R, [['#ffb45e', 0.95, blaze * 0.06], ['#ffb45e', 0.7, blaze * 0.08], ['#ffd9a0', 0.46, blaze * 0.1], ['#fff3d6', 0.24, blaze * 0.12]]);
    }

    ctx.save();
    ctx.translate(ball.x, ball.y);
    if (waiting) {
      ctx.globalAlpha = Math.min(1, serveAge / 0.35);
      const pop = Math.min(1, serveAge / 0.3);
      ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      ctx.strokeStyle = SKINS[state.server].base;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 12]);
      ctx.lineDashOffset = -time * 22;
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R + 11 + Math.sin(time * 4) * 2, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (blaze > 0 && ballSquash < 0.3) {
      const dir = Math.atan2(ball.vy, ball.vx);
      ctx.rotate(dir);
      ctx.scale(1 + blaze * 0.09, 1 - blaze * 0.07);
      ctx.rotate(-dir);
    }
    if (ballSquash > 0) {
      ctx.rotate(ballNormal);
      ctx.scale(1 - ballSquash * 0.2, 1 + ballSquash * 0.12);
      ctx.rotate(-ballNormal);
    }

    ctx.save();
    ctx.rotate(ballAngle);
    ctx.drawImage(ballSprite(), -BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);
    ctx.restore();

    const shade = ctx.createRadialGradient(-15, -17, 4, 0, 0, BALL_R);
    shade.addColorStop(0, 'rgba(255,255,255,.55)');
    shade.addColorStop(0.35, 'rgba(255,255,255,0)');
    shade.addColorStop(0.72, 'rgba(50,30,90,.04)');
    shade.addColorStop(1, 'rgba(50,30,90,.42)');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, BALL_R, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5b1530';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    ctx.ellipse(-16, -21, 9, 5, -0.7, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawTouches(ctx, state) {
    state.touches.forEach((n, side) => {
      for (let i = 0; i < MAX_TOUCHES; i++) {
        const x = NET.x + (side ? 1 : -1) * (58 + i * 27);
        ctx.beginPath();
        ctx.arc(x, GROUND + 31, 8, 0, TAU);
        ctx.fillStyle = i < n ? SKINS[side].base : 'rgba(84,104,160,.28)';
        ctx.fill();
        if (i < n) { ctx.lineWidth = 2.5; ctx.strokeStyle = SKINS[side].line; ctx.stroke(); }
      }
    });
  }

  function drawOffscreen(ctx, ball, cam) {
    const top = cam.top + 12;
    const above = cam.top - BALL_R - ball.y;
    if (above <= 0) return;
    const k = Math.max(0.55, 1 - above / 700);
    ctx.save();
    ctx.translate(ball.x, top);
    ctx.scale(k, k);
    ctx.fillStyle = '#fffdf8';
    ctx.strokeStyle = '#5b1530';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(24, 32);
    ctx.lineTo(-24, 32);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function drawNote(ctx) {
    bigText(ctx, note.text, HOME[note.side], GROUND - 366, { size: 62, color: SKINS[note.side].base, light: SKINS[note.side].light, age: note.t, life: 1.5, room: 600 });
  }

  return { resize, event, draw, look };
}
