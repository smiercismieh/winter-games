// Skoki: kamera, zające, dźwięk i napisy. Skocznię maluje scene.js, zająca hare.js.
import { Look } from '/core/cinema.js';
import { NearSnow, Particles, Snowfall, bigText, rgb, ribbon, rounded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { Hare, LIGHT, SHADE, drawBall, drawHare } from './hare.js';
import { END, GATE, M, POINT_K, angleAt, ground, metres } from './hill.js';
import { Scenery } from './scene.js';
import { CRASH, DOWN, FALL, FLY, POSE, READY, RUN, SHOW, WORLD, lane } from './sim.js';

const TAU = Math.PI * 2;
const INK = '#2c2444';
const GLOW = PLAYER_COLORS.map(rgb);
const EYE = [530, 372]; // punkt kadru, w którym kamera trzyma skoczka
const SUN = [1040, 268];
const TEACH = 2; // przez tyle pierwszych serii gra podpowiada klawisz
/** O ile przesunięty jest następny tor, tym mniej, im więcej osób. */
const SKEW = { 2: [-62, 58], 3: [-46, 44], 4: [-37, 35] };
const SIZE = 1.22; // zające są większe niż w naturze, żeby było widać każde wychylenie
const num = (m) => (Number.isInteger(m) ? `${m}` : m.toFixed(1).replace('.', ','));

export function createView({ audio, calm }) {
  const scenery = new Scenery();
  const fx = new Particles(420);
  const snow = new Snowfall(0.35, '#fff8f0');
  const near = new NearSnow(5);
  const look = new Look({
    sky: 'dawn', horizon: 440, sun: [SUN[0], SUN[1], 34, 1], ambient: [0.88, 0.84, 0.94], peak: 0.26, bloom: 0.42, threshold: 1, glint: 1.1,
    beam: [SUN[0], SUN[1], 0.05, 700], beamColor: [1, 0.74, 0.46], shadows: [0.02, 0.004, 0.045], highlights: [0.03, 0.012, -0.012], saturation: 1.12, contrast: 1.06, vignette: 0.32,
  });
  const hares = PLAYER_COLORS.map((_, i) => ({ body: new Hare(i), trail: [], ball: 0, spin: 0, sat: 0, note: null, flag: null, tuck: 0, m: RUN }));
  const eye = { x: GATE + 400, y: 0, z: 1 };
  let cam = null;
  let round = 0;
  let joy = 0;
  let flag = 0;
  let since = 0; // czas od zmiany fazy
  let phase = '';
  let wind = 0;
  let hiss = 0;
  let murmur = 0;
  let record = null;
  let champion = null;
  let victory = 0;

  function resize(next) {
    cam = next;
    scenery.resize(cam);
    snow.resize(cam);
  }

  const screen = (x, y) => [EYE[0] + (x - eye.x) * eye.z, EYE[1] + (y - eye.y) * eye.z];
  const pan = (x) => Math.max(-1, Math.min(1, ((x - eye.x) * eye.z) / 500));
  const offset = (s, i) => { const k = lane(s, i) + 0.5; const [a, b] = SKEW[s.players.length]; return [a * k, b * k]; };
  const say = (i, text, color = LIGHT[i], size = 34) => { hares[i].note = { text, color, size, age: 0 }; };
  let shift = [[0, 0], [0, 0], [0, 0], [0, 0]];

  function event(e) {
    const h = hares[e.k];
    const [ox, oy] = shift[e.k] ?? [0, 0];
    switch (e.type) {
      case 'go':
        flag = 0.001;
        audio.tone({ freq: 740, to: 740, dur: 0.28, type: 'triangle', gain: 0.16 });
        audio.noise({ freq: 900, dur: 0.3, gain: 0.1, attack: 0.05, type: 'lowpass' });
        break;
      case 'kick': {
        h.body.squash.v += 6 * e.q + 2;
        const good = e.q > 0.85;
        say(e.k, good ? 'Idealnie!' : e.q > 0.5 ? 'Dobrze' : e.late ? 'Za późno' : 'Za wcześnie', good ? '#fff3b8' : '#ffffff', good ? 38 : 30);
        fx.burst(8 + e.q * 16, { x: ox, y: oy - 4, angle: -2.6, spread: 1.4, speed: 260, g: 420, size: 6, life: 0.7, colors: ['#ffffff', '#fff0e0', LIGHT[e.k]] });
        audio.noise({ freq: 520, dur: 0.18, gain: 0.12 + e.q * 0.2, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 170, to: 330, dur: 0.16, type: 'triangle', gain: 0.1 + e.q * 0.16, pan: pan(e.x) });
        if (good) [784, 1175].forEach((f, i) => audio.bell(f, i * 0.07, 0.09, 0.5));
        break;
      }
      case 'pose':
        audio.noise({ freq: 1500, dur: 0.16, gain: 0.07, attack: 0.04, pan: pan(e.x) });
        break;
      case 'tumble':
        audio.tone({ freq: 720, to: 240, dur: 0.6, type: 'triangle', gain: 0.12, pan: pan(e.x) });
        break;
      case 'land':
        h.body.squash.v -= 9;
        h.flag = { x: e.x, m: e.m, age: 0 };
        joy = Math.max(joy, Math.min(1, 0.35 + (e.m - 90) / 60));
        fx.burst(22, { x: e.x + ox, y: e.y + oy, angle: angleAt(e.x) - 0.5, spread: 1.5, speed: 380, g: 620, size: 7, life: 0.8, colors: ['#ffffff', '#ffeede', '#dfe2fa'] });
        audio.noise({ freq: 380, dur: 0.22, gain: 0.32, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 120, to: 60, dur: 0.16, gain: 0.3, pan: pan(e.x) });
        audio.noise({ freq: 2400, dur: 0.6, gain: 0.07, attack: 0.05, pan: pan(e.x) });
        cheer(Math.min(1, Math.max(0.15, (e.m - 70) / 65)));
        break;
      case 'crash':
        h.ball = 14;
        look.jolt(0.2);
        fx.burst(30, { x: e.x + ox, y: e.y + oy, spread: 2.6, speed: 420, g: 700, size: 9, life: 0.9, colors: ['#ffffff', '#ffeede', '#dfe2fa'] });
        audio.noise({ freq: 300, dur: 0.35, gain: 0.4, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 210, to: 70, dur: 0.3, type: 'triangle', gain: 0.24, pan: pan(e.x) });
        audio.noise({ freq: 520, q: 1.4, dur: 0.8, gain: 0.08, attack: 0.15, delay: 0.1 }); // „uuu” z trybun
        break;
      case 'record':
        record = { m: e.m, k: e.k, age: 0 };
        break;
      case 'point':
        if (e.k >= 0) { joy = 1; [523, 659, 784].forEach((f, i) => audio.bell(f, 0.05 + i * 0.09, 0.13)); }
        break;
      case 'win':
        champion = e.k;
        victory = 0;
        // Hejnał na trąbki
        [[392, 0], [523, 1], [659, 2], [784, 3], [659, 4.5], [784, 5.5], [1046, 7]].forEach(([f, b]) => {
          audio.tone({ freq: f, dur: 0.24, type: 'sawtooth', gain: 0.05, delay: 0.5 + b * 0.16, attack: 0.02 });
          audio.bell(f, 0.5 + b * 0.16, 0.11, 0.7);
        });
        break;
      default:
    }
  }

  /** Trybuny: szum oklasków i trąbki, tym głośniej, im dalej. */
  function cheer(k) {
    audio.noise({ freq: 1100, q: 0.5, dur: 1.4, gain: 0.05 + 0.1 * k, attack: 0.12 });
    audio.noise({ freq: 640, q: 1.2, dur: 1.1, gain: 0.04 + 0.08 * k, attack: 0.2 });
    if (k > 0.6) [[233, 0], [311, 0.05], [233, 0.42], [311, 0.47]].forEach(([f, d]) => audio.tone({ freq: f, to: f * 1.01, dur: 0.32, type: 'sawtooth', gain: 0.022, delay: 0.15 + d, attack: 0.04 }));
  }

  // ---------- kamera ----------

  /** Za kim jedzie kamera: za sobą, a przy wspólnej klawiaturze i w pokazie za środkiem grupy. */
  function aim(s, frame) {
    const mean = (list, k) => list.reduce((a, p) => a + p[k], 0) / list.length;
    const own = frame.slot === null || frame.hub ? null : s.players[frame.slot];
    const group = frame.slot === null && !frame.hub ? s.players.slice(0, 2) : s.players;
    const flying = group.filter((p) => p.m <= FLY);
    const crew = flying.length ? flying : group;
    const pick = (k) => (own ? own[k] * 0.78 + mean(own.m <= FLY ? crew : [own], k) * 0.22 : mean(crew, k));
    let [x, y] = [pick('x'), pick('y')];
    let z = 0.98;
    if (s.phase === 'gate') { x += 330; y += 150; z = 0.95; } else if (x < 0) {
      // Na rozbiegu próg musi być w kadrze od początku
      const k = Math.max(0, Math.min(1, x / GATE));
      x += 330 * k + 90 * (1 - k); y += 150 * k + 40 * (1 - k); z = 0.95;
    } else {
      const h = Math.max(0, ground(x) - y);
      x += 90; y += 40 + h * 0.28; z = 0.98 - Math.min(0.16, h / 1500);
      if (!flying.length) { x += s.phase === 'show' ? -90 : 40; y -= s.phase === 'show' ? 120 + s.players.length * 14 : 30; z = 1.02; } // pod tabelą z wynikami
    }
    if (champion !== null) { const p = s.players[champion]; x = p.x + 110; y = p.y - 96; z = 1.32; }
    return { x, y, z };
  }

  function moveCamera(s, frame) {
    const goal = aim(s, frame);
    if (s.round !== round) {
      round = s.round;
      Object.assign(eye, goal);
      for (const h of hares) { h.trail = []; h.ball = 0; h.spin = 0; h.sat = 0; h.flag = null; h.note = null; h.body.scarf = null; h.m = RUN; }
      flag = 0;
      record = null;
      return;
    }
    const k = 1 - Math.exp(-frame.dt * (champion !== null ? 1.8 : s.phase === 'jump' ? 9 : 3));
    eye.x += (goal.x - eye.x) * k;
    eye.y += (goal.y - eye.y) * k;
    eye.z += (goal.z - eye.z) * (1 - Math.exp(-frame.dt * 2.4));
  }

  // ---------- klatka ----------

  function draw(ctx, s, frame) {
    const { dt, time, ui } = frame;
    if (phase !== s.phase) { phase = s.phase; since = 0; }
    since += dt;
    wind = s.wind;
    shift = s.players.map((_, i) => offset(s, i));
    moveCamera(s, frame);
    if (flag > 0) flag = Math.min(1, flag + dt * 6);
    if (champion !== null) party(s, dt);
    joy = Math.max(champion !== null ? 0.8 : 0, joy - dt * 0.4);
    const view = {
      ...eye, left: eye.x + (cam.left - EYE[0]) / eye.z, right: eye.x + (cam.right - EYE[0]) / eye.z,
      top: eye.y + (cam.top - EYE[1]) / eye.z, bottom: eye.y + (cam.bottom - EYE[1]) / eye.z,
    };
    const rise = Math.max(0, Math.min(1, (eye.y - ground(GATE)) / (ground(END) - ground(GATE))));
    look.horizon = 440 - rise * 34;
    look.sun[1] = SUN[1] - rise * 34;
    look.beam[1] = look.sun[1];
    look.light(SUN[0], look.sun[1], 1150, [1.25, 0.82, 0.5], 0.42);
    s.players.forEach((p, i) => { const [x, y] = screen(p.x + shift[i][0], p.y + shift[i][1] - 40); look.light(x, y, 150, GLOW[i], 0.16); });

    if (!cam.film) fallbackSky(ctx);
    scenery.drawFar(ctx, view);

    const skew = SKEW[s.players.length];
    const lanes = s.players.length;
    ctx.save();
    ctx.translate(EYE[0], EYE[1]);
    ctx.scale(eye.z, eye.z);
    ctx.translate(-eye.x, -eye.y);
    scenery.drawBehind(ctx, view, s, time, joy);
    scenery.drawHill(ctx, view, { skew, lanes, best: s.best?.m });
    scenery.drawInrun(ctx, view, { skew, lanes, flag, time });
    const order = s.players.map((_, i) => i).sort((a, b) => lane(s, a) - lane(s, b));
    for (const i of order) drawMarks(ctx, s, i, frame);
    for (const i of order) drawJumper(ctx, s, i, frame);
    fx.update(dt);
    fx.draw(ctx);
    scenery.drawFront(ctx, view, skew[1] * lanes);
    ctx.restore();

    const lead = s.players[frame.slot ?? 0];
    if (!calm) scenery.drawNear(ctx, cam, view, s.phase === 'jump' && lead.x > 30 * M ? Math.hypot(lead.vx, lead.vy) : 0);
    snow.draw(ctx, cam, calm ? dt * 0.4 : dt, time, -s.wind * 26);
    near.draw(ctx, cam, calm ? dt * 0.3 : dt, time, -s.wind * 40);
    sounds(s, frame);
    if (frame.hub) return;
    drawLabels(ui, s, frame);
    frame.still((c) => { drawPanel(c, s, frame); drawDip(c, s, frame); });
  }

  /** Zwycięzca stoi w deszczu konfetti, które leci z trybun trzema falami. */
  function party(s, dt) {
    const before = victory;
    victory += dt;
    const p = s.players[champion];
    for (let k = 0; k < 3; k++) {
      const at = 0.15 + k * 0.7;
      if (before > at || victory <= at) continue;
      for (const side of [-1, 1]) fx.burst(calm ? 8 : 34, { x: p.x + 80 + side * 330, y: p.y - 40, angle: -Math.PI / 2 - side * 0.35, spread: 0.7, speed: 900, g: 620, drag: 1, size: 13, life: 2.8, shape: 'paper', colors: [PLAYER_COLORS[champion], LIGHT[champion], '#ffd257', '#ffffff'] });
      audio.noise({ freq: 900, dur: 0.3, gain: 0.09, type: 'lowpass' });
    }
  }

  /** Bez karty graficznej niebo jest zwykłym przejściem barw. */
  function fallbackSky(ctx) {
    const g = ctx.createLinearGradient(0, cam.top, 0, 450);
    for (const [t, c] of [[0, '#2f5596'], [0.45, '#8d93c4'], [0.75, '#e0a8a4'], [1, '#ffd7a0']]) g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(cam.left, cam.top, cam.right - cam.left, cam.bottom - cam.top);
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath(); ctx.arc(SUN[0], SUN[1], 34, 0, TAU); ctx.fill();
  }

  /** Cień na śniegu, obręcz podpowiadająca lądowanie i chorągiewka w miejscu lądowania. */
  function drawMarks(ctx, s, i, frame) {
    const p = s.players[i];
    const [ox, oy] = shift[i];
    const flagAt = hares[i].flag;
    if (flagAt) {
      flagAt.age += frame.dt;
      const k = Math.min(1, flagAt.age / 0.25);
      const y = ground(flagAt.x) + oy;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(flagAt.x + ox, y); ctx.lineTo(flagAt.x + ox, y - 34 * k); ctx.stroke();
      ctx.fillStyle = PLAYER_COLORS[i];
      ctx.beginPath(); ctx.moveTo(flagAt.x + ox, y - 34 * k); ctx.lineTo(flagAt.x + ox - 24 * k, y - 27 * k); ctx.lineTo(flagAt.x + ox, y - 19 * k); ctx.fill();
    }
    if (p.x < -1) return;
    const floor = ground(p.x);
    const h = Math.max(0, floor - p.y);
    const fade = Math.max(0.2, 1 - h / 420);
    ctx.save();
    ctx.translate(p.x + ox, floor + oy);
    ctx.rotate(angleAt(p.x));
    ctx.fillStyle = `rgba(52,54,120,${0.5 * fade})`;
    ctx.beginPath(); ctx.ellipse(4, 1, 70 + h * 0.05, 8.5 + h * 0.012, 0, 0, TAU); ctx.fill();
    const mine = !frame.hub && (frame.slot === null ? i < 2 : frame.slot === i);
    if (mine && p.m === FLY && p.x > 40 * M && !p.l && h < 150) {
      const r = 76 + Math.max(0, h - 40) * 0.75;
      ctx.strokeStyle = SHADE[i];
      ctx.globalAlpha = Math.min(1, (150 - h) / 50) * 0.85;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(4, 1, r, r * 0.17, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawJumper(ctx, s, i, frame) {
    const { dt, time } = frame;
    const p = s.players[i];
    const h = hares[i];
    const { body } = h;
    const [ox, oy] = shift[i];
    const speed = Math.hypot(p.vx, p.vy) / M;
    if (h.m !== p.m) { if (p.m >= DOWN && h.m <= FLY) h.sat = 0; h.m = p.m; }
    if (p.m >= DOWN) h.sat += dt;
    const rate = Math.min(1, speed / 24);
    body.squash.update(dt);

    // Uszy kładą się w pędzie, a na postoju stoją
    const still = p.m >= DOWN && speed < 3;
    const goal = -0.15 - rate * 1.35 + (rate > 0.2 && !calm ? Math.sin(time * 23 + i) * 0.09 * rate : 0) - (p.m === FLY ? p.a * 0.3 : 0);
    const ear = body.ears.update(dt, still ? Math.sin(time * 1.4 + i) * 0.06 : goal);

    let rot = angleAt(p.x);
    let mood = 0;
    let wide = 0;
    if (p.m === RUN) {
      if (s.phase === 'gate') { body.aim('sit', dt); rot = 0.12; } else body.aim(p.p ? 'spring' : 'tuck', dt, { rate: p.p ? 26 : 9 });
    } else if (p.m === FLY) {
      const path = Math.atan2(p.vy, p.vx);
      const flail = Math.max(0, Math.min(1, (Math.abs(p.a) - 0.42) / 0.4));
      if (p.l) body.aim('telemark', dt, { rate: 15 }); else body.aim(p.e < 9 ? 'spring' : 'glide', dt, { rate: p.e < 9 ? 24 : 10, tilt: p.a, flail, time });
      rot = Math.abs(p.a) > FALL ? p.a : path * 0.55 - 0.16 + p.a * 0.62;
      if (p.l) rot = path * 0.8 - 0.1 + p.a * 0.4;
      wide = flail;
      mood = flail ? -1 : 0.6;
    } else if (p.m === DOWN) {
      const done = s.phase === 'show';
      const best = done && s.gain[i] > 0 && s.gain[i] === Math.max(...s.gain);
      body.aim(!done && h.sat < 0.9 ? 'telemark' : best || champion === i ? 'cheer' : done && !s.gain[i] ? 'sad' : 'stand', dt, { rate: 8 });
      mood = done && !best ? -0.4 : 1;
    }

    // Lot: smuga powietrza z czubków nart, gładka tylko wtedy, gdy skoczek leży równo
    if (p.m === FLY) h.trail.push({ x: p.x + ox - 30, y: p.y + oy - 16 });
    if (h.trail.length > 26 || (p.m !== FLY && h.trail.length)) h.trail.shift();
    const clean = p.m === FLY ? Math.max(0, 1 - Math.abs(p.a) / 0.3) : 0.3;
    ribbon(ctx, h.trail, 9, [[LIGHT[i], 1, 0.12 + clean * 0.2], ['#ffffff', 0.4, 0.1 + clean * 0.4]]);

    ctx.save();
    ctx.translate(p.x + ox, p.y + oy);
    if (p.m === CRASH) {
      drawCrash(ctx, h, p, i, dt, speed);
    } else {
      ctx.rotate(rot);
      ctx.scale(SIZE, SIZE);
      if (still && (champion === i || body.pose.near > 2)) ctx.translate(0, -Math.abs(Math.sin(time * 7 + i)) * 13);
      const { neck } = drawHare(ctx, body, { spread: p.m === FLY && !p.l ? 1 : 0, ear, mood, wide });
      drawScarf(ctx, i, neck, rot, rate, time);
    }
    ctx.restore();
    if (dt > 0 && p.m !== FLY && speed > 4 && Math.random() < 0.7) {
      const n = p.m === CRASH ? 2 : 1;
      for (let k = 0; k < n; k++) fx.add({ x: p.x + ox - 40 - Math.random() * 30, y: p.y + oy - 2, vx: p.vx * 0.35, vy: p.vy * 0.35 - 40 - Math.random() * 90, g: 260, size: 3 + Math.random() * (p.m === DOWN ? 6 : 4), life: 0.5, color: '#ffffff' });
    }
  }

  /** Kula śniegu rośnie, toczy się, a na końcu wysiada z niej oszołomiony zając. */
  function drawCrash(ctx, h, p, i, dt, speed) {
    if (speed > 2.5 && h.sat < 3.2) {
      h.ball = Math.min(46, h.ball + dt * 34);
      h.spin += dt * Math.min(16, (speed * M) / Math.max(20, h.ball));
      drawBall(ctx, i, h.ball * SIZE, h.spin);
      h.out = 0;
      return;
    }
    if (!h.out) fx.burst(20, { x: p.x + shift[i][0], y: p.y + shift[i][1] - 30, spread: TAU, speed: 240, g: 500, size: 9, life: 0.7, colors: ['#ffffff', '#e6e8fb'] });
    h.out = (h.out ?? 0) + dt + 0.0001;
    h.body.aim('sit', dt || 0.016, { rate: 30 });
    ctx.rotate(angleAt(p.x));
    ctx.scale(SIZE, SIZE);
    ctx.translate(0, 6);
    drawHare(ctx, h.body, { ear: -0.9 + Math.sin(h.out * 3) * 0.1, mood: -1, wide: 0.7, snow: 1 });
    // Gwiazdki nad głową
    ctx.fillStyle = '#ffd257';
    for (let k = 0; k < 3; k++) {
      const a = h.out * 3 + (k * TAU) / 3;
      star(ctx, 6 + Math.cos(a) * 30, -112 + Math.sin(a) * 8, 7);
    }
  }

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; ctx.lineTo(x + Math.cos(a) * (i % 2 ? r * 0.45 : r), y + Math.sin(a) * (i % 2 ? r * 0.45 : r)); }
    ctx.fill();
  }

  function drawScarf(ctx, i, neck, rot, rate, time) {
    ctx.save();
    ctx.translate(...neck);
    ctx.rotate(-rot * 0.6);
    ctx.lineCap = 'round';
    const wag = (t) => Math.sin(time * (6 + rate * 12) - t * 5 + i) * (3 + rate * 5) * t;
    const path = () => { ctx.beginPath(); for (let k = 0; k <= 8; k++) { const t = k / 8; ctx.lineTo(-4 - t * (18 + rate * 34), t * (30 - rate * 34) + wag(t)); } };
    path(); ctx.strokeStyle = INK; ctx.lineWidth = 13; ctx.stroke();
    path(); ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 8.5; ctx.stroke();
    path(); ctx.setLineDash([6, 9]); ctx.strokeStyle = PLAYER_COLORS[i]; ctx.lineCap = 'butt'; ctx.stroke();
    ctx.restore();
  }

  // ---------- dźwięk w tle ----------

  function sounds(s, frame) {
    if (frame.dt === 0) return;
    const p = s.players[frame.slot ?? 0];
    const v = Math.hypot(p.vx, p.vy) / (27 * M);
    hiss -= frame.dt;
    if (hiss <= 0 && v > 0.15 && s.phase === 'jump') {
      hiss = 0.11;
      if (p.m === FLY) audio.noise({ freq: 700 + v * 500 - Math.abs(p.a) * 420, q: 0.7, dur: 0.3, gain: 0.05 + Math.abs(p.a) * 0.05, attack: 0.1 });
      else audio.noise({ freq: 1500 + v * 1700, q: 0.9, dur: 0.24, gain: 0.03 + v * 0.05, attack: 0.08 });
    }
    // Trybuny niosą skoczka coraz głośniej
    murmur -= frame.dt;
    const far = Math.max(...s.players.map((q) => (q.m === FLY ? metres(q.x) : 0)));
    if (murmur <= 0 && far > 55) {
      murmur = 0.22;
      const k = Math.min(1, (far - 55) / 75);
      audio.noise({ freq: 420 + k * 380, q: 1.6, dur: 0.5, gain: 0.02 + k * 0.055, attack: 0.18 });
    }
  }

  // ---------- napisy ----------

  function drawLabels(ui, s, frame) {
    const { dt, time, names } = frame;
    if (s.phase === 'gate') drawNames(ui, s, frame);
    s.players.forEach((p, i) => {
      const h = hares[i];
      const [x, y] = screen(p.x + shift[i][0], p.y + shift[i][1]);
      if (h.note) {
        h.note.age += dt;
        const mine = frame.slot === null ? i < 2 : frame.slot === i;
        if (h.note.age > 1.1) h.note = null;
        else if (mine) bigText(ui, h.note.text, x, y - 178 * eye.z - h.note.age * 24, { size: h.note.size, color: PLAYER_COLORS[i], light: h.note.color, age: h.note.age, life: 1.1, room: 400 });
      }
      if (h.flag && s.phase === 'jump') {
        const [fx0, fy0] = screen(h.flag.x + shift[i][0], ground(h.flag.x) + shift[i][1] - 58);
        pill(ui, fx0 - 14, fy0, `${num(h.flag.m)} m`, PLAYER_COLORS[i], 24, Math.min(1, h.flag.age * 6));
      }
      const mine = frame.slot === null ? i < 2 : frame.slot === i;
      if (mine && s.round <= TEACH) teach(ui, s, p, x, y, time);
    });
    if (s.best && names.length) {
      const [x, y] = screen(...spot(s.best.m, s.players.length));
      if (x > cam.left + 60 && x < cam.right - 60) pill(ui, x, y + 26, `rekord ${num(s.best.m)} m`, '#a8690a', 17, 1);
    }
  }

  function spot(m, n) {
    const [sx, sy] = SKEW[n];
    let lo = 0;
    let hi = END;
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (metres(mid) < m) lo = mid; else hi = mid; }
    return [lo + sx * n, ground(lo) + sy * n + 34];
  }

  /** Klawisz nad głową dokładnie wtedy, gdy trzeba go wcisnąć. Tylko w pierwszych seriach. */
  function teach(ui, s, p, x, y, time) {
    const soon = p.m === RUN && s.phase === 'jump' && !p.p && p.x > -7 * M;
    const h = (ground(p.x) - p.y) / M;
    const down = p.m === FLY && !p.l && p.x > 60 * M && h < 4.6;
    if (!soon && !down) return;
    const hot = soon ? p.x > -2.4 * M : h < 3.4;
    const bob = Math.sin(time * 14) * 2;
    ui.save();
    ui.translate(x + 4, y - 184 * eye.z + bob);
    rounded(ui, -24, -24, 48, 48, 12);
    ui.fillStyle = hot ? '#ffd257' : '#ffffff';
    ui.strokeStyle = INK;
    ui.lineWidth = 5;
    ui.stroke();
    ui.fill();
    ui.beginPath(); ui.moveTo(0, 12); ui.lineTo(0, -11); ui.moveTo(-10, -2); ui.lineTo(0, -12); ui.lineTo(10, -2);
    ui.lineCap = 'round';
    ui.lineJoin = 'round';
    ui.stroke();
    ui.restore();
  }

  function pill(ui, x, y, text, color, size, k) {
    ui.save();
    ui.translate(x, y);
    ui.scale(k, k);
    ui.font = `800 ${size}px Grandstander, sans-serif`;
    ui.textAlign = 'center';
    ui.textBaseline = 'middle';
    const w = ui.measureText(text).width + size;
    rounded(ui, -w / 2, -size * 0.72, w, size * 1.44, size * 0.6);
    ui.fillStyle = color;
    ui.fill();
    ui.lineWidth = 2.5;
    ui.strokeStyle = 'rgba(255,255,255,.85)';
    ui.stroke();
    ui.fillStyle = '#fff';
    ui.fillText(text, 0, size * 0.09);
    ui.restore();
  }

  /** Na belce podpis stoi po lewej stronie każdego toru. */
  function drawNames(ui, s, frame) {
    s.players.forEach((p, i) => {
      if (!frame.names[i]) return;
      const [x, y] = screen(p.x + shift[i][0] + 60, p.y + shift[i][1] - 4);
      const text = frame.slot === i ? 'Ty' : frame.names[i];
      ui.save();
      ui.font = '800 21px Grandstander, sans-serif';
      const w = ui.measureText(text).width;
      ui.restore();
      pill(ui, x + 52 + w / 2 + (s.players.length - 1 - lane(s, i)) * 30, y, text, PLAYER_COLORS[i], 21, Math.min(1, since * 5));
    });
  }

  /** Wiatr na belce, a po serii tabela: odległości i punkty. */
  function drawPanel(c, s, frame) {
    const cx = WORLD.w / 2;
    if (s.phase === 'gate' && s.round > 0) {
      const text = Math.abs(s.wind) < 0.3 ? 'bez wiatru' : `wiatr ${s.wind > 0 ? 'pod narty' : 'w plecy'} ${num(Math.abs(s.wind))} m/s`;
      c.save();
      c.font = '700 24px Grandstander, sans-serif';
      const line = `Seria ${s.round},  ${text}`;
      const w = c.measureText(line).width + 44;
      const y = 128;
      rounded(c, cx - w / 2, y - 22, w, 44, 16);
      c.fillStyle = 'rgba(24,28,66,.74)';
      c.fill();
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(line, cx, y + 2);
      c.restore();
    }
    if (s.phase !== 'show' || champion !== null) return;
    const rank = s.players.map((_, i) => i).sort((a, b) => s.players[b].d - s.players[a].d);
    const [w, row] = [520, rank.length > 2 ? 48 : 58];
    const top = 108;
    c.save();
    c.textBaseline = 'middle';
    rank.forEach((i, at) => {
      const k = Math.max(0, Math.min(1, (since - 0.15 - at * 0.09) / 0.3));
      const ease = 1 - (1 - k) ** 3;
      const p = s.players[i];
      const y = top + at * (row + 9);
      c.globalAlpha = ease;
      c.save();
      c.translate((1 - ease) * -70, 0);
      rounded(c, cx - w / 2, y, w, row, 18);
      c.fillStyle = 'rgba(24,28,66,.82)';
      c.fill();
      rounded(c, cx - w / 2, y, 14, row, [18, 0, 0, 18]);
      c.fillStyle = PLAYER_COLORS[i];
      c.fill();
      c.fillStyle = '#fff';
      c.textAlign = 'left';
      c.font = '700 26px Grandstander, sans-serif';
      c.fillText(frame.slot === i ? 'Ty' : frame.names[i] ?? '', cx - w / 2 + 34, y + row / 2 + 2, 200);
      c.textAlign = 'right';
      c.font = '900 32px Grandstander, sans-serif';
      c.fillStyle = p.d > 0 ? '#fff' : '#ffb3bd';
      c.fillText(p.d > 0 ? `${num(p.d)} m` : 'upadek', cx + w / 2 - 92, y + row / 2 + 2);
      if (s.gain[i] > 0) {
        const pop = Math.max(0, Math.min(1, (since - 0.7) / 0.2));
        c.fillStyle = '#ffd257';
        c.font = `900 ${34 * (0.6 + 0.4 * pop)}px Grandstander, sans-serif`;
        c.globalAlpha = ease * pop;
        c.fillText(`+${s.gain[i]}`, cx + w / 2 - 22, y + row / 2 + 2);
      }
      c.restore();
    });
    c.restore();
    if (record && s.round > 1) {
      record.age += frame.dt;
      bigText(c, 'Rekord skoczni!', cx, top + rank.length * (row + 9) + 40, { size: 46, color: '#e08a12', light: '#ffe9a6', age: record.age - 0.8, room: 600 });
    }
  }

  /** Między seriami obraz łagodnie przygasa, zamiast przelatywać całą skocznię z powrotem. */
  function drawDip(c, s, frame) {
    const out = s.phase === 'show' && s.winner === null ? 1 - s.timer / 16 : 0;
    const back = s.phase === 'gate' && s.round > 1 ? 1 - (READY - s.timer) / 22 : 0;
    const k = Math.max(0, Math.min(1, Math.max(out, back)));
    if (k <= 0) return;
    c.save();
    c.globalAlpha = k;
    c.fillStyle = '#28315f';
    c.fillRect(cam.left - 20, cam.top - 20, cam.right - cam.left + 40, cam.bottom - cam.top + 40);
    c.restore();
  }

  return { resize, event, draw, look };
}
