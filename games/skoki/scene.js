// Krajobraz skoczni: dalekie plany są malowane raz na konkurs, a sama skocznia co klatkę, bo kamera za nią jedzie.
import { Sprites, glowSprite, seeded } from '/core/fx.js';
import { M, hillAt } from './hill.js';
import { THEMES } from './themes.js';

const TAU = Math.PI * 2;
const INK = '#1f1a38';
/** Zeskok widać lekko z góry, więc ma dwie krawędzie: dalszą i bliższą. SKEW to przesunięcie bliższej, SHIFT tor skoczka. */
const SKEW = [-150, 122];
export const SHIFT = [-78, 60];
const RUNWAY = [-62, 48]; // to samo dla węższego rozbiegu
const TOWER = [-75, -330, 75, 30];
const LINE = '#35e27c'; // zielona linia: tyle trzeba skoczyć, żeby prowadzić

const wave = (x, len, phase) => Math.sin((x / len) * TAU + phase) * 0.7 + Math.sin((x / len) * TAU * 2.3 + phase * 2) * 0.3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Dalekie plany. travel: o ile przesuną się w poziomie i w pionie od belki do końca wybiegu, res: ostrość. */
const LAYERS = [
  { travel: [150, 40], res: 0.7, paint: paintPeaks },
  { travel: [340, 90], res: 0.7, paint: paintRidges },
  { travel: [760, 250], res: 0.75, paint: paintForest },
];

export class Scenery {
  constructor() {
    this.sprites = new Sprites();
    this.small = new Sprites();
    this.index = -1;
    this.cam = null;
  }

  /** Nowy konkurs, nowa skocznia. */
  setup(index) {
    if (index === this.index) return;
    this.index = index;
    this.theme = THEMES[index];
    this.hill = hillAt(index);
    const { theme, hill } = this;
    const { k, hs, end, gate } = hill;
    this.low = hill.ground(end);
    this.high = hill.ground(gate);
    this.stand = [hill.spot(hs * 1.06), end + 900]; // trybuny ciągną się za linią HS
    this.tower = hill.spot(k * 0.74);
    this.near = hill.ground(0.1);
    this.lamp = theme.lamps && glowSprite(`rgb(${theme.lamps.map((c) => Math.round(Math.min(1, c * 0.86) * 255)).join(',')})`, 96);
    const rnd = seeded(77 + index * 13);
    this.trees = [];
    for (let x = gate - 900; x < this.stand[0] - 40; x += 58 + rnd() * 120) {
      if (Math.abs(x - this.tower) < 130 || (x > -110 && x < 110) || (theme.barn && Math.abs(x - 15 * M) < 220)) continue;
      this.trees.push({ x, h: 130 + rnd() * 150, kind: (rnd() * 4) | 0, dy: 2 + rnd() * 10 });
    }
    this.front = [];
    for (let x = gate - 900; x < end + 1500; x += 90 + rnd() * 190) this.front.push({ x, h: 120 + rnd() * 120, kind: (rnd() * 4) | 0, dy: rnd() * 270 });
    const signs = [k, hs].map((m) => hill.spot(m) + SKEW[0]);
    this.front = this.front.filter((t) => signs.every((x) => Math.abs(t.x - x) > 110)).sort((a, b) => a.dy - b.dy); // tabliczek nic nie zasłania
    this.masts = [];
    if (theme.lamps) for (let x = gate + 90; x < end + 800; x += 640) if (Math.abs(x - this.tower) > 90) this.masts.push(x);
    this.blur = Array.from({ length: 26 }, (_, i) => ({ x: i * 520 + rnd() * 300, h: 280 + rnd() * 160, kind: (rnd() * 2) | 0 }));
    if (this.cam) this.resize(this.cam);
  }

  /** Zbocze pod rozbiegiem, na którym stoi konstrukcja. */
  bank(x) { return this.near + 6 + x * 0.24 + Math.sin(x * 0.006) * 10; }

  /** Na czym stoi maszt: obok rozbiegu na zboczu, dalej przy zeskoku. */
  foot(x) { return x < 0 ? Math.max(this.bank(x), this.hill.ground(x)) : this.hill.ground(x); }

  resize(cam) {
    this.cam = cam;
    if (this.index < 0) return;
    this.sprites.reset(cam.px);
    this.small.reset(cam.px * 0.5);
    const w = cam.right - cam.left;
    const h = cam.bottom - cam.top;
    this.layers = LAYERS.map(({ travel, res, paint }) => {
      const c = document.createElement('canvas');
      const wide = w + travel[0] + 20;
      const tall = h + travel[1] + 20;
      const px = cam.px * res;
      c.width = Math.ceil(wide * px);
      c.height = Math.ceil(tall * px);
      const g = c.getContext('2d');
      g.setTransform(px, 0, 0, px, -cam.left * px, -cam.top * px);
      paint(g, { left: cam.left, right: cam.left + wide, top: cam.top, bottom: cam.top + tall }, this.theme, this.index);
      return { c, travel, wide, tall };
    });
  }

