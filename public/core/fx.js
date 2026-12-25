/** Cząsteczki i drobne pomoce do rysowania, wspólne dla wszystkich gier. */
const puffs = {};

/** shape: 'dot' (kropka), 'paper' (wirujący papierek) albo 'puff' (miękki obłok). */
export class Particles {
  constructor(max = 400) {
    this.max = max;
    this.items = [];
  }

  add(p) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({ vx: 0, vy: 0, g: 0, drag: 0, r: 0, vr: 0, size: 6, shape: 'dot', color: '#fff', age: 0, life: 0.6, ...p });
  }

  /** Wyrzut n cząsteczek w stożku. angle w radianach, -PI/2 to góra. */
  burst(n, { x, y, angle = -Math.PI / 2, spread = Math.PI, speed = 200, colors = ['#fff'], size = 6, ...rest }) {
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.add({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
        color: colors[(Math.random() * colors.length) | 0],
        ...rest,
        size: size * (0.5 + Math.random() * 0.7),
        life: (rest.life ?? 0.6) * (0.7 + Math.random() * 0.5),
      });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.vy += p.g * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      if (p.floor !== undefined && p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.8; p.vr = 0; }
    }
    this.items = this.items.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.items) {
      const t = p.age / p.life;
      ctx.globalAlpha = Math.min(1, (1 - t) * 2);
      ctx.fillStyle = p.color;
      if (p.shape === 'puff') {
        // Obłok: rośnie i rozpływa się
        const r = p.size * (0.7 + 2.1 * Math.sqrt(t));
        ctx.globalAlpha = 0.6 * (1 - t) ** 1.4;
        ctx.drawImage(puffs[p.color] ??= glowSprite(p.color, 64), p.x - r, p.y - r, r * 2, r * 2);
      } else if (p.shape === 'paper') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.scale(1, Math.cos(p.age * 9 + p.r));
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.6), 0, 6.283);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Sprężyna do odkształceń i czapek: value dąży do target z podskokiem. */
export class Spring {
  constructor(stiffness = 260, damping = 14, value = 0) {
    Object.assign(this, { stiffness, damping, value, v: 0 });
  }

  update(dt, target = 0) {
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.v += ((target - this.value) * this.stiffness - this.v * this.damping) * h;
      this.value += this.v * h;
    }
    return this.value;
  }
}

/** Powtarzalny generator do dekoracji: scena wygląda tak samo po każdej zmianie rozmiaru okna. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Miękka poświata jako gotowy obrazek. Dużo tańsze niż shadowBlur. */
export function glowSprite(color, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  // Wygaszamy samą przezroczystość, inaczej na jasnym tle robi się szara obwódka
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, alpha] of [[0, 1], [0.35, 0.55], [0.7, 0.14], [1, 0]]) grad.addColorStop(at, `rgba(0,0,0,${alpha})`);
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Obrazki rysowane raz, w rozdzielczości ekranu. paint(g) rysuje w jednostkach świata wokół punktu (0, 0). */
export class Sprites {
  constructor() {
    this.px = 1;
    this.items = new Map();
  }

  /** Wołać w resize(cam). */
  reset(px) {
    this.px = Math.max(0.5, px);
    this.items.clear();
  }

  /** box: [lewo, góra, prawo, dół] w jednostkach świata. */
  draw(ctx, key, box, paint, x, y, scale = 1) {
    let c = this.items.get(key);
    const [l, t, r, b] = box;
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil((r - l) * this.px));
      c.height = Math.max(1, Math.ceil((b - t) * this.px));
      const g = c.getContext('2d');
      g.setTransform(this.px, 0, 0, this.px, -l * this.px, -t * this.px);
      paint(g);
      this.items.set(key, c);
    }
    ctx.drawImage(c, x + l * scale, y + t * scale, (r - l) * scale, (b - t) * scale);
  }
}

/** Padający śnieg na całym kadrze. */
export class Snowfall {
  constructor(density = 1, color = '#fff') {
    this.density = density;
    this.color = color;
    this.flakes = [];
  }

  resize(cam) {
    const area = (cam.right - cam.left) * (cam.bottom - cam.top);
    this.flakes = Array.from({ length: Math.min(170, Math.round((area / 9000) * this.density)) }, () => ({
      x: cam.left + Math.random() * (cam.right - cam.left), y: cam.top + Math.random() * (cam.bottom - cam.top),
      z: 0.35 + Math.random() ** 2 * 0.9, s: Math.random() * 6.283,
    }));
  }

