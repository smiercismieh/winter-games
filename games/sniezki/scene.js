// Śnieżna bitwa: mroźny poranek w górach. Malowane raz na zmianę rozmiaru okna.
import { rounded, seeded } from '/core/fx.js';
import { GROUND, MIDDLE } from './sim.js';

const TAU = Math.PI * 2;
const INK = '#1c2747';
export const SUN = [470, 188];
export const HORIZON = 540;
export const CABIN = { x: 756, y: 596 };
export const CHIMNEY = [CABIN.x + 62, CABIN.y - 130];

export function paintScene(g, cam, glow) {
  const { left, right, top, bottom, film } = cam;
  const width = right - left;
  const rand = seeded(9);
  if (!film) paintSky(g, cam, glow);

  massif(g, rand, left, right, { base: 560, h: 330, step: 270, lit: ['#ffe9d2', '#e2d3e6'], shade: ['#8ea6dc', '#a9bfe6'], rock: 'rgba(96,112,170,.5)', haze: '214,226,246' });
  massif(g, rand, left, right, { base: 580, h: 205, step: 190, lit: ['#fdf1e6', '#cfd9f2'], shade: ['#6f8ccb', '#93aede'], rock: 'rgba(62,84,148,.55)', haze: '196,214,242' });

  // Las w trzech planach, coraz ciemniejszy i ostrzejszy
  for (const [base, k, hues, snow, hill] of [
    [566, 0.34, ['#7fa3cc', '#6389ba'], 0.35, ['#c9dbf4', '#b7cdee']],
    [592, 0.52, ['#4f86a0', '#2f6284'], 0.7, ['#d8e6fa', '#c3d6f3']],
    [622, 0.74, ['#2f7a73', '#164d58'], 0.95, ['#e6effc', '#cddcf6']],
  ]) {
    for (let x = left - 20; x < right + 30; x += (30 + rand() * 34) * k * 1.7) {
      if (k > 0.6 && x > CABIN.x - 170 && x < CABIN.x + 175) continue;
      pine(g, x, base + rand() * 10, k * (0.8 + rand() * 0.55), hues, snow, rand);
    }
    const drift = g.createLinearGradient(0, base - 8, 0, base + 70);
    drift.addColorStop(0, hill[0]);
    drift.addColorStop(1, hill[1]);
    g.fillStyle = drift;
    g.beginPath();
    g.moveTo(left, bottom);
    for (let x = left; x <= right + 20; x += 20) g.lineTo(x, base + 4 + Math.sin(x * 0.009 + base) * 9 + Math.sin(x * 0.023) * 3);
    g.lineTo(right, bottom);
    g.fill();
  }
  cabin(g, CABIN.x, CABIN.y + 18, glow);
  fence(g, left, right);
  const big = [[left + 30, 676, 1.62], [left + width * 0.135, 664, 1.16], [left + width * 0.215, 656, 0.86], [right - 34, 676, 1.7], [right - width * 0.125, 664, 1.22], [right - width * 0.2, 655, 0.82]];
  for (const [x, y, k] of big) pine(g, x, y, k, ['#2f9070', '#0d4048'], 1, rand);
  snowman(g, 604, 664);

  // Pole bitwy
  const field = g.createLinearGradient(0, GROUND - 26, 0, bottom);
  field.addColorStop(0, '#fbfdff');
  field.addColorStop(0.3, '#dce8fb');
  field.addColorStop(1, '#9db9ea');
  g.fillStyle = field;
  const crest = (x) => GROUND - 7 + Math.sin(x * 0.017) * 5 + Math.sin(x * 0.041) * 2;
  g.beginPath();
  g.moveTo(left, bottom);
  for (let x = left; x <= right + 30; x += 30) g.lineTo(x, crest(x));
  g.lineTo(right, bottom);
  g.fill();
  g.save();
  g.clip();
  // Długie, niebieskie cienie: słońce stoi nisko za lasem
  g.fillStyle = 'rgba(64,104,206,.2)';
  const cast = (x, wide, long) => {
    const far = (x - SUN[0]) * 0.34;
    g.beginPath();
    g.moveTo(x - wide, GROUND - 14);
    g.quadraticCurveTo(x + far * 0.4 - wide * 0.7, GROUND + long * 0.5, x + far, GROUND + long);
    g.quadraticCurveTo(x + far * 0.4 + wide * 0.8, GROUND + long * 0.5, x + wide, GROUND - 14);
    g.fill();
  };
  for (const [x, , k] of big) cast(x, 58 * k, 104 * k);
  cast(604, 26, 78);
  // Zaspy: jasny grzbiet i chłodny cień pod nim
  for (let i = 0; i < 15; i++) {
    const [x, y, w] = [left + rand() * width, GROUND + 20 + rand() * Math.max(30, bottom - GROUND - 20), 60 + rand() * 170];
    const roll = g.createLinearGradient(0, y - 6, 0, y + 15);
    roll.addColorStop(0, 'rgba(82,122,214,.26)');
    roll.addColorStop(1, 'rgba(82,122,214,0)');
    g.fillStyle = roll;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y - 13, x + w, y);
    g.quadraticCurveTo(x, y + 20, x - w, y);
    g.fill();
    const crown = g.createLinearGradient(x - w, 0, x + w, 0);
    crown.addColorStop(0, 'rgba(255,252,244,0)');
    crown.addColorStop(0.4, 'rgba(255,252,244,.95)');
    crown.addColorStop(1, 'rgba(255,252,244,0)');
    g.fillStyle = crown;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y - 20, x + w, y);
    g.quadraticCurveTo(x, y - 11, x - w, y);
    g.fill();
  }
  g.restore();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3.5;
  g.beginPath();
  for (let x = left; x <= right + 20; x += 20) g.lineTo(x, crest(x) + 1);
  g.stroke();
  brook(g, bottom, rand);
}