  drawFar(ctx, view) {
    const { cam, hill } = this;
    const across = clamp((view.x - hill.gate) / (hill.end - hill.gate), 0, 1);
    const down = clamp((view.y - this.high) / (this.low - this.high), 0, 1);
    for (const { c, travel, wide, tall } of this.layers) ctx.drawImage(c, cam.left - across * travel[0], cam.top - down * travel[1], wide, tall);
  }

  /** Reflektory. at(x, y) zamienia miejsce na skoczni na miejsce w kadrze. */
  light(look, view, at) {
    const { theme, hill } = this;
    if (!theme.lamps) return;
    for (const x of this.masts) {
      if (x < view.left - 420 || x > view.right + 420) continue;
      look.light(...at(x + 90, hill.ground(x) + 10), 520 * view.z, theme.lamps, 0.36);
      look.light(...at(x + 6, this.foot(x) - 330), 80 * view.z, theme.lamps, 0.5);
    }
  }

  slope(ctx, view) {
    const g = ctx.createLinearGradient(0, view.top + (view.bottom - view.top) * 0.3, 0, view.bottom);
    g.addColorStop(0, this.theme.slope[0]);
    g.addColorStop(1, this.theme.slope[1]);
    return g;
  }

  fir(ctx, kind, x, y, h) {
    this.sprites.draw(ctx, `fir${kind}`, [-70, -204, 70, 8], (g) => paintFir(g, 200, seeded(kind * 31 + 5), this.theme.fir), x, y, h / 200);
  }

  fans(ctx, kind, up, x, y) { this.sprites.draw(ctx, `fans${kind}${up}`, [-118, -74, 118, 6], (g) => paintFans(g, kind, up), x, y); }

  board(ctx, k, x, y) { this.sprites.draw(ctx, `board${k}`, [-108, -36, 108, 8], (g) => paintBoard(g, ['GORLICJADA', this.hill.id.toUpperCase(), 'LEĆ, LEĆ!'][k], k), x, y); }

  blurred(ctx, kind, x, y, k) { this.small.draw(ctx, `near${kind}`, [-110, -330, 110, 10], (g) => { g.filter = 'blur(5px)'; paintShade(g, 310, seeded(kind + 3)); }, x, y, k); }

  /** Maluje na zapas po jednym obrazku na klatkę, gdy skoczek czeka na belce. Dzięki temu nic nie szarpie przy lądowaniu. */
  warm(ctx, i) {
    const away = this.hill.gate - 1e5;
    if (i < 12) this.fans(ctx, i >> 1, i & 1, away, 0);
    else if (i < 15) this.board(ctx, i - 12, away, 0);
    else if (i === 15) this.sprites.draw(ctx, 'tower', TOWER, paintTower, away, 0);
    else this.blurred(ctx, i & 1, away, 0, 1);
  }

  /** Wszystko, co stoi za zeskokiem. */
  drawBehind(ctx, view, time, joy) {
    const { theme, hill, sprites } = this;
    const seen = (x, pad) => x > view.left - pad && x < view.right + pad;
    if (view.left < 60) {
      ctx.fillStyle = this.slope(ctx, view);
      ctx.beginPath();
      ctx.moveTo(view.left - 20, view.bottom + 50);
      for (let x = view.left - 20; x < 40; x += 30) ctx.lineTo(x, this.bank(x));
      ctx.lineTo(40, this.bank(0));
      ctx.lineTo(40, view.bottom + 50);
      ctx.fill();
    }
    for (const x of this.masts) if (seen(x, 60)) sprites.draw(ctx, 'mast', [-34, -360, 40, 12], (g) => paintMast(g), x, this.foot(x) + 6);
    if (theme.barn && seen(15 * M, 240)) sprites.draw(ctx, 'barn', [-200, -230, 200, 40], paintBarn, 15 * M, hill.ground(15 * M) + 16);
    for (const t of this.trees) if (seen(t.x, 100)) this.fir(ctx, t.kind, t.x, (t.x < 0 ? this.bank(t.x) : hill.ground(t.x)) + t.dy, t.h);
    if (seen(this.tower, 160)) sprites.draw(ctx, 'tower', TOWER, paintTower, this.tower, hill.ground(this.tower) + 8);
    this.drawCrowd(ctx, view, time, joy);
    if (this.lamp) for (const x of this.masts) if (seen(x, 160)) ctx.drawImage(this.lamp, x - 58, this.foot(x) - 404, 124, 124);
  }

  drawCrowd(ctx, view, time, joy) {
    const { theme, hill } = this;
    const step = 210;
    const rows = theme.crowd;
    for (let k = 0, x = this.stand[0]; x < this.stand[1]; x += step, k++) {
      if (x + step < view.left - 60 || x > view.right + 60) continue;
      if (rows === 1 && k % 3 === 2) continue; // na wsi kibice stoją grupkami
      ctx.save();
      ctx.translate(x + step / 2, hill.ground(x + step / 2));
      ctx.rotate(hill.angle(x + step / 2) * 0.96);
      for (let row = rows - 1; row >= 0; row--) {
        const phase = time * (3 + joy * 6) + k * 1.9 + row * 2.1;
        const hop = Math.abs(Math.sin(phase)) * (1.5 + joy * 12);
        const up = joy > 0.35 && Math.sin(phase * 0.5) > -0.4 ? 1 : 0;
        const kind = (k * 3 + row * 5) % 6;
        this.fans(ctx, kind, up, (row % 2) * 14, -42 - row * 27 - hop);
      }
      this.board(ctx, k % 3, 0, -14);
      ctx.restore();
      if (k % 2 === 0) drawFlag(ctx, x + 20, hill.ground(x + 20) - 40 - rows * 20, time, k, joy);
    }
  }

