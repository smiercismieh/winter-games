// Skoki: kamera, skoczek, dźwięk i tablica z notami. Krajobraz maluje scene.js, skoczka jumper.js.
import { Look } from '/core/cinema.js';
import { NearSnow, Particles, Snowfall, bigText, rgb, ribbon, rounded } from '/core/fx.js';
import { beatRecord, recordOf } from '/core/records.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { M } from './hill.js';
import { Jumper, LIGHT, SHADE, drawJumper, ski } from './jumper.js';
import { SHIFT, Scenery, drawSock, paintCard } from './scene.js';
import { BEST, CRASH, DOWN, FIELD, FLY, NOTES, PATIENCE, RUN, SIT, WORLD, jumper, needed, rivals, roundsFor, standing, style, totalOf } from './sim.js';
import { THEMES } from './themes.js';

const TAU = Math.PI * 2;
const INK = '#1f1a38';
const PANEL = 'rgba(16,22,58,.84)';
const GREEN = '#35e27c';
const GLOW = PLAYER_COLORS.map(rgb);
const EYE = [500, 392]; // punkt kadru, w którym kamera trzyma skoczka
const SIZE = 1.24;
/** Napisy przy skoczku. Ich litery powstają na belce, żeby nic nie szarpnęło w locie. */
const SAID = [['Idealnie!', true, 40], ['Dobrze', false, 32], ['Za późno', false, 32], ['Za wcześnie', false, 32]];
const TEACH = 5; // po tylu udanych skokach podpowiedzi klawiszy znikają
const touch = matchMedia('(pointer: coarse)').matches;
const num = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const font = (size, weight = 800) => `${weight} ${size}px Grandstander, sans-serif`;

/** Rywale z kariery. Imiona i kraje są zmyślone. */
const FIELD_NAMES = ['Tauno Hyppönen', 'Jaś Wichura', 'Sepp Schanzer', 'Lojze Letalec', 'Kenji Kaze', 'Odd Vinge', 'Franz Föhn', 'Primož Peron', 'Mika Lumi', 'Staszek Halny', 'Lars Luft', 'Taku Yuki', 'Gregor Gleit', 'Pavel Pták', 'Jędrek Turnia', 'Anže Orel', 'Ville Virta', 'Hans Hang', 'Józek Smrek'];

const memory = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`gorlicjada.skoki.${key}`)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`gorlicjada.skoki.${key}`, JSON.stringify(value)); } catch { /* tryb prywatny: rekord przepada */ } },
};