/** Niebo bez karty graficznej. */
function paintSky(g, { left, right, top, bottom }, glow) {
  const width = right - left;
  const sky = g.createLinearGradient(0, top, 0, 560);
  sky.addColorStop(0, '#2664b4');
  sky.addColorStop(0.45, '#6aa9e2');
  sky.addColorStop(0.8, '#bfe0f5');
  sky.addColorStop(1, '#fff0d6');
  g.fillStyle = sky;
  g.fillRect(left, top, width, bottom - top);
  g.drawImage(glow, SUN[0] - 190, SUN[1] - 190, 380, 380);
  g.fillStyle = '#fffbe6';
  g.beginPath();
  g.arc(SUN[0], SUN[1], 36, 0, TAU);
  g.fill();
  for (const [x, y, k] of [[left + width * 0.2, 150, 1], [left + width * 0.62, 126, 1.25], [left + width * 0.86, 202, 0.85], [left + width * 0.5, 226, 0.7]]) {
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    for (const [dx, dy, r] of [[-52, 6, 20], [-26, -8, 28], [8, -14, 33], [40, -2, 25], [64, 9, 16]]) { g.moveTo(x + dx * k + r * k, y + dy * k); g.arc(x + dx * k, y + dy * k, r * k, 0, TAU); }
    g.rect(x - 58 * k, y + 5 * k, 126 * k, 20 * k);
    g.fill();
  }
}

/** Łamana między punktami, z drobnymi uskokami jak na prawdziwej grani. */
function jag(from, to, n, amp, rand) {
  return Array.from({ length: n }, (_, i) => {
    const k = (i + 1) / n;
    const free = i < n - 1 ? (rand() - 0.5) * amp : 0;
    return [from[0] + (to[0] - from[0]) * k + free, from[1] + (to[1] - from[1]) * k + free * 0.7];
  });
}

