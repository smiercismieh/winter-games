// Skoki: świt nad morzem mgieł. Dalekie plany są malowane raz, a skocznia co klatkę, bo kamera za nią jedzie.
import { Sprites, glowSprite, seeded } from '/core/fx.js';
import { END, GATE, M, POINT_K, angleAt, ground, spotAt } from './hill.js';

const TAU = Math.PI * 2;
const INK = '#2c2444';
const LOW = ground(END); // poziom wybiegu
const STAND = [128 * M, 258 * M]; // trybuny za bandą
/** Zbocze pod rozbiegiem, na którym stoi drewniana konstrukcja. */
const bank = (x) => ground(0.1) + 6 + x * 0.24 + Math.sin(x * 0.006) * 10;

const wave = (x, len, phase) => Math.sin((x / len) * TAU + phase) * 0.7 + Math.sin((x / len) * TAU * 2.3 + phase * 2) * 0.3;
const mix = (a, b, t) => a + (b - a) * t;

/** Dalekie plany. p: o ile jadą za kamerą w poziomie i w pionie. */
const LAYERS = [
  { p: [0.018, 0.014], paint: paintPeaks },
  { p: [0.045, 0.03], paint: paintIslands },
  { p: [0.12, 0.085], paint: paintForest },
];

export class Scenery {
  constructor() {
    this.sprites = new Sprites();
    this.small = new Sprites();
    this.warm = glowSprite('rgba(255,206,130,.9)');
    const rnd = seeded(77);
    this.trees = [];
    for (let x = -1500; x < END + 1500; x += 62 + rnd() * 120) {
      const m = x / M;
      if ((m > 78 && m < 93) || (x > STAND[0] - 60 && x < STAND[1] + 40) || (x > -80 && x < 90)) continue;
      this.trees.push({ x, h: 120 + rnd() * 130, kind: (rnd() * 4) | 0, dy: 4 + rnd() * 16 });
    }
    this.front = [];
    for (let x = -1500; x < END + 1500; x += 70 + rnd() * 150) this.front.push({ x, h: 120 + rnd() * 120, kind: (rnd() * 4) | 0, dy: rnd() * 270 });
    this.front.sort((a, b) => a.dy - b.dy);
    this.blur = Array.from({ length: 26 }, (_, i) => ({ x: i * 520 + rnd() * 300, h: 280 + rnd() * 160, kind: (rnd() * 2) | 0 }));
  }

  resize(cam) {
    this.cam = cam;
    this.sprites.reset(cam.px);
    this.small.reset(cam.px * 0.5);
    const w = cam.right - cam.left;
    const h = cam.bottom - cam.top;
    this.layers = LAYERS.map(({ p, paint }) => {
      const c = document.createElement('canvas');
      const wide = w + (END - GATE) * p[0] + 40;
      const tall = h + (LOW - ground(GATE)) * p[1] + 40;
      const px = cam.px * 0.75; // dalekie plany i tak są miękkie
      c.width = Math.ceil(wide * px);
      c.height = Math.ceil(tall * px);
      const g = c.getContext('2d');
      g.setTransform(px, 0, 0, px, -cam.left * px, -cam.top * px);
      paint(g, { left: cam.left, right: cam.left + wide, top: cam.top, bottom: cam.top + tall });
      return { c, p, wide, tall };
    });
  }

  drawFar(ctx, view) {
    const { cam } = this;
    for (const { c, p, wide, tall } of this.layers) {
      const dx = Math.max(0, Math.min(END - GATE, view.x - GATE)) * p[0];
      const dy = Math.max(0, Math.min(LOW - ground(GATE), view.y - ground(GATE))) * p[1];
      ctx.drawImage(c, cam.left - dx, cam.top - dy, wide, tall);
    }
  }

  /** Śnieg w cieniu skoczni, ten sam pod rozbiegiem i przed zeskokiem. */
  slope(ctx, view) {
    const g = ctx.createLinearGradient(0, view.top + (view.bottom - view.top) * 0.3, 0, view.bottom);
    g.addColorStop(0, '#cbc4e4');
    g.addColorStop(1, '#7f8cc6');
    return g;
  }