  draw(ctx, cam, dt, time, wind = 0) {
    ctx.fillStyle = this.color;
    const w = cam.right - cam.left;
    for (const f of this.flakes) {
      f.y += (30 + f.z * 58) * dt;
      f.x += (Math.sin(time * 0.8 + f.s) * 16 + wind) * f.z * dt;
      if (f.y > cam.bottom + 8) { f.y = cam.top - 8; f.x = cam.left + Math.random() * w; }
      if (f.x > cam.right + 8) f.x -= w + 16;
      if (f.x < cam.left - 8) f.x += w + 16;
      ctx.globalAlpha = 0.35 + f.z * 0.45;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 1.2 + f.z * 2.4, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/** Zaokrąglony prostokąt jako ścieżka. */
export function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Nieostre płatki tuż przed obiektywem: dają głębię. */
export class NearSnow {
  constructor(count = 14, color = 'rgba(255,255,255,.8)') {
    this.sprite = glowSprite(color, 96);
    this.flakes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), z: 0.5 + Math.random() * 0.9, s: Math.random() * 6.283 }));
  }

  draw(ctx, cam, dt, time, wind = 0) {
    const [w, h] = [cam.right - cam.left, cam.bottom - cam.top];
    for (const f of this.flakes) {
      f.y += (dt * (130 + f.z * 150)) / h;
      f.x += (dt * (Math.sin(time * 0.9 + f.s) * 34 + wind) * f.z) / w;
      if (f.y > 1.08) { f.y = -0.08; f.x = Math.random(); }
      f.x = ((f.x + 0.05) % 1.1 + 1.1) % 1.1 - 0.05;
      const r = 11 + f.z * 17;
      ctx.globalAlpha = 0.13 + 0.13 * (1.4 - f.z);
      ctx.drawImage(this.sprite, cam.left + f.x * w - r, cam.top + f.y * h - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** Sztuczne ognie na koniec meczu. */
export class Fireworks {
  constructor() { this.shells = []; this.sparks = []; this.left = 0; this.wait = 0; }

  start(count, colors, area) { Object.assign(this, { left: count, colors, area, wait: 0 }); }

  /** onBoom(x, y, kolor): miejsce na dźwięk i błysk. */
  update(dt, onBoom) {
    if (this.left > 0 && (this.wait -= dt) <= 0) {
      this.left--;
      this.wait = 0.22 + Math.random() * 0.4;
      const { l, r, t, b, floor } = this.area;
      const x = l + Math.random() * (r - l);
      this.shells.push({ x, x0: x + (Math.random() - 0.5) * 120, y0: floor, y: floor, top: t + Math.random() * (b - t), age: 0, color: this.colors[(Math.random() * this.colors.length) | 0] });
    }
    this.shells = this.shells.filter((s) => {
      s.age += dt / 0.75;
      const k = 1 - (1 - Math.min(1, s.age)) ** 2;
      s.y = s.y0 + (s.top - s.y0) * k;
      s.at = s.x0 + (s.x - s.x0) * k;
      if (s.age < 1) return true;
      const n = 64;
      const speed = 190 + Math.random() * 130;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283;
        const v = speed * (i % 2 ? 1 : 0.6) * (0.9 + Math.random() * 0.15);
        this.sparks.push({ x: s.x, y: s.top, px: s.x, py: s.top, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 1.1 + Math.random() * 0.7, color: i % 4 ? s.color : '#fff6d8' });
      }
      onBoom?.(s.x, s.top, s.color);
      return false;
    });
    const drag = Math.exp(-1.9 * dt);
    this.sparks = this.sparks.filter((p) => {
      p.age += dt;
      p.px += (p.x - p.px) * 0.35;
      p.py += (p.y - p.py) * 0.35;
      p.vx *= drag;
      p.vy = p.vy * drag + 120 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.age < p.life;
    });
  }

  draw(ctx) {
    if (!this.shells.length && !this.sparks.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const s of this.shells) {
      ctx.strokeStyle = '#ffe9b8';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(s.at, s.y + 34); ctx.lineTo(s.at, s.y); ctx.stroke();
    }
    for (const p of this.sparks) {
      const k = 1 - p.age / p.life;
      ctx.globalAlpha = k * (k < 0.4 && Math.random() < 0.4 ? 0.3 : 1);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.4 + k * 2.4;
      ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.restore();
  }
}

/** Smuga za szybkim przedmiotem: zwężająca się wstęga ze świecącym środkiem. points od najstarszego. */
export function ribbon(ctx, points, width, colors) {
  if (points.length < 3) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  colors.forEach(([color, k, alpha]) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    const sides = [[], []];
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const w = width * k * (i / (points.length - 1)) ** 1.3;
      sides[0].push([p.x - ((b.y - a.y) / d) * w, p.y + ((b.x - a.x) / d) * w]);
      sides[1].push([p.x + ((b.y - a.y) / d) * w, p.y - ((b.x - a.x) / d) * w]);
    });
    ctx.beginPath();
    for (const [x, y] of [...sides[0], ...sides[1].reverse()]) ctx.lineTo(x, y);
    ctx.fill();
  });
  ctx.restore();
}

