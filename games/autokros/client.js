// Autokros: kamera nad autem, światła, dźwięk i zegary. Krajobraz maluje scene.js, auta cars.js.
import { Look } from '/core/cinema.js';
import { Particles, Sprites, bigText, glowSprite, rgb, seeded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { BOX, MODEL_COUNT, PAINTS, lengthOf, paintCar } from './cars.js';
import { PROPS } from './props.js';
import { bakeShadows, edges, furnish, paintGround, themeOf, wrench } from './scene.js';
import { FIELD, LAPS, NITRO, WORLD, ranking } from './sim.js';
import { ASPHALT, ICE, MUD, OFF, SAND, SERVICE, SNOW, TRAIL, surfaceAt, trackAt } from './track.js';

const TAU = Math.PI * 2;
const thumbs = matchMedia('(pointer: coarse)').matches; // dolne rogi zajmują przyciski na ekranie
const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const GLOW = PLAYER_COLORS.map(rgb);
const LAMP = [1.35, 0.92, 0.5];
const FIRE = [1.4, 0.74, 0.28];
const RACER = 6; // model aut w grze z ludźmi
/** Napisy z wyścigu. Ich litery powstają podczas odliczania, żeby nic nie szarpnęło w trakcie jazdy. */
const SAID = [['Ostatnie okrążenie!'], ['Meta!'], ['0123456789', true], [':,', true], ['Jak nowy!', true], ['Z powrotem na drogę', true]];
const PIXELS = 13.5e6; // tyle pikseli ma najwyżej podłoże trasy
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turn = (a) => a - TAU * Math.round(a / TAU);
const clock = (ticks) => { const t = Math.max(0, ticks) / 60; return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`; };

/** Model i kolor auta. W karierze gracz jedzie tym, co kupił. */
function dressOf(s, k) {
  const n = s.score.length;
  if (k < n) return [s.e >= 0 ? s.e : RACER, PLAYER_COLORS[k]];
  const model = s.e >= 0 ? clamp(s.m - 2 + ((k * 7) % 5), 0, MODEL_COUNT - 1) : (k * 7 + s.m * 3) % MODEL_COUNT;
  return [model, PAINTS[(k * 5 + s.m) % PAINTS.length]];
}

export function createView({ audio, calm, game }) {
  const sprites = new Sprites();
  const fx = new Particles(520);
  const film = new Look({ peak: 0.32, bloom: 0.62, threshold: 0.96, saturation: 1.12, contrast: 1.07, vignette: 0.36 });
  const flare = glowSprite('rgba(255,214,150,.95)', 96);
  const red = glowSprite('rgba(255,60,50,.95)', 64);
  const shade = glowSprite('rgba(8,10,34,.95)', 96);
  const cone = beamSprite();
  const grain = grainTile();
  const looks = Array.from({ length: FIELD }, () => ({ a: null, last: null, speed: 0, brake: 0, slide: 0, beam: 1 }));
  const cams = [0, 1].map(() => ({ x: 0, y: 0, z: 1, lx: 0, ly: 0, on: null }));
  const banners = [null, null];
  let warmed = 0; // ile napisów ma już gotowe litery
  const flakes = seeded(5);
  const dust = Array.from({ length: 120 }, () => ({ x: flakes(), y: flakes(), z: 0.4 + flakes() ** 2, s: flakes() * TAU }));
  let cam = null;
  let map = -1;
  let track = null;
  let theme = null;
  let ground = null;
  let ink = null;
  let items = [];
  let rim = null;
  let mini = null;
  let hubShot = { k: null, wait: 0 };
  let marks = 0; // ile śladów narysowano w tej klatce
  let views = [];
  let wind = 0;
  let lastPlace = null;

  // ---------- przygotowanie trasy ----------

  function build(s, hub) {
    map = s.m;
    track = trackAt(s.m);
    theme = themeOf(track);
    const scale = Math.min(hub ? 0.8 : 1.5, Math.sqrt(PIXELS / (track.w * track.h)));
    ground = paintGround(track, scale);
    ink = ground.getContext('2d');
    items = furnish(track);
    bakeShadows(ink, items, theme);
    rim = edges(track);
    mini = miniature(track);
    Object.assign(film, { mist: [0, 0, 0, 0], beam: [0, 0, 0, 1], glint: 0, shadows: [0, 0, 0], highlights: [0, 0, 0] }, theme.look, {
      beam: [-200, -260, theme.look.beam ?? 0, 1500], beamColor: theme.look.beamColor ?? [1, 1, 1], mist: theme.look.mist ? [-900, -300, theme.look.mist, 0.02] : [0, 0, 0, 0],
    });
    for (const l of looks) Object.assign(l, { a: null, last: null });
    for (const c of cams) c.on = null;
    fx.items.length = 0;
  }

  function resize(next) {
    cam = next;
    sprites.reset(cam.px * 1.5);
    cone.reset();
  }

  /** Kadry na ekranie: jeden na całość albo po połowie dla dwóch osób przy klawiaturze. */
  function layout(s, frame) {
    const full = { l: cam.left, t: cam.top, r: cam.right, b: cam.bottom, cx: WORLD.w / 2, cy: WORLD.h / 2, i: 0 };
    if (frame.hub) return [{ ...full, k: null, z: 2.9 }]; // w menu scena jest pomniejszona, więc auta muszą być bliżej
    if (frame.slot === null && s.score.length > 1) {
      const mid = WORLD.w / 2;
      return [{ ...full, r: mid - 3, cx: (cam.left + mid) / 2, k: 0, z: 1.2 }, { ...full, l: mid + 3, cx: (cam.right + mid) / 2, k: 1, i: 1, z: 1.2 }];
    }
    return [{ ...full, k: frame.slot ?? 0, z: 1.5 }];
  }

  function aim(v, s, dt) {
    const c = cams[v.i];
    if (v.k === null) {
      // Pokaz w menu: kolorowe auta graczy przebijają się przez stawkę, co kilka sekund inne
      hubShot.wait -= dt;
      if (hubShot.wait <= 0) hubShot = { k: hubShot.k === null ? ranking(s).find((k) => k < s.score.length) : (hubShot.k + 1) % s.score.length, wait: 7 };
      v.k = hubShot.k;
      v.menu = true;
    }
    const car = s.cars[v.k];
    const speed = Math.hypot(car.u, car.v);
    const reach = calm ? 10 : v.menu ? 12 : 24;
    const [tx, ty, tz] = [car.u * reach, car.v * reach, v.z * (calm ? 0.94 : 1.06 - 0.19 * Math.min(1, speed / 9))];
    if (c.on === null) Object.assign(c, { lx: tx, ly: ty, z: tz, ox: 0, oy: 0, on: v.k });
    if (c.on !== v.k) { c.ox = c.x - car.x - c.lx; c.oy = c.y - car.y - c.ly; c.on = v.k; if (Math.hypot(c.ox, c.oy) > 1500) c.ox = c.oy = 0; }
    const k = 1 - Math.exp(-dt * 2.4);
    c.lx += (tx - c.lx) * k; c.ly += (ty - c.ly) * k; c.z += (tz - c.z) * k;
    c.ox *= Math.exp(-dt * 2.6); c.oy *= Math.exp(-dt * 2.6);
    c.x = car.x + c.lx + c.ox;
    c.y = car.y + c.ly + c.oy;
    // Kadr nie wychodzi poza trasę
    c.x = clamp(c.x, (v.cx - v.l) / c.z, track.w - (v.r - v.cx) / c.z);
    c.y = clamp(c.y, (v.cy - v.t) / c.z, track.h - (v.b - v.cy) / c.z);
    Object.assign(v, { x: c.x, y: c.y, zoom: c.z, left: c.x - (v.cx - v.l) / c.z, right: c.x + (v.r - v.cx) / c.z, top: c.y - (v.cy - v.t) / c.z, bottom: c.y + (v.b - v.cy) / c.z });
    v.at = (x, y) => [(x - v.x) * v.zoom + v.cx, (y - v.y) * v.zoom + v.cy];
    v.sees = (x, y, r) => x > v.left - r && x < v.right + r && y > v.top - r && y < v.bottom + r;
  }

  // ---------- zdarzenia ----------

  /** Głośność i strona dźwięku zależnie od odległości od najbliższej kamery. */
  function hear(x, y) {
    let best = { gain: 0, pan: 0 };
    for (const v of views) { const d = Math.hypot(x - v.x, y - v.y); const gain = clamp(1.15 - d / 620, 0, 1); if (gain > best.gain) best = { gain, pan: clamp((x - v.x) / 460, -1, 1) }; }
    return best;
  }
  const flash = (x, y, r, color, k, life) => { for (const v of views) if (v.sees(x, y, r)) { const [px, py] = v.at(x, y); film.flash(px, py, r * v.zoom, color, k, life); } };
  const mine = (k) => views.some((v) => v.k === k && !v.menu);
  const say = (k, text, { sub = '', life = 2, color = '#ffd257', small = false } = {}) => { for (const v of views) if (v.k === k && !v.menu) banners[v.i] = { text, sub, life, color, small, age: 0 }; };

  function event(e) {
    if (!track) return;
    switch (e.type) {
      case 'go':
        audio.noise({ freq: 420, dur: 0.9, gain: 0.16, type: 'lowpass' });
        break;
      case 'hit':
      case 'rail': {
        const { gain, pan } = hear(e.x, e.y);
        if (gain <= 0) return;
        const own = e.type === 'rail' ? mine(e.k) : mine(e.a) || mine(e.b);
        const loud = gain * (own ? 1 : 0.45) * (0.35 + e.p * 0.65);
        audio.noise({ freq: 900, dur: 0.09 + e.p * 0.1, gain: 0.26 * loud, type: 'lowpass', pan });
        audio.tone({ freq: 190, to: 70, dur: 0.14, type: 'triangle', gain: 0.24 * loud, pan });
        if (e.p > 0.4) audio.noise({ freq: 3200, dur: 0.16, gain: 0.05 * loud, pan });
        fx.burst(4 + Math.round(e.p * 9), { x: e.x, y: e.y, spread: TAU, speed: 90 + e.p * 170, drag: 4, size: 2.6, life: 0.4, colors: ['#ffe9b0', '#ffc45a', '#ffffff'] });
        if (own && e.p > 0.45) { film.jolt(0.2 + e.p * 0.25); flash(e.x, e.y, 90, FIRE, 0.25, 0.2); }
        break;
      }
      case 'nitro': {
        const c = lastCars?.[e.k];
        const { gain, pan } = c ? hear(c.x, c.y) : { gain: 1, pan: 0 };
        audio.noise({ freq: 700, dur: 0.55, gain: 0.2 * gain, attack: 0.03, pan });
        audio.tone({ freq: 120, to: 420, dur: 0.4, type: 'sawtooth', gain: 0.05 * gain, pan });
        break;
      }
      case 'oil':
        if (hear(e.x, e.y).gain > 0) { audio.tone({ freq: 620, to: 170, dur: 0.6, type: 'triangle', gain: 0.13 * hear(e.x, e.y).gain }); fx.burst(12, { x: e.x, y: e.y, spread: TAU, speed: 150, drag: 4, size: 4, life: 0.5, colors: ['#1a1622', '#3a2c46', '#5a4a6a'] }); }
        say(e.k, 'Ropa!', { life: 1, small: true, color: '#c7a8ff' });
        break;
      case 'lap':
        if (!mine(e.k)) return;
        audio.bell(784, 0, 0.1, 0.4); audio.bell(1046, 0.1, 0.1, 0.4);
        if (e.lap === LAPS - 1) say(e.k, 'Ostatnie okrążenie!', { sub: clock(e.time) });
        else if (e.lap < LAPS) say(e.k, clock(e.time), { sub: e.record && e.lap > 1 ? 'najlepsze okrążenie' : `okrążenie ${e.lap + 1} z ${LAPS}`, small: true, life: 1.7 });
        break;
      case 'fixed':
        if (mine(e.k)) { [659, 880, 1175].forEach((f, i) => audio.bell(f, i * 0.07, 0.1, 0.35)); say(e.k, 'Jak nowy!', { small: true, life: 1.3 }); }
        break;
      case 'back':
        if (mine(e.k)) { audio.tone({ freq: 330, to: 660, dur: 0.22, type: 'triangle', gain: 0.12 }); say(e.k, 'Z powrotem na drogę', { small: true, life: 1.4 }); }
        break;
      case 'secret':
        [784, 988, 1175, 1568].forEach((f, i) => audio.bell(f, i * 0.08, 0.13, 0.5));
        fx.burst(34, { x: e.x, y: e.y, spread: TAU, speed: 230, drag: 2.4, size: 8, life: 1.2, shape: 'paper', colors: ['#ffd257', '#fff3c4', '#e8a53a'] });
        say(e.k, 'Tajna skrytka!', { sub: 'premia czeka w garażu' });
        break;
      case 'finish':
        if (!mine(e.k)) return;
        [659, 784, 1046, 1318].forEach((f, i) => audio.bell(f, i * 0.1, 0.14, 0.8));
        say(e.k, 'Meta!', { sub: `${e.place}. miejsce`, life: 4 });
        if (lastCars) party(lastCars[e.k], e.place <= 3 ? 60 : 22);
        break;
      case 'win':
        if (lastCars) party(lastCars[e.k], 50);
        break;
      default:
    }
  }

  let lastCars = null;
  const party = (c, n) => fx.burst(n, { x: c.x, y: c.y, spread: TAU, speed: 330, drag: 1.7, size: 8, life: 2, shape: 'paper', colors: ['#ffd257', '#ffffff', '#ee4a63', '#17b3a3'] });

  // ---------- klatka ----------

  function draw(ctx, s, frame) {
    const { dt, time, ui } = frame;
    if (map !== s.m) build(s, frame.hub);
    lastCars = s.cars;
    marks = 0;
    views = layout(s, frame);
    for (const v of views) aim(v, s, dt);
    if (dt > 0) s.cars.forEach((c, k) => live(s, c, k, dt));
    if (theme.dark > 0.2) share(s);
    fx.update(dt);
    wind += dt;
    for (const v of views) {
      ctx.save();
      if (views.length > 1) { ctx.beginPath(); ctx.rect(v.l, v.t, v.r - v.l, v.b - v.t); ctx.clip(); }
      paint(ctx, s, v, time, frame);
      ctx.restore();
    }
    if (views.length > 1) { ctx.fillStyle = '#141b3a'; ctx.fillRect(WORLD.w / 2 - 3, cam.top, 6, cam.bottom - cam.top); }
    if (frame.hub) return;
    engine(s);
    for (const v of views) tags(ui, s, v, frame);
    frame.still((g) => { for (const v of views) hud(g, s, v, frame); if (views.length > 1) minimap(g, s, WORLD.w / 2, cam.bottom - 100); });
  }

  /** Reflektory aut jadących w grupie dzielą się światłem, bo zsumowane dawały białą plamę. */
  function share(s) {
    const tips = s.cars.map((c) => [c.x + Math.cos(c.a) * 95, c.y + Math.sin(c.a) * 95]);
    tips.forEach(([x, y], k) => {
      let crowd = 0;
      for (const [i, [ox, oy]] of tips.entries()) if (i !== k) crowd += Math.max(0, 1 - Math.hypot(x - ox, y - oy) / 170);
      looks[k].beam = 1 / (1 + crowd * 0.5);
    });
  }

  /** Obrót, ślady opon, kurz i dym jednego auta. */
  function live(s, c, k, dt) {
    const l = looks[k];
    l.a ??= c.a;
    const d = turn(c.a - l.a);
    l.a = Math.abs(d) > 1.6 ? c.a : l.a + d * (1 - Math.exp(-dt * 30));
    const speed = Math.hypot(c.u, c.v);
    l.brake += (((speed < l.speed - 0.05) ? 1 : 0) - l.brake) * (1 - Math.exp(-dt * 14));
    l.speed = speed;
    const [fx1, fy1] = [Math.cos(l.a), Math.sin(l.a)];
    const side = Math.abs(-c.u * fy1 + c.v * fx1);
    l.slide = side;
    const surf = surfaceAt(track, c.x, c.y);
    const soft = surf !== ASPHALT && surf !== SERVICE;
    const back = [-1, 1].map((q) => [c.x - fx1 * 13 - fy1 * q * 8, c.y - fy1 * 13 + fx1 * q * 8]);
    const trail = side > 0.85 || c.z > 0 || (l.brake > 0.5 && speed > 3);
    if (l.last && (trail || soft) && speed > 0.6 && marks < 60 && Math.hypot(back[0][0] - l.last[0][0], back[0][1] - l.last[0][1]) < 60) {
      const scale = ground.width / track.w;
      ink.setTransform(scale, 0, 0, scale, 0, 0);
      ink.lineCap = 'round';
      ink.strokeStyle = INK[surf];
      ink.globalAlpha = trail ? (soft ? 0.34 : 0.3) : 0.1;
      ink.lineWidth = trail ? 4.4 : 3.6;
      ink.beginPath();
      back.forEach((p, i) => { ink.moveTo(...l.last[i]); ink.lineTo(...p); });
      ink.stroke();
      ink.globalAlpha = 1;
      marks++;
    }
    l.last = back;
    const seen = views.some((v) => v.sees(c.x, c.y, 60));
    if (!seen) return;
    const [bx, by] = back[Math.random() < 0.5 ? 0 : 1];
    const spray = (soft ? 0.05 + speed * 0.022 : 0) + (side > 0.85 ? 0.35 + side * 0.12 : 0);
    if (speed > 1 && Math.random() < spray * dt * 60) fx.add({ x: bx, y: by, vx: -c.u * 9 + (Math.random() - 0.5) * 46, vy: -c.v * 9 + (Math.random() - 0.5) * 46, drag: 3, size: 6 + side * 2.4 + Math.random() * 5, life: 0.5 + Math.random() * 0.35, shape: 'puff', color: SPRAY[surf] ?? theme.spray });
    if (soft && speed > 3 && side > 0.8 && Math.random() < 0.5) fx.add({ x: bx, y: by, vx: -c.u * 14 + (Math.random() - 0.5) * 120, vy: -c.v * 14 + (Math.random() - 0.5) * 120, drag: 4, size: 2.6, life: 0.4, color: SPRAY[surf] ? '#5e4028' : theme.spray.slice(0, 7) });
    if (c.d > 55 && Math.random() < (c.d - 40) * 0.006) fx.add({ x: c.x + fx1 * 14, y: c.y + fy1 * 14, vx: -c.u * 4 - 12, vy: -c.v * 4 - 16, drag: 1.4, size: 6 + c.d * 0.05, life: 0.9, shape: 'puff', color: c.d > 80 ? 'rgba(58,54,72,.9)' : 'rgba(170,172,188,.8)' });
    if (c.n && Math.random() < 0.8) fx.add({ x: c.x - fx1 * 24, y: c.y - fy1 * 24, vx: -c.u * 12 + (Math.random() - 0.5) * 40, vy: -c.v * 12 + (Math.random() - 0.5) * 40, drag: 3, size: 4, life: 0.32, color: ['#ffb14a', '#ffe28a', '#ff7a3a'][(Math.random() * 3) | 0] });
  }

  function engine(s) {
    const v = views.length === 1 ? [views[0]] : views;
    v.forEach((w, i) => {
      const c = s.cars[w.k];
      const speed = Math.hypot(c.u, c.v);
      const [model] = dressOf(s, w.k);
      const gear = [2.1, 3.7, 5.4, 7.2, 99].findIndex((x) => speed < x);
      const low = [0, 2.1, 3.7, 5.4, 7.2][gear];
      const rev = 0.42 + 0.58 * clamp((speed - low * 0.62) / ([2.1, 3.7, 5.4, 7.2, 9.6][gear] - low * 0.62), 0, 1.1);
      const pitch = 64 + model * 5 + i * 9;
      audio.hum(`silnik${i}`, { freq: pitch * (0.7 + rev * 1.5), gain: (0.035 + rev * 0.03 + (c.n ? 0.02 : 0)) / v.length, cut: 260 + rev * 620 + (c.n ? 700 : 0) });
      const slide = looks[w.k].slide;
      const hard = [ASPHALT, SERVICE].includes(surfaceAt(track, c.x, c.y));
      audio.hum(`opony${i}`, { noise: true, gain: clamp((slide - 0.8) * 0.045, 0, 0.09) / v.length, cut: hard ? 1500 : 520 });
    });
  }

  // ---------- obraz ----------

  function paint(ctx, s, v, time, frame) {
    ctx.translate(v.cx, v.cy);
    ctx.scale(v.zoom, v.zoom);
    ctx.translate(-v.x, -v.y);
    const [w, h] = [v.right - v.left, v.bottom - v.top];
    const q = ground.width / track.w;
    const [gx, gy] = [Math.max(0, v.left), Math.max(0, v.top)];
    const [gw, gh] = [Math.min(track.w, v.right) - gx, Math.min(track.h, v.bottom) - gy];
    ctx.drawImage(ground, gx * q, gy * q, gw * q, gh * q, gx, gy, gw, gh);
    // Drobne ziarno zostaje ostre mimo powiększenia podłoża
    ctx.fillStyle = grain.on(ctx);
    ctx.fillRect(v.left, v.top, w, h);

    lights(s, v, time);
    for (const c of rim.list) if (v.sees(c.x, c.y, c.r)) border(ctx, c);
    for (const it of items) if (!it.over && v.sees(it.x, it.y, it.r)) prop(ctx, it, 1);
    for (const c of rim.list) if (v.sees(c.x, c.y, c.r)) fence(ctx, c, time);
    for (const o of track.oil) if (v.sees(o.x, o.y, 60)) sprites.draw(ctx, 'oil', [-46, -40, 46, 40], oilSpot, o.x, o.y, o.r / 32);
    const seen = s.cars.map((_, k) => k).filter((k) => v.sees(s.cars[k].x, s.cars[k].y, 70));
    for (const k of seen) shadow(ctx, s.cars[k], k);
    if (theme.dark > 0.2) beams(ctx, s, seen);
    for (const k of seen) car(ctx, s, k, time);
    fx.draw(ctx);
    const me = s.cars[v.k];
    for (const it of items) if (it.over && v.sees(it.x, it.y, it.r)) prop(ctx, it, !v.menu && (it.x - me.x) ** 2 + (it.y - me.y) ** 2 < (it.r * 0.95) ** 2 ? 0.42 : 1);
    if (track.star) star(ctx, time);
    gate(ctx, s, v, time, frame);
    ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix().translate(v.x, v.y).scale(1 / v.zoom, 1 / v.zoom).translate(-v.cx, -v.cy)));
    weather(ctx, v, time);
  }

  /** Światła filmu. Najpierw własne reflektory, potem to, co najbliżej środka kadru. */
  function lights(s, v, time) {
    const night = theme.dark;
    const beam = night * (theme.shine ?? 1); // na lodzie i piasku reflektory świecą słabiej, żeby nie oślepiały
    const put = (x, y, r, color, k) => { if (v.sees(x, y, r)) { const [px, py] = v.at(x, y); film.light(px, py, r * v.zoom, color, k); } };
    const order = [v.k, ...s.cars.map((_, k) => k).filter((k) => k !== v.k)];
    for (const k of order) {
      const c = s.cars[k];
      const a = looks[k].a ?? c.a;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      if (c.n) put(c.x - dx * 34, c.y - dy * 34, 105, FIRE, 0.75);
      if (night > 0.2) {
        put(c.x + dx * 92, c.y + dy * 92, 108, [1.15, 1, 0.76], beam * looks[k].beam * (k === v.k ? 0.95 : 0.6));
        if (k === v.k) put(c.x + dx * 190, c.y + dy * 190, 135, [1.05, 0.95, 0.76], beam * looks[k].beam * 0.6);
      }
      if (k < s.score.length) put(c.x, c.y, 74, GLOW[k], 0.16 + night * 0.3);
    }
    for (const it of items) if (it.lit) put(it.x + Math.cos(it.a) * 20, it.y + Math.sin(it.a) * 20, 175, LAMP, (0.35 + night * 0.62) * (calm ? 1 : 0.97 + Math.sin(time * 7 + it.x) * 0.03));
    if (track.star) { put(track.star[0], track.star[1] + 30, 330, [1.5, 1.15, 0.6], 1.1); }
    for (const it of items) if (night > 0.3 && (it.kind === 'house' || it.kind === 'hut' || it.kind === 'clay' || it.kind === 'tree' || it.kind === 'stall')) put(it.x, it.y, it.r * 1.45, FIRE, night * 0.42);
  }

  function prop(ctx, it, alpha) {
    const p = PROPS[it.kind];
    const key = `${it.kind}${it.k}`;
    const b = p.box;
    ctx.globalAlpha = alpha;
    if (!it.a) sprites.draw(ctx, key, [-b, -b, b, b], (g) => p.paint(g, it.k), it.x, it.y, it.s);
    else {
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a);
      sprites.draw(ctx, key, [-b, -b, b, b], (g) => p.paint(g, it.k), 0, 0, it.s);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function border(ctx, c) {
    ctx.lineCap = 'butt';
    ctx.strokeStyle = theme.edge; ctx.lineWidth = 3; ctx.stroke(c.line);
    ctx.fillStyle = theme.kerb[1]; ctx.fill(c.white);
    ctx.fillStyle = theme.kerb[0]; ctx.fill(c.red);
    for (const [x, y, odd] of c.posts) {
      ctx.drawImage(shade, x - 7, y - 5, 20, 18);
      ctx.fillStyle = odd ? theme.kerb[0] : '#f7f4ea'; ctx.beginPath(); ctx.arc(x, y, 5.4, 0, TAU); ctx.fill();
      ctx.fillStyle = odd ? '#f7f4ea' : theme.kerb[0]; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
    }
  }

  /** Barierka ze sznurem lampek. */
  function fence(ctx, c, time) {
    ctx.lineCap = 'round';
    ctx.save(); ctx.translate(4, 6); ctx.strokeStyle = theme.shadow; ctx.lineWidth = 9; ctx.stroke(c.rail); ctx.restore();
    ctx.strokeStyle = '#5b3b28'; ctx.lineWidth = 9; ctx.stroke(c.rail);
    ctx.strokeStyle = '#a8764c'; ctx.lineWidth = 5; ctx.stroke(c.rail);
    ctx.strokeStyle = theme.dunes ? '#e9cf9c' : '#eef4ff'; ctx.lineWidth = 1.8; ctx.stroke(c.rail);
    for (const [x, y, i] of c.bulbs) {
      const col = ['#ffd257', '#ff6a78', '#7fe3ff', '#9be08a'][i % 4];
      if (theme.dark > 0.2) { ctx.globalAlpha = 0.5 * theme.dark * (calm ? 1 : 0.8 + 0.2 * Math.sin(time * 1.6 + i)); ctx.drawImage(flare, x - 13, y - 13, 26, 26); ctx.globalAlpha = 1; }
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    }
  }

  function shadow(ctx, c, k) {
    ctx.save(); ctx.translate(c.x + 4, c.y + 5); ctx.rotate(looks[k].a ?? c.a);
    ctx.globalAlpha = 0.62; ctx.drawImage(shade, -31, -20, 62, 40);
    ctx.restore();
  }

  function beams(ctx, s, seen) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const k of seen) {
      const c = s.cars[k];
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(looks[k].a ?? c.a); ctx.globalAlpha = theme.dark * (theme.shine ?? 1) * looks[k].beam * 0.34;
      ctx.drawImage(cone.canvas, 16, -46, 190, 92);
      ctx.restore();
    }
    ctx.restore();
  }

  function car(ctx, s, k, time) {
    const c = s.cars[k];
    const l = looks[k];
    const [model, color] = dressOf(s, k);
    const len = lengthOf(model);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(l.a ?? c.a);
    if (c.z < 0) ctx.globalAlpha = calm ? 0.6 : 0.55 + 0.25 * Math.sin(time * 9); // tuż po powrocie na drogę
    if (c.n) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const r = 1 + (calm ? 0 : Math.sin(time * 40 + k) * 0.14);
      for (const q of [-5, 5]) { ctx.drawImage(flare, -len - 26 * r, q - 9, 32 * r, 18); }
      ctx.restore();
    }
    sprites.draw(ctx, `car${model}${color}`, BOX, (g) => paintCar(g, model, color), 0, 0);
    if (c.d > 45) { ctx.strokeStyle = 'rgba(18,16,30,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(len - 4, -5); ctx.lineTo(len - 8, -2); ctx.lineTo(len - 6, 1); ctx.moveTo(len - 3, 4); ctx.lineTo(len - 9, 6); if (c.d > 75) { ctx.moveTo(-len + 3, 2); ctx.lineTo(-len + 8, -3); ctx.lineTo(-len + 5, -6); } ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter';
    if (l.brake > 0.15) { ctx.globalAlpha = l.brake * 0.8; for (const q of [-6, 6]) ctx.drawImage(red, -len - 8, q - 8, 16, 16); }
    if (theme.dark > 0.2) { ctx.globalAlpha = theme.dark * 0.6; for (const q of [-6, 6]) ctx.drawImage(flare, len - 9, q - 9, 18, 18); }
    ctx.restore();
  }

  function star(ctx, time) {
    const [x, y] = track.star;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const k = calm ? 1 : 0.94 + Math.sin(time * 1.3) * 0.06;
    ctx.globalAlpha = 0.5 * k; ctx.drawImage(flare, x - 230, y - 200, 460, 460);
    ctx.translate(x, y - 62); ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = (i % 2 ? 7 : i % 4 ? 20 : i === 4 ? 74 : 34) * k; ctx.lineTo(Math.cos((i * TAU) / 16) * r, Math.sin((i * TAU) / 16) * r); } ctx.fill();
    ctx.restore();
  }

  /** Brama nad linią startu. Auta przejeżdżają pod nią. */
  function gate(ctx, s, v, time, frame) {
    const { main } = track;
    const [x, y, dx, dy] = [main.x[0], main.y[0], main.dx[0], main.dy[0]];
    if (!v.sees(x, y, main.half + 80)) return;
    const wide = main.half + 30;
    ctx.save();
    ctx.translate(x + dx * 16, y + dy * 16);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = 'rgba(12,14,40,.28)'; ctx.fillRect(2, -wide + 12, 30, wide * 2);
    for (const q of [-1, 1]) { ctx.fillStyle = '#3a2620'; ctx.beginPath(); ctx.roundRect(-11, q * wide - 11, 34, 22, 5); ctx.fill(); }
    const g = ctx.createLinearGradient(-8, 0, 20, 0); g.addColorStop(0, '#e8455e'); g.addColorStop(0.5, '#c22a48'); g.addColorStop(1, '#8d1830');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-8, -wide, 28, wide * 2, 5); ctx.fill();
    ctx.save(); ctx.translate(6, 0); ctx.rotate(dx >= 0 ? Math.PI / 2 : -Math.PI / 2); if (dx > -0.4 && dx < 0.4) ctx.rotate(dy < 0 ? 0 : Math.PI);
    ctx.fillStyle = '#fff6e2'; ctx.font = '900 17px Grandstander, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const room = wide - 40; // napis mieści się między światłami a słupem bramy
    for (const q of [-1, 1]) ctx.fillText('GORLICJADA', q * (30 + room / 2), 1.5, room);
    ctx.restore();
    // Światła startowe: gasną jedno po drugim razem z odliczaniem
    const left = frame.status === 'countdown' ? Math.ceil((frame.count ?? 0) / 60) : 0;
    for (let i = 0; i < 3; i++) {
      const on = left ? i < 4 - left : s.t < 150;
      const col = left ? '#ff4a3d' : '#5df08a';
      ctx.fillStyle = on ? col : '#2a1420'; ctx.beginPath(); ctx.arc(6, (i - 1) * 17, 6, 0, TAU); ctx.fill();
      if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(left ? red : flare, -12, (i - 1) * 17 - 18, 36, 36); ctx.restore(); }
    }
    for (let i = -8; i <= 8; i++) { ctx.fillStyle = ['#ffd257', '#7fe3ff', '#fff3cf'][(i + 9) % 3]; ctx.beginPath(); ctx.arc(-9, i * (wide / 8.4), 2.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  /** Śnieg, liście albo pył. Płatki zostają w miejscu, gdy jedzie kamera, więc czuć prędkość. */
  function weather(ctx, v, time) {
    const [w, h] = [v.r - v.l, v.b - v.t];
    const n = Math.round(dust.length * theme.fall * (views.length > 1 ? 0.6 : 1));
    ctx.fillStyle = theme.flakes;
    for (let i = 0; i < n; i++) {
      const f = dust[i];
      const deep = 1.05 + f.z * 0.6;
      const fall = theme.dunes ? [46, 7] : [-14, 34];
      let x = f.x * w + wind * fall[0] * f.z + Math.sin(time * 0.8 + f.s) * 14 - v.x * v.zoom * deep;
      let y = f.y * h + wind * fall[1] * (0.6 + f.z) - v.y * v.zoom * deep;
      x = v.l + ((x % w) + w) % w;
      y = v.t + ((y % h) + h) % h;
      ctx.globalAlpha = 0.3 + f.z * 0.4;
      ctx.beginPath(); ctx.ellipse(x, y, (1.4 + f.z * 2.2) * (theme.flakes === '#e8a04a' ? 1.8 : 1), 1.4 + f.z * 2.2, f.s + time, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- napisy ----------

  const text = (g, str, x, y, size, { align = 'left', color = '#fff', weight = 800 } = {}) => {
    g.font = `${weight} ${size}px Grandstander, sans-serif`;
    g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(14,20,50,.86)'; g.lineWidth = Math.max(3.4, size * 0.17); g.strokeText(str, x, y);
    g.fillStyle = color; g.fillText(str, x, y);
  };

  /** Imiona nad autami ludzi. Własne tylko na początku. */
  function tags(g, s, v, frame) {
    s.score.forEach((_, k) => {
      const c = s.cars[k];
      const own = k === v.k;
      const early = s.t < 200;
      if ((own && !early) || !v.sees(c.x, c.y, 10)) return;
      const [x, y] = v.at(c.x, c.y);
      if (x < v.l + 20 || x > v.r - 20) return;
      const bob = calm ? 0 : Math.sin(frame.time * 5) * 4;
      g.globalAlpha = own ? clamp((200 - s.t) / 40, 0, 1) : 1;
      text(g, own ? 'Ty' : frame.names[k] ?? '', x, y - 44 + (own ? bob : 0), own ? 27 : 19, { align: 'center', color: LIGHT[k] });
      if (own) { g.fillStyle = LIGHT[k]; g.strokeStyle = 'rgba(14,20,50,.86)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 10, y - 37 + bob); g.lineTo(x + 10, y - 37 + bob); g.lineTo(x, y - 25 + bob); g.closePath(); g.stroke(); g.fill(); }
      g.globalAlpha = 1;
    });
  }

  function hud(g, s, v, frame) {
    const c = s.cars[v.k];
    const pad = 26;
    const wide = views.length === 1;
    const l = v.l + pad;
    const top = v.t + 74;
    const place = c.f || ranking(s).indexOf(v.k) + 1;
    text(g, `${place}.`, l, top, 74, { weight: 900, color: place <= 3 ? '#ffd257' : '#ffffff' });
    const w = g.measureText(`${place}.`).width;
    text(g, `z ${FIELD}`, l + w + 8, top, 25, { color: '#cfdaf8' });
    const lap = clamp(c.l + 1, 1, LAPS);
    text(g, `Okrążenie ${lap} z ${LAPS}`, l, top + 32, 23);
    const time = s.t - s.since[v.k];
    text(g, c.f ? '' : clock(time), l, top + 60, 21, { color: '#dfe6fb', weight: 700 });
    if (s.best[v.k]) text(g, `najlepsze ${clock(s.best[v.k])}`, l, top + 84, 17, { color: '#b9c9f2', weight: 700 });
    if (place !== lastPlace && s.t > 60 && wide) { if (lastPlace && place < lastPlace && !c.f) audio.tone({ freq: 700 + (20 - place) * 22, to: 900 + (20 - place) * 22, dur: 0.07, type: 'triangle', gain: 0.045 }); lastPlace = place; }

    if (thumbs) gauges(g, c, l, top + 112, 1);
    else gauges(g, c, v.i ? v.r - 214 - 20 : l, v.b - (wide ? 46 : 52)); // prawy kadr ma wskaźniki po prawej, bo środek zajmuje mapa
    if (wide) minimap(g, s, v.r - (thumbs ? 290 : 150), thumbs ? v.t + 176 : v.b - 104);

    if (c.q > 26 && !c.f) {
      const [gx, gy] = v.at(track.main.x[c.g], track.main.y[c.g]);
      const a = Math.atan2(gy - v.cy, gx - v.cx);
      text(g, 'Wracaj na drogę', v.cx, v.cy - 112, 34, { align: 'center', color: '#ffb0a0', weight: 900 });
      g.save(); g.translate(v.cx + Math.cos(a) * 84, v.cy + Math.sin(a) * 84); g.rotate(a); g.fillStyle = '#ff6a58'; g.strokeStyle = 'rgba(14,20,50,.86)'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(26, 0); g.lineTo(-10, -18); g.lineTo(-2, 0); g.lineTo(-10, 18); g.closePath(); g.stroke(); g.fill(); g.restore();
    }
    // Nazwa trasy podczas odliczania
    if (frame.status === 'countdown' && s.t < 2 && game?.stages) bigText(g, game.stages[s.m].name, v.cx, v.cy + 214, { size: wide ? 60 : 44, room: (v.r - v.l) * 0.8, age: 9 });
    if (frame.status === 'countdown' && SAID[warmed]) { const [text, small] = SAID[warmed++]; bigText(g, text, v.cx, v.cy, { size: (small ? 42 : 70) * (wide ? 1 : 0.74), room: (v.r - v.l) * 0.86, warm: true }); }
    const b = banners[v.i];
    if (!b) return;
    b.age += frame.dt;
    if (b.age > b.life) { banners[v.i] = null; return; }
    const size = (b.small ? 42 : 70) * (wide ? 1 : 0.74);
    bigText(g, b.text, v.cx, v.cy - 176, { size, color: b.color, age: b.age, life: b.life, room: (v.r - v.l) * 0.86 });
    if (b.sub) { g.globalAlpha = clamp((b.life - b.age) * 4, 0, 1) * clamp(b.age * 5 - 0.6, 0, 1); text(g, b.sub, v.cx, v.cy - 176 + size * 0.86, size * 0.42, { align: 'center', color: '#fff3d4' }); g.globalAlpha = 1; }
  }

  /** Nitro i stan auta. */
  function gauges(g, c, x, y, down = -1) {
    const bar = (yy, k, colors, icon, w) => {
      g.fillStyle = 'rgba(14,20,50,.66)'; g.beginPath(); g.roundRect(x - 6, yy - 15, w + 50, 30, 15); g.fill();
      icon(x + 10, yy);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(x + 30, yy - 6, w, 12, 6); g.fill();
      if (k > 0.02) { const f = g.createLinearGradient(x + 30, 0, x + 30 + w, 0); f.addColorStop(0, colors[0]); f.addColorStop(1, colors[1]); g.fillStyle = f; g.beginPath(); g.roundRect(x + 30, yy - 6, Math.max(12, w * k), 12, 6); g.fill(); }
    };
    bar(y, c.b / NITRO, ['#ff7a3a', '#ffd257'], (ix, iy) => {
      g.fillStyle = c.b > 0 ? '#ffb14a' : '#77809f'; g.beginPath(); g.moveTo(ix, iy - 11); g.quadraticCurveTo(ix + 10, iy - 1, ix + 6, iy + 6); g.quadraticCurveTo(ix, iy + 12, ix - 6, iy + 6); g.quadraticCurveTo(ix - 9, iy, ix - 3, iy - 4); g.quadraticCurveTo(ix, iy - 6, ix, iy - 11); g.fill();
    }, 170);
    if (c.d > 8) bar(y + 36 * down, 1 - c.d / 100, c.d > 60 ? ['#ff5a4a', '#ff9a5a'] : ['#6fd3a0', '#b6f0c4'], (ix, iy) => wrench(g, ix, iy, 9, '#e8eefc'), 110);
  }

  function minimap(g, s, x, y) {
    const k = 0.058;
    const [w, h] = [track.w * k + 30, track.h * k + 24];
    g.fillStyle = 'rgba(14,20,50,.42)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 18); g.fill();
    g.save();
    g.translate(x - (track.w * k) / 2, y - (track.h * k) / 2);
    g.scale(k, k);
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(14,20,50,.75)'; g.lineWidth = 230; g.stroke(mini.main); g.lineWidth = 150; g.stroke(mini.alts);
    g.strokeStyle = '#8f9cc6'; g.lineWidth = 60; g.stroke(mini.alts);
    g.strokeStyle = '#f1f5ff'; g.lineWidth = 118; g.stroke(mini.main);
    g.strokeStyle = '#e8455e'; g.lineWidth = 60; g.stroke(mini.start);
    for (let i = FIELD - 1; i >= 0; i--) {
      const c = s.cars[i];
      const human = i < s.score.length;
      const own = views.some((v) => v.k === i);
      g.fillStyle = human ? PLAYER_COLORS[i] : '#5a6796';
      g.beginPath(); g.arc(c.x, c.y, human ? 105 : 56, 0, TAU); g.fill();
      if (human) { g.strokeStyle = own ? '#141d3d' : '#ffffff'; g.lineWidth = 36; g.stroke(); }
    }
    g.restore();
  }

  // ---------- małe obrazki ----------

  /** Stożek światła reflektorów. */
  function beamSprite() {
    const canvas = document.createElement('canvas');
    const make = () => {
      canvas.width = 380; canvas.height = 184;
      const g = canvas.getContext('2d');
      const f = g.createLinearGradient(0, 0, 380, 0);
      for (const [p, a] of [[0, 0.85], [0.25, 0.46], [0.65, 0.14], [1, 0]]) f.addColorStop(p, `rgba(255,236,190,${a})`);
      g.fillStyle = f; g.filter = 'blur(9px)';
      for (const y of [80, 104]) { g.beginPath(); g.moveTo(0, y - 6); g.lineTo(380, y - 78); g.lineTo(380, y + 78); g.lineTo(0, y + 6); g.fill(); }
    };
    make();
    return { canvas, reset() {} };
  }

  function grainTile() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const rand = seeded(77);
    for (let i = 0; i < 5200; i++) { g.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${0.05 + rand() * 0.13})` : `rgba(24,26,60,${0.04 + rand() * 0.11})`; const r = 0.6 + rand() * 1.5; g.fillRect(rand() * 256, rand() * 256, r * (1 + rand()), r); }
    let pattern = null;
    let owner = null;
    return { on(ctx) { if (owner !== ctx) { owner = ctx; pattern = ctx.createPattern(c, 'repeat'); pattern.setTransform(new DOMMatrix().scale(0.62)); } return pattern; } };
  }

  return { resize, event, draw, look: film };
}

