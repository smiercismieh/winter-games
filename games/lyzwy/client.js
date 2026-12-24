// Łyżwy: rysowanie i dźwięk. Patrzymy z góry, więc krasnal nigdy nie zasłania lodu przed sobą.
import { Look } from '/core/cinema.js';
import { NearSnow, Particles, Spring, bigText, glowSprite, rgb, rounded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { LAMPS, paintPond } from './scene.js';
import { POND, READY, TURN, WORLD, drawing, eachSegment } from './sim.js';

const TAU = Math.PI * 2;
const SHADE = ['#a81f3d', '#0b7470', '#a86400', '#5a3fb0'];
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const LINE = ['#f4506a', '#1fc4b3', '#f7ad22', '#9a7cf5']; // kolory graczy o ton jaśniejsze, żeby świeciły na ciemnym lodzie
const GLOW = LINE.map(rgb);
const WARM = [1.25, 0.78, 0.38];
const HAT = 13; // długość jednego z trzech ogniw czapki

export function createView({ audio, calm }) {
  const back = document.createElement('canvas');
  const fx = new Particles(360);
  const halo = glowSprite('rgba(255,196,104,.75)');
  const gnomes = PLAYER_COLORS.map(() => ({ hat: [], stride: 0, side: 1, spin: 0, missing: 0, carve: 0, lean: new Spring(170, 13), pop: new Spring(240, 12) }));
  const flakes = Array.from({ length: 64 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), s: Math.random() * TAU }));
  const near = new NearSnow(4);
  const fish = Array.from({ length: 3 }, (_, i) => ({ a: i * 2.1, k: 0.6 + i * 0.22, r: 0.5 + i * 0.16 }));
  const look = new Look({
    ambient: [0.8, 0.86, 1.02], peak: 0.24, bloom: 0.36, threshold: 0.94, glint: 0.7, cloud: 0.16,
    shadows: [0, 0.006, 0.045], highlights: [0.025, 0.012, -0.012], saturation: 1.1, contrast: 1.07, vignette: 0.42,
  });
  let fallen = []; // krasnale, które już leżą
  let names = [];
  let banner = null;
  let champion = null;
  let victory = 0;
  let round = 0;

  const down = (i) => fallen.some((f) => f.i === i);
  const pan = (x) => (x / WORLD.w) * 2 - 1;
  const say = (text, i) => { banner = { text, color: LINE[i] ?? '#7fd8ff', light: LIGHT[i] ?? '#e8fbff', age: 0, life: 1.8 }; };

  function resize(cam) {
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintPond(g, cam);
  }

  function event(e) {
    switch (e.type) {
      case 'go':
        gnomes.forEach((b) => { b.pop.v += 5; });
        audio.bell(988, 0, 0.13, 0.6);
        audio.noise({ freq: 2200, dur: 0.3, gain: 0.09, attack: 0.03 });
        break;
      case 'graze': // o włos od śladu
        fx.burst(4, { x: e.x, y: e.y, spread: TAU, speed: 150, g: 0, drag: 3, size: 3, life: 0.4, colors: ['#ffffff', LIGHT[e.by] ?? '#dff1ff'] });
        audio.noise({ freq: 4600, q: 2, dur: 0.12, gain: 0.07, pan: pan(e.x) });
        break;
      case 'out': {
        const wall = e.by < 0;
        fallen.push({ i: e.k, x: e.x, y: e.y, h: e.h, age: 0, wall, turn: e.k % 2 ? 1 : -1 });
        look.jolt(0.25);
        fx.burst(wall ? 26 : 16, { x: e.x + Math.cos(e.h) * 10, y: e.y + Math.sin(e.h) * 10, angle: wall ? e.h + Math.PI : e.h, spread: wall ? 2.6 : 1.7, speed: 260, g: 0, drag: 3.4, size: wall ? 9 : 6, life: 0.8, colors: ['#ffffff', '#dbe9ff', LIGHT[wall ? e.k : e.by]] });
        audio.tone({ freq: 190, to: 60, dur: 0.2, type: 'triangle', gain: 0.36, pan: pan(e.x) });
        audio.noise({ freq: wall ? 520 : 1500, dur: wall ? 0.3 : 0.14, gain: wall ? 0.28 : 0.2, type: wall ? 'lowpass' : 'bandpass', pan: pan(e.x) });
        audio.tone({ freq: 640, to: 250, dur: 0.3, type: 'triangle', gain: 0.1, delay: 0.05, pan: pan(e.x) });
        break;
      }
      case 'point':
        say(names[e.k] ? `Runda dla: ${names[e.k]}` : 'Koniec rundy', e.k);
        [659, 784, 988].forEach((f, i) => audio.bell(f, 0.1 + i * 0.11, 0.13));
        break;
      case 'draw':
        say('Remis!', -1);
        [523, 523].forEach((f, i) => audio.bell(f, 0.1 + i * 0.16, 0.12));
        break;
      case 'win':
        champion = e.k;
        // Krótki walczyk
        [[523, 0], [659, 1], [784, 2], [1046, 3], [784, 4.5], [880, 5], [1046, 6], [988, 7], [1175, 8], [1046, 9]].forEach(([f, beat]) => audio.bell(f, 0.45 + beat * 0.2, 0.16, 0.9));
        break;
      default:
    }
  }

  function draw(ctx, s, frame) {
    const { dt, time, cam, ui } = frame;
    names = frame.names;
    if (s.round !== round) { round = s.round; fallen = []; }
    if (champion !== null) {
      const p = s.players[champion];
      victory += dt;
      look.follow(p.x, p.y, 1.12);
      if (victory - dt === 0) fx.burst(calm ? 14 : 70, { x: p.x, y: p.y, spread: TAU, speed: 560, g: 0, drag: 1.9, size: 13, life: 2.6, shape: 'paper', colors: [LINE[champion], LIGHT[champion], '#ffd257', '#ffffff'] });
    }
    for (const [x, y] of LAMPS) look.light(x, y, 250, WARM, 0.85);
    s.players.forEach((p, i) => { if (p.a) look.light(p.x, p.y, 120, GLOW[i], 0.3); });
    look.light(380, 210, 620, [0.5, 0.6, 0.9], 0.24);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    if (!cam.film) for (const [x, y] of LAMPS) ctx.drawImage(halo, x - 110, y - 110, 220, 220);
    drawFish(ctx, dt, time);
    // Upadek pokazuje dopiero zdarzenie potwierdzone przez serwer. Kto wrócił do gry w trakcie rundy, już go nie dostanie.
    s.players.forEach((p, i) => {
      gnomes[i].missing = p.a || down(i) ? 0 : gnomes[i].missing + dt;
      if (gnomes[i].missing > 0.7) fallen.push({ i, x: p.x, y: p.y, h: p.h, age: 9, wall: false, turn: 1 });
    });
    s.players.forEach((p, i) => { if (down(i)) drawTrail(ctx, p, i, time); });
    s.players.forEach((p, i) => { if (!down(i)) drawTrail(ctx, p, i, time); });
    fallen.forEach((f) => { f.age += dt; drawFallen(ctx, f); });
    s.players.forEach((p, i) => {
      if (s.phase === 'ready' && !frame.hub) drawArrow(ctx, p, i, time);
      if (!down(i)) drawGnome(ctx, s, p, i, dt, frame);
    });
    fx.update(dt);
    fx.draw(ctx);
    drawSnow(ctx, cam, calm ? dt * 0.4 : dt, time);
    near.draw(ctx, cam, calm ? dt * 0.3 : dt * 0.7, time, 30);
    if (frame.hub) return;
    s.players.forEach((p, i) => { if (p.a) drawName(ui, s, p, i, frame); });
    frame.still((c) => drawBanner(c, s, dt));
  }

  // ---------- ślad ----------

  /** Gładka krzywa przez zapisane punkty, a na końcu kawałek do samego krasnala. */
  function trailPath(p) {
    const points = [[p.lx, p.ly, false]];
    eachSegment(p, (x1, y1, x2, y2, n, gap) => { points[points.length - 1][2] = gap; points.push([x1, y1, true]); });
    points.reverse();
    if (p.a && Math.hypot(p.x - p.lx, p.y - p.ly) > 0.5) points.push([p.x, p.y, !drawing(p)]);
    const path = new Path2D();
    const heading = (i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    };
    let open = true;
    for (let i = 1; i < points.length; i++) {
      const [x2, y2, gap] = points[i];
      if (gap) { open = true; continue; }
      const [x1, y1] = points[i - 1];
      if (open) path.moveTo(x1, y1);
      open = false;
      const k = Math.hypot(x2 - x1, y2 - y1) / 3;
      const [ax, ay] = heading(i - 1);
      const [bx, by] = heading(i);
      path.bezierCurveTo(x1 + ax * k, y1 + ay * k, x2 - bx * k, y2 - by * k, x2, y2);
    }
    return path;
  }

  function drawTrail(ctx, p, i, time) {
    if (!p.trail && !p.a) return;
    const path = trailPath(p);
    const live = !down(i);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pass = (width, color, alpha) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.stroke(path);
    };
    // Rowek w lodzie, kolor i biała krawędź. Ślad kogoś, kto odpadł, gaśnie, ale nadal jest twardy.
    ctx.translate(1.5, 2.5);
    pass(10, '#040d22', 0.5);
    ctx.translate(-1.5, -2.5);
    if (live) pass(24, LINE[i], 0.13);
    pass(8.5, live ? LINE[i] : SHADE[i], 1);
    pass(3, live ? '#ffffff' : LIGHT[i], live ? 0.82 : 0.6);
    if (champion === i && !calm) {
      // Światełko biegnie wzdłuż zwycięskiego śladu
      ctx.setLineDash([90, 700]);
      ctx.lineDashOffset = -time * 420;
      pass(13, LIGHT[i], 0.5);
    }
    ctx.restore();
  }

  // ---------- krasnale ----------

  function drawGnome(ctx, s, p, i, dt, frame) {
    const b = gnomes[i];
    const moving = s.phase === 'play' && dt > 0;
    const mine = !frame.hub && (frame.slot === null ? i < 2 : frame.slot === i);
    // Odepchnięcia na zmianę lewą i prawą nogą
    if (moving) b.stride += dt * 2.3;
    if (b.stride > 1) {
      b.stride -= 1;
      b.side = -b.side;
      fx.burst(3, { x: p.x - Math.cos(p.h) * 12, y: p.y - Math.sin(p.h) * 12, angle: p.h + Math.PI + b.side * 0.7, spread: 0.6, speed: 90, g: 0, drag: 3, size: 3, life: 0.4, colors: ['#ffffff', '#cfe6fa'] });
      if (mine) audio.noise({ freq: 2500 + b.side * 260, q: 1.2, dur: 0.2, gain: 0.05, attack: 0.05, pan: pan(p.x) });
    }
    // Ostry skręt skrobie lód
    const bend = p.w / TURN;
    b.carve -= dt;
    if (moving && Math.abs(bend) > 0.8 && b.carve <= 0) {
      b.carve = 0.11;
      fx.burst(2, { x: p.x, y: p.y, angle: p.h - (Math.sign(bend) * Math.PI) / 2, spread: 0.9, speed: 130, g: 0, drag: 3.4, size: 3.2, life: 0.35, colors: ['#ffffff', '#cfe6fa'] });
      if (mine) audio.noise({ freq: 3400, q: 1.6, dur: 0.13, gain: 0.03, attack: 0.03, pan: pan(p.x) });
    }
    b.spin = s.phase === 'end' ? b.spin + dt * Math.min(15, s.t * 0.22) * (champion === i || s.t < 100 ? 1 : 0.4) : 0; // piruet
    const lean = b.lean.update(dt, bend);
    const pop = 1 + b.pop.update(dt) * 0.06;
    const h = p.h + b.spin;
    const push = Math.sin(b.stride * Math.PI) * (moving ? 1 : 0);

    // Czapka ciągnie się za głową jak ogon komety
    const head = { x: p.x - Math.cos(h) * 3, y: p.y - Math.sin(h) * 3 };
    if (b.hat.length < 3 || Math.hypot(b.hat[0].x - head.x, b.hat[0].y - head.y) > 60) b.hat = [1, 2, 3].map((k) => ({ x: head.x - Math.cos(h) * HAT * k, y: head.y - Math.sin(h) * HAT * k }));
    let prev = head;
    for (const n of b.hat) {
      const a = Math.atan2(n.y - prev.y, n.x - prev.x);
      n.x = prev.x + Math.cos(a) * HAT;
      n.y = prev.y + Math.sin(a) * HAT;
      prev = n;
    }

    ctx.save();
    ctx.translate(p.x + 6, p.y + 9);
    ctx.rotate(h);
    ctx.fillStyle = 'rgba(3,10,30,.42)';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 21, 18, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(h);
    ctx.scale(pop, pop);
    paintBody(ctx, i, { push: push * b.side, lean, arms: s.phase === 'end' ? 1 : 0 });
    ctx.restore();
    paintHat(ctx, i, head, b.hat, pop);
  }

  /** Czapka z góry: futrzany otok, zwężający się stożek przez trzy ogniwa i pompon. */
  function paintHat(ctx, i, head, nodes, k = 1) {
    const chain = [head, ...nodes];
    const wide = [10, 8, 5.4, 2.6];
    const sides = [[], []];
    chain.forEach((n, j) => {
      const from = chain[Math.max(0, j - 1)];
      const to = chain[Math.min(chain.length - 1, j + 1)];
      const a = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
      sides[0].push([n.x + Math.cos(a) * wide[j] * k, n.y + Math.sin(a) * wide[j] * k]);
      sides[1].push([n.x - Math.cos(a) * wide[j] * k, n.y - Math.sin(a) * wide[j] * k]);
    });
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#fbf6ef';
    ctx.strokeStyle = '#3b3560';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 14.5 * k, 0, TAU);
    ctx.fill();
    ctx.stroke();
    const tip = nodes[2];
    const cloth = ctx.createLinearGradient(head.x, head.y, tip.x, tip.y);
    cloth.addColorStop(0, LIGHT[i]);
    cloth.addColorStop(0.3, PLAYER_COLORS[i]);
    cloth.addColorStop(1, SHADE[i]);
    ctx.fillStyle = cloth;
    ctx.strokeStyle = SHADE[i];
    ctx.beginPath();
    const [l, r] = sides;
    ctx.moveTo(...l[0]);
    ctx.quadraticCurveTo(...l[1], (l[1][0] + l[2][0]) / 2, (l[1][1] + l[2][1]) / 2);
    ctx.quadraticCurveTo(...l[2], ...l[3]);
    ctx.lineTo(...r[3]);
    ctx.quadraticCurveTo(...r[2], (r[1][0] + r[2][0]) / 2, (r[1][1] + r[2][1]) / 2);
    ctx.quadraticCurveTo(...r[1], ...r[0]);
    const a = Math.atan2(head.y - nodes[0].y, head.x - nodes[0].x);
    ctx.arc(head.x, head.y, wide[0] * k, a + Math.PI / 2, a - Math.PI / 2, true);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#3b3560';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 6 * k, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  /** Kto odpadł, obraca się, ląduje na plecach i zostaje tak do końca rundy. */
  function drawFallen(ctx, f) {
    const k = Math.min(1, f.age / 0.75);
    const ease = 1 - (1 - k) ** 3;
    const slide = f.wall ? 6 : 20;
    const x = f.x + Math.cos(f.h) * ease * slide;
    const y = f.y + Math.sin(f.h) * ease * slide;
    ctx.save();
    ctx.globalAlpha = 1 - Math.min(1, Math.max(0, (f.age - 1.6) / 0.8)) * 0.62; // potem blednie, żeby nie zasłaniać śladów
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(3,10,30,.35)';
    ctx.beginPath();
    ctx.ellipse(5, 8, 20, 17, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(Math.PI * 0.5 + ease * f.turn * (TAU - 0.35));
    const jump = 1 + Math.sin(k * Math.PI) * 0.3;
    ctx.scale(jump, jump);
    paintLying(ctx, f.i, f.age);
    ctx.restore();
  }

  function drawArrow(ctx, p, i, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.h);
    ctx.translate(calm ? 0 : Math.sin(time * 5) * 3, 0);
    ctx.fillStyle = LIGHT[i];
    ctx.strokeStyle = 'rgba(6,14,40,.6)';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const [x, y] of [[32, -4], [66, -4], [66, -13], [88, 0], [66, 13], [66, 4], [32, 4]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function drawName(ctx, s, p, i, frame) {
    const show = s.phase === 'ready' ? 1 : s.phase === 'play' ? 1 - (s.t - 50) / 30 : 0;
    if (show <= 0 || !names[i]) return;
    const text = frame.slot === i ? 'Ty' : names[i];
    const below = Math.sin(p.h) < -0.2; // napis stoi po drugiej stronie niż strzałka
    ctx.globalAlpha = Math.min(1, show);
    ctx.font = '900 21px Grandstander, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 19;
    const y = p.y + (below ? 58 : -58);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    rounded(ctx, p.x - w / 2, y - 14, w, 28, 9);
    ctx.fill();
    ctx.fillStyle = SHADE[i];
    ctx.fillText(text, p.x, y + 2);
    ctx.globalAlpha = 1;
  }

  // ---------- otoczenie ----------

  /** Pod lodem przepływają wielkie, leniwe ryby. */
  function drawFish(ctx, dt, time) {
    for (const f of fish) {
      f.a += dt * 0.09 * f.k;
      const at = (a) => [POND.x + Math.cos(a) * POND.hw * f.r, POND.y + Math.sin(a * 2 + f.k * 5) * POND.hh * 0.62];
      const [x, y] = at(f.a);
      const [ox, oy] = at(f.a - 0.02);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(y - oy, x - ox));
      ctx.scale(f.k, f.k);
      // Tułów i ogon falują od głowy do końca
      const bend = (d) => Math.sin(time * 1.7 + f.k * 9 - d * 0.05) * d * 0.09;
      const wide = [[0, 0], [8, 9], [24, 14], [44, 13], [66, 8], [84, 3], [92, 4], [108, 15], [100, 0]];
      ctx.fillStyle = 'rgba(3,14,34,.27)';
      ctx.beginPath();
      for (const [d, r] of wide) ctx.lineTo(-d, bend(d) + r);
      for (const [d, r] of [...wide].reverse()) ctx.lineTo(-d, bend(d) - r);
      ctx.fill();
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-30, bend(30) + side * 15, 11, 5, side * -0.7, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }

  /** Śnieg z góry: płatek mija obiektyw i maleje, aż siądzie na lodzie. */
  function drawSnow(ctx, cam, dt, time) {
    const [w, h] = [cam.right - cam.left, cam.bottom - cam.top];
    const [cx, cy] = [(cam.left + cam.right) / 2, (cam.top + cam.bottom) / 2];
    ctx.fillStyle = '#ffffff';
    for (const f of flakes) {
      f.z -= dt * 0.13;
      if (f.z <= 0) { f.z = 1; f.x = Math.random(); f.y = Math.random(); }
      const k = 1 + f.z * f.z * 0.9;
      const x = cx + (cam.left + f.x * w - cx + Math.sin(time * 0.7 + f.s) * 12) * k;
      const y = cy + (cam.top + f.y * h - cy + Math.cos(time * 0.6 + f.s) * 9) * k;
      ctx.globalAlpha = Math.min(1, f.z * 5) * (0.62 - f.z * 0.42);
      ctx.beginPath();
      ctx.arc(x, y, 1.1 + f.z * f.z * 4, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(ctx, s, dt) {
    if (s.phase === 'ready' && s.round > 1) bigText(ctx, `Runda ${s.round}`, WORLD.w / 2, POND.y - 20, { size: 76, color: '#7fd8ff', light: '#e8fbff', age: s.t / 60, life: READY / 60 });
    if (!banner) return;
    banner.age += dt;
    if (banner.age > banner.life) { banner = null; return; }
    bigText(ctx, banner.text, WORLD.w / 2, 210, { size: 80, ...banner });
  }

  return { resize, event, draw, look };
}

// ---------- rysunki, nos krasnala patrzy w prawo ----------

const INK = '#231d44';

function paintBody(g, i, { push, lean, arms }) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  // Łyżwy: ta, która odpycha, wychodzi w bok
  for (const d of [-1, 1]) {
    const out = Math.max(0, push * d);
    g.save();
    g.translate(-3 - out * 9, d * (7 + out * 9));
    g.rotate(d * out * 0.6);
    g.strokeStyle = '#dfeeff';
    g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(-10, 0); g.lineTo(11, 0); g.stroke();
    g.fillStyle = '#5b3a2e';
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.beginPath(); g.ellipse(0, 0, 8.5, 4.6, 0, 0, TAU); g.fill(); g.stroke();
    g.restore();
  }
  // Rękawy i rękawice balansują przeciwnie do nóg, a w piruecie idą w górę
  for (const d of [-1, 1]) {
    const swing = -push * d * 9 - lean * d * 3;
    const [hx, hy] = [2 + swing + arms * 4, d * (20 - arms * 6)];
    g.strokeStyle = INK;
    g.lineWidth = 11;
    g.beginPath(); g.moveTo(-2, d * 9); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = SHADE[i];
    g.lineWidth = 7.5;
    g.stroke();
    g.fillStyle = '#fff3dc';
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(hx, hy, 5, 0, TAU); g.fill(); g.stroke();
  }
  const coat = g.createRadialGradient(-5, -5, 2, 0, 0, 18);
  coat.addColorStop(0, PLAYER_COLORS[i]);
  coat.addColorStop(1, SHADE[i]);
  g.fillStyle = coat;
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath(); g.ellipse(-3, lean * -1.5, 15, 14.5, 0, 0, TAU); g.fill(); g.stroke();
  // Broda i nos wystają przed czapkę
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(2, -13);
  g.bezierCurveTo(14, -16, 20, -10, 22, -6);
  g.bezierCurveTo(28, -4, 28, 4, 22, 6);
  g.bezierCurveTo(20, 10, 14, 16, 2, 13);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#ffb39c';
  g.lineWidth = 1.6;
  g.beginPath(); g.arc(14.5, 0, 4.6, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(120,130,180,.7)';
  g.lineWidth = 1.4;
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(17, d * 9); g.quadraticCurveTo(20, d * 7, 21, d * 4); g.stroke(); }
}

/** Krasnal na plecach: twarz do góry, gwiazdki nad głową. */
function paintLying(g, i, age) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 2;
  for (const d of [-1, 1]) {
    g.fillStyle = '#5b3a2e';
    g.beginPath(); g.ellipse(d * 9, 25, 5, 8, d * -0.4, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = SHADE[i];
    g.lineWidth = 8;
    g.beginPath(); g.moveTo(d * 10, 4); g.lineTo(d * 22, 9 + d * 2); g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.fillStyle = '#fff3dc';
    g.beginPath(); g.arc(d * 23, 9 + d * 2, 5, 0, TAU); g.fill(); g.stroke();
  }
  g.lineWidth = 2;
  g.fillStyle = PLAYER_COLORS[i];
  g.beginPath(); g.ellipse(0, 9, 15, 15, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = PLAYER_COLORS[i];
  g.beginPath();
  g.moveTo(-12, -11);
  g.quadraticCurveTo(-8, -30, 9, -42);
  g.quadraticCurveTo(10, -26, 12, -11);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(10, -42, 5.5, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ffd9c2';
  g.beginPath(); g.arc(0, -5, 11.5, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(-11, -4);
  g.quadraticCurveTo(-9, 16, 0, 19);
  g.quadraticCurveTo(9, 16, 11, -4);
  g.quadraticCurveTo(0, 5, -11, -4);
  g.fill();
  g.stroke();
  rounded(g, -13, -15, 26, 7, 3.5);
  g.fill();
  g.stroke();
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(d * 5 - 2.4, -7.4); g.lineTo(d * 5 + 2.4, -2.6);
    g.moveTo(d * 5 + 2.4, -7.4); g.lineTo(d * 5 - 2.4, -2.6);
    g.stroke();
  }
  g.fillStyle = '#ff9f88';
  g.beginPath(); g.arc(0, 0, 3.8, 0, TAU); g.fill(); g.stroke();
  if (age < 2.4) {
    g.fillStyle = '#ffd257';
    for (let j = 0; j < 3; j++) {
      const a = age * 4 + (j / 3) * TAU;
      g.beginPath();
      for (let q = 0; q < 10; q++) {
        const b = (q / 10) * TAU;
        const r = q % 2 ? 2 : 4.6;
        g.lineTo(Math.cos(a) * 21 + Math.cos(b) * r, -20 + Math.sin(a) * 8 + Math.sin(b) * r);
      }
      g.fill();
    }
  }
}
