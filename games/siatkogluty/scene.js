// Nieruchome tło: zimowy zmierzch w Beskidzie Niskim. Malowane raz na zmianę rozmiaru okna.
import { seeded } from '/core/fx.js';

const TAU = Math.PI * 2;

/** Scena jest rozrysowana wokół ziemi na y = 596 i środka na x = 600, potem przesuwana na boisko. */
export function paintScene(g, cam, { ground: groundY, width, warm }) {
  const { film } = cam;
  const ground = 596;
  const dx = width / 2 - 600;
  const dy = groundY - ground;
  const left = cam.left - dx;
  const right = cam.right - dx;
  const top = cam.top - dy;
  const bottom = cam.bottom - dy;
  const wallL = -dx;
  const wallR = width - dx;
  const w = right - left;
  g.translate(dx, dy);
  const horizon = 452;

  const sky = g.createLinearGradient(0, Math.min(top, -40), 0, horizon);
  sky.addColorStop(0, '#152450');
  sky.addColorStop(0.38, '#34508f');
  sky.addColorStop(0.68, '#8a84b8');
  sky.addColorStop(0.87, '#eda58f');
  sky.addColorStop(1, '#ffd2a0');
  if (!film) {
    // Bez karty graficznej niebo, gwiazdy i księżyc są malowane na stałe
    g.fillStyle = sky;
    g.fillRect(left, top, w, bottom - top);
    stars(g, left, right, top);
    moon(g, 1010, 30);
  }

  // Dalekie grzbiety: im dalej, tym więcej w nich blasku z horyzontu
  ridge(g, left, right, horizon + 30, { y: 350, amp: 46, len: 620, phase: 1.1, from: '#b97fa6', to: '#e9a08d', snow: true });
  ridge(g, left, right, horizon + 40, { y: 392, amp: 34, len: 410, phase: 3.4, from: '#7d6ba6', to: '#c98a9f', trees: 7, seed: 5 });
  ridge(g, left, right, horizon + 60, { y: 432, amp: 22, len: 460, phase: 0.2, from: '#4b4f8d', to: '#8f7bae', trees: 14, seed: 9 });

  // Śnieżne stoki
  slope(g, left, right, ground + 20, { y: 462, amp: 15, len: 560, phase: 2.2, from: '#c9cfec', to: '#aebce2' });

  church(g, 262, 462, warm);
  cottage(g, 396, 474, 1, warm);
  cottage(g, 862, 476, 1.12, warm);
  cottage(g, 948, 468, 0.8, warm);
  cottage(g, -190, 472, 1.1, warm);
  cottage(g, 1420, 474, 1, warm);

  slope(g, left, right, ground + 30, { y: 520, amp: 11, len: 700, phase: 0.6, from: '#d9e1f6', to: '#b9c7e9' });

  const rnd = seeded(21);
  for (const [x, y, h] of [[124, 540, 124], [172, 548, 84], [505, 530, 70], [690, 532, 78], [1040, 546, 104], [1104, 552, 150]]) fir(g, x, y, h, rnd);
  for (let x = left - 40; x < right + 80; x += 58) {
    if (x > wallL - 50 && x < wallR + 40) continue;
    fir(g, x + rnd() * 26, 548 + rnd() * 16, 130 + rnd() * 130, rnd);
  }
  christmasTree(g, 24, 582, 222, rnd, warm);
  fir(g, 1192, 584, 232, rnd);

  court(g, left, right, bottom, ground, rnd);
  ice(g, left, right, bottom, ground, rnd);
  if (cam.walled) return;
  pole(g, wallL - 12, ground, -1);
  pole(g, wallR + 12, ground, 1);
}