  /**
   * Zeskok z liniami odległości. lead: odległość dająca prowadzenie (zielona linia), record: rekord skoczni,
   * flags: [[metry, kolor]] ostatnie skoki.
   */
  drawHill(ctx, view, { lead, record, flags }) {
    const { theme, hill, sprites } = this;
    const { k, hs, end } = hill;
    const [sx, sy] = SKEW;
    const from = Math.max(0, view.left - 60);
    const to = Math.min(end + 1400, view.right + 200);
    if (to <= 0) return;
    const step = 26;
    const start = Math.floor(from / step) * step;
    const edge = (ox, oy, back) => {
      const list = [];
      for (let x = start; x <= to; x += step) list.push([x + ox, hill.ground(Math.max(0.1, x)) + oy]);
      for (const [x, y] of back ? list.reverse() : list) ctx.lineTo(x, y);
    };
    ctx.fillStyle = this.slope(ctx, view);
    ctx.beginPath();
    edge(sx, sy + 8);
    ctx.lineTo(to + 200, view.bottom + 60);
    ctx.lineTo(Math.min(start + sx, view.left) - 60, view.bottom + 60);
    ctx.fill();
    const c = ctx.createLinearGradient(view.left, 0, view.right, 0);
    theme.snow.forEach((color, i) => c.addColorStop(i / 2, color));
    ctx.fillStyle = c;
    ctx.beginPath();
    edge(0, -7);
    edge(sx, sy, true);
    ctx.fill();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(130,140,196,.17)';
    ctx.lineWidth = 2;
    for (let j = 1; j < 6; j++) { ctx.beginPath(); edge((sx * j) / 6, (sy * j) / 6 - 3); ctx.stroke(); }

    const across = (m, color, w, dash) => {
      const x = hill.spot(m);
      if (x < from - 60 || x > to) return null;
      const y = hill.ground(x);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + sx, y + sy); ctx.stroke();
      ctx.setLineDash([]);
      return [x + sx, y + sy];
    };
    for (let m = Math.ceil((k * 0.4) / 10) * 10; m <= hs * 1.16; m += 10) {
      const at = across(m, 'rgba(70,104,190,.42)', 3.5);
      if (at && m !== k && Math.abs(m - hs) > 2) sprites.draw(ctx, `m${m}`, [-30, -20, 30, 34], (g) => paintMark(g, String(m), '#fffaf2', '#3d4a86'), at[0] - 8, at[1] + 25);
    }
    for (const [m, name, color] of [[k, 'K', '#dc3550'], [hs, 'HS', '#6a48c8']]) {
      const at = across(m, color, 8);
      if (at) sprites.draw(ctx, name, [-54, -24, 54, 44], (g) => paintMark(g, `${name} ${m}`, color, '#ffffff', 1.3), at[0] - 10, at[1] + 30);
    }
    if (lead) { across(lead, 'rgba(53,226,124,.35)', 20); across(lead, LINE, 8); }
    if (record) {
      const x = hill.spot(record);
      if (x > from - 60 && x < to) pennant(ctx, x, hill.ground(x) - 6, '#ffc53a', 74);
    }
    for (const [m, color] of flags) {
      const x = hill.spot(m);
      if (x > from - 60 && x < to) pennant(ctx, x + sx, hill.ground(x) + sy + 2, color, 46);
    }
    this.twigs(ctx, Math.max(0.1, from), to, 0, -8);
    this.twigs(ctx, Math.max(0.1, from), to, sx, sy + 2);
  }

  /** Zielona krawędź z gałązek. */
  twigs(ctx, from, to, ox, oy) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [w, color, lift] of [[7, '#23504f', 0], [3, '#4b8b76', -3]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.setLineDash([9, 17]);
      ctx.lineDashOffset = Math.max(0, from);
      ctx.beginPath();
      for (let x = from; x <= to; x += 24) ctx.lineTo(x + ox, this.hill.ground(x) + oy + lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Rozbieg na rusztowaniu, próg i trener z chorągiewką. flag: 0 w górze, 1 opuszczona. */
  drawInrun(ctx, view, { flag, time }) {
    if (view.left > 90) return;
    const { theme, hill } = this;
    const [sx, sy] = RUNWAY;
    const [dark, wood, deck, face] = theme.frame;
    const { ground } = hill;
    const top = Math.max(hill.gate - 130, view.left - 200);
    ctx.save();
    ctx.translate(SHIFT[0] - sx / 2, SHIFT[1] - sy / 2);
    ctx.lineCap = 'butt';
    const first = hill.gate - 110 + Math.max(0, Math.floor((top - hill.gate + 110) / 124)) * 124;
    for (const [ox, oy, color, w] of [[0, 0, dark, 10], [sx, sy, wood, 13]]) {
      ctx.strokeStyle = color;
      for (let x = first; x <= -14; x += 124) {
        const [y0, y1] = [ground(x) + oy, this.bank(x) + oy + 6];
        ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x + ox, y0); ctx.lineTo(x + ox, y1); ctx.stroke();
        if (x + 124 > -14) continue;
        ctx.lineWidth = w * 0.42;
        const [n0, n1] = [ground(x + 124) + oy, this.bank(x + 124) + oy + 6];
        const floors = Math.max(1, Math.round((y1 - y0) / 170));
        ctx.beginPath();
        for (let f = 0; f < floors; f++) {
          const [a0, a1] = [f / floors, (f + 1) / floors];
          const l = (t) => y0 + 14 + (y1 - y0 - 14) * t;
          const r = (t) => n0 + 14 + (n1 - n0 - 14) * t;
          ctx.moveTo(x + ox, l(a0)); ctx.lineTo(x + 124 + ox, r(a1));
          ctx.moveTo(x + ox, l(a1)); ctx.lineTo(x + 124 + ox, r(a0));
          ctx.moveTo(x + ox, l(a1)); ctx.lineTo(x + 124 + ox, r(a1));
        }
        ctx.stroke();
      }
    }
    const line = (ox, oy, back) => {
      const list = [];
      for (let x = top; x < 0; x += 22) list.push([x + ox, ground(x) + oy]);
      list.push([ox, oy]);
      for (const [x, y] of back ? list.reverse() : list) ctx.lineTo(x, y);
    };
    ctx.fillStyle = deck;
    ctx.beginPath(); line(sx, sy); line(sx, sy + 24, true); ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,50,.3)';
    ctx.lineWidth = 2;
    ctx.beginPath(); line(sx, sy + 12); ctx.stroke();
    ctx.fillStyle = face;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx, sy); ctx.lineTo(sx, sy + 40); ctx.lineTo(0, 40); ctx.fill();
    // Śnieg na rozbiegu i lodowe tory
    const g = ctx.createLinearGradient(-1100, 0, 0, 0);
    g.addColorStop(0, theme.snow[0]);
    g.addColorStop(1, theme.snow[2]);
    ctx.fillStyle = g;
    ctx.beginPath(); line(0, -4); line(sx, sy, true); ctx.fill();
    ctx.strokeStyle = 'rgba(80,112,196,.62)';
    ctx.lineWidth = 3;
    for (const d of [0.4, 0.6]) { ctx.beginPath(); line(sx * d, sy * d - 1); ctx.stroke(); }
    // Czerwony próg: tu trzeba się wybić
    ctx.fillStyle = '#e2384f';
    ctx.beginPath(); ctx.moveTo(-26, -9); ctx.lineTo(0, -4); ctx.lineTo(sx, sy); ctx.lineTo(sx - 26, sy - 5); ctx.fill();
    ctx.setLineDash([10, 16]);
    ctx.lineCap = 'round';
    for (const [w, color, lift] of [[7, '#23504f', 0], [3, '#4b8b76', -3]]) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); line(sx, sy + lift); ctx.stroke(); }
    ctx.restore();
    if (view.left < hill.gate + 200) this.drawGate(ctx, hill.gate);
    drawCoach(ctx, -4.6 * M + 60, ground(-4.6 * M) - 2, flag, time);
  }

  /** Belka startowa i domek nad nią. */
  drawGate(ctx, x) {
    const { ground } = this.hill;
    this.sprites.draw(ctx, 'hut', [-170, -190, 60, 60], paintHut, x - 92, ground(x - 92) + 34);
    const [bx, by] = [x - 26 + SHIFT[0], ground(x) + SHIFT[1] - 32];
    ctx.save();
    ctx.lineCap = 'round';
    for (const [w, color] of [[17, INK], [11, '#ffcf4d']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(bx + 46, by - 37); ctx.lineTo(bx - 40, by + 32); ctx.stroke();
    }
    ctx.restore();
  }

  /** Las przed skocznią. Rośnie na tyle nisko, żeby nigdy nie zasłonić zeskoku. */
  drawFront(ctx, view) {
    for (const t of this.front) {
      if (t.x < view.left - 90 || t.x > view.right + 90) continue;
      const y = (t.x < 0 ? this.bank(t.x) + 60 : this.hill.ground(t.x)) + SKEW[1] + 56 + t.h + t.dy;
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
      this.blurred(ctx, t.kind, x, cam.bottom + t.h * 0.62, t.h / 310);
    }
    ctx.restore();
  }
}