const INK = { [OFF]: '#7d8cba', [ASPHALT]: '#14151f', [SNOW]: '#6b7bae', [ICE]: '#e9f8ff', [MUD]: '#38241a', [SAND]: '#8a5f3a', [TRAIL]: '#4c3a34', [SERVICE]: '#14151f' };
const SPRAY = { [ASPHALT]: 'rgba(196,202,220,.7)', [MUD]: 'rgba(120,86,56,.8)', [ICE]: 'rgba(232,246,255,.8)', [SERVICE]: 'rgba(196,202,220,.7)' };

function oilSpot(g) {
  const rand = seeded(9);
  const blob = (k) => { g.beginPath(); for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU; const r = (31 + Math.sin(a * 3) * 5 + Math.sin(a * 5 + 1) * 3.4) * k; g.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.92); } g.closePath(); };
  g.fillStyle = 'rgba(16,12,26,.4)'; blob(1.12); g.fill();
  const f = g.createRadialGradient(-8, -8, 2, 0, 0, 36); f.addColorStop(0, '#4a3a5c'); f.addColorStop(0.5, '#1b1526'); f.addColorStop(1, '#0c0a14');
  g.fillStyle = f; blob(1); g.fill();
  g.save(); g.clip(); g.lineWidth = 3; g.globalAlpha = 0.6;
  ['#6fe0ff', '#b48cff', '#ff8cc6', '#ffe08a'].forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.ellipse(-6, -7, 7 + i * 4.4, 5 + i * 3.2, 0.5, 2.9, 5.4); g.stroke(); });
  g.restore();
  g.fillStyle = '#15111f'; for (let i = 0; i < 8; i++) { const a = rand() * TAU; g.beginPath(); g.arc(Math.cos(a) * 38, Math.sin(a) * 33, 1.4 + rand() * 2.6, 0, TAU); g.fill(); }
}

