// Finał turnieju: skrzaty na podium, puchar, reflektory i sztuczne ognie.
import { PLAYER_COLORS } from '/shared/constants.js';
import { Look } from './cinema.js';
import { Fireworks, NearSnow, Particles, Snowfall, Spring, Sprites, bigText, glowSprite, rgb, rounded, seeded } from './fx.js';

export const WORLD = { w: 1360, h: 800, margin: 0 };
const TAU = Math.PI * 2;
const GROUND = 690;
const HORIZON = 560;
const INK = '#241536';
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const SHADE = ['#a81f3d', '#0b7470', '#a86400', '#5a3fb0'];
/** Od pierwszego miejsca: środek, wysokość i chwila, w której podest wyrasta. */
const STEPS = [{ x: 680, h: 216, at: 1.5 }, { x: 452, h: 142, at: 0.9 }, { x: 908, h: 96, at: 0.4 }, { x: 1134, h: 0, at: 0 }];

/** order: numery graczy od pierwszego miejsca, notes: podpisy pod podestami. */
export function createPodium({ audio, calm, order, names = [], notes = [] }) {
  const back = document.createElement('canvas');
  const sprites = new Sprites();
  const fx = new Particles(420);
  const snow = new Snowfall(0.5);
  const near = new NearSnow(10);
  const works = new Fireworks();
  const gold = glowSprite('rgba(255,206,90,.95)', 128);
  const look = new Look({
    sky: 'dusk', horizon: HORIZON, sun: [1120, 120, 30, 1], ambient: [0.5, 0.46, 0.72], peak: 0.3, bloom: 0.8, threshold: 0.95, glint: 2,
    mist: [HORIZON - 40, GROUND + 80, 0.4, 0.05], mistColor: [0.85, 0.55, 0.75], shadows: [0.02, 0, 0.05], highlights: [0.03, 0.01, 0], saturation: 1.14, contrast: 1.08, vignette: 0.46,
  });
  const colors = order.map((i) => PLAYER_COLORS[i]);
  const hops = order.map(() => new Spring(260, 13));
  let t = 0;
  let said = -1;
  let refill = 0;

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintScene(g, cam);
    sprites.reset(cam.px);
    snow.resize(cam);
  }

  const rise = (place) => { const k = Math.max(0, Math.min(1, (t - STEPS[place].at) / 0.55)); return 1 - (1 - k) ** 3; };

  /** Kolejne miejsca ogłaszane od końca, a przy pierwszym fanfary. */
  function announce() {
    const now = order.map((_, place) => place).filter((place) => place < 3 && t > STEPS[place].at + 0.45).length;
    if (now === said) return;
    const place = Math.min(3, order.length) - now;
    if (said >= 0 && place >= 0) {
      const { x, h } = STEPS[place];
      hops[place].v += 9;
      look.flash(x, GROUND - h - 60, 320, rgb(colors[place]).map((v) => v + 0.2), 1, 0.7);
      look.wave(x, GROUND - h, place ? 0.7 : 1.4, place ? 200 : 420);
      look.jolt(place ? 0.3 : 0.7);
      if (place) [523, 659].slice(0, 3 - place).forEach((f, i) => audio.bell(f, i * 0.1, 0.13));
      else [523, 523, 523, 698, 880, 1046, 880, 1046].forEach((f, i) => audio.bell(f, [0, 0.12, 0.24, 0.36, 0.6, 0.84, 1.08, 1.2][i], 0.16, 1));
      fx.burst(place ? 24 : 70, { x, y: GROUND - h - 90, spread: TAU, speed: place ? 330 : 620, g: 420, drag: 1.4, size: 12, life: 2, shape: 'paper', colors: [colors[place], LIGHT[order[place]], '#ffd257', '#ffffff'] });
    }
    said = now;
  }

  function draw(ctx, _, frame) {
    const { dt, time, cam, ui } = frame;
    t = frame.hub ? 9 : t + dt;
    if (frame.hub) said = 9; else announce();
    if (t > 2.2 && (refill -= dt) <= 0) {
      refill = calm ? 9 : 4.2;
      works.start(calm ? 1 : frame.hub ? 2 : 5, [colors[0], LIGHT[order[0]], '#ffd257', '#8fe3ff'], { l: 120, r: WORLD.w - 120, t: 60, b: 260, floor: HORIZON });
    }
    works.update(dt, (x, y, color) => {
      look.flash(x, y, 600, rgb(color), 0.8, 0.7);
      audio.noise({ freq: 260, dur: 0.5, gain: 0.16, type: 'lowpass', pan: (x / WORLD.w) * 2 - 1 });
    });
    if (!calm && dt > 0 && t > 2 && Math.random() < dt * 34) fx.add({ x: cam.left + Math.random() * (cam.right - cam.left), y: cam.top - 10, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 80, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, size: 12, life: 6, shape: 'paper', color: [colors[0], LIGHT[order[0]], '#ffd257', '#ffffff'][(Math.random() * 4) | 0] });
    lightUp(time);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    works.draw(ctx);
    beams(ctx, time);
    order.forEach((who, place) => {
      const { x, h } = STEPS[place];
      const top = GROUND - h * rise(place);
      if (h) sprites.draw(ctx, `p${place}`, [-112, -14, 112, h + 26], (g) => paintBlock(g, place, h), x, top);
      const party = place === 0 && t > STEPS[0].at + 0.4;
      const hop = calm ? 0 : party ? Math.abs(Math.sin(time * 5.2)) * 26 : place < 3 ? Math.abs(Math.sin(time * 3.4 + place)) * 6 : 0;
      const sq = hops[place].update(dt) * 0.03;
      ctx.fillStyle = 'rgba(24,20,70,.4)';
      ctx.beginPath(); ctx.ellipse(x, top + 3, 52 - hop * 0.4, 10, 0, 0, TAU); ctx.fill();
      if (party) {
        // Złote promienie za pucharem
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(x, top - 236 - hop);
        ctx.rotate(calm ? 0 : time * 0.4);
        ctx.fillStyle = 'rgba(255,204,96,.17)';
        ctx.beginPath();
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.1) * 230, Math.sin(a - 0.1) * 230); ctx.lineTo(Math.cos(a + 0.1) * 230, Math.sin(a + 0.1) * 230); }
        ctx.fill();
        ctx.drawImage(gold, -120, -120, 240, 240);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(x, top + 4 - hop);
      ctx.scale(1 + sq, 1 - sq);
      ctx.rotate(calm ? 0 : Math.sin(time * 2.6 + place * 1.4) * 0.035);
      paintGnome(ctx, who, { up: party, clap: place === 0 ? 0 : Math.sin(time * 11 + place), blink: Math.sin(time * 1.3 + place * 2) > 0.985, glad: place < 3, sway: calm ? 0 : Math.sin(time * 2.6 + place * 1.4 + 0.7) });
      if (party) { ctx.translate(0, -238); paintCup(ctx); }
      ctx.restore();
    });
    fx.update(dt);
    fx.draw(ctx);
    snow.draw(ctx, cam, calm ? dt * 0.5 : dt, time, 14);
    near.draw(ctx, cam, calm ? dt * 0.4 : dt, time, 40);
    if (frame.hub) return;
    order.forEach((who, place) => {
      if (rise(place) < 1 && place < 3) return;
      const { x, h } = STEPS[place];
      plate(ui, names[who] ?? '', notes[who] ?? '', x, place < 3 ? GROUND - h + 58 : GROUND + 48, who);
    });
    if (t > STEPS[0].at + 0.5) bigText(ui, names[order[0]] ?? '', 680, 112, { size: 104, color: colors[0], light: LIGHT[order[0]], age: t - STEPS[0].at - 0.5 });
  }

  function lightUp(time) {
    const swing = calm ? 0 : time;
    order.forEach((who, place) => {
      const { x, h } = STEPS[place];
      look.light(x, GROUND - h - 90, place ? 190 : 300, rgb(PLAYER_COLORS[who]).map((v) => v * 0.5 + 0.55), place ? 0.42 : 0.7);
    });
    look.light(680, GROUND - 440, 380, [1.4, 1, 0.45], t > 2 ? 0.55 : 0.1);
    for (const [x, d] of [[210, 1], [1150, -1]]) look.light(x + d * (160 + Math.sin(swing * 0.8) * 90), GROUND - 40, 320, [1.1, 0.85, 0.7], 0.36, 2);
    for (let i = 0; i < 4; i++) look.light(120 + i * 372, HORIZON + 26, 190, [1.35, 0.78, 0.36], 0.4);
  }

  /** Reflektory z obu stron podium. */
  function beams(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, d, hue] of [[64, 1, '255,214,150'], [1296, -1, '170,206,255'], [318, 1, '255,150,190'], [1042, -1, '180,255,230']]) {
      const a = -Math.PI / 2 + d * (0.36 + (calm ? 0 : Math.sin(time * 0.8 + x) * 0.24));
      const grad = ctx.createRadialGradient(x, GROUND + 20, 10, x, GROUND + 20, 780);
      grad.addColorStop(0, `rgba(${hue},.34)`);
      grad.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, GROUND + 20);
      ctx.lineTo(x + Math.cos(a - 0.09) * 900, GROUND + Math.sin(a - 0.09) * 900);
      ctx.lineTo(x + Math.cos(a + 0.09) * 900, GROUND + Math.sin(a + 0.09) * 900);
      ctx.fill();
    }
    ctx.restore();
  }

  return { resize, draw, look, event() {} };
}