/** Kolor #rrggbb jako [r, g, b] od 0 do 1, np. do świateł. */
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const letters = new Map(); // gotowe litery dużych napisów, najdawniej używane wypadają pierwsze

/** Jedna litera w trzech warstwach jedna pod drugą: poświata, ciemny obrys, wypełnienie. px to rozmiar pisma w pikselach płótna. */
function letter(ch, px, color, light) {
  const key = `${ch}|${px}|${color}|${light}`;
  const old = letters.get(key);
  if (old) { letters.delete(key); letters.set(key, old); return old; }
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const font = `900 ${px}px Grandstander, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(ch).width + px * 0.7);
  const h = Math.ceil(px * 1.9);
  canvas.width = w;
  canvas.height = h * 3;
  Object.assign(g, { font, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', strokeStyle: color });
  for (const [width, a] of [[0.56, 0.16], [0.42, 0.28]]) { g.globalAlpha = a; g.lineWidth = px * width; g.strokeText(ch, w / 2, h / 2); }
  g.globalAlpha = 1;
  g.strokeStyle = '#141d3d'; g.lineWidth = px * 0.26; g.strokeText(ch, w / 2, h * 1.5 + px * 0.05);
  const fill = g.createLinearGradient(0, h * 2.5 - px * 0.42, 0, h * 2.5 + px * 0.42);
  fill.addColorStop(0, '#ffffff'); fill.addColorStop(0.45, light); fill.addColorStop(1, color);
  g.fillStyle = fill; g.fillText(ch, w / 2, h * 2.5);
  const made = { canvas, w, h };
  if (document.fonts && !document.fonts.check(font)) return made; // krój jeszcze się wczytuje, więc nie zapamiętujemy zastępczego
  letters.set(key, made);
  if (letters.size > 200) letters.delete(letters.keys().next().value);
  return made;
}

/** Duży napis na środku: litery wskakują po kolei, mają ciemny obrys i kolorową łunę. age i life w sekundach. */
export function bigText(ctx, text, x, y, { size = 64, color = '#ffd257', light = '#fff3c9', age = 9, life = 0, room = 980, warm = false } = {}) {
  ctx.save();
  ctx.font = `900 ${size}px Grandstander, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const row = [...text].map((ch) => [ch, ctx.measureText(ch).width]);
  const total = row.reduce((sum, [, w]) => sum + w, 0);
  const fit = Math.min(1, room / total);
  const gone = life ? Math.max(0, 1 - (life - age) * 4.5) : 0;
  const t = ctx.getTransform();
  const px = Math.min(220, Math.ceil((size * fit * Math.hypot(t.a, t.b)) / 12) * 12);
  ctx.translate(x, y - gone * size * 0.5);
  ctx.scale(fit * (1 + gone * 0.12), fit * (1 + gone * 0.12));
  ctx.globalAlpha = 1 - gone;
  let at = -total / 2;
  const placed = row.map(([ch, w], i) => {
    const k = Math.max(0, Math.min(1, (age - i * 0.024) / 0.34));
    const pop = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // lekko przeskakuje cel i wraca
    at += w;
    return { ch, x: at - w / 2, k, pop };
  });
  // Litery są gotowymi obrazkami. Obrysowywanie ich w każdej klatce zatykało kartę graficzną i gra szarpała przy każdym napisie
  if (warm) { for (const [ch] of row) if (ch !== ' ') letter(ch, px, color, light); ctx.restore(); return; }
  const ready = placed.filter((p) => p.k > 0 && p.ch !== ' ').map((p) => ({ ...p, img: letter(p.ch, px, color, light) }));
  for (const layer of [0, 1, 2]) {
    for (const { x: lx, pop, img } of ready) {
      const w = (img.w / px) * size * pop;
      const h = (img.h / px) * size * pop;
      ctx.drawImage(img.canvas, 0, layer * img.h, img.w, img.h, lx - w / 2, (1 - pop) * size * 0.7 - h / 2, w, h);
    }
  }
  ctx.restore();
}