/** Obrazek na kartę wyboru: profil prawdziwej skoczni na tle jej pory dnia. */
export function paintCard(g, w, h, index) {
  const theme = THEMES[index];
  const hill = hillAt(index);
  const sky = g.createLinearGradient(0, 0, 0, h * 0.8);
  theme.dome.forEach((color, i) => sky.addColorStop(i / 3, color));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const rnd = seeded(index * 7 + 3);
  if (theme.lamps) { g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 26; i++) g.fillRect(rnd() * w, rnd() * h * 0.45, h * 0.012, h * 0.012); }
  if (theme.film.sky === 'polar') {
    const a = g.createLinearGradient(0, 0, 0, h * 0.6);
    a.addColorStop(0, 'rgba(120,80,220,0)'); a.addColorStop(0.5, 'rgba(70,240,170,.6)'); a.addColorStop(1, 'rgba(70,240,170,0)');
    g.fillStyle = a;
    g.beginPath(); g.moveTo(w * 0.2, 0); g.quadraticCurveTo(w * 0.55, h * 0.3, w * 0.5, h * 0.6); g.lineTo(w * 0.8, h * 0.6); g.quadraticCurveTo(w * 0.95, h * 0.2, w, 0); g.fill();
  }
  // Góry w tle, w tych samych barwach co na skoczni
  const { peaks, ridges } = theme;
  const edge = ridgeOf(peaks);
  const k = w / 1360;
  for (const [f, color, dy] of [[edge, peaks.colors[1], -0.06], [(x) => 430 - wave(x, 690, index) * 50, ridges[0][1], 0.02]]) {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= 1360; x += 12) g.lineTo(x * k, (f(x) / 720 + dy) * h);
    g.lineTo(w, h); g.fill();
  }
  // Większa skocznia zajmuje więcej karty
  const { gate, k: point } = hill;
  const far = hill.spot(point * 1.5);
  const size = (0.6 + 0.36 * ((point - 50) / 180)) * w;
  const z = size / (far - gate);
  const at = (x) => [(w - size) * 0.32 + (x - gate) * z, h * 0.9 - (hill.ground(far) - hill.ground(x)) * z * 0.9];
  const snow = (from, to) => { for (let x = from; x <= to; x += 60) g.lineTo(...at(x)); };
  g.fillStyle = theme.slope[1];
  g.beginPath(); g.moveTo(0, h); g.lineTo(0, at(gate)[1] + h * 0.42); g.lineTo(...at(1)); snow(1, far); g.lineTo(w, at(far)[1]); g.lineTo(w, h); g.fill();
  for (let i = 0; i < 16; i++) { const x = 40 + rnd() * (far - 40); const [tx, ty] = at(x); fir(g, tx, ty + h * 0.03, h * (0.09 + rnd() * 0.07), theme.fir); }
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = theme.frame[1]; g.lineWidth = h * 0.018;
  for (let x = gate; x < -30; x += (-gate) / 5) { const [tx, ty] = at(x); g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx, h * 0.98); g.stroke(); }
  g.fillStyle = theme.slope[1]; g.beginPath(); g.moveTo(0, h); g.lineTo(0, at(1)[1] + h * 0.02); g.lineTo(...at(1)); g.lineTo(at(1)[0], h); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = h * 0.05;
  g.beginPath(); snow(gate, -1); g.stroke();
  g.beginPath(); snow(1, far); g.lineTo(w + 9, at(far)[1]); g.stroke();
  g.strokeStyle = '#dc3550'; g.lineWidth = h * 0.05;
  const kx = hill.spot(point);
  g.beginPath(); g.moveTo(...at(kx - 40)); g.lineTo(...at(kx + 40)); g.stroke();
}