function stars(g, left, right, top) {
  const rnd = seeded(3);
  g.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) {
    const y = top + rnd() ** 1.6 * (250 - top);
    g.globalAlpha = (0.25 + rnd() * 0.65) * Math.max(0, 1 - (y - top) / (270 - top));
    g.beginPath();
    g.arc(left + rnd() * (right - left), y, 0.7 + rnd() * 1.3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

function moon(g, x, y) {
  const halo = g.createRadialGradient(x, y, 10, x, y, 120);
  halo.addColorStop(0, 'rgba(255,240,210,.3)');
  halo.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = halo;
  g.fillRect(x - 120, y - 120, 240, 240);
  g.fillStyle = '#fff3d6';
  g.beginPath();
  g.arc(x, y, 27, -1.15, 1.75);
  g.quadraticCurveTo(x + 15, y + 6, x + 11, y - 24.6);
  g.fill();
}

const wave = (x, { y, amp, len, phase }) => y + Math.sin(x / len * TAU + phase) * amp + Math.sin(x / len * TAU * 2.3 + phase * 2) * amp * 0.35;

function ridge(g, left, right, base, o) {
  const fill = g.createLinearGradient(0, o.y - o.amp * 1.3, 0, base);
  fill.addColorStop(0, o.from);
  fill.addColorStop(1, o.to);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(left, base);
  for (let x = left; x <= right + 8; x += 8) g.lineTo(x, wave(x, o));
  g.lineTo(right + 8, base);
  g.fill();
  if (o.snow) {
    // Śnieg w żlebach, od strony zachodu różowy
    const rnd = seeded(31);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let x = left; x < right; x += 30 + rnd() * 34) {
      const y = wave(x, o);
      if (y > o.y - 4) continue; // śnieg leży tylko na szczytach
      const h = (o.y + 6 - y) * (0.5 + rnd() * 0.5);
      const d = Math.sign(wave(x + 20, o) - y) || 1;
      g.fillStyle = `rgba(255,214,214,${0.16 + rnd() * 0.22})`;
      g.beginPath();
      g.moveTo(x - 16, wave(x - 16, o));
      g.lineTo(x + 22, wave(x + 22, o));
      g.lineTo(x + d * h * 0.7 + 7, y + h);
      g.lineTo(x + d * h * 0.3, y + h * 0.55);
      g.lineTo(x - 4, y + h * 0.7);
      g.fill();
    }
  }
  if (!o.trees) return;
  const rnd = seeded(o.seed);
  g.beginPath();
  for (let x = left; x < right; x += o.trees * (0.5 + rnd())) {
    const h = o.trees * (1.2 + rnd() * 1.5);
    const y = wave(x, o) + 2;
    g.moveTo(x - h * 0.26, y);
    g.lineTo(x, y - h);
    g.lineTo(x + h * 0.26, y);
  }
  g.fill();
}

function slope(g, left, right, base, o) {
  const grad = g.createLinearGradient(0, o.y - o.amp, 0, base);
  grad.addColorStop(0, o.from);
  grad.addColorStop(1, o.to);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(left, base);
  for (let x = left; x <= right + 8; x += 8) g.lineTo(x, wave(x, o));
  g.lineTo(right + 8, base);
  g.fill();
}

function windowLight(g, x, y, w, h, warm) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.5;
  g.drawImage(warm, x + w / 2 - 22, y + h / 2 - 22, 44, 44);
  g.restore();
  g.fillStyle = '#ffd98a';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#6b4038';
  g.fillRect(x + w / 2 - 0.6, y, 1.2, h);
}

function cottage(g, x, y, s, warm) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#5a3f4a';
  g.fillRect(-30, -24, 60, 28);
  g.strokeStyle = 'rgba(30,20,50,.28)';
  g.lineWidth = 1;
  for (let i = -18; i < 4; i += 6) { g.beginPath(); g.moveTo(-30, i); g.lineTo(30, i); g.stroke(); }
  g.fillStyle = '#6d5360';
  g.fillRect(12, -56, 8, 18);
  g.fillStyle = '#f4f7fe';
  g.fillRect(10.5, -59, 11, 4);
  g.beginPath();
  g.moveTo(-39, -21);
  g.lineTo(-20, -50);
  g.quadraticCurveTo(0, -55, 20, -50);
  g.lineTo(39, -21);
  g.quadraticCurveTo(20, -26, 0, -22);
  g.quadraticCurveTo(-20, -18, -39, -21);
  g.fill();
  windowLight(g, -21, -15, 10, 10, warm);
  windowLight(g, 9, -15, 10, 10, warm);
  g.fillStyle = '#38283a';
  g.fillRect(-5, -14, 9, 18);
  g.restore();
}