function plate(ctx, name, note, x, y, who) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 25px Grandstander, sans-serif';
  const w = Math.max(ctx.measureText(name).width, 90) + 30;
  ctx.fillStyle = 'rgba(255,255,255,.96)';
  rounded(ctx, x - w / 2, y - 22, w, note ? 66 : 42, 14);
  ctx.fill();
  ctx.fillStyle = SHADE[who];
  ctx.fillText(name, x, y + 1);
  ctx.fillStyle = '#4a5b80';
  ctx.font = '700 18px Grandstander, sans-serif';
  if (note) ctx.fillText(note, x, y + 27);
}

function paintBlock(g, place, h) {
  const tones = [['#fff0bd', '#e9a92e', '#9a6210'], ['#f4f7ff', '#a9b8de', '#5f6f9f'], ['#ffd9b8', '#cf8450', '#7d4322']][place];
  g.fillStyle = 'rgba(20,16,64,.4)';
  g.beginPath(); g.ellipse(6, h + 6, 108, 16, 0, 0, TAU); g.fill();
  const front = g.createLinearGradient(-100, 0, 100, 0);
  front.addColorStop(0, tones[0]);
  front.addColorStop(0.35, tones[1]);
  front.addColorStop(1, tones[2]);
  g.fillStyle = front;
  g.strokeStyle = INK;
  g.lineWidth = 4;
  rounded(g, -98, 4, 196, h + 4, 10);
  g.fill();
  g.stroke();
  // Lukrowe paski po bokach
  g.save();
  g.clip();
  g.fillStyle = 'rgba(255,255,255,.28)';
  for (const x of [-98, 82]) for (let y = -20; y < h + 40; y += 34) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y - 14); g.lineTo(x + 16, y + 3); g.lineTo(x, y + 17); g.fill(); }
  g.restore();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(-106, 14);
  g.quadraticCurveTo(-110, -10, -84, -9);
  g.lineTo(84, -9);
  g.quadraticCurveTo(110, -10, 106, 14);
  for (let i = 0; i < 7; i++) { const x = 106 - i * 30.3; g.quadraticCurveTo(x - 7, 28 + ((i * 5) % 3) * 6, x - 15, 15); g.quadraticCurveTo(x - 22, 12, x - 30.3, 16); }
  g.fill();
  if (h < 90) return;
  g.font = '900 56px Grandstander, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.strokeStyle = 'rgba(40,18,40,.55)';
  g.lineWidth = 8;
  g.lineJoin = 'round';
  if (h < 130) return;
  g.strokeText(String(place + 1), 0, h - 6);
  g.fillText(String(place + 1), 0, h - 6);
}