export function createView({ audio, calm }) {
  const scenery = new Scenery();
  const fx = new Particles(420);
  const look = new Look();
  const near = new NearSnow(5);
  let snow = new Snowfall(0.35);
  const crew = PLAYER_COLORS.map((_, i) => ({ body: new Jumper(i), trail: [], sat: 0, spin: 0, m: SIT, gear: null }));
  const eye = { x: 0, y: 0, z: 1 };
  let cam = null;
  let turn = ''; // który to skok: seria i kolejka
  let since = 0; // czas od początku tego skoku
  let noted = 0; // czas od pokazania not
  let joy = 0;
  let flag = 0;
  let murmur = 0;
  let note = null; // napis nad skoczkiem
  let warmed = 0; // ile napisów ma już gotowe litery
  let painted = 0; // ile obrazków na trybuny jest już gotowych
  let champion = null;
  let victory = 0;
  let learned = memory.get('learned', 0);
  let record = null; // własny rekord na tej skoczni, w metrach
  let beaten = null;
  let before = null; // miejsce w konkursie przed tym skokiem
  let field = null; // rywale z kariery
  const fans = PLAYER_COLORS.map(() => 9); // kto kibicuje: czas od zatrąbienia

  function setup(s) {
    scenery.setup(s.m);
    const theme = THEMES[s.m];
    Object.assign(look, new Look({ horizon: 440, threshold: 1, glint: 1, contrast: 1.06, vignette: 0.32, ...theme.film, sun: [...theme.film.sun], beam: [...(theme.film.beam ?? [0, 0, 0, 1])] }));
    snow = new Snowfall(theme.flakes, '#fbfaff');
    if (cam) snow.resize(cam);
    record = recordOf('skoki', scenery.hill.id);
    field = null;
    painted = 0;
  }

  function resize(next) {
    cam = next;
    painted = warmed = 0;
    scenery.resize(cam);
    snow.resize(cam);
  }

  const screen = (x, y) => [EYE[0] + (x - eye.x) * eye.z, EYE[1] + (y - eye.y) * eye.z];
  const pan = (x) => clamp(((x - eye.x) * eye.z) / 500, -1, 1);

  function event(e) {
    const [x, y] = [(e.x ?? 0) + SHIFT[0], (e.y ?? 0) + SHIFT[1]];
    switch (e.type) {
      case 'go':
        flag = 0.001;
        audio.tone({ freq: 880, to: 880, dur: 0.22, type: 'triangle', gain: 0.14 });
        audio.noise({ freq: 700, dur: 0.35, gain: 0.12, attack: 0.05, type: 'lowpass', delay: 0.08 });
        break;
      case 'push':
        audio.noise({ freq: 420, dur: 0.12, gain: 0.12, type: 'lowpass' });
        break;
      case 'kick': {
        const good = e.q > 0.85;
        note = { said: good ? 0 : e.q > 0.5 ? 1 : e.late < 5 ? 2 : 3, age: 0 };
        fx.burst(6 + e.q * 12, { x, y: y - 4, angle: -2.7, spread: 1.2, speed: 260, g: 420, size: 6, life: 0.7, colors: ['#ffffff', '#eef0ff'] });
        audio.noise({ freq: 480, dur: 0.18, gain: 0.12 + e.q * 0.2, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 150, to: 300, dur: 0.15, type: 'triangle', gain: 0.08 + e.q * 0.14, pan: pan(e.x) });
        if (good) [784, 1175].forEach((f, i) => audio.bell(f, i * 0.07, 0.07, 0.5));
        break;
      }
      case 'pose':
        audio.noise({ freq: 1300, dur: 0.18, gain: 0.07, attack: 0.05, pan: pan(e.x) });
        break;
      case 'tumble':
        audio.tone({ freq: 620, to: 200, dur: 0.7, type: 'triangle', gain: 0.1, pan: pan(e.x) });
        gasp();
        break;
      case 'land': {
        const { k } = scenery.hill;
        joy = clamp(0.3 + (e.m - k * 0.8) / (k * 0.4), 0.15, 1);
        fx.burst(20, { x, y, angle: scenery.hill.angle(e.x) - 0.5, spread: 1.3, speed: 420, g: 620, size: 7, life: 0.8, colors: ['#ffffff', '#f2f3ff', '#dfe2fa'] });
        for (const [d, g] of e.both ? [[0, 0.34]] : [[0, 0.24], [0.07, 0.2]]) { // telemark klapie dwa razy
          audio.noise({ freq: 340, dur: 0.16, gain: g, type: 'lowpass', delay: d, pan: pan(e.x) });
          audio.tone({ freq: 125, to: 62, dur: 0.13, gain: g, delay: d, pan: pan(e.x) });
        }
        cheer(joy);
        break;
      }
      case 'crash': {
        const h = crew[e.k];
        h.gear = [1, -1].map((side) => ({ x, y: y - 14, vx: 420 + side * 90, vy: -260 - side * 70, r: 0.2, vr: side * 7 }));
        look.jolt(0.16);
        fx.burst(34, { x, y, spread: 2.4, angle: scenery.hill.angle(e.x) - 0.7, speed: 480, g: 700, size: 10, life: 0.9, colors: ['#ffffff', '#eef0ff', '#dfe2fa'] });
        audio.noise({ freq: 280, dur: 0.35, gain: 0.38, type: 'lowpass', pan: pan(e.x) });
        audio.tone({ freq: 190, to: 66, dur: 0.3, type: 'triangle', gain: 0.22, pan: pan(e.x) });
        gasp();
        break;
      }
      case 'marks':
        for (let i = 0; i < 5; i++) audio.tone({ freq: 540 + i * 36, dur: 0.06, type: 'triangle', gain: 0.07, delay: 0.55 + i * 0.12 });
        break;
      case 'horn':
        fans[e.k] = 0;
        joy = Math.max(joy, 0.45);
        [[233, 0], [311, 0.06]].forEach(([f, d]) => audio.tone({ freq: f * (1 + e.k * 0.06), to: f * (1.01 + e.k * 0.06), dur: 0.34, type: 'sawtooth', gain: 0.03, delay: d, attack: 0.04 }));
        break;
      case 'win':
        champion = e.k;
        victory = 0;
        break;
      default:
    }
  }

  /** Trybuny: szum oklasków i trąbki, tym głośniej, im dalej. */
  function cheer(k) {
    audio.noise({ freq: 1100, q: 0.5, dur: 1.6, gain: 0.05 + 0.1 * k, attack: 0.12 });
    audio.noise({ freq: 640, q: 1.2, dur: 1.2, gain: 0.04 + 0.08 * k, attack: 0.2 });
    if (k > 0.6) [[233, 0], [311, 0.05], [233, 0.42], [311, 0.47], [233, 0.7], [311, 0.75]].forEach(([f, d]) => audio.tone({ freq: f, to: f * 1.01, dur: 0.3, type: 'sawtooth', gain: 0.02, delay: 0.15 + d, attack: 0.04 }));
  }
  const gasp = () => audio.noise({ freq: 520, q: 1.4, dur: 0.9, gain: 0.09, attack: 0.15 });

  // ---------- kamera ----------

  function aim(s, p) {
    const { hill } = scenery;
    if (p.m === SIT) return { x: p.x + 330, y: p.y + 190, z: 0.92 };
    if (p.m === RUN) { // na rozbiegu próg zawczasu wjeżdża w kadr
      const k = clamp(p.x / hill.gate, 0, 1);
      return { x: p.x + 170 + 160 * k, y: p.y + 60 + 130 * k, z: 0.92 };
    }
    if (p.m === FLY) {
      const h = Math.max(0, hill.ground(p.x) - p.y);
      return { x: p.x + 150, y: p.y + 24 + h * 0.36, z: 0.95 - Math.min(0.2, h / 1100) };
    }
    if (champion !== null) return { x: p.x + 90, y: p.y - 90, z: 1.16 };
    return { x: p.x + 130, y: p.y - 74, z: 1 };
  }

  function moveCamera(s, p, frame) {
    const goal = aim(s, p);
    const id = `${s.id}/${s.round}/${s.at}`;
    if (id !== turn) {
      turn = id;
      since = 0;
      Object.assign(eye, goal);
      Object.assign(crew[jumper(s)], { trail: [], sat: 0, spin: 0, m: SIT, gear: null });
      crew[jumper(s)].body.set('sit');
      note = null;
      warmed = 0;
      flag = 0;
      beaten = null;
      before = s.e && s.jumps[0].length ? standing(s) : null;
      return;
    }
    const k = 1 - Math.exp(-frame.dt * (p.m === SIT || p.m >= DOWN ? 3.4 : 10));
    eye.x += (goal.x - eye.x) * k;
    eye.y += (goal.y - eye.y) * k;
    eye.z += (goal.z - eye.z) * (1 - Math.exp(-frame.dt * 2.2));
  }

  // ---------- klatka ----------

  function draw(ctx, s, frame) {
    const { dt, time, ui } = frame;
    if (scenery.index !== s.m) setup(s);
    const { hill, theme } = scenery;
    const who = jumper(s);
    const p = s.players[who];
    since += dt;
    moveCamera(s, p, frame);
    const showing = s.phase === 'notes' && !!s.last;
    noted = showing ? (noted || (NOTES - s.timer) / 60) + dt : 0;
    if (showing && !frame.hub && noted < 0.2) remember(s, frame);
    if (flag > 0) flag = Math.min(1, flag + dt * 6);
    if (champion !== null && s.winner === null) champion = null;
    if (champion !== null) party(s, dt);
    joy = Math.max(champion !== null ? 0.7 : 0, joy - dt * 0.32);
    const view = {
      ...eye, left: eye.x + (cam.left - EYE[0]) / eye.z, right: eye.x + (cam.right - EYE[0]) / eye.z,
      top: eye.y + (cam.top - EYE[1]) / eye.z, bottom: eye.y + (cam.bottom - EYE[1]) / eye.z,
    };
    // Im niżej zjeżdżamy, tym wyżej stoją góry i słońce nad horyzontem
    const rise = clamp((eye.y - scenery.high) / (scenery.low - scenery.high), 0, 1);
    look.horizon = 440 - rise * 40;
    look.sun[1] = theme.film.sun[1] - rise * 34;
    if (theme.film.beam) look.beam[1] = look.sun[1];
    const [jx, jy] = screen(p.x + SHIFT[0], p.y + SHIFT[1] - 40);
    look.light(jx, jy, 230, [1, 0.98, 0.94], theme.lamps ? 0.26 : 0.1); // skoczka zawsze dobrze widać
    look.light(jx, jy, 120, GLOW[who], 0.1);
    if (theme.film.sun[3]) look.light(look.sun[0], look.sun[1], 1150, ...theme.glow);
    scenery.light(look, view, screen);

    if (!cam.film) fallbackSky(ctx, theme);
    scenery.drawFar(ctx, view);
    const lead = target(s, who);
    ctx.save();
    ctx.translate(EYE[0], EYE[1]);
    ctx.scale(eye.z, eye.z);
    ctx.translate(-eye.x, -eye.y);
    if (p.m === SIT && painted < 18) scenery.warm(ctx, painted++);
    scenery.drawBehind(ctx, view, time, joy);
    scenery.drawHill(ctx, view, {
      lead: lead && lead <= hill.hs * 1.2 && lead >= hill.k * 0.4 ? lead : null, record: own(frame, who) ? record : null,
      flags: frame.hub ? [] : s.jumps.flatMap((list, i) => (i !== who && list.length && !list.at(-1)[2] ? [[list.at(-1)[0], PLAYER_COLORS[i]]] : [])),
    });
    if (view.left < 0) drawSock(ctx, -9 * M, hill.ground(-9 * M) - 6, s.wind, time);
    scenery.drawInrun(ctx, view, { flag, time });
    drawShadow(ctx, p, frame, who);
    drawAthlete(ctx, s, p, who, frame);
    fx.update(dt);
    fx.draw(ctx);
    scenery.drawFront(ctx, view);
    ctx.restore();

    if (!cam.film && theme.lamps) { // bez karty graficznej noc robi zwykłe przyciemnienie
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#a9b2e2';
      ctx.fillRect(cam.left, cam.top, cam.right - cam.left, cam.bottom - cam.top);
      ctx.restore();
    }
    const speed = Math.hypot(p.vx, p.vy);
    if (!calm) scenery.drawNear(ctx, cam, view, p.m === FLY && p.x > 26 * M ? speed : 0);
    snow.draw(ctx, cam, calm ? dt * 0.4 : dt, time, -s.wind * 26 - (p.m === FLY || p.m === RUN ? speed * 0.05 : 0));
    near.draw(ctx, cam, calm ? dt * 0.3 : dt, time, -s.wind * 40);
    sounds(p, speed / M, frame);
    if (frame.hub) return;
    drawOver(ui, s, p, who, frame);
    frame.still((c) => { if (showing) drawBoard(c, s, who, frame); else drawPanel(c, s, who, frame); drawFans(c, frame); drawDip(c); });
  }

  /** Własny skok, czyli taki, przy którym liczy się własny rekord. Przy wspólnej klawiaturze nie wiadomo, kto skacze, więc rekordów nie ma. */
  const own = (frame, who) => !frame.hub && frame.slot === who;

  /** Po skoku: nowy rekord i nauka. */
  function remember(s, frame) {
    const { k, d, f } = s.last;
    if (beaten !== null) return;
    beaten = false;
    if (f || !mine(frame, k)) return;
    if (learned < TEACH) memory.set('learned', ++learned);
    if (!own(frame, k) || !beatRecord('skoki', scenery.hill.id, d)) return;
    beaten = record !== null; // przy pierwszym skoku na skoczni nie ma czego bić
    record = d;
  }

  /** Ile trzeba skoczyć, żeby prowadzić. W karierze liczy się najlepszy rywal po tej samej liczbie serii. */
  function target(s, who) {
    if (s.phase === 'notes') return null;
    let best = 0;
    if (s.e) best = Math.max(...rows(s).map((r) => totalOf(r, s.round)));
    else best = Math.max(0, ...s.sum.filter((_, i) => i !== who && s.jumps[i].length === s.round));
    return best > 0 ? needed(s, best - s.sum[who]) : null;
  }
  const rows = (s) => (field ??= rivals(s));

  function party(s, dt) {
    const from = victory;
    victory += dt;
    if (s.e && s.score[0] < FIELD - 3) return; // w karierze konfetti jest za podium
    const p = s.players[jumper(s)];
    for (let k = 0; k < 3; k++) {
      const at = 0.2 + k * 0.7;
      if (from > at || victory <= at) continue;
      for (const side of [-1, 1]) fx.burst(calm ? 8 : 30, { x: p.x + SHIFT[0] + 90 + side * 340, y: p.y - 20, angle: -Math.PI / 2 - side * 0.35, spread: 0.7, speed: 860, g: 620, drag: 1, size: 13, life: 2.8, shape: 'paper', colors: [PLAYER_COLORS[champion], LIGHT[champion], '#ffd257', '#ffffff'] });
      audio.noise({ freq: 900, dur: 0.3, gain: 0.08, type: 'lowpass' });
    }
    if (from < 0.4 && victory >= 0.4) {
      [[392, 0], [523, 1], [659, 2], [784, 3], [659, 4.5], [784, 5.5], [1046, 7]].forEach(([f, b]) => {
        audio.tone({ freq: f, dur: 0.24, type: 'sawtooth', gain: 0.045, delay: b * 0.16, attack: 0.02 });
        audio.bell(f, b * 0.16, 0.1, 0.7);
      });
    }
  }

  function fallbackSky(ctx, theme) {
    const g = ctx.createLinearGradient(0, cam.top, 0, 450);
    theme.dome.forEach((color, i) => g.addColorStop(i / 3, color));
    ctx.fillStyle = g;
    ctx.fillRect(cam.left, cam.top, cam.right - cam.left, cam.bottom - cam.top);
    if (!theme.film.sun[3]) return;
    ctx.fillStyle = '#fff4d8';
    ctx.beginPath(); ctx.arc(look.sun[0], look.sun[1], look.sun[2], 0, TAU); ctx.fill();
  }

  // ---------- skoczek ----------

  /** Za ile sekund narty dotkną śniegu. */
  function landsIn(p) {
    const tilt = scenery.hill.angle(p.x);
    const closing = p.vy * Math.cos(tilt) - p.vx * Math.sin(tilt);
    return ((scenery.hill.ground(p.x) - p.y) * Math.cos(tilt)) / Math.max(M * 0.5, closing);
  }

  /** Cień mówi, jak wysoko się leci. Początkującym pierścień podpowiada chwilę lądowania. */
  function drawShadow(ctx, p, frame, who) {
    if (p.x < -1 || p.m < FLY) return;
    const { hill } = scenery;
    const floor = hill.ground(p.x);
    const h = Math.max(0, floor - p.y);
    const fade = Math.max(0.25, 1 - h / 380);
    ctx.save();
    ctx.translate(p.x + SHIFT[0], floor + SHIFT[1]);
    ctx.rotate(hill.angle(p.x));
    ctx.fillStyle = `rgba(30,34,92,${0.5 * fade})`;
    ctx.beginPath(); ctx.ellipse(6, 1, 80 + h * 0.05, 9 + h * 0.014, 0, 0, TAU); ctx.fill();
    if (mine(frame, who) && learned < TEACH && p.m === FLY && p.e > 40 && !p.l && landsIn(p) < 1) {
      const wait = landsIn(p);
      const r = 84 + Math.max(0, wait - 0.35) * 190;
      ctx.strokeStyle = SHADE[who];
      ctx.globalAlpha = Math.min(1, (1 - wait) * 4) * 0.85;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(6, 1, r, r * 0.17, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  const mine = (frame, who) => !frame.hub && (frame.slot === null ? who < 2 : frame.slot === who);

  function drawAthlete(ctx, s, p, i, frame) {
    const { dt, time } = frame;
    const h = crew[i];
    const { body } = h;
    const { hill } = scenery;
    const speed = Math.hypot(p.vx, p.vy) / M;
    if (h.m !== p.m) { h.m = p.m; h.sat = 0; }
    h.sat += dt;
    let rot = hill.angle(p.x);
    let lift = 0;
    if (p.m === SIT) body.aim(since > 0.9 ? 'ready' : 'sit', dt, { rate: 5 });
    else if (p.m === RUN) body.aim(p.p ? 'spring' : 'tuck', dt, { rate: p.p ? 24 : 7 });
    else if (p.m === FLY) {
      const path = Math.atan2(p.vy, p.vx);
      if (p.a > 1) { body.aim('roll', dt, { rate: 9 }); rot = (p.a - 1) * 1.6 + path * 0.5; } else if (p.l) {
        body.aim(p.k === 2 ? 'both' : 'telemark', dt, { rate: 13 });
        rot = path * 0.62 + (hill.angle(p.x) - path * 0.62) * Math.min(1, p.l / 24);
      } else {
        const shake = calm ? 0 : clamp((p.a - BEST - 0.03) / 0.2, 0, 1);
        body.aim(p.e < 6 ? 'spring' : 'fly', dt, { rate: p.e < 6 ? 22 : 13, lean: p.a, shake, time });
        rot = path * 0.42 - 0.12 + p.a * 0.16 + Math.sin(time * 27) * 0.02 * shake;
      }
    } else if (p.m === DOWN) {
      const done = s.phase === 'notes';
      const good = done && (s.winner === null ? s.last?.d >= hill.k : champion === i);
      body.aim(h.sat < 0.75 ? (p.k === 2 ? 'both' : 'telemark') : speed > 5 ? 'brake' : good ? 'cheer' : 'stand', dt, { rate: 7 });
      if (good && speed < 5 && !calm) lift = Math.abs(Math.sin(time * 6)) * 9;
    }

    const [x, y] = [p.x + SHIFT[0], p.y + SHIFT[1]];
    // Smuga za nartami jest równa tylko wtedy, gdy skoczek dobrze leży
    if (p.m === FLY && p.a <= 1) h.trail.push({ x: x - 46, y: y - 14 });
    if (h.trail.length > 24 || (p.m !== FLY && h.trail.length)) h.trail.shift();
    const clean = p.m === FLY ? clamp(1 - Math.abs(p.a - BEST) / 0.5, 0, 1) : 0.2;
    ribbon(ctx, h.trail, 8, [[LIGHT[i], 1, 0.06 + clean * 0.2], ['#ffffff', 0.4, 0.06 + clean * 0.34]]);

    if (h.gear) drawGear(ctx, h, i, dt);
    ctx.save();
    ctx.translate(x, y - lift);
    if (p.m === CRASH) {
      const moving = speed > 1.5;
      if (moving) h.spin += dt * Math.min(11, speed * 0.7);
      body.aim(moving ? 'roll' : 'sit', dt, { rate: 9 });
      ctx.rotate(rot);
      ctx.scale(SIZE, SIZE);
      if (moving) { ctx.translate(0, -30); ctx.rotate(h.spin); ctx.translate(-6, 30); } else ctx.translate(0, 19);
      drawJumper(ctx, body, { skis: false, snow: 1 });
    } else {
      if (p.m === FLY && p.a > 1) { ctx.translate(0, -34); ctx.rotate(rot); ctx.translate(0, 34); } else ctx.rotate(rot);
      ctx.scale(SIZE, SIZE);
      drawJumper(ctx, body);
    }
    ctx.restore();
    if (dt > 0 && (p.m === RUN || p.m >= DOWN) && speed > 4 && Math.random() < 0.8) {
      const n = p.m === RUN ? 1 : 2;
      for (let k = 0; k < n; k++) fx.add({ x: x - 50 - Math.random() * 34, y: y - 2, vx: p.vx * 0.35, vy: p.vy * 0.35 - 40 - Math.random() * 90, g: 260, size: 3 + Math.random() * (p.m === RUN ? 3 : 6), life: 0.5, color: '#ffffff' });
    }
  }

  /** Narty po upadku jadą w dół same. */
  function drawGear(ctx, h, i, dt) {
    const { hill } = scenery;
    h.gear.forEach((g, side) => {
      g.vy += 900 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.r += g.vr * dt;
      const floor = hill.ground(g.x - SHIFT[0]) + SHIFT[1] + (side ? -26 : 18);
      if (g.y > floor) {
        const a = hill.angle(g.x - SHIFT[0]);
        g.y = floor;
        g.vy = Math.abs(g.vy) > 160 ? -Math.abs(g.vy) * 0.3 : Math.tan(a) * g.vx;
        g.vr *= 0.7;
        g.r += (a + (side ? 0.16 : -0.1) - g.r) * Math.min(1, dt * 9);
        g.vx *= Math.exp(-dt * 0.9);
      }
      ctx.save();
      ctx.translate(g.x, g.y);
      ski(ctx, side ? SHADE[i] : PLAYER_COLORS[i], LIGHT[i], g.r, 0, 0);
      ctx.restore();
    });
  }

  // ---------- dźwięk w tle ----------

  function sounds(p, speed, frame) {
    if (frame.dt === 0) return;
    const v = speed / 28;
    if (p.m === FLY) {
      const danger = clamp((p.a - BEST) / 0.28, 0, 1);
      audio.hum('air', { noise: true, cut: 480 + v * 420 + danger * 900, gain: 0.05 + v * 0.05 + danger * 0.06 });
    } else if (p.m === RUN || (p.m === DOWN && speed > 1)) audio.hum('ice', { noise: true, cut: 1300 + v * 1500, gain: 0.02 + v * 0.075 });
    // Trybuny niosą skoczka coraz głośniej
    murmur -= frame.dt;
    const far = p.m === FLY ? scenery.hill.metres(p.x) / scenery.hill.k : 0;
    if (murmur > 0 || far < 0.5) return;
    murmur = 0.22;
    const k = Math.min(1, (far - 0.5) / 0.6);
    audio.noise({ freq: 420 + k * 380, q: 1.6, dur: 0.5, gain: 0.02 + k * 0.05, attack: 0.18 });
  }

  // ---------- napisy ----------

  function pill(c, x, y, text, color, size, k = 1, front = '#fff') {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.font = font(size);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(text).width + size * 1.1;
    rounded(c, -w / 2, -size * 0.74, w, size * 1.48, size * 0.6);
    c.fillStyle = color;
    c.fill();
    c.fillStyle = front;
    c.fillText(text, 0, size * 0.09);
    c.restore();
    return w;
  }

  /** Klawisz ze strzałką i podpisem. */
  function keycap(c, x, y, dir, text, hot) {
    c.save();
    c.translate(x, y);
    rounded(c, -21, -21, 42, 42, 11);
    c.fillStyle = hot ? '#ffd257' : '#ffffff';
    c.strokeStyle = INK;
    c.lineWidth = 4.5;
    c.stroke();
    c.fill();
    c.save();
    c.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]);
    c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -9); c.moveTo(-8, -2); c.lineTo(0, -10); c.lineTo(8, -2);
    c.lineCap = c.lineJoin = 'round';
    c.stroke();
    c.restore();
    c.font = font(22);
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 6;
    c.strokeStyle = 'rgba(16,20,52,.85)';
    c.fillStyle = '#fff';
    c.strokeText(text, 32, 2);
    c.fillText(text, 32, 2);
    c.restore();
  }

  const noteStyle = (good, size, who) => ({ size, color: good ? '#e8a11f' : PLAYER_COLORS[who], light: good ? '#fff3b8' : '#ffffff', room: 420 });

  /** To, co wisi przy skoczku: ocena wybicia i podpowiedzi klawiszy. */
  function drawOver(ui, s, p, who, frame) {
    const [x, y] = screen(p.x + SHIFT[0], p.y + SHIFT[1]);
    if (p.m === SIT && warmed < SAID.length) { const [text, good, size] = SAID[warmed++]; bigText(ui, text, 0, 0, { ...noteStyle(good, size, who), warm: true }); }
    if (note) {
      note.age += frame.dt;
      if (note.age > 1.2) note = null;
      else { const [text, good, size] = SAID[note.said]; bigText(ui, text, x, y - 150 * eye.z - note.age * 22, { ...noteStyle(good, size, who), age: note.age, life: 1.2 }); }
    }
    if (!mine(frame, who) || learned >= TEACH || s.winner !== null) return;
    const wait = landsIn(p);
    const top = y - 118 * eye.z;
    if (p.m === RUN && !p.p && p.x > -9 * M) keycap(ui, x - 20, top, 'up', 'wybicie', p.x > -1.9 * M);
    else if (p.m === FLY && !p.l && p.a <= 1) {
      if (p.e > 40 && wait < 0.9) { keycap(ui, x - 20, top - 50, 'up', 'telemark', wait < 0.45); keycap(ui, x - 20, top, 'down', 'dwie nogi, pewniej', wait < 0.45); } else if (p.e > 12 && p.a < BEST - 0.24) keycap(ui, x - 20, top, 'right', 'połóż się na nartach', p.a < 0.1);
      else if (p.a > BEST + 0.08) keycap(ui, x - 20, top, 'left', 'za mocno!', true);
    }
  }

  /** Prawy górny róg, bo tam jest tylko niebo: kto skacze, ile trzeba skoczyć i jaki jest wiatr. */
  function drawPanel(c, s, who, frame) {
    const p = s.players[who];
    const near = mine(frame, who);
    const waiting = s.phase === 'bar';
    const shared = frame.slot === null;
    const w = 336;
    const [x, y] = [WORLD.w - 34 - w, s.e ? 34 : 104];
    const lead = target(s, who);
    c.save();
    c.textBaseline = 'middle';
    const lines = [];
    if (lead) lines.push([lead > scenery.hill.hs * 1.15 ? 'na prowadzenie za daleko' : `${num(lead)} m daje prowadzenie`, GREEN]);
    if (record && waiting && own(frame, who)) lines.push([`twój rekord ${num(record)} m`, '#ffc53a']);
    rounded(c, x, y, w, 118 + (waiting ? lines.length : lead ? 1 : 0) * 30, 20);
    c.fillStyle = PANEL;
    c.fill();
    c.fillStyle = PLAYER_COLORS[who];
    rounded(c, x, y, 12, 118 + (waiting ? lines.length : lead ? 1 : 0) * 30, [20, 0, 0, 20]);
    c.fill();
    c.fillStyle = '#fff';
    c.textAlign = 'left';
    c.font = font(26, 900);
    c.fillText(near && !shared ? 'Twój skok' : `Skacze ${frame.names[who] ?? ''}`, x + 30, y + 31, w - 130);
    c.textAlign = 'right';
    c.font = font(19, 700);
    c.fillStyle = '#b9c4ee';
    c.fillText(`seria ${s.round} z ${roundsFor(s.score.length)}`, x + w - 20, y + 32);
    drawWind(c, x + 30, y + 80, w - 50, s.wind);
    c.textAlign = 'left';
    c.font = font(20);
    (waiting ? lines : lines.slice(0, lead ? 1 : 0)).forEach(([text, color], i) => { c.fillStyle = color; c.fillText(text, x + 30, y + 126 + i * 30, w - 50); });
    c.restore();

    if (!waiting) return;
    const left = s.timer / PATIENCE;
    const cx = WORLD.w / 2 + 40;
    if (since < 1.7 && (s.score.length > 1 || s.round === 1)) {
      const text = near && !shared ? 'Twoja kolej!' : `Teraz ${frame.names[who] ?? ''}`;
      if (s.score.length > 1) bigText(c, text, cx, 250, { size: 62, color: PLAYER_COLORS[who], light: LIGHT[who], age: since - 0.15, life: 1.55, room: 800 });
    }
    if (!near) return;
    const good = s.wind >= 0.4;
    const text = touch ? 'Dotknij strzałki w górę, żeby ruszyć' : 'Ruszasz strzałką w górę albo W';
    const [bx, by] = [cx - 210, WORLD.h - 146]; // niżej leżą podpowiedzi klawiszy
    c.save();
    rounded(c, bx, by, 420, 70, 20);
    c.fillStyle = PANEL;
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    c.font = font(21);
    c.fillText(learned < TEACH && !good && left > 0.35 ? 'Poczekaj, aż wiatr zawieje pod narty' : text, bx + 210, by + 27, 390);
    rounded(c, bx + 24, by + 48, 372, 8, 4);
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.fill();
    rounded(c, bx + 24, by + 48, Math.max(8, 372 * left), 8, 4);
    c.fillStyle = left < 0.25 ? '#ff6b7f' : good ? GREEN : '#ffd257';
    c.fill();
    c.restore();
  }

  /** Wiatr: zielona strzałka w lewo niesie, czerwona w prawo przyciska do ziemi. */
  function drawWind(c, x, y, w, wind) {
    const good = wind > 0.2;
    const bad = wind < -0.2;
    const color = good ? GREEN : bad ? '#ff6b7f' : '#ffffff';
    c.save();
    c.translate(x + 38, y);
    c.strokeStyle = c.fillStyle = color;
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 7;
    const len = 12 + Math.min(1, Math.abs(wind) / 2.2) * 24;
    if (good || bad) {
      c.scale(good ? 1 : -1, 1);
      c.beginPath(); c.moveTo(len, 0); c.lineTo(-len + 4, 0); c.moveTo(-len + 14, -11); c.lineTo(-len + 2, 0); c.lineTo(-len + 14, 11); c.stroke();
    } else { c.beginPath(); c.arc(0, 0, 6, 0, TAU); c.fill(); }
    c.restore();
    c.textAlign = 'left';
    c.fillStyle = color;
    c.font = font(27, 900);
    c.fillText(`${num(Math.abs(wind))}`, x + 88, y + 2);
    const shift = c.measureText(num(Math.abs(wind))).width;
    c.fillStyle = '#dfe5ff';
    c.font = font(20, 700);
    c.fillText(`m/s ${good ? 'pod narty' : bad ? 'w plecy' : 'cisza'}`, x + 96 + shift, y + 2, w - 100 - shift);
  }

  /** Tablica po skoku: odległość, pięć not (skrajne skreślone), suma i kolejność. */
  function drawBoard(c, s, who, frame) {
    const { d, n, j, f, w: wind } = s.last;
    const cx = WORLD.w / 2;
    const top = s.e ? 34 : 98;
    const wide = 640;
    const x = cx - wide / 2;
    const k = ease(noted / 0.35);
    c.save();
    c.globalAlpha = k;
    c.translate(0, (1 - k) * -30);
    c.textBaseline = 'middle';
    rounded(c, x, top, wide, 138, 24);
    c.fillStyle = PANEL;
    c.fill();
    rounded(c, x, top, 14, 138, [24, 0, 0, 24]);
    c.fillStyle = PLAYER_COLORS[who];
    c.fill();
    c.textAlign = 'left';
    c.fillStyle = f ? '#ffb3bd' : '#fff';
    c.font = font(62, 900);
    c.fillText(`${num(d)} m`, x + 38, top + 50, 260);
    c.font = font(20, 700);
    c.fillStyle = '#b9c4ee';
    c.fillText(f ? 'upadek' : `wiatr ${wind > 0 ? '+' : wind < 0 ? '−' : ''}${num(Math.abs(wind))} m/s`, x + 40, top + 106);
    // Noty wyskakują po kolei
    const sorted = j.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const off = [sorted[0][1], sorted[4][1]];
    j.forEach((v, i) => {
      const a = ease((noted - 0.5 - i * 0.12) / 0.2);
      if (a <= 0) return;
      const out = off.includes(i) && noted > 1.3;
      c.save();
      c.translate(x + 306 + i * 63, top + 45);
      c.scale(0.6 + 0.4 * a, 0.6 + 0.4 * a);
      c.globalAlpha = k * a * (out ? 0.42 : 1);
      rounded(c, -28, -25, 56, 50, 10);
      c.fillStyle = '#fffaf0';
      c.fill();
      c.fillStyle = '#26305f';
      c.font = font(24, 900);
      c.textAlign = 'center';
      c.fillText(num(v), 0, 2);
      if (out) { c.strokeStyle = '#dc3550'; c.lineWidth = 4; c.beginPath(); c.moveTo(-22, 16); c.lineTo(22, -16); c.stroke(); }
      c.restore();
    });
    const sum = ease((noted - 1.35) / 0.3);
    if (sum > 0) {
      c.globalAlpha = k * sum;
      c.textAlign = 'right';
      c.fillStyle = '#ffd257';
      c.font = font(34, 900);
      c.fillText(num(n), x + wide - 28, top + 106);
      const shift = c.measureText(num(n)).width;
      c.font = font(20, 700);
      c.fillStyle = '#b9c4ee';
      const way = n - style(j); // za krótki skok odbiera punkty
      c.fillText(`${num(style(j))} za styl ${way < 0 ? '−' : '+'} ${num(Math.abs(way))} za odległość =`, x + wide - 42 - shift, top + 107, 340);
    }
    c.restore();
    if (beaten && noted > 1.4) bigText(c, 'Twój rekord!', cx, top + 176, { size: 44, color: '#e08a12', light: '#ffe9a6', age: noted - 1.4, room: 600 });
    drawTable(c, s, who, frame, top + (beaten ? 214 : 156));
  }

  /** Kolejność konkursu. W karierze widać pierwszego i sąsiadów w tabeli. */
  function drawTable(c, s, who, frame, top) {
    const show = ease((noted - 1.6) / 0.35);
    if (show <= 0) return;
    const people = s.sum.map((total, i) => ({ total, name: frame.slot === i ? 'Ty' : frame.names[i] ?? '', color: PLAYER_COLORS[i], own: s.e || i === who, jumped: s.jumps[i].length }));
    const list = (s.e ? [...people, ...rows(s).map((r) => ({ total: totalOf(r, s.jumps[0].length), name: FIELD_NAMES[(r.i * 7 + (s.id & 1023)) % FIELD_NAMES.length] }))] : people.filter((p) => p.jumped)).sort((a, b) => b.total - a.total);
    if (list.length < 2) return;
    const at = list.findIndex((r) => r.own);
    const pick = s.e ? [...new Set([0, 1, 2, at - 1, at, at + 1])].filter((i) => i >= 0 && i < list.length).sort((a, b) => a - b).slice(at < 3 ? 0 : -5) : list.map((_, i) => i);
    if (s.e && !pick.includes(0)) pick.unshift(0);
    const [wide, row] = [440, 36];
    const x = WORLD.w / 2 - wide / 2;
    c.save();
    c.globalAlpha = show;
    c.textBaseline = 'middle';
    rounded(c, x, top, wide, pick.length * row + 16, 18);
    c.fillStyle = PANEL;
    c.fill();
    pick.forEach((i, line) => {
      const r = list[i];
      const y = top + 8 + row * (line + 0.5);
      if (r.own) { rounded(c, x + 8, y - row / 2 + 1, wide - 16, row - 2, 11); c.fillStyle = PLAYER_COLORS[who]; c.globalAlpha = show * 0.62; c.fill(); c.globalAlpha = show; }
      c.fillStyle = '#fff';
      c.font = font(20, r.own ? 900 : 700);
      c.textAlign = 'right';
      c.fillText(`${i + 1}.`, x + 52, y + 1);
      c.textAlign = 'left';
      if (r.color && !r.own) { c.fillStyle = r.color; c.beginPath(); c.arc(x + 72, y - 1, 7, 0, TAU); c.fill(); c.fillStyle = '#fff'; }
      c.fillText(r.name, x + (r.color && !r.own ? 88 : 66), y + 1, 230);
      c.textAlign = 'right';
      c.fillText(num(r.total), x + wide - 24, y + 1);
    });
    if (s.e && before !== null && before !== at) {
      const up = before - at;
      pill(c, x + wide + 66, top + 8 + row * (pick.indexOf(at) + 0.5), `${up > 0 ? 'awans' : 'spadek'} o ${Math.abs(up)}`, up > 0 ? '#167a45' : '#a8324a', 18);
    }
    c.restore();
  }

  /** Kto właśnie trąbi z trybun. */
  function drawFans(c, frame) {
    fans.forEach((age, i) => {
      if (age > 1.2) return;
      fans[i] = age + frame.dt;
      if (!frame.names[i]) return;
      c.save();
      c.globalAlpha = Math.min(1, (1.2 - age) * 4);
      pill(c, WORLD.w - 150, WORLD.h - 60 - i * 40 + Math.sin(age * 22) * 2, `${frame.names[i]} kibicuje`, SHADE[i], 20, Math.min(1, 0.6 + age * 5));
      c.restore();
    });
  }

  /** Między skokami obraz wychodzi z ciemności, zamiast przelatywać całą skocznię z powrotem. */
  function drawDip(c) {
    const k = clamp(1 - since / 0.4, 0, 1);
    if (k <= 0) return;
    c.save();
    c.globalAlpha = k;
    c.fillStyle = '#141b45';
    c.fillRect(cam.left - 20, cam.top - 20, cam.right - cam.left + 40, cam.bottom - cam.top + 40);
    c.restore();
  }

  return { resize, event, draw, look };
}