  fir(ctx, kind, x, y, h) {
    this.sprites.draw(ctx, `fir${kind}`, [-70, -204, 70, 8], (g) => paintFir(g, 200, seeded(kind * 31 + 5)), x, y, h / 200);
  }

  /** Wszystko, co stoi za zeskokiem. */
  drawBehind(ctx, view, s, time, joy) {
    const seen = (x, pad) => x > view.left - pad && x < view.right + pad;
    // Zbocze pod rozbiegiem
    if (view.left < 60) {
      ctx.fillStyle = this.slope(ctx, view);
      ctx.beginPath();
      ctx.moveTo(view.left - 20, view.bottom + 50);
      for (let x = view.left - 20; x < 40; x += 30) ctx.lineTo(x, bank(x));
      ctx.lineTo(40, bank(0));
      ctx.lineTo(40, view.bottom + 50);
      ctx.fill();
    }
    for (const t of this.trees) if (seen(t.x, 90)) this.fir(ctx, t.kind, t.x, (t.x < 0 ? bank(t.x) : ground(t.x)) + t.dy, t.h);
    if (seen(85.5 * M, 160)) this.sprites.draw(ctx, 'tower', [-75, -330, 75, 30], paintTower, 85.5 * M, ground(85.5 * M) + 8);
    this.drawCrowd(ctx, view, time, joy);
  }

  drawCrowd(ctx, view, time, joy) {
    const step = 210;
    for (let k = 0, x = STAND[0]; x < STAND[1]; x += step, k++) {
      if (x + step < view.left - 40 || x > view.right + 40) continue;
      const y = ground(x + step / 2);
      const tilt = angleAt(x + step / 2);
      ctx.save();
      ctx.translate(x + step / 2, y);
      ctx.rotate(tilt * 0.92);
      for (let row = 2; row >= 0; row--) {
        const phase = time * (3.2 + joy * 7) + k * 1.9 + row * 2.1;
        const hop = Math.abs(Math.sin(phase)) * (1.5 + joy * 13);
        const up = joy > 0.35 && Math.sin(phase * 0.5) > -0.4 ? 1 : 0;
        const kind = (k * 3 + row * 5) % 6;
        this.sprites.draw(ctx, `fans${kind}${up}`, [-118, -74, 118, 6], (g) => paintFans(g, kind, up), (row % 2) * 14, -42 - row * 27 - hop);
      }
      this.sprites.draw(ctx, `board${k % 3}`, [-108, -36, 108, 8], (g) => paintBoard(g, k % 3), 0, -14);
      ctx.restore();
      if (k % 2 === 0) this.drawFlag(ctx, x + 20, ground(x + 20) - 60, time, k, joy);
    }
  }