/** Pasmo szczytów. Stok od strony słońca jest ciepły, przeciwny niebieski. */
function massif(g, rand, left, right, { base, h, step, lit, shade, rock, haze }) {
  const tops = [];
  for (let x = left - step; x < right + step; x += step * (0.62 + rand() * 0.5)) tops.push([x, base - h * (0.52 + rand() * 0.48)]);
  tops.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of tops) {
    const tall = base - y;
    const half = tall * (0.92 + rand() * 0.35);
    const sunny = x < SUN[0] ? 1 : -1; // po której stronie szczytu leży światło
    const foot = [x + (rand() - 0.5) * half * 0.5, base];
    const spine = [[x, y], ...jag([x, y], foot, 8, tall * 0.13, rand)];
    for (const side of [-1, 1]) {
      const edge = jag([x, y], [x + side * half, base], 8, tall * 0.1, rand);
      const tones = side === sunny ? lit : shade;
      const fill = g.createLinearGradient(0, y, 0, base);
      fill.addColorStop(0, tones[0]);
      fill.addColorStop(1, tones[1]);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(x, y);
      for (const p of edge) g.lineTo(...p);
      for (const p of [...spine].reverse()) g.lineTo(...p);
      g.fill();
      // Skały wystają spod śniegu wzdłuż żlebów
      g.fillStyle = rock;
      g.globalAlpha = side === sunny ? 0.5 : 0.8;
      for (let i = 0; i < 16; i++) {
        const k = 0.1 + rand() * 0.7;
        const out = rand() * 0.8 + 0.06;
        let [px, py] = [x + (foot[0] - x) * k + side * half * k * out, y + tall * k];
        const lean = side * (0.35 + out * 0.7);
        const strip = [];
        for (let j = 0; j < 4; j++) {
          strip.push([px, py, (j === 0 || j === 3 ? 0.4 : 1.4 + rand() * 2.6) * (tall / 240)]);
          const long = tall * (0.018 + rand() * 0.035);
          px += lean * long + (rand() - 0.5) * 4;
          py += long;
        }
        g.beginPath();
        for (const [ax, ay, w] of strip) g.lineTo(ax - w, ay);
        for (const [ax, ay, w] of strip.reverse()) g.lineTo(ax + w, ay + w * 0.6);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    g.beginPath();
    for (const p of spine.slice(0, 5)) g.lineTo(...p);
    g.stroke();
  }
  const fog = g.createLinearGradient(0, base - h * 0.62, 0, base);
  fog.addColorStop(0, `rgba(${haze},0)`);
  fog.addColorStop(1, `rgba(${haze},.92)`);
  g.fillStyle = fog;
  g.fillRect(left, base - h * 0.62, right - left, h * 0.62 + 6);
}

/** Świerk z postrzępionymi gałęziami i czapami śniegu; snow 0-1. */
function pine(g, x, y, k, [light, dark], snow, rand) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.fillStyle = '#4b3130';
  g.fillRect(-6, -16, 12, 20);
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const w = 50 - i * 7.2;
    const base = -8 - i * 25;
    const high = base - 50 + i * 2;
    const teeth = 9 - i;
    const hem = [];
    for (let j = 0; j <= teeth * 2; j++) {
      const q = j / (teeth * 2) * 2 - 1;
      hem.push([w * q, base + (1 - q * q) * 9 + (j % 2 ? -4.5 : 3.5) + (rand() - 0.5) * 3]);
    }
    const grad = g.createLinearGradient(-w, 0, w, 0);
    grad.addColorStop(0, light);
    grad.addColorStop(0.75, dark);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, high);
    g.quadraticCurveTo(-w * 0.32, base - 15, ...hem[0]);
    for (const p of hem) g.lineTo(...p);
    g.quadraticCurveTo(w * 0.32, base - 15, 0, high);
    g.fill();
    if (!snow) continue;
    // Śnieg po stronie światła jest biały, dalej przechodzi w błękit
    const white = g.createLinearGradient(-w, 0, w, 0);
    white.addColorStop(0, `rgba(255,253,246,${snow})`);
    white.addColorStop(0.6, `rgba(214,228,252,${snow})`);
    white.addColorStop(1, `rgba(150,180,236,${snow * 0.8})`);
    g.fillStyle = white;
    g.beginPath();
    g.moveTo(0, high);
    g.quadraticCurveTo(-w * 0.32, base - 16, -w * 0.94, base - 2);
    g.quadraticCurveTo(-w * 0.72, base - 10, -w * 0.56, base - 3);
    g.quadraticCurveTo(-w * 0.44, base - 15, -w * 0.24, base - 6);
    g.quadraticCurveTo(-w * 0.08, base - 21, w * 0.12, base - 10);
    g.quadraticCurveTo(w * 0.26, base - 22, w * 0.46, base - 10);
    g.quadraticCurveTo(w * 0.24, base - 26, 0, high);
    g.fill();
  }
  g.restore();
}