/** Skrzat: czapa, nos i broda. Punkt (0, 0) między butami, wysokość ok. 190. */
function paintGnome(g, i, { up, clap, blink, glad, sway }) {
  const color = PLAYER_COLORS[i];
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 3.5;
  for (const d of [-1, 1]) {
    g.fillStyle = '#4b2c22';
    rounded(g, d * 17 - 17 + d * 3, -17, 34, 19, 9);
    g.fill(); g.stroke();
  }
  const arm = (d) => {
    const [x, y] = up ? [d * 44, -176] : glad ? [d * (22 + clap * 7), -70] : [d * 46, -44];
    g.strokeStyle = INK; g.lineWidth = 27;
    g.beginPath(); g.moveTo(d * 30, -76); g.quadraticCurveTo(d * 58, up ? -112 : -60, x, y); g.stroke();
    g.strokeStyle = SHADE[i]; g.lineWidth = 20;
    g.stroke();
    g.fillStyle = '#fff3e2'; g.strokeStyle = INK; g.lineWidth = 3.5;
    g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); g.stroke();
  };
  if (up) { arm(-1); arm(1); }
  const coat = g.createLinearGradient(-44, 0, 44, 0);
  coat.addColorStop(0, LIGHT[i]);
  coat.addColorStop(0.35, color);
  coat.addColorStop(1, SHADE[i]);
  g.fillStyle = coat;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-28, -100);
  g.bezierCurveTo(-52, -70, -52, -24, -42, -10);
  g.quadraticCurveTo(0, 2, 42, -10);
  g.bezierCurveTo(52, -24, 52, -70, 28, -100);
  g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  rounded(g, -45, -21, 90, 13, 6.5); g.fill(); g.stroke();
  // Twarz i broda
  g.fillStyle = '#ffd3b0';
  g.beginPath(); g.ellipse(0, -112, 31, 25, 0, 0, TAU); g.fill(); g.stroke();
  const beard = g.createLinearGradient(0, -112, 0, -36);
  beard.addColorStop(0, '#ffffff');
  beard.addColorStop(1, '#cfd8f4');
  g.fillStyle = beard;
  g.beginPath();
  g.moveTo(-34, -114);
  g.bezierCurveTo(-46, -84, -32, -50, 0 + sway * 4, -34);
  g.bezierCurveTo(32, -50, 46, -84, 34, -114);
  g.quadraticCurveTo(18, -94, 0, -100);
  g.quadraticCurveTo(-18, -94, -34, -114);
  g.fill(); g.stroke();
  g.fillStyle = INK;
  for (const d of [-1, 1]) {
    g.beginPath();
    if (blink || up) { g.lineWidth = 3.4; g.arc(d * 13, -114, 5, Math.PI, 0); g.stroke(); }
    else { g.ellipse(d * 13, -115, 3.8, 5.2, 0, 0, TAU); g.fill(); }
  }
  g.lineWidth = 3;
  g.fillStyle = '#ff9d80';
  g.beginPath(); g.ellipse(0, -104, 10, 8.5, 0, 0, TAU); g.fill(); g.stroke();
  if (glad) { g.fillStyle = '#a3243d'; g.beginPath(); g.arc(0, -90, 7, 0.1, Math.PI - 0.1); g.fill(); }
  // Czapa
  const hat = g.createLinearGradient(-40, 0, 40, 0);
  hat.addColorStop(0, LIGHT[i]);
  hat.addColorStop(0.4, color);
  hat.addColorStop(1, SHADE[i]);
  g.fillStyle = hat;
  g.lineWidth = 3.5;
  const [tx, ty] = up ? [58 + sway * 6, -172] : [26 + sway * 10, -200];
  g.beginPath();
  g.moveTo(-40, -124);
  g.bezierCurveTo(-28, -168, -6, -196, tx, ty);
  g.bezierCurveTo(24, -176, 36, -150, 40, -124);
  g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  rounded(g, -45, -134, 90, 17, 8.5); g.fill(); g.stroke();
  g.beginPath(); g.arc(tx, ty, 11, 0, TAU); g.fill(); g.stroke();
  if (!up) { arm(-1); arm(1); }
}