function fir(g, x, y, h, colors) {
  g.fillStyle = colors[1];
  g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.28, y); g.lineTo(x - h * 0.28, y); g.fill();
}

// ---------- dalekie plany ----------

/** Giewont widziany z Zakopanego: śpiący rycerz. */
const GIEWONT = [[-400, 44], [140, 30], [330, 52], [430, 96], [500, 74], [560, 118], [640, 176], [668, 168], [700, 196], [724, 158], [800, 126], [880, 150], [960, 96], [1080, 60], [1240, 84], [1420, 40], [2600, 50]];
function ridgeOf({ y, amp, rough: [a, b], line }) {
  const teeth = (x) => Math.abs(Math.sin(x * 0.021)) * a + Math.abs(Math.sin(x * 0.057 + 1)) * b;
  if (line !== 'giewont') return (x) => y - Math.max(0, wave(x, 760, 0.6)) * amp - teeth(x);
  return (x) => {
    const i = Math.max(1, GIEWONT.findIndex(([gx]) => gx > x));
    const [[x0, y0], [x1, y1]] = [GIEWONT[i - 1], GIEWONT[i]];
    return y + 40 - (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)) - teeth(x) * 0.35;
  };
}

function paintPeaks(g, box, { peaks }, index) {
  const base = 480;
  const edge = ridgeOf(peaks);
  const c = g.createLinearGradient(0, peaks.y - peaks.amp - 20, 0, base);
  peaks.colors.forEach((color, i) => c.addColorStop([0, 0.6, 1][i], color));
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(box.left, base + 90);
  for (let x = box.left; x <= box.right; x += 5) g.lineTo(x, edge(x));
  g.lineTo(box.right, base + 90);
  g.fill();
  // Śnieg w żlebach po stronie światła
  const rnd = seeded(12 + index);
  const low = peaks.y - 10;
  for (let x = box.left; x < box.right; x += 11 + rnd() * 18) {
    const y = edge(x);
    if (y > low - 12) continue;
    const h = (low - y) * (0.4 + rnd() * 0.7);
    g.fillStyle = `rgba(${peaks.snow},${0.2 + rnd() * 0.36})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, edge(x + 16)); g.lineTo(x + 20 + h * 0.3, y + h); g.lineTo(x + 9, y + h * 0.6); g.fill();
  }
  if (peaks.line === 'giewont') { g.strokeStyle = '#2b3566'; g.lineWidth = 2; g.beginPath(); g.moveTo(701, edge(701) + 2); g.lineTo(701, edge(701) - 15); g.moveTo(696, edge(701) - 10); g.lineTo(706, edge(701) - 10); g.stroke(); }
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

/** Grzbiety wystające z mgły, a między nimi światła miasteczka. */
function paintRidges(g, box, theme, index) {
  const rnd = seeded(8 + index * 3);
  const ridge = (y, amp, len, phase, [top, low], trees) => {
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
    for (let i = 0; i < n; i++) soft(g, box.left + rnd() * (box.right - box.left), y + (rnd() - 0.5) * 26, r * (0.6 + rnd()), `rgba(${theme.fog[i % 3 ? 0 : 1]},${a})`, 0.2);
  };
  const flat = theme.peaks.amp < 40 ? 0.4 : 1; // na północy jest równo
  fog(410, 34, 190, 0.5);
  ridge(424, 40 * flat, 690, 2.2 + index, theme.ridges[0], 7);
  fog(462, 40, 230, 0.6);
  ridge(492, 40 * flat, 860, 4.6 + index * 1.7, theme.ridges[1], 11);
  fog(545, 50, 250, 0.55);
  const c = g.createLinearGradient(0, 520, 0, 760);
  c.addColorStop(0, `rgba(${theme.floor[0]},0)`);
  c.addColorStop(0.5, `rgba(${theme.floor[1]},.95)`);
  c.addColorStop(1, theme.floor[2]);
  g.fillStyle = c;
  g.fillRect(box.left, 520, box.right - box.left, box.bottom - 520);
  fog(610, 44, 260, 0.45);
  town(g, box, theme.town, rnd);
  fog(690, 40, 280, 0.28);
}

/** Miasteczka w dolinie: skupiska domów z zaśnieżonymi dachami i ciepłymi oknami. */
function town(g, box, count, rnd) {
  const wide = box.right - box.left;
  const size = count > 150 ? 30 : 11;
  const list = [];
  for (let left = count, i = 0; left > 0; left -= size, i++) {
    const cx = box.left + ((i + 0.3 + rnd() * 0.4) / Math.ceil(count / size)) * wide;
    const cy = 612 + rnd() * 46;
    soft(g, cx, cy + 12, size * 13, 'rgba(255,206,140,.3)', 0.24);
    for (let n = Math.min(size, left); n > 0; n--) list.push({ x: cx + (rnd() + rnd() - 1) * size * 10, y: cy + (rnd() - 0.5) * (24 + size) });
    if (i % 2 === 0) list.push({ x: cx, y: cy + 4, church: true });
  }
  for (const { x, y, church } of list.sort((a, b) => a.y - b.y)) {
    const s = 0.62 + (y - 590) / 150;
    g.fillStyle = '#4a4a78';
    g.fillRect(x - 9 * s, y - 12 * s, 18 * s, 14 * s);
    if (church) { g.fillRect(x + 6 * s, y - 34 * s, 9 * s, 36 * s); g.beginPath(); g.moveTo(x + 4 * s, y - 34 * s); g.lineTo(x + 10.5 * s, y - 58 * s); g.lineTo(x + 17 * s, y - 34 * s); g.fill(); }
    g.fillStyle = '#eef0fb';
    g.beginPath(); g.moveTo(x - 12 * s, y - 11 * s); g.lineTo(x, y - 22 * s); g.lineTo(x + 12 * s, y - 11 * s); g.fill();
    g.fillStyle = '#ffd98a';
    g.fillRect(x - 6 * s, y - 8 * s, 4 * s, 5 * s);
    if (rnd() > 0.4) g.fillRect(x + 2 * s, y - 8 * s, 4 * s, 5 * s);
  }
}

/** Bliższy las, do którego kamera zjeżdża razem ze skoczkiem. */
function paintForest(g, box, theme, index) {
  const rnd = seeded(41 + index);
  [[735, 46, 980, 1.2, 16], [800, 40, 760, 3.8, 25]].forEach(([y, amp, len, phase, size], row) => {
    const edge = (x) => y - wave(x, len, phase + index) * amp;
    g.fillStyle = theme.forest[row];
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
    for (let i = 0; i < 24; i++) soft(g, box.left + rnd() * (box.right - box.left), y + 30 + rnd() * 50, 150 + rnd() * 120, `rgba(${theme.veil},.34)`, 0.2);
  });
}

// ---------- to, co stoi na skoczni ----------

function paintFir(g, h, rnd, [dark, mid, lit, snow, bright]) {
  g.fillStyle = '#33283f';
  g.fillRect(-h * 0.03, -h * 0.1, h * 0.06, h * 0.12);
  for (let i = 0; i < 6; i++) {
    const t = i / 6;
    const by = -h * 0.06 - t * h * 0.78;
    const bw = h * 0.29 * (1 - t * 0.8);
    const th = h * 0.27 * (1 - t * 0.25);
    const tilt = (rnd() - 0.5) * h * 0.02;
    const c = g.createLinearGradient(-bw, 0, bw, 0);
    c.addColorStop(0, dark);
    c.addColorStop(0.6, mid);
    c.addColorStop(1, lit);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(tilt, by - th);
    g.quadraticCurveTo(bw * 0.36, by - th * 0.36, bw, by);
    g.quadraticCurveTo(bw * 0.5, by + th * 0.14, 0, by + th * 0.04);
    g.quadraticCurveTo(-bw * 0.5, by + th * 0.14, -bw, by);
    g.quadraticCurveTo(-bw * 0.36, by - th * 0.36, tilt, by - th);
    g.fill();
    g.fillStyle = i % 2 ? snow : bright;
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

/** Tabliczka z odległością przy bliższej krawędzi zeskoku. */
function paintMark(g, text, back, front, k = 1) {
  g.scale(k, k);
  g.font = '900 19px Grandstander, sans-serif';
  const w = Math.max(40, g.measureText(text).width + 14);
  g.fillStyle = '#4d4460';
  g.fillRect(-2.5, 6, 5, 26);
  g.beginPath();
  g.roundRect(-w / 2, -16, w, 25, 6);
  g.fillStyle = back;
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
  g.fill();
  g.fillStyle = front;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, -2);
}

function pennant(ctx, x, y, color, h) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x - h * 0.62, y - h * 0.8); ctx.lineTo(x, y - h * 0.56); ctx.closePath(); ctx.stroke(); ctx.fill();
}

function drawFlag(ctx, x, y, time, k, joy) {
  const colors = [['#ffffff', '#dc3550'], ['#ffd257', '#2f8f83'], ['#8465e0', '#ffffff']][(k / 2) % 3];
  ctx.strokeStyle = '#4c4664';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x, y - 84); ctx.stroke();
  colors.forEach((color, half) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    const at = (t) => Math.sin(time * (4 + joy * 3) - t * 4.2 + k) * 5 * t;
    for (let i = 0; i <= 8; i++) ctx.lineTo(x + (i / 8) * 74, y - 82 + half * 21 + at(i / 8));
    for (let i = 8; i >= 0; i--) ctx.lineTo(x + (i / 8) * 74, y - 60 + half * 21 + at(i / 8));
    ctx.fill();
  });
}

function paintMast(g) {
  g.strokeStyle = '#3a4468';
  g.lineWidth = 8;
  g.beginPath(); g.moveTo(0, 10); g.lineTo(0, -330); g.stroke();
  g.strokeStyle = 'rgba(190,205,240,.4)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(-2, 10); g.lineTo(-2, -330); g.stroke();
  g.fillStyle = '#2c3558';
  g.beginPath(); g.roundRect(-22, -356, 52, 30, 5); g.fill();
  g.fillStyle = '#fff6dc';
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-13 + (i % 3) * 17, -348 + (i > 2 ? 14 : 0), 5, 0, TAU); g.fill(); }
}

function paintBarn(g) {
  g.fillStyle = '#7a4a48';
  g.fillRect(-150, -110, 300, 140);
  g.strokeStyle = 'rgba(40,22,44,.32)';
  g.lineWidth = 2.5;
  for (let x = -134; x < 150; x += 16) { g.beginPath(); g.moveTo(x, -110); g.lineTo(x, 30); g.stroke(); }
  g.fillStyle = '#5a3440';
  g.fillRect(-44, -76, 88, 106);
  g.strokeStyle = '#d9b7a4';
  g.lineWidth = 5;
  g.strokeRect(-44, -76, 88, 110);
  g.beginPath(); g.moveTo(-44, -76); g.lineTo(44, 30); g.moveTo(44, -76); g.lineTo(-44, 30); g.stroke();
  g.fillStyle = '#ffcf7a';
  for (const x of [-112, 86]) { g.fillRect(x, -70, 28, 26); }
  g.fillStyle = '#fff2e6';
  g.beginPath(); g.moveTo(-186, -96); g.lineTo(-120, -186); g.quadraticCurveTo(0, -204, 120, -186); g.lineTo(186, -96); g.quadraticCurveTo(0, -116, -186, -96); g.fill();
  g.fillStyle = 'rgba(150,140,196,.32)';
  g.beginPath(); g.moveTo(-186, -96); g.lineTo(-160, -130); g.quadraticCurveTo(0, -146, 160, -130); g.lineTo(186, -96); g.quadraticCurveTo(0, -116, -186, -96); g.fill();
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

/** Domek nad belką startową. */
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
const FACES = ['#e6b18c', '#d69c74', '#edc29f', '#b87e58'];

/** Rządek kibiców w czapkach i szalikach. up: ręce w górze. */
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
    g.beginPath(); g.arc(x, y - 28, 9.2, 0, TAU); g.fill();
    g.fillStyle = hat;
    g.beginPath(); g.arc(x, y - 30.5, 9.8, Math.PI, TAU); g.fill();
    g.fillStyle = 'rgba(20,16,48,.22)';
    g.fillRect(x - 9.8, y - 33.4, 19.6, 3.4);
    g.fillStyle = '#ece8f4';
    g.beginPath(); g.arc(x, y - 41, 3, 0, TAU); g.fill();
    g.fillStyle = COATS[(rnd() * 6) | 0];
    g.fillRect(x - 10, y - 20, 20, 5);
    g.fillStyle = INK;
    g.beginPath(); g.arc(x - 3.2, y - 26.5, 1.4, 0, TAU); g.arc(x + 3.2, y - 26.5, 1.4, 0, TAU); g.fill();
    if (up) { g.beginPath(); g.ellipse(x, y - 22.6, 2.4, 2.4, 0, 0, TAU); g.fill(); }
  }
}

function paintBoard(g, text, k) {
  g.fillStyle = ['#c8374c', '#2c7f78', '#5b49b0'][k];
  g.beginPath(); g.roundRect(-106, -32, 212, 38, 5); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.fillRect(-106, -35, 212, 6);
  g.fillStyle = '#fffaf2';
  g.font = '900 24px Grandstander, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, -9, 196);
}

/** Trener na podeście przy progu. flag: 0 chorągiewka w górze, 1 opuszczona. */
function drawCoach(ctx, x, y, flag, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#59628a';
  ctx.fillRect(-30, 0, 60, 9);
  ctx.fillRect(-24, 9, 6, 60);
  ctx.fillRect(18, 9, 6, 60);
  ctx.fillStyle = '#2a3356';
  ctx.beginPath(); ctx.roundRect(-12, -22, 10, 24, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(3, -22, 10, 24, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-15, -60, 30, 44, 10); ctx.stroke(); ctx.fillStyle = '#d63a52'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-15, -42, 30, 5);
  ctx.beginPath(); ctx.arc(1, -70, 11.5, 0, TAU); ctx.stroke(); ctx.fillStyle = FACES[0]; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -73, 12.2, Math.PI, TAU); ctx.closePath(); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.fillStyle = '#d63a52';
  ctx.fillRect(-12, -77, 24, 4.5);
  ctx.beginPath(); ctx.arc(0, -87, 4.4, 0, TAU); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.5, -68, 1.5, 0, TAU); ctx.arc(-8, -68, 1.3, 0, TAU); ctx.fill(); // patrzy w stronę belki
  // Ręka z chorągiewką opada na znak startu
  const a = -2.75 + Math.sin(time * 2.2) * 0.06 + (2.05 - Math.sin(time * 2.2) * 0.06) * flag;
  ctx.translate(-9, -52);
  ctx.rotate(a + Math.PI);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -25); ctx.lineWidth = 12; ctx.stroke(); ctx.lineWidth = 7.5; ctx.strokeStyle = '#d63a52'; ctx.stroke();
  ctx.strokeStyle = '#5a4d68';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(0, -76); ctx.stroke();
  for (const [color, dy] of [['#ffffff', 0], ['#dc3550', 13]]) {
    ctx.fillStyle = color;
    const b = Math.sin(time * 9) * 3;
    ctx.beginPath(); ctx.moveTo(0, -76 + dy); ctx.quadraticCurveTo(20, -82 + b + dy, 40, -73 + dy); ctx.lineTo(39, -60 + dy); ctx.quadraticCurveTo(19, -69 + b + dy, 0, -63 + dy); ctx.fill();
  }
  ctx.restore();
}

/** Maszt z rękawem przy progu: skąd i jak mocno wieje. */
export function drawSock(ctx, x, y, wind, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#4c4664';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, -120); ctx.stroke();
  const force = Math.min(1, Math.abs(wind) / 2);
  const dir = wind >= 0 ? -1 : 1; // wiatr pod narty wieje w stronę belki
  ctx.translate(0, -114);
  ctx.scale(dir, 1);
  ctx.rotate((1 - force) * 1.25 + Math.sin(time * (3 + force * 5)) * (0.05 + force * 0.05));
  for (let i = 0; i < 5; i++) {
    const w = Math.sin(time * 9 - i) * 1.5;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#ff6a3a';
    ctx.beginPath(); ctx.moveTo(i * 14, -10 + i * 1.3 + w); ctx.lineTo(i * 14 + 14.5, -9 + i * 1.3 + w); ctx.lineTo(i * 14 + 14.5, 9 - i * 1.3 + w); ctx.lineTo(i * 14, 10 - i * 1.3 + w); ctx.fill();
  }
  ctx.restore();
}