  drawFlag(ctx, x, y, time, k, joy) {
    const colors = [['#ffffff', '#dc3550'], ['#ffd257', '#2f8f83'], ['#8465e0', '#ffffff']][(k / 2) % 3];
    ctx.strokeStyle = '#6b5266';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x, y - 84); ctx.stroke();
    colors.forEach((color, half) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      const at = (t) => Math.sin(time * (4 + joy * 4) - t * 4.2 + k) * 5 * t;
      for (let i = 0; i <= 8; i++) ctx.lineTo(x + (i / 8) * 74, y - 82 + half * 21 + at(i / 8));
      for (let i = 8; i >= 0; i--) ctx.lineTo(x + (i / 8) * 74, y - 60 + half * 21 + at(i / 8));
      ctx.fill();
    });
  }

  /** Zeskok widziany lekko z góry: pas śniegu z liniami odległości. skew: przesunięcie o jeden tor, lanes: ile torów. */
  drawHill(ctx, view, { skew, lanes, best }) {
    const [sx, sy] = [skew[0] * lanes, skew[1] * lanes];
    const from = Math.max(0, view.left - 60);
    const to = Math.min(END + 1400, view.right + 160);
    if (to <= 0) return;
    const step = 26;
    const start = Math.floor(from / step) * step;
    const edge = (ox, oy, back) => {
      const list = [];
      for (let x = start; x <= to; x += step) list.push([x + ox, ground(Math.max(0.1, x)) + oy]);
      for (const [x, y] of back ? list.reverse() : list) ctx.lineTo(x, y);
    };
    // Stok przed skocznią, aż do dołu kadru
    ctx.fillStyle = this.slope(ctx, view);
    ctx.beginPath();
    edge(sx, sy + 8);
    ctx.lineTo(to + 200, view.bottom + 60);
    ctx.lineTo(Math.min(start + sx, view.left) - 60, view.bottom + 60);
    ctx.fill();
    // Powierzchnia zeskoku: im bliżej widza, tym więcej światła
    const c = ctx.createLinearGradient(view.left, 0, view.right, 0);
    c.addColorStop(0, '#dcd8ee');
    c.addColorStop(0.55, '#f1e6ec');
    c.addColorStop(1, '#fff0e0');
    ctx.fillStyle = c;
    ctx.beginPath();
    edge(0, -7);
    edge(sx, sy, true);
    ctx.fill();
    ctx.lineCap = 'butt';
    // Ślady ratraka
    ctx.strokeStyle = 'rgba(150,146,200,.2)';
    ctx.lineWidth = 2;
    for (let j = 1; j < lanes * 2; j++) {
      ctx.beginPath();
      const k = j / (lanes * 2);
      edge(sx * k, sy * k - 3);
      ctx.stroke();
    }
    // Linie odległości
    for (let m = 50; m <= 160; m += 10) {
      const x = spotAt(m);
      if (x < from - 120 || x > to + 120) continue;
      const y = ground(x);
      const main = m === POINT_K;
      ctx.strokeStyle = main ? 'rgba(220,53,80,.9)' : 'rgba(86,116,196,.55)';
      ctx.lineWidth = main ? 7 : 4;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + sx, y + sy); ctx.stroke();
      this.sprites.draw(ctx, `m${m}`, [-26, -20, 26, 34], (g) => paintMark(g, m, main), x + sx - 8, y + sy + 25, 1.15);
    }
    if (best) {
      const x = spotAt(best);
      if (x > from - 200 && x < to + 200) {
        const y = ground(x);
        ctx.save();
        ctx.strokeStyle = '#f0a51c';
        ctx.lineWidth = 6;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + sx, y + sy); ctx.stroke();
        ctx.restore();
      }
    }
    // Zielona krawędź z gałązek po obu stronach
    this.twigs(ctx, from, to, 0, -8);
    this.twigs(ctx, from, to, sx, sy + 2);
  }

  twigs(ctx, from, to, ox, oy) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [w, color, lift] of [[7, '#2d5a55', 0], [3, '#4e8a78', -3]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.setLineDash([9, 17]);
      ctx.lineDashOffset = Math.max(0, from);
      ctx.beginPath();
      for (let x = Math.max(0.1, from); x <= to; x += 26) ctx.lineTo(x + ox, ground(x) + oy + lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Rozbieg na drewnianym rusztowaniu. */
  drawInrun(ctx, view, { skew, lanes, flag, time }) {
    if (view.left > 80) return;
    const [sx, sy] = [skew[0] * lanes, skew[1] * lanes];
    const top = GATE - 120;
    ctx.save();
    ctx.lineCap = 'butt';
    // Nogi i zastrzały: dalszy rząd ciemniejszy
    for (const [ox, oy, wood, w] of [[0, 0, '#5b4459', 11], [sx, sy, '#8f6655', 14]]) {
      ctx.strokeStyle = wood;
      ctx.lineWidth = w;
      for (let x = top + 20; x <= -10; x += 118) {
        const [y0, y1] = [ground(x) + oy, bank(x) + oy + 16];
        ctx.beginPath(); ctx.moveTo(x + ox, y0); ctx.lineTo(x + ox, y1); ctx.stroke();
        if (x + 118 <= 20) {
          ctx.lineWidth = w * 0.5;
          const [n0, n1] = [ground(Math.min(-1, x + 118)) + oy, bank(x + 118) + oy + 16];
          ctx.beginPath(); ctx.moveTo(x + ox, y1 - 8); ctx.lineTo(x + 118 + ox, n0 + 14); ctx.moveTo(x + ox, y0 + 14); ctx.lineTo(x + 118 + ox, n1 - 8); ctx.stroke();
          ctx.lineWidth = w;
        }
      }
    }
    const line = (ox, oy, back) => {
      const list = [];
      for (let x = top; x < 0; x += 22) list.push([x + ox, ground(x) + oy]);
      list.push([ox, oy]);
      for (const [x, y] of back ? list.reverse() : list) ctx.lineTo(x, y);
    };
    // Bok pomostu
    ctx.fillStyle = '#7a5550';
    ctx.beginPath(); line(sx, sy); line(sx, sy + 20, true); ctx.fill();
    ctx.strokeStyle = 'rgba(50,30,50,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); line(sx, sy + 10); ctx.stroke();
    // Czoło progu
    ctx.fillStyle = '#5f4152';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx, sy); ctx.lineTo(sx, sy + 34); ctx.lineTo(0, 34); ctx.fill();
    // Śnieg na rozbiegu i lodowe tory
    const g = ctx.createLinearGradient(top, 0, 0, 0);
    g.addColorStop(0, '#e6dff0');
    g.addColorStop(1, '#fff3e6');
    ctx.fillStyle = g;
    ctx.beginPath(); line(0, -4); line(sx, sy, true); ctx.fill();
    for (let j = 0; j < lanes; j++) {
      const k = (j + 0.5) / lanes;
      for (const d of [-3.4, 3.4]) {
        ctx.strokeStyle = 'rgba(96,124,196,.6)';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); line(sx * k, sy * k - 2 + d); ctx.stroke();
      }
    }
    // Próg zaznaczony na czerwono, żeby było widać, gdzie się wybić
    ctx.fillStyle = '#e2384f';
    ctx.beginPath(); ctx.moveTo(-16, -7); ctx.lineTo(0, -4); ctx.lineTo(sx, sy); ctx.lineTo(sx - 16, sy - 3); ctx.fill();
    ctx.restore();
    this.twigsOnRun(ctx, sx, sy);
    this.sprites.draw(ctx, 'hut', [-170, -190, 60, 60], paintHut, GATE - 62, ground(GATE - 62) + 8);
    drawCoach(ctx, -4.4 * M, ground(-4.4 * M) - 6, flag, time);
  }

  twigsOnRun(ctx, sx, sy) {
    ctx.save();
    ctx.setLineDash([10, 16]);
    ctx.lineCap = 'round';
    for (const [w, color, lift] of [[7, '#2d5a55', 0], [3, '#4e8a78', -3]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let x = GATE + 30; x < -20; x += 22) ctx.lineTo(x + sx, ground(x) + sy + lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Las przed skocznią. Rośnie na tyle nisko, żeby nigdy nie zasłonić zeskoku. */
  drawFront(ctx, view, depth) {
    for (const t of this.front) {
      if (t.x < view.left - 90 || t.x > view.right + 90) continue;
      const y = (t.x < 0 ? Math.max(bank(t.x), ground(t.x)) + 40 : ground(t.x)) + depth + 46 + t.h + t.dy;
      if (y - t.h > view.bottom) continue;
      this.fir(ctx, t.kind, t.x, y, t.h);
    }
  }

  /** Czubki świerków tuż przed kamerą. Migają u dołu kadru i dają poczucie pędu. */
  drawNear(ctx, cam, view, speed) {
    const k = Math.min(1, speed / 500) * 0.75;
    if (k <= 0.05) return;
    ctx.save();
    ctx.globalAlpha = k;
    for (const t of this.blur) {
      const x = ((t.x - view.x * 1.7) % 9000 + 18000) % 9000 - 2000;
      if (x < cam.left - 160 || x > cam.right + 160) continue;
      this.small.draw(ctx, `near${t.kind}`, [-110, -330, 110, 10], (g) => { g.filter = 'blur(5px)'; paintShade(g, 310, seeded(t.kind + 3)); }, x, cam.bottom + t.h * 0.62, t.h / 310);
    }
    ctx.restore();
  }
}

// ---------- dalekie plany ----------

function paintPeaks(g, box) {
  const base = 470;
  const edge = (x) => 352 - Math.max(0, wave(x, 760, 0.6)) * 92 - Math.abs(Math.sin(x * 0.021)) * 26 - Math.abs(Math.sin(x * 0.057 + 1)) * 11;
  const c = g.createLinearGradient(0, 240, 0, base);
  c.addColorStop(0, '#b98fae');
  c.addColorStop(0.6, '#e0a69a');
  c.addColorStop(1, '#ffd9ac');
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(box.left, base + 60);
  for (let x = box.left; x <= box.right; x += 6) g.lineTo(x, edge(x));
  g.lineTo(box.right, base + 60);
  g.fill();
  // Śnieg w żlebach po stronie słońca
  const rnd = seeded(12);
  for (let x = box.left; x < box.right; x += 13 + rnd() * 20) {
    const y = edge(x);
    if (y > 326) continue;
    const h = (336 - y) * (0.4 + rnd() * 0.6);
    g.fillStyle = `rgba(255,236,220,${0.18 + rnd() * 0.3})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, edge(x + 16)); g.lineTo(x + 20 + h * 0.3, y + h); g.lineTo(x + 9, y + h * 0.6); g.fill();
  }
}

const soft = (g, x, y, r, color, flat) => {
  const c = g.createRadialGradient(0, 0, 0, 0, 0, r);
  c.addColorStop(0, color);
  c.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.save();
  g.translate(x, y);
  g.scale(1, flat);
  g.fillStyle = c;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
};

/** Grzbiety wystające z mgły jak wyspy. */
function paintIslands(g, box) {
  const rnd = seeded(8);
  const ridge = (y, amp, len, phase, top, low, trees) => {
    const edge = (x) => y - wave(x, len, phase) * amp;
    const c = g.createLinearGradient(0, y - amp, 0, y + amp * 1.5);
    c.addColorStop(0, top);
    c.addColorStop(1, low);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(box.left, box.bottom);
    for (let x = box.left; x <= box.right; x += 8) g.lineTo(x, edge(x));
    g.lineTo(box.right, box.bottom);
    g.fill();
    g.beginPath();
    for (let x = box.left; x < box.right; x += trees * (0.5 + rnd())) {
      const h = trees * (1.4 + rnd() * 1.6);
      g.moveTo(x - h * 0.24, edge(x) + 3); g.lineTo(x, edge(x) - h); g.lineTo(x + h * 0.24, edge(x) + 3);
    }
    g.fill();
  };
  const fog = (y, n, r, a) => {
    for (let i = 0; i < n; i++) soft(g, box.left + rnd() * (box.right - box.left), y + (rnd() - 0.5) * 26, r * (0.6 + rnd()), i % 3 ? `rgba(255,236,218,${a})` : `rgba(244,206,206,${a})`, 0.2);
  };
  fog(410, 34, 190, 0.5);
  ridge(424, 40, 690, 2.2, '#9a7fae', '#f0b9a6', 7);
  fog(462, 40, 230, 0.6);
  ridge(492, 40, 860, 4.6, '#6f6ba6', '#d9a5b0', 11);
  fog(545, 50, 250, 0.62);
  const c = g.createLinearGradient(0, 520, 0, 760);
  c.addColorStop(0, 'rgba(250,222,212,0)');
  c.addColorStop(0.5, 'rgba(238,212,220,.95)');
  c.addColorStop(1, '#c9bfe0');
  g.fillStyle = c;
  g.fillRect(box.left, 520, box.right - box.left, box.bottom - 520);
  fog(610, 44, 260, 0.5);
  fog(690, 40, 280, 0.35);
}

/** Bliższy las, do którego kamera zjeżdża razem ze skoczkami. */
function paintForest(g, box) {
  const rnd = seeded(41);
  for (const [y, amp, len, phase, color, size] of [[735, 46, 980, 1.2, '#7f83bd', 16], [800, 40, 760, 3.8, '#59649f', 25]]) {
    const edge = (x) => y - wave(x, len, phase) * amp;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(box.left, box.bottom);
    for (let x = box.left; x <= box.right; x += 10) g.lineTo(x, edge(x));
    g.lineTo(box.right, box.bottom);
    g.fill();
    for (let x = box.left; x < box.right; x += size * (0.35 + rnd() * 0.6)) {
      const h = size * (1.8 + rnd() * 2);
      const b = edge(x) + 5;
      g.beginPath();
      for (let i = 0; i < 3; i++) { const t = i / 3; const w = h * 0.25 * (1 - t * 0.6); g.moveTo(x - w, b - h * t * 0.75); g.lineTo(x, b - h * (0.46 + t * 0.54)); g.lineTo(x + w, b - h * t * 0.75); }
      g.fill();
    }
    for (let i = 0; i < 24; i++) soft(g, box.left + rnd() * (box.right - box.left), y + 30 + rnd() * 50, 150 + rnd() * 120, 'rgba(236,214,226,.34)', 0.2);
  }
}

// ---------- to, co stoi na skoczni ----------

function paintFir(g, h, rnd) {
  g.fillStyle = '#3a2b45';
  g.fillRect(-h * 0.03, -h * 0.1, h * 0.06, h * 0.12);
  for (let i = 0; i < 6; i++) {
    const t = i / 6;
    const by = -h * 0.06 - t * h * 0.78;
    const bw = h * 0.29 * (1 - t * 0.8);
    const th = h * 0.27 * (1 - t * 0.25);
    const tilt = (rnd() - 0.5) * h * 0.02;
    const shape = () => {
      g.beginPath();
      g.moveTo(tilt, by - th);
      g.quadraticCurveTo(bw * 0.36, by - th * 0.36, bw, by);
      g.quadraticCurveTo(bw * 0.5, by + th * 0.14, 0, by + th * 0.04);
      g.quadraticCurveTo(-bw * 0.5, by + th * 0.14, -bw, by);
      g.quadraticCurveTo(-bw * 0.36, by - th * 0.36, tilt, by - th);
    };
    const c = g.createLinearGradient(-bw, 0, bw, 0);
    c.addColorStop(0, '#2b3f6d');
    c.addColorStop(0.6, '#3b5a80');
    c.addColorStop(1, '#8a7b8c'); // od wschodu łapie słońce
    g.fillStyle = c;
    shape();
    g.fill();
    g.fillStyle = i % 2 ? '#f4eaf2' : '#fff1e6';
    g.beginPath();
    g.moveTo(tilt, by - th);
    g.quadraticCurveTo(bw * 0.36, by - th * 0.36, bw, by);
    g.quadraticCurveTo(bw * 0.6, by - th * 0.04, bw * 0.44, by - th * 0.2);
    g.quadraticCurveTo(bw * 0.28, by - th * 0.12, bw * 0.16, by - th * 0.42);
    g.quadraticCurveTo(-bw * 0.06, by - th * 0.4, tilt, by - th);
    g.fill();
  }
}

function paintShade(g, h, rnd) {
  g.fillStyle = '#1d2450';
  for (let i = 0; i < 7; i++) {
    const t = i / 7;
    const by = -t * h * 0.82;
    const bw = h * 0.3 * (1 - t * 0.82) * (0.9 + rnd() * 0.2);
    g.beginPath(); g.moveTo(0, by - h * 0.26); g.quadraticCurveTo(bw * 0.3, by - h * 0.06, bw, by); g.lineTo(-bw, by); g.quadraticCurveTo(-bw * 0.3, by - h * 0.06, 0, by - h * 0.26); g.fill();
  }
}

function paintMark(g, m, main) {
  g.fillStyle = '#6b4c55';
  g.fillRect(-2.5, 6, 5, 26);
  g.beginPath();
  g.roundRect(-23, -17, 46, 25, 6);
  g.fillStyle = main ? '#dc3550' : '#fffaf2';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
  g.fill();
  g.fillStyle = main ? '#ffffff' : '#3d4a86';
  g.font = '900 19px Grandstander, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(m), 0, -2.5);
}

/** Wieża sędziów. */
function paintTower(g) {
  g.strokeStyle = '#5f4456';
  g.lineWidth = 9;
  for (const x of [-46, 46]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x * 0.86, -170); g.stroke(); }
  g.lineWidth = 5;
  for (const [a, b] of [[10, -80], [-80, -165]]) { g.beginPath(); g.moveTo(-45, a); g.lineTo(43, b); g.moveTo(45, a); g.lineTo(-43, b); g.stroke(); }
  for (let f = 0; f < 2; f++) {
    const y = -190 - f * 62;
    g.fillStyle = f ? '#8c6257' : '#7b5550';
    g.fillRect(-60, y - 30, 120, 62);
    g.strokeStyle = 'rgba(40,24,48,.3)';
    g.lineWidth = 2;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(-60, y - 30 + i * 10); g.lineTo(60, y - 30 + i * 10); g.stroke(); }
    for (let i = 0; i < 3; i++) {
      const c = g.createLinearGradient(0, y - 18, 0, y + 8);
      c.addColorStop(0, '#ffe7a8');
      c.addColorStop(1, '#ffb95f');
      g.fillStyle = c;
      g.fillRect(-48 + i * 34, y - 18, 26, 24);
      g.fillStyle = '#5b4158';
      g.beginPath(); g.arc(-35 + i * 34, y + 1, 7, Math.PI, TAU); g.fill();
      g.fillRect(-42 + i * 34, y + 1, 14, 5);
    }
    g.fillStyle = '#fdf6f6';
    g.fillRect(-64, y + 29, 128, 5);
  }
  g.fillStyle = '#fff6ef';
  g.beginPath(); g.moveTo(-74, -280); g.quadraticCurveTo(-40, -318, 0, -322); g.quadraticCurveTo(40, -318, 74, -280); g.quadraticCurveTo(0, -292, -74, -280); g.fill();
}

/** Chata na szczycie, z której wychodzą skoczkowie. */
function paintHut(g) {
  g.fillStyle = '#6d4b52';
  g.fillRect(-140, -112, 128, 122);
  g.strokeStyle = 'rgba(40,24,48,.35)';
  g.lineWidth = 2;
  for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(-140, -112 + i * 13); g.lineTo(-12, -112 + i * 13); g.stroke(); }
  g.fillStyle = '#ffcf7a';
  g.fillRect(-118, -84, 34, 32);
  g.fillStyle = '#6d4b52';
  g.fillRect(-103, -84, 4, 32); g.fillRect(-118, -70, 34, 4);
  g.fillStyle = '#3b2940';
  g.fillRect(-62, -88, 40, 98);
  g.fillStyle = '#fff4ea';
  g.beginPath(); g.moveTo(-160, -106); g.lineTo(-82, -172); g.quadraticCurveTo(-76, -178, -70, -172); g.lineTo(8, -106); g.quadraticCurveTo(-76, -122, -160, -106); g.fill();
}

const COATS = ['#dc3550', '#2f8f83', '#e8a02a', '#6a55c8', '#3f74b8', '#c7527f'];
const FACES = ['#f0c6a4', '#c98f68', '#efe3d6', '#a9836d'];

/** Kibice: rządek zwierzaków w czapkach i szalikach. up: ręce w górze. */
function paintFans(g, kind, up) {
  const rnd = seeded(kind * 13 + 2);
  for (let i = 0; i < 9; i++) {
    const x = -100 + i * 25 + rnd() * 6;
    const y = -rnd() * 6;
    const coat = COATS[(rnd() * 6) | 0];
    const hat = COATS[(rnd() * 6) | 0];
    const face = FACES[(rnd() * 4) | 0];
    if (up && rnd() > 0.3) {
      g.strokeStyle = coat;
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 7, y - 14); g.lineTo(x - 13, y - 42); g.moveTo(x + 7, y - 14); g.lineTo(x + 13, y - 42); g.stroke();
      if (rnd() > 0.6) { g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 13, y - 44); g.lineTo(x + 13, y - 44); g.stroke(); g.strokeStyle = '#dc3550'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - 13, y - 42.5); g.lineTo(x + 13, y - 42.5); g.stroke(); }
    }
    g.fillStyle = coat;
    g.beginPath(); g.roundRect(x - 11, y - 20, 22, 30, 8); g.fill();
    g.fillStyle = face;
    const long = rnd() > 0.6;
    if (long) for (const d of [-5, 5]) { g.beginPath(); g.ellipse(x + d, y - 44, 3.4, 10, d * 0.02, 0, TAU); g.fill(); } else for (const d of [-7, 7]) { g.beginPath(); g.arc(x + d, y - 37, 4, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(x, y - 28, 9.5, 0, TAU); g.fill();
    g.fillStyle = hat;
    g.beginPath(); g.arc(x, y - 30, 9.8, Math.PI, TAU); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x, y - 41, 3, 0, TAU); g.fill();
    g.fillRect(x - 10, y - 20, 20, 5);
    g.fillStyle = INK;
    g.beginPath(); g.arc(x - 3.4, y - 27, 1.5, 0, TAU); g.arc(x + 3.4, y - 27, 1.5, 0, TAU); g.fill();
    if (up) { g.beginPath(); g.ellipse(x, y - 22.5, 2.4, 2.8, 0, 0, TAU); g.fill(); }
  }
}

function paintBoard(g, k) {
  g.fillStyle = ['#c8374c', '#2c7f78', '#5b49b0'][k];
  g.beginPath(); g.roundRect(-106, -32, 212, 38, 5); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.fillRect(-106, -35, 212, 6);
  g.fillStyle = '#fffaf2';
  g.font = '900 24px Grandstander, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(['GORLICJADA', 'MAGURA', 'LEĆ, LEĆ!'][k], 0, -9);
}

/** Trener borsuk przy progu. flag: 0 chorągiewka w górze, 1 opuszczona. */
function drawCoach(ctx, x, y, flag, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  // Podest
  ctx.fillStyle = '#7a5550';
  ctx.fillRect(-26, 0, 52, 8);
  ctx.beginPath(); ctx.roundRect(-15, -44, 30, 46, 11); ctx.stroke(); ctx.fillStyle = '#35609c'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-15, -26, 30, 5);
  ctx.beginPath(); ctx.arc(0, -56, 15, 0, TAU); ctx.stroke(); ctx.fillStyle = '#f4eee8'; ctx.fill();
  ctx.fillStyle = '#4b4257';
  ctx.beginPath(); ctx.ellipse(-7, -56, 4, 11, 0.15, 0, TAU); ctx.ellipse(7, -56, 4, 11, -0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-6.5, -57, 2, 0, TAU); ctx.arc(6.5, -57, 2, 0, TAU); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(0, -48, 3.6, 2.8, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -60, 15.5, Math.PI, TAU); ctx.closePath(); ctx.stroke(); ctx.fillStyle = '#dc3550'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -77, 5, 0, TAU); ctx.fill();
  // Ręka z chorągiewką opada na znak startu
  const a = mix(-2.75 + Math.sin(time * 2.2) * 0.06, -0.7, flag);
  ctx.translate(-10, -36);
  ctx.rotate(a + Math.PI);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.lineWidth = 13; ctx.stroke(); ctx.lineWidth = 8; ctx.strokeStyle = '#35609c'; ctx.stroke();
  ctx.strokeStyle = '#6b4c55';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, -78); ctx.stroke();
  ctx.fillStyle = '#ffd257';
  ctx.beginPath(); ctx.moveTo(0, -78); ctx.quadraticCurveTo(20, -84 + Math.sin(time * 9) * 3, 40, -74); ctx.lineTo(38, -48); ctx.quadraticCurveTo(18, -58 + Math.sin(time * 9) * 3, 0, -50); ctx.fill();
  ctx.restore();
}