/** Drewniana cerkiewka z trzema kopułami, jak w okolicach Gorlic. */
function church(g, x, y, warm) {
  g.save();
  g.translate(x, y);
  const wood = '#523a48';
  const dome = (cx, base, r) => {
    g.fillStyle = '#3e4f80';
    g.beginPath();
    g.moveTo(cx - r * 0.55, base);
    g.bezierCurveTo(cx - r * 1.5, base - r * 0.9, cx - r * 0.5, base - r * 1.5, cx, base - r * 2.3);
    g.bezierCurveTo(cx + r * 0.5, base - r * 1.5, cx + r * 1.5, base - r * 0.9, cx + r * 0.55, base);
    g.fill();
    g.fillStyle = '#f4f7fe';
    g.beginPath();
    g.moveTo(cx - r * 0.8, base - r * 1.05);
    g.quadraticCurveTo(cx - r * 0.35, base - r * 1.6, cx, base - r * 2.3);
    g.quadraticCurveTo(cx + r * 0.2, base - r * 1.7, cx + r * 0.3, base - r * 1.3);
    g.quadraticCurveTo(cx - r * 0.2, base - r * 1.25, cx - r * 0.8, base - r * 1.05);
    g.fill();
    g.strokeStyle = '#f0d9a4';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(cx, base - r * 2.2); g.lineTo(cx, base - r * 2.2 - 9);
    g.moveTo(cx - 3, base - r * 2.2 - 6); g.lineTo(cx + 3, base - r * 2.2 - 6);
    g.stroke();
  };
  const roof = (x0, x1, base, h) => {
    g.fillStyle = '#eef2fc';
    g.beginPath();
    g.moveTo(x0 - 5, base);
    g.lineTo(x0 + 5, base - h);
    g.lineTo(x1 - 5, base - h);
    g.lineTo(x1 + 5, base);
    g.fill();
  };
  g.fillStyle = wood;
  g.fillRect(-46, -72, 26, 76); // wieża
  g.fillRect(-20, -38, 40, 42);
  g.fillRect(20, -30, 24, 34);
  roof(-46, -20, -70, 8);
  roof(-20, 20, -36, 18);
  roof(20, 44, -28, 12);
  g.fillStyle = wood;
  g.fillRect(-38, -84, 10, 8);
  g.fillRect(-5, -60, 10, 8);
  g.fillRect(28, -46, 8, 7);
  dome(-33, -83, 9);
  dome(0, -59, 8);
  dome(32, -45, 6);
  windowLight(g, -36, -46, 6, 11, warm);
  windowLight(g, -9, -24, 6, 10, warm);
  windowLight(g, 5, -24, 6, 10, warm);
  windowLight(g, 29, -19, 5, 9, warm);
  g.restore();
}

function fir(g, x, y, h, rnd, light = false) {
  const tiers = 5;
  const half = h * 0.31;
  g.fillStyle = '#3a2b45';
  g.fillRect(x - h * 0.025, y - h * 0.1, h * 0.05, h * 0.12);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const by = y - h * 0.07 - t * h * 0.74;
    const bw = half * (1 - t * 0.74);
    const th = h * 0.31 * (1 - t * 0.32);
    const tilt = (rnd() - 0.5) * h * 0.012;
    g.fillStyle = light ? ['#1f5a55', '#23655d'][i % 2] : ['#26406b', '#2c4977'][i % 2];
    g.beginPath();
    g.moveTo(x + tilt, by - th);
    g.quadraticCurveTo(x + bw * 0.38, by - th * 0.36, x + bw, by);
    g.quadraticCurveTo(x + bw * 0.5, by + th * 0.12, x, by + th * 0.05);
    g.quadraticCurveTo(x - bw * 0.5, by + th * 0.12, x - bw, by);
    g.quadraticCurveTo(x - bw * 0.38, by - th * 0.36, x + tilt, by - th);
    g.fill();
    // Śnieg na lewych stokach gałęzi
    g.fillStyle = '#eaf0fc';
    g.beginPath();
    g.moveTo(x + tilt, by - th);
    g.quadraticCurveTo(x - bw * 0.38, by - th * 0.36, x - bw, by);
    g.quadraticCurveTo(x - bw * 0.62, by - th * 0.02, x - bw * 0.46, by - th * 0.2);
    g.quadraticCurveTo(x - bw * 0.3, by - th * 0.12, x - bw * 0.2, by - th * 0.42);
    g.quadraticCurveTo(x + bw * 0.04, by - th * 0.4, x + tilt, by - th);
    g.fill();
  }
}

function christmasTree(g, x, y, h, rnd, warm) {
  fir(g, x, y, h, rnd, true);
  const colors = ['#ffd36b', '#ff7d7d', '#8fe3ff', '#ffb3d1'];
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26;
    const spread = h * 0.27 * (1 - t * 0.84);
    const bx = x + Math.sin(i * 2.4) * spread;
    const by = y - h * 0.09 - t * h * 0.8;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.4;
    g.drawImage(warm, bx - 11, by - 11, 22, 22);
    g.restore();
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.arc(bx, by, 3.3, 0, TAU);
    g.fill();
  }
  g.save();
  g.translate(x, y - h * 1.02);
  g.globalCompositeOperation = 'lighter';
  g.drawImage(warm, -34, -34, 68, 68);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#ffe08a';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 5.5 : 13;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.fill();
  g.restore();
}

