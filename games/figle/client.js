// Elfie figle: ruch elfów, demaskowanie, dźwięk i napisy. Warsztat maluje scene.js, elfa elf.js.
import { Look } from '/core/cinema.js';
import { Particles, Spring, bigText, glowSprite, rgb, rounded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { GREEN, INK, drawElf } from './elf.js';
import { BULBS, LAMPS, PANE, drawClock, drawDoors, drawTrain, paintBars, paintWorkshop } from './scene.js';
import { CROWD, DOOR, FLOOR, HUSH, LAST, LEAVE, REACH, READY, SHOW, WORLD, within } from './sim.js';

const TAU = Math.PI * 2;
const GLOW = PLAYER_COLORS.map(rgb);
const LIGHT = ['#ffb3c0', '#9af0e4', '#ffe09a', '#d2c2ff'];
const SIZE = 0.94;
const STRIDE = 0.115; // obrót fazy kroku na jednostkę drogi
const SHIFT = HUSH + LEAVE * CROWD + LAST;
const TEACH = 2; // przez tyle rund gra podpowiada, o co chodzi

export function createView({ audio, calm }) {
  const look = new Look({
    ambient: [0.62, 0.56, 0.7], peak: 0.5, bloom: 0.5, threshold: 1, shadows: [0.012, 0, 0.035], highlights: [0.03, 0.014, -0.01], saturation: 1.1, contrast: 1.05, vignette: 0.36,
  });
  const fx = new Particles(420);
  const back = document.createElement('canvas');
  const bulbs = {};
  let elves = [];
  let cam = null;
  let round = 0;
  let phase = '';
  let since = 0;
  let caught = {}; // numer elfa w tracked -> { cap, age, by }
  let notes = [];
  let verdict = null;
  let champion = null;
  let victory = 0;
  let door = 0;
  let train = -300;
  let work = 2;
  let second = 0;
  let dim = 0;

  const pan = (x) => (x - WORLD.w / 2) / 620;
  const fresh = () => ({ x: null, y: 0, stride: Math.random() * TAU, go: 0, back: false, turn: 0, sway: new Spring(90, 7), squash: new Spring(260, 13), pull: new Spring(210, 13), blink: Math.random() * 4, laugh: 0, hop: Math.random() });

  function resize(next) {
    cam = next;
    back.width = cam.w;
    back.height = cam.h;
    const g = back.getContext('2d');
    g.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    paintWorkshop(g, cam);
  }

  // ---------- zdarzenia ----------

  function giggle(x, high = 1, gain = 0.06, delay = 0) {
    for (let i = 0; i < 5; i++) audio.tone({ freq: (820 + (i % 2) * 130 - i * 28) * high, to: (690 - i * 22) * high, dur: 0.075, type: 'triangle', gain, delay: delay + i * 0.095, pan: pan(x) });
  }

  function event(e) {
    switch (e.type) {
      case 'go':
        [784, 1046].forEach((f, i) => audio.bell(f, i * 0.12, 0.13, 0.7));
        break;
      case 'prank': {
        const n = lastPlayers;
        const at = e.v >= 0 ? e.v : n + e.c;
        const cap = e.v >= 0 ? PLAYER_COLORS[e.v] : GREEN;
        caught[at] = { cap, age: 0, pull: 1 };
        if (e.v < 0) caught[e.k] = { cap: PLAYER_COLORS[e.k], age: 0, pull: 0, wrong: true };
        else caught[e.k] ??= { cap: PLAYER_COLORS[e.k], age: 0, pull: 0 };
        if (elves[at]) elves[at].squash.v -= 9;
        notes.push({ x: e.x, y: e.y - 128, text: e.v >= 0 ? 'Mam Cię!' : 'Pudło!', k: e.k, age: 0 });
        fx.burst(16, { x: e.x, y: e.y - 74, spread: TAU, speed: 230, drag: 2.4, size: 7, life: 0.7, colors: e.v >= 0 ? ['#ffffff', '#ffd257', LIGHT[e.v]] : ['#ffffff', '#d8dcec'] });
        audio.noise({ freq: 1500, dur: 0.12, gain: 0.16, attack: 0.02, pan: pan(e.x) });
        audio.tone({ freq: 240, to: 620, dur: 0.16, type: 'triangle', gain: 0.22, pan: pan(e.x) });
        if (e.v >= 0) { [659, 880, 1175].forEach((f, i) => audio.bell(f, 0.12 + i * 0.08, 0.11, 0.6)); giggle(e.x, 1.1, 0.07, 0.4); } else {
          [330, 311, 294, 220].forEach((f, i) => audio.tone({ freq: f, to: f * 0.94, dur: i === 3 ? 0.4 : 0.16, type: 'triangle', gain: 0.13, delay: 0.16 + i * 0.17 }));
          giggle(e.x, 1, 0.06, 0.9);
        }
        break;
      }
      case 'leave':
        audio.bell(988, 0, 0.05, 0.5);
        audio.noise({ freq: 260, q: 5, dur: 0.35, gain: 0.05, attack: 0.1, delay: 0.5 });
        break;
      case 'point':
        verdict = { k: e.k, age: 0 };
        break;
      case 'draw':
        verdict = { k: -1, late: e.k === 1, age: 0 };
        if (e.k === 1) for (let i = 0; i < 6; i++) audio.bell(1318, i * 0.11, 0.1, 0.25);
        break;
      case 'win':
        champion = e.k;
        victory = 0;
        [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => audio.bell(f, 0.5 + i * 0.14, 0.13, 0.9));
        break;
      default:
    }
  }
  let lastPlayers = 2;

  // ---------- klatka ----------

  function draw(ctx, s, frame) {
    const { dt, time, ui } = frame;
    const n = s.players.length;
    lastPlayers = n;
    const all = [...s.players, ...s.crowd];
    if (s.round !== round) {
      round = s.round;
      elves = all.map(() => fresh());
      caught = {};
      notes = [];
      if (champion === null) verdict = null;
    }
    if (phase !== s.phase) { phase = s.phase; since = 0; }
    since += dt;
    for (const c of Object.values(caught)) c.age += dt;
    const show = s.phase === 'show';
    // Po rozstrzygnięciu warsztat przygasa, a światło zostaje na graczach
    dim += ((show ? 1 : 0) - dim) * (1 - Math.exp(-dt * 5));
    look.ambient = [0.62 - dim * 0.26, 0.56 - dim * 0.25, 0.7 - dim * 0.22];
    if (show) s.players.forEach((p, i) => look.light(p.x, p.y - 40, 170, [1.1 + GLOW[i][0] * 0.4, 1 + GLOW[i][1] * 0.3, 0.86 + GLOW[i][2] * 0.4], dim * 0.72));
    for (const [x, y] of LAMPS) look.light(x, y, 430, [1.3, 0.98, 0.62], 0.5 * (1 - dim * 0.6), 1.5);
    look.light(PANE.x + PANE.w / 2, PANE.y + 70, 230, [0.5, 0.75, 1.3], 0.36);
    look.light(680, 60, 900, [1.1, 0.8, 0.5], 0.2 * (1 - dim * 0.5), 2.4);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.restore();
    backdrop(ctx, s, frame);

    all.forEach((e, i) => animate(e, i, i < n, dt));
    marks(ctx, s, all, frame);
    // Po rundzie zdemaskowani stoją przed tłumem, żeby nikt ich nie zasłonił
    const depth = (i) => all[i].y + (show && i < n ? 1000 : 0);
    const order = all.map((e, i) => i).filter((i) => all[i].o !== 2 || i < n).sort((a, b) => depth(a) - depth(b));
    for (const i of order) elf(ctx, s, all[i], i, frame);
    fx.update(dt);
    fx.draw(ctx);
    drawTrain(ctx, train, time);
    look.light(train + 40, 770, 120, [1.3, 1, 0.5], 0.3);
    if (champion !== null) party(s, dt);
    sounds(s, frame);
    if (frame.hub) { s.players.forEach((p, i) => arrow(ui, p.x, p.y - 122, PLAYER_COLORS[i], time)); return; }
    labels(ui, s, frame);
    frame.still((c) => { headline(c, s, frame); dip(c, s); });
  }

  function animate(e, i, player, dt) {
    const v = elves[i];
    if (v.x === null) Object.assign(v, { x: e.x, y: e.y, turn: e.f });
    const path = Math.min(12, Math.hypot(e.x - v.x, (e.y - v.y) / 0.8));
    v.x = e.x;
    v.y = e.y;
    const out = player && e.o;
    const moving = dt > 0 && path / dt > 25 && !out;
    v.go += ((moving ? 1 : 0) - v.go) * (1 - Math.exp(-dt * 16));
    v.stride += moving ? path * STRIDE : 0;
    if (e.d) v.back = e.d >= 6;
    if (out || caught[i] || phase === 'show') v.back = false;
    v.turn += (e.f - v.turn) * (1 - Math.exp(-dt * 22));
    v.sway.update(dt, moving ? 0.7 : 0);
    v.squash.update(dt);
    v.pull.update(dt, caught[i]?.pull ?? 0);
    v.blink -= dt;
    if (v.blink < -0.13) v.blink = 1.6 + Math.random() * 3.6;
  }

  function elf(ctx, s, e, i, { time }) {
    const v = elves[i];
    const n = s.players.length;
    const mine = i < n;
    const show = s.phase === 'show';
    const c = caught[i];
    const open = show && mine; // po rundzie wszyscy gracze się ujawniają
    let pose = 'walk';
    let mood = 0;
    let hop = 0;
    if (c?.pull) { pose = 'grope'; mood = -1; } else if (c?.wrong) { pose = 'shrug'; mood = -1; } else if (show && (mine ? !e.o : verdict && verdict.k >= 0)) {
      pose = mine ? 'cheer' : 'laugh';
      mood = 1;
      hop = Math.abs(Math.sin(time * (mine ? 7 : 9) + v.hop * 9)) * (mine ? 13 : 4);
    }
    const gone = e.o === 1 && !mine ? Math.min(1, Math.max(0, (e.y - DOOR.y) / 14)) : 1; // znika za progiem
    const size = SIZE * (0.9 + ((e.y - FLOOR.t) / (FLOOR.b - FLOOR.t)) * 0.16);
    ctx.save();
    ctx.globalAlpha = gone;
    ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(40,8,30,.42)';
    ctx.beginPath(); ctx.ellipse(2, 1, 27 * size, 8.5 * size, 0, 0, TAU); ctx.fill();
    ctx.translate(0, -hop);
    const q = v.squash.value * 0.03;
    ctx.scale(size * (1 + q) * (Math.abs(v.turn) < 0.12 ? 0.12 * Math.sign(v.turn || 1) : v.turn), size * (1 - q));
    drawElf(ctx, {
      stride: v.stride, go: v.go, back: v.back, sway: v.sway.value, pull: Math.max(0, v.pull.value), blink: v.blink < 0 ? 1 : 0, mood, pose, time: time + v.hop * 7,
      breath: Math.sin(time * 2.2 + v.hop * 9) * 0.7, cap: c?.cap ?? (open || (mine && e.o) ? PLAYER_COLORS[i] : GREEN),
    });
    ctx.restore();
  }

  /** Własny elf ma pod nogami obręcz zasięgu, a cel figla jasny krąg. Widać je tylko na swoim ekranie. */
  function marks(ctx, s, all, frame) {
    const me = frame.slot === null || frame.hub ? null : s.players[frame.slot];
    if (!me || me.o || s.phase === 'show') return;
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = LIGHT[frame.slot];
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([9, 9]);
    ctx.lineDashOffset = -frame.time * 9;
    ctx.beginPath(); ctx.ellipse(me.x, me.y, REACH, REACH * 0.8, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = PLAYER_COLORS[frame.slot];
    ctx.beginPath(); ctx.ellipse(me.x + 2, me.y + 1, 29, 11, 0, 0, TAU); ctx.fill();
    const goal = s.phase === 'play' ? within(s, me) : null;
    if (goal) {
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(goal.x + 1, goal.y + 1, 33, 13, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function backdrop(ctx, s, { dt, time }) {
    // Śnieg za oknem
    ctx.save();
    ctx.beginPath(); ctx.rect(PANE.x, PANE.y, PANE.w, PANE.h); ctx.clip();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const y = ((i * 37.7 + time * (14 + (i % 5) * 4)) % (PANE.h + 8)) - 4;
      ctx.beginPath(); ctx.arc(PANE.x + ((i * 61.3 + Math.sin(time * 0.6 + i) * 9) % PANE.w), PANE.y + y, 1.2 + (i % 3) * 0.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
    paintBars(ctx);
    const leaving = s.crowd.some((e) => e.o === 1 && Math.hypot(e.x - DOOR.x, e.y - DOOR.y) < 130);
    door += ((leaving ? 1 : 0) - door) * (1 - Math.exp(-dt * 7));
    drawDoors(ctx, door);
    if (door > 0.05) look.light(DOOR.x, DOOR.y - 30, 170, [0.5, 0.8, 1.4], door * 0.4);
    drawClock(ctx, s.phase === 'ready' ? 0 : s.phase === 'play' ? s.t / SHIFT : clock);
    if (s.phase === 'play') clock = s.t / SHIFT;
    // Lampki migoczą powoli, każda po swojemu
    ctx.strokeStyle = 'rgba(20,14,30,.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); BULBS.forEach((b, i) => (i ? ctx.lineTo(b.x, b.y - 5) : ctx.moveTo(b.x, b.y - 5))); ctx.stroke();
    for (const b of BULBS) {
      const k = 0.62 + 0.3 * Math.sin(time * 0.9 + b.s);
      ctx.globalAlpha = k * 0.6;
      ctx.drawImage(bulbs[b.c] ??= glowSprite(b.c), b.x - 15, b.y - 15, 30, 30);
      ctx.globalAlpha = 1;
      ctx.fillStyle = b.c;
      ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, TAU); ctx.fill();
    }
    train += dt * 62;
    if (train > cam.right + 900) train = cam.left - 40;
  }
  let clock = 0;

  function party(s, dt) {
    victory += dt;
    const p = s.players[champion];
    look.follow(p.x, p.y - 60, 1.3);
    if (dt > 0 && Math.random() < (calm ? 0.2 : 0.8)) fx.add({ x: cam.left + Math.random() * (cam.right - cam.left), y: cam.top - 10, vx: (Math.random() - 0.5) * 60, vy: 130 + Math.random() * 90, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, size: 12, life: 4.4, shape: 'paper', color: [PLAYER_COLORS[champion], LIGHT[champion], '#ffd257', '#ffffff'][(Math.random() * 4) | 0] });
  }

  // ---------- dźwięk w tle ----------

  function sounds(s, { dt }) {
    if (!dt || s.phase !== 'play') return;
    work -= dt;
    if (work <= 0) {
      // Ktoś w kącie stuka młotkiem albo chichocze
      work = 3.5 + Math.random() * 5;
      const x = Math.random() * WORLD.w;
      if (Math.random() < 0.6) for (let i = 0; i < 3; i++) audio.tone({ freq: 1900, to: 1500, dur: 0.05, type: 'triangle', gain: 0.022, delay: i * 0.21, pan: pan(x) }); else giggle(x, 1.15, 0.018);
    }
    // Gdy w warsztacie robi się pusto, słychać zegar
    const left = s.crowd.filter((e) => e.o === 0).length;
    second -= dt;
    if (left < 5 && second <= 0) { second = left ? 1 : 0.5; audio.tone({ freq: 1250, to: 900, dur: 0.035, type: 'square', gain: 0.03 }); }
  }

  // ---------- napisy ----------

  function arrow(ui, x, y, color, time) {
    ui.save();
    ui.translate(x, y + Math.sin(time * 5) * 4);
    ui.beginPath(); ui.moveTo(-13, -9); ui.lineTo(13, -9); ui.lineTo(0, 10); ui.closePath();
    ui.lineJoin = 'round'; ui.lineWidth = 8; ui.strokeStyle = '#ffffff'; ui.stroke();
    ui.fillStyle = color; ui.fill();
    ui.restore();
  }

  function pill(ui, x, y, text, color, size, k = 1) {
    if (k <= 0) return;
    ui.save();
    ui.translate(x, y);
    ui.scale(k, k);
    ui.font = `800 ${size}px Grandstander, sans-serif`;
    ui.textAlign = 'center';
    ui.textBaseline = 'middle';
    const w = ui.measureText(text).width + size;
    rounded(ui, -w / 2, -size * 0.72, w, size * 1.44, size * 0.6);
    ui.fillStyle = color; ui.fill();
    ui.lineWidth = 2.5; ui.strokeStyle = 'rgba(255,255,255,.85)'; ui.stroke();
    ui.fillStyle = '#fff';
    ui.fillText(text, 0, size * 0.09);
    ui.restore();
  }

  function labels(ui, s, frame) {
    const { dt, time, names, slot } = frame;
    const taken = [];
    s.players.forEach((p, i) => {
      const name = slot === i ? 'Ty' : names[i] ?? '';
      if (s.phase === 'show') {
        // Gdy elfy stoją blisko siebie, podpisy układają się jeden pod drugim
        let y = p.y + 24;
        while (taken.some((q) => Math.abs(q.x - p.x) < 110 && Math.abs(q.y - y) < 32)) y += 33;
        taken.push({ x: p.x, y });
        pill(ui, p.x, y, name, PLAYER_COLORS[i], 20, Math.min(1, since * 6));
      }
      else if (p.o) pill(ui, p.x, p.y + 22, name, PLAYER_COLORS[i], 16);
      else if (slot === i) {
        arrow(ui, p.x, p.y - 120, PLAYER_COLORS[i], time);
        if (s.phase === 'ready') pill(ui, p.x, p.y - 154, 'To Ty', PLAYER_COLORS[i], 24, Math.min(1, since * 5));
      }
    });
    notes = notes.filter((q) => (q.age += dt) < 1.6);
    for (const q of notes) bigText(ui, q.text, Math.max(cam.left + 130, Math.min(cam.right - 130, q.x)), q.y - q.age * 16, { size: 42, color: PLAYER_COLORS[q.k], light: '#ffffff', age: q.age, life: 1.6, room: 420 });
  }

  function headline(c, s, frame) {
    const cx = WORLD.w / 2;
    if (s.phase === 'ready' && s.round > 0) {
      const text = s.round > TEACH ? `Runda ${s.round}` : frame.slot === null ? 'Rusz się i sprawdź, który elf Cię słucha' : 'Udawaj zwykłego elfa';
      c.save();
      c.globalAlpha = Math.min(1, since * 4) * Math.min(1, (READY / 60 - since + 0.3) * 4);
      c.font = '800 30px Grandstander, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const w = c.measureText(text).width + 56;
      rounded(c, cx - w / 2, 108, w, 54, 20);
      c.fillStyle = 'rgba(30,16,48,.82)'; c.fill();
      c.fillStyle = '#fff';
      c.fillText(text, cx, 137);
      c.restore();
    }
    if (!verdict || champion !== null) return;
    verdict.age += frame.dt;
    const { k, late, age } = verdict;
    const color = k >= 0 ? PLAYER_COLORS[k] : '#e0a030';
    const text = k >= 0 ? (frame.slot === k ? 'Punkt dla Ciebie!' : `Punkt: ${frame.names[k] ?? ''}`) : late ? 'Koniec zmiany!' : 'Remis!';
    bigText(c, text, cx, 150, { size: 58, color, light: '#ffffff', age: age - 0.35, room: 900 });
  }

  function dip(c, s) {
    const out = s.phase === 'show' && s.winner === null ? 1 - (SHOW - s.t) / 16 : 0;
    const start = s.phase === 'ready' && s.round > 1 ? 1 - s.t / 22 : 0;
    const k = Math.max(0, Math.min(1, Math.max(out, start)));
    if (k <= 0) return;
    c.save();
    c.globalAlpha = k;
    c.fillStyle = '#22122f';
    c.fillRect(cam.left - 20, cam.top - 20, cam.right - cam.left + 40, cam.bottom - cam.top + 40);
    c.restore();
  }

  return { resize, event, draw, look };
}