function fence(g, left, right) {
  const free = (x) => x <= CABIN.x - 180 || x >= CABIN.x + 130;
  g.lineCap = 'round';
  for (const [color, w, dy] of [['#4a2c24', 9, 1.5], ['#9a6440', 6, 0]]) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    for (let x = left - 10; x < right + 40; x += 62) {
      if (!free(x)) continue;
      g.moveTo(x, 650 + dy); g.lineTo(x, 610 + dy);
      g.moveTo(x, 622 + dy); g.lineTo(x + 62, 623 + dy);
      g.moveTo(x, 638 + dy); g.lineTo(x + 62, 637 + dy);
    }
    g.stroke();
  }
  g.fillStyle = '#ffffff';
  for (let x = left - 10; x < right + 40; x += 62) {
    if (!free(x)) continue;
    g.beginPath();
    g.ellipse(x, 607, 8, 5.5, 0, 0, TAU);
    g.ellipse(x + 31, 618.5, 24, 3.6, 0, 0, TAU);
    g.fill();
  }
}

function cabin(g, x, y, glow) {
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(64,104,206,.3)';
  g.beginPath();
  g.moveTo(-104, 0); g.lineTo(96, 0); g.lineTo(196, 32); g.lineTo(-30, 34);
  g.fill();
  const brick = g.createLinearGradient(48, 0, 74, 0);
  brick.addColorStop(0, '#b8644a');
  brick.addColorStop(1, '#6d2f2a');
  g.fillStyle = brick;
  g.fillRect(48, -146, 26, 56);
  g.fillStyle = '#ffffff';
  rounded(g, 43, -154, 36, 13, 6); g.fill();
  // Bale
  for (let i = 0; i < 6; i++) {
    const log = g.createLinearGradient(0, -72 + i * 13, 0, -59 + i * 13);
    log.addColorStop(0, '#d08a52');
    log.addColorStop(0.45, '#a8623a');
    log.addColorStop(1, '#63301f');
    g.fillStyle = log;
    g.fillRect(-88, -72 + i * 13, 176, 13);
    for (const ex of [-91, 91]) { g.fillStyle = '#d9a06a'; g.beginPath(); g.arc(ex, -65.5 + i * 13, 6.4, 0, TAU); g.fill(); g.fillStyle = '#8d4f2e'; g.beginPath(); g.arc(ex, -65.5 + i * 13, 2.6, 0, TAU); g.fill(); }
  }
  g.fillStyle = '#7a4327';
  g.beginPath(); g.moveTo(-88, -72); g.lineTo(0, -132); g.lineTo(88, -72); g.fill();
  g.strokeStyle = 'rgba(40,16,10,.4)';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = -72; i <= 72; i += 12) { g.moveTo(i, -72); g.lineTo(i, -72 - (88 - Math.abs(i)) * 0.66); }
  g.stroke();
  const roof = g.createLinearGradient(-112, 0, 112, 0);
  roof.addColorStop(0, '#fffdf6');
  roof.addColorStop(0.5, '#ffffff');
  roof.addColorStop(0.52, '#c6d6f6');
  roof.addColorStop(1, '#a4bdec');
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(-116, -54); g.quadraticCurveTo(-108, -78, -90, -88); g.lineTo(-10, -152); g.quadraticCurveTo(0, -159, 10, -152); g.lineTo(90, -88); g.quadraticCurveTo(110, -78, 116, -54);
  g.quadraticCurveTo(102, -46, 88, -58); g.lineTo(0, -122); g.lineTo(-88, -58); g.quadraticCurveTo(-102, -46, -116, -54);
  g.fill();
  // Sople
  g.fillStyle = 'rgba(214,240,255,.95)';
  for (let i = 0; i < 15; i++) {
    const q = i / 14;
    const ix = -92 + q * 184;
    const iy = -60 - (1 - Math.abs(q * 2 - 1)) * 60;
    g.beginPath(); g.moveTo(ix - 3, iy); g.lineTo(ix + 3, iy); g.lineTo(ix, iy + 9 + ((i * 7) % 5) * 2.6); g.fill();
  }
  for (const wx of [-62, 30]) {
    g.drawImage(glow, wx - 34, -89, 100, 100);
    g.fillStyle = '#ffdb7d';
    g.strokeStyle = '#4b2415';
    g.lineWidth = 4;
    rounded(g, wx, -54, 32, 30, 3); g.fill(); g.stroke();
    g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(wx + 16, -54); g.lineTo(wx + 16, -24); g.moveTo(wx, -39); g.lineTo(wx + 32, -39); g.stroke();
    g.fillStyle = '#ffffff';
    rounded(g, wx - 5, -26, 42, 8, 4); g.fill();
  }
  g.fillStyle = '#4f2616';
  rounded(g, -17, -48, 34, 54, 5); g.fill();
  g.strokeStyle = '#2f9a5f';
  g.lineWidth = 7;
  g.beginPath(); g.arc(0, -28, 9, 0, TAU); g.stroke();
  g.fillStyle = '#ef3f58';
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.cos(i * 1.05) * 9, -28 + Math.sin(i * 1.05) * 9, 1.9, 0, TAU); g.fill(); }
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(0, 6, 112, 8, 0, 0, TAU); g.fill();
  g.restore();
}