function court(g, left, right, bottom, ground, rnd) {
  const y = ground - 8;
  const snow = g.createLinearGradient(0, y, 0, Math.max(bottom, ground + 80));
  snow.addColorStop(0, '#f7faff');
  snow.addColorStop(0.16, '#e4ebfa');
  snow.addColorStop(1, '#b4c4e8');
  g.fillStyle = snow;
  g.beginPath();
  g.moveTo(left, bottom + 5);
  for (let x = left; x <= right + 12; x += 12) g.lineTo(x, y + Math.sin(x * 0.021) * 2 + Math.sin(x * 0.053) * 1.2);
  g.lineTo(right + 12, bottom + 5);
  g.fill();
  for (let i = 0; i < (right - left) / 9; i++) {
    g.globalAlpha = 0.35 + rnd() * 0.6;
    g.fillStyle = rnd() < 0.5 ? '#ffffff' : '#93a8d8';
    g.beginPath();
    g.arc(left + rnd() * (right - left), ground + 12 + rnd() * Math.max(40, bottom - ground), 0.8 + rnd() * 1.3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Zamarznięty staw z przodu: gładka tafla, w której odbijają się gracze. */
function ice(g, left, right, bottom, ground, rnd) {
  const y = ground + 15;
  const c = g.createLinearGradient(0, y, 0, Math.max(bottom, y + 60));
  c.addColorStop(0, '#6f8fd0');
  c.addColorStop(0.25, '#46619f');
  c.addColorStop(1, '#1d2f68');
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(left, bottom + 5);
  for (let x = left; x <= right + 14; x += 14) g.lineTo(x, y + Math.sin(x * 0.017) * 3 + Math.sin(x * 0.047 + 1) * 1.6);
  g.lineTo(right + 14, bottom + 5);
  g.fill();
  g.save();
  g.clip();
  g.lineCap = 'round';
  for (let i = 0; i < (right - left) / 26; i++) {
    const [x, at, w] = [left + rnd() * (right - left), y + 6 + rnd() ** 1.4 * (bottom - y), 20 + rnd() * 90];
    g.strokeStyle = `rgba(214,232,255,${0.08 + rnd() * 0.24})`;
    g.lineWidth = 0.8 + rnd() * 1.6;
    g.beginPath(); g.moveTo(x, at); g.quadraticCurveTo(x + w / 2, at + (rnd() - 0.5) * 9, x + w, at + (rnd() - 0.5) * 5); g.stroke();
  }
  g.restore();
}

/** Słupy stoją tylko w podglądzie w menu, gdzie boisko jest węższe niż obraz. W grze ścianą jest brzeg ekranu. */
function pole(g, x, ground, side) {
  const wood = g.createLinearGradient(x - 11, 0, x + 11, 0);
  wood.addColorStop(0, '#8a6156');
  wood.addColorStop(1, '#4b3145');
  g.fillStyle = wood;
  g.fillRect(x - 11, -18, 22, ground + 24);
  g.strokeStyle = 'rgba(30,18,40,.35)';
  g.lineWidth = 1.5;
  for (const dx of [-4, 3]) { g.beginPath(); g.moveTo(x + dx, 0); g.lineTo(x + dx + side, ground - 8); g.stroke(); }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(x, -18, 17, 11, 0, Math.PI, TAU);
  g.quadraticCurveTo(x + 13, -8, x + 6, -14);
  g.quadraticCurveTo(x, -6, x - 6, -14);
  g.quadraticCurveTo(x - 12, -9, x - 17, -18);
  g.fill();
  g.beginPath();
  g.ellipse(x, ground + 4, 34, 13, 0, Math.PI, TAU);
  g.fill();
}

/** Ciepłe światła wsi w układzie boiska: [x, y, promień, siła]. */
export const villageLights = (width, groundY) => [[262, 440, 150, 0.8], [396, 466, 120, 0.7], [862, 468, 130, 0.7], [948, 460, 100, 0.6], [24, 470, 230, 0.75]]
  .map(([x, y, r, k]) => [x + width / 2 - 600, y + groundY - 596, r, k]);
/** Kominy, z których idzie dym. */
export const chimneys = (width, groundY) => [[412, 415, 1], [880, 410, 1.12], [961, 420, 0.8]].map(([x, y, s]) => ({ x: x + width / 2 - 600, y: y + groundY - 596, s }));