/** Karta skoczni w wyborze i w karierze. */
export function drawStage(canvas, index, { hidden = false } = {}) {
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  g.clearRect(0, 0, w, h);
  g.save();
  g.beginPath(); g.roundRect(0, 0, w, h, h * 0.09); g.clip();
  if (index === null) {
    g.fillStyle = '#4b568c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd257'; g.font = `900 ${h * 0.7}px Grandstander, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h * 0.56);
  } else paintCard(g, w, h, index);
  if (hidden) { g.fillStyle = 'rgba(36,46,88,.88)'; g.fillRect(0, 0, w, h); }
  g.restore();
  if (hidden) padlock(g, w / 2, h / 2, h * 0.17);
}

function padlock(g, x, y, r) {
  g.save(); g.translate(x, y); g.strokeStyle = '#c4cff2'; g.lineWidth = r * 0.34; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-r * 0.56, 0); g.lineTo(-r * 0.56, -r * 0.5); g.arc(0, -r * 0.5, r * 0.56, Math.PI, 0); g.lineTo(r * 0.56, 0); g.stroke();
  g.fillStyle = '#c4cff2'; g.beginPath(); g.roundRect(-r, -r * 0.1, r * 2, r * 1.5, r * 0.3); g.fill(); g.fillStyle = '#2b355f'; g.beginPath(); g.arc(0, r * 0.5, r * 0.24, 0, TAU); g.fill(); g.restore();
}