/** Puchar, punkt (0, 0) na środku czaszy. */
export function paintCup(g) {
  const gold = g.createLinearGradient(-44, 0, 44, 0);
  gold.addColorStop(0, '#fff4c4');
  gold.addColorStop(0.35, '#ffc93d');
  gold.addColorStop(0.7, '#d98a12');
  gold.addColorStop(1, '#ffdf86');
  g.lineJoin = 'round';
  g.strokeStyle = '#5c3205';
  g.fillStyle = gold;
  for (const d of [-1, 1]) {
    for (const [w, c] of [[15, '#5c3205'], [8, '#ffc93d']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(d * 36, -26); g.bezierCurveTo(d * 78, -34, d * 66, 20, d * 26, 16); g.stroke(); }
  }
  g.strokeStyle = '#5c3205';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-44, -44);
  g.bezierCurveTo(-42, 12, -24, 30, -9, 34);
  g.lineTo(-9, 48); g.lineTo(-27, 60); g.lineTo(27, 60); g.lineTo(9, 48); g.lineTo(9, 34);
  g.bezierCurveTo(24, 30, 42, 12, 44, -44);
  g.closePath();
  g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0, -44, 44, 9, 0, 0, TAU); g.fillStyle = '#a65f08'; g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.beginPath(); g.moveTo(-31, -31); g.quadraticCurveTo(-29, 2, -15, 18); g.quadraticCurveTo(-22, -4, -21, -31); g.fill();
  g.fillStyle = '#fffbe2';
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 7 : 16; g.lineTo(6 + Math.cos(a) * r, -8 + Math.sin(a) * r); }
  g.fill();
}