function miniature(track) {
  const path = (road, from = 0, to = road.closed ? road.n : road.n - 1) => { const p = new Path2D(); for (let j = from; j <= to; j += 3) { const i = j % road.n; p.lineTo(road.x[i], road.y[i]); } const e = to % road.n; p.lineTo(road.x[e], road.y[e]); return p; };
  const alts = new Path2D();
  for (const a of track.alts) alts.addPath(path(a));
  const { main } = track;
  const start = new Path2D();
  start.moveTo(main.x[0] - main.dy[0] * 120, main.y[0] + main.dx[0] * 120); start.lineTo(main.x[0] + main.dy[0] * 120, main.y[0] - main.dx[0] * 120);
  return { main: path(main), alts, start };
}

// ---------- karty w menu ----------

const CARD = { town: '#6f7fb4', road: '#9fb2da', mountain: '#b98aa6', lake: '#3f6cab', mill: '#7d7460', forest: '#a5743a', oilfield: '#3d3a55', desert: '#dcae66', oasis: '#b8685c', bethlehem: '#33407c' };

/** Kształt trasy na karcie. hidden: jeszcze zamknięta. */
export function drawStage(canvas, index, { hidden = false } = {}) {
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  g.clearRect(0, 0, w, h);
  g.save();
  g.beginPath(); g.roundRect(0, 0, w, h, h * 0.09); g.clip();
  if (index === null) { g.fillStyle = '#4b568c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd257'; g.font = `900 ${h * 0.7}px Grandstander, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h * 0.56); g.restore(); return; }
  const track = trackAt(index);
  g.fillStyle = hidden ? '#2b355f' : CARD[track.theme]; g.fillRect(0, 0, w, h);
  const f = g.createLinearGradient(0, 0, w * 0.4, h); f.addColorStop(0, 'rgba(255,255,255,.28)'); f.addColorStop(1, 'rgba(10,14,50,.34)'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  const k = Math.min(w / (track.w + 160), h / (track.h + 160));
  g.translate(w / 2, h / 2); g.scale(k, k); g.translate(-track.w / 2, -track.h / 2);
  g.lineJoin = g.lineCap = 'round';
  const m = miniature(track);
  if (!hidden) { g.strokeStyle = 'rgba(14,20,50,.5)'; g.lineWidth = 330; g.stroke(m.main); g.strokeStyle = 'rgba(244,247,255,.6)'; g.lineWidth = 76; g.stroke(m.alts); }
  g.strokeStyle = hidden ? '#4a568c' : '#ffffff'; g.lineWidth = 190; g.stroke(m.main);
  if (!hidden) { g.strokeStyle = '#e8455e'; g.lineWidth = 90; g.stroke(m.start); }
  g.restore();
  if (hidden) padlock(g, w / 2, h / 2, h * 0.17);
}

function padlock(g, x, y, r) {
  g.save(); g.translate(x, y); g.strokeStyle = '#c4cff2'; g.lineWidth = r * 0.34; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-r * 0.56, 0); g.lineTo(-r * 0.56, -r * 0.5); g.arc(0, -r * 0.5, r * 0.56, Math.PI, 0); g.lineTo(r * 0.56, 0); g.stroke();
  g.fillStyle = '#c4cff2'; g.beginPath(); g.roundRect(-r, -r * 0.1, r * 2, r * 1.5, r * 0.3); g.fill(); g.fillStyle = '#2b355f'; g.beginPath(); g.arc(0, r * 0.5, r * 0.24, 0, TAU); g.fill(); g.restore();
}

/** Auto na karcie w garażu. */
export function drawCar(canvas, index, { hidden = false } = {}) {
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  g.clearRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h * 0.52);
  g.scale(w / 66, w / 66);
  g.rotate(-0.32);
  g.save(); g.translate(1.6, 3); g.fillStyle = 'rgba(6,8,30,.4)'; g.beginPath(); g.ellipse(0, 0, 25, 13, 0, 0, TAU); g.fill(); g.restore();
  paintCar(g, index, PLAYER_COLORS[0]);
  if (hidden) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(38,48,92,.9)'; g.fillRect(-60, -60, 120, 120); }
  g.restore();
}
