/** Cząsteczki i drobne pomoce do rysowania, wspólne dla wszystkich gier. */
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
      if (p.shape === 'paper') {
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
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