function paintScene(g, cam) {
  const { left, right, top, bottom, film } = cam;
  const width = right - left;
  const rand = seeded(5);
  if (!film) {
    const sky = g.createLinearGradient(0, top, 0, HORIZON);
    sky.addColorStop(0, '#101a48');
    sky.addColorStop(0.55, '#4b3a86');
    sky.addColorStop(1, '#f08a72');
    g.fillStyle = sky;
    g.fillRect(left, top, width, bottom - top);
  }
  for (const [base, high, step, from, to] of [[HORIZON + 4, 190, 190, '#6b4f9c', '#c9708f'], [HORIZON + 10, 104, 130, '#45397f', '#84598f']]) {
    const grad = g.createLinearGradient(0, base - high, 0, base);
    grad.addColorStop(0, from);
    grad.addColorStop(1, to);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(left, base + 60);
    for (let x = left - step; x <= right + step; x += step / 2) g.lineTo(x + (rand() - 0.5) * 30, base - high * (0.3 + rand() * 0.7));
    g.lineTo(right, base + 60);
    g.fill();
  }
  for (const [y, k, a, b] of [[HORIZON + 20, 0.5, '#3a3a7c', '#262a62'], [HORIZON + 48, 0.85, '#26386a', '#141f4c']]) {
    for (let x = left - 10; x < right + 30; x += 34 * k * (0.7 + rand() * 0.8)) fir(g, x, y + rand() * 8, k * (0.7 + rand() * 0.6), a, b);
    const snow = g.createLinearGradient(0, y - 10, 0, y + 120);
    snow.addColorStop(0, '#cfd3f4');
    snow.addColorStop(1, '#9aa7dd');
    g.fillStyle = snow;
    g.beginPath();
    g.moveTo(left, bottom);
    for (let x = left; x <= right + 20; x += 20) g.lineTo(x, y + 4 + Math.sin(x * 0.01 + y) * 7);
    g.lineTo(right, bottom);
    g.fill();
  }
  // Scena ze śniegu z rzędem lampek
  const floor = g.createLinearGradient(0, GROUND - 60, 0, bottom);
  floor.addColorStop(0, '#eef2ff');
  floor.addColorStop(1, '#8fa0dc');
  g.fillStyle = floor;
  g.beginPath(); g.ellipse(680, GROUND + 96, 860, 150, 0, 0, TAU); g.fill();
  g.fillRect(left, GROUND + 90, width, Math.max(0, bottom - GROUND - 90));
  for (let i = 0; i < 27; i++) {
    const a = Math.PI + (i / 26) * Math.PI;
    const [x, y] = [680 + Math.cos(a) * 840, GROUND + 100 + Math.sin(a) * 138];
    g.fillStyle = ['#ffd257', '#ff6b7f', '#7fe6ff', '#b8f27a'][i % 4];
    g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
  }
}

function fir(g, x, y, k, light, dark) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  for (const [w, base, high] of [[40, 0, -52], [32, -34, -86], [22, -68, -124]]) {
    const grad = g.createLinearGradient(-w, 0, w, 0);
    grad.addColorStop(0, light);
    grad.addColorStop(1, dark);
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(0, high); g.quadraticCurveTo(w * 0.35, base - 14, w, base); g.quadraticCurveTo(0, base + 10, -w, base); g.quadraticCurveTo(-w * 0.35, base - 14, 0, high); g.fill();
    g.fillStyle = 'rgba(226,230,255,.72)';
    g.beginPath(); g.moveTo(0, high); g.quadraticCurveTo(-w * 0.35, base - 14, -w, base); g.quadraticCurveTo(-w * 0.5, base - 8, -w * 0.4, base - 14); g.quadraticCurveTo(-w * 0.1, base - 24, 0, high); g.fill();
  }
  g.restore();
}