function snowman(g, x, y) {
  g.save();
  g.translate(x, y);
  for (const [cy, r] of [[-22, 28], [-59, 21], [-89, 15.5]]) {
    const grad = g.createRadialGradient(-r * 0.5, cy - r * 0.5, 2, 0, cy, r * 1.05);
    grad.addColorStop(0, '#fffdf4');
    grad.addColorStop(0.55, '#dfeafc');
    grad.addColorStop(1, '#8facE6');
    g.fillStyle = grad;
    g.beginPath(); g.arc(0, cy, r, 0, TAU); g.fill();
  }
  g.fillStyle = INK;
  for (const [cx, cy, r] of [[-5, -93, 2.2], [6, -93, 2.2], [1, -63, 2.6], [1, -53, 2.6], [1, -28, 2.8]]) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); }
  g.fillStyle = '#ff8a1f';
  g.beginPath(); g.moveTo(0, -90); g.lineTo(19, -85); g.lineTo(0, -83); g.fill();
  g.strokeStyle = '#6b3f26';
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(-18, -62); g.lineTo(-42, -78); g.moveTo(-34, -73); g.lineTo(-36, -84); g.moveTo(18, -62); g.lineTo(42, -74); g.moveTo(34, -70); g.lineTo(40, -82); g.stroke();
  g.fillStyle = '#23a172';
  rounded(g, -16, -79, 32, 9, 4.5); g.fill();
  g.beginPath(); g.moveTo(6, -74); g.lineTo(15, -48); g.lineTo(5, -46); g.lineTo(0, -72); g.fill();
  g.fillStyle = '#232d52';
  rounded(g, -19, -104, 38, 6, 3); g.fill();
  g.fillRect(-12, -125, 24, 23);
  g.fillStyle = '#ef3f58';
  g.fillRect(-12, -109, 24, 5);
  g.restore();
}

/** Zamarznięty strumyk na środku dzieli pole na połowy. */
function brook(g, bottom, rand) {
  const path = () => {
    g.beginPath();
    g.moveTo(MIDDLE - 44, GROUND + 2);
    g.bezierCurveTo(MIDDLE - 74, GROUND + 50, MIDDLE - 50, GROUND + 90, MIDDLE - 96, bottom + 10);
    g.lineTo(MIDDLE + 96, bottom + 10);
    g.bezierCurveTo(MIDDLE + 54, GROUND + 80, MIDDLE + 76, GROUND + 50, MIDDLE + 44, GROUND + 2);
    g.closePath();
  };
  const ice = g.createLinearGradient(MIDDLE - 90, 0, MIDDLE + 90, 0);
  ice.addColorStop(0, '#3f86cf');
  ice.addColorStop(0.45, '#a6e0fb');
  ice.addColorStop(1, '#2f6fc0');
  g.fillStyle = ice;
  path();
  g.fill();
  g.save();
  g.clip();
  g.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const [x, y, w] = [MIDDLE - 90 + rand() * 180, GROUND + 6 + rand() * (bottom - GROUND), 14 + rand() * 46];
    g.strokeStyle = `rgba(255,255,255,${0.2 + rand() * 0.5})`;
    g.lineWidth = 1 + rand() * 2.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - w * 0.22); g.stroke();
  }
  g.restore();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 8;
  g.lineJoin = 'round';
  path();
  g.stroke();
}
