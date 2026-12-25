// Zając na nartach: szkielet z kilku kątów, więc każda poza płynnie przechodzi w następną.
import { Spring } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';

const TAU = Math.PI * 2;
export const SHADE = ['#a81f3d', '#0b7470', '#a86400', '#5a3fb0'];
export const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const INK = '#2c2444';
/** Futro, cień futra, wnętrze ucha. */
const FUR = [['#d79f72', '#a87048', '#f3b9a4'], ['#c9c6d8', '#9793b0', '#f1b8c4'], ['#f6ece0', '#cfbfb4', '#f4b6b0'], ['#9a7059', '#6d4a3a', '#e3a394']];

// Kąty od pionu, dodatnie do przodu. shin: łydka, thigh: udo, back: tułów, near i far: ręce (0 w dół), head: głowa,
// split: wykrok telemarku, drop: ugięcie całej postaci
const POSES = {
  sit: { shin: 0.35, thigh: -1.35, back: 0.28, near: 0.55, far: 0.7, head: 0.05, split: 0, drop: 0 },
  tuck: { shin: 0.78, thigh: -1.02, back: 1.32, near: -1.62, far: -1.5, head: 0.35, split: 0, drop: 0 },
  spring: { shin: 0.5, thigh: 0.25, back: 0.75, near: -0.9, far: -0.7, head: 0.3, split: 0, drop: 0 },
  glide: { shin: 0.98, thigh: 1.04, back: 1.16, near: -1.42, far: -1.3, head: 0.62, split: 0, drop: 0 },
  telemark: { shin: 0.3, thigh: -0.3, back: 0.06, near: 1.5, far: -1.5, head: 0.02, split: 1, drop: 5 },
  stand: { shin: 0.12, thigh: -0.1, back: 0.05, near: 0.35, far: -0.25, head: 0, split: 0, drop: 0 },
  cheer: { shin: 0.1, thigh: -0.1, back: -0.1, near: 1.98, far: -2.05, head: -0.2, split: 0, drop: 0 },
  sad: { shin: 0.25, thigh: -0.3, back: 0.42, near: 0.12, far: 0.2, head: 0.45, split: 0, drop: 0 },
};

export class Hare {
  constructor(i) {
    this.i = i;
    this.pose = { ...POSES.sit };
    this.ears = new Spring(150, 9);
    this.squash = new Spring(300, 15);
    this.scarf = null;
    this.blink = 1 + Math.random() * 3;
    this.rot = 0;
  }

  /** Dochodzi do pozy. tilt: wychylenie w locie. */
  aim(name, dt, { rate = 11, tilt = 0, flail = 0, time = 0 } = {}) {
    const k = 1 - Math.exp(-dt * rate);
    const goal = POSES[name];
    for (const key of Object.keys(goal)) {
      let v = goal[key];
      if (name === 'glide') {
        if (key === 'shin') v += tilt * 0.42;
        if (key === 'thigh' || key === 'back') v += tilt * 0.5;
        if (key === 'head') v -= Math.max(0, tilt) * 0.3;
      }
      // Gdy traci równowagę, wymachuje rękami jak wiatrak
      if (flail > 0 && (key === 'near' || key === 'far')) v += Math.sin(time * 19 + (key === 'far' ? 2.4 : 0)) * 1.7 * flail;
      this.pose[key] += (v - this.pose[key]) * k;
    }
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.6 + Math.random() * 3.4;
  }
}

const at = (p, len, a) => [p[0] + Math.sin(a) * len, p[1] - Math.cos(a) * len];

/** Zaokrąglona kończyna z ciemnym konturem. */
function limb(ctx, points, w, color, light) {
  const path = () => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path(); ctx.lineWidth = w + 5; ctx.strokeStyle = INK; ctx.stroke();
  path(); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
  if (light) {
    ctx.save();
    ctx.translate(1.5, -w * 0.2);
    path(); ctx.lineWidth = w * 0.34; ctx.strokeStyle = light; ctx.globalAlpha *= 0.6; ctx.stroke();
    ctx.restore();
  }
}

function ski(ctx, color, angle, y, shift) {
  ctx.save();
  ctx.translate(shift, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-58, -2.6);
  ctx.lineTo(60, -3.4);
  ctx.quadraticCurveTo(76, -4, 86, -13);
  ctx.quadraticCurveTo(82, 0, 62, 2);
  ctx.lineTo(-58, 2.4);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillRect(18, -2.2, 26, 2.6);
  ctx.fillRect(-44, -1.8, 12, 2.6);
  ctx.restore();
}

/**
 * Rysuje zająca w punkcie (0, 0), gdzie narty dotykają śniegu, twarzą w prawo.
 * spread: rozjazd nart w locie, ear: kąt uszu, mood: -1…1, wide: przerażone oczy, snow: czapa śniegu po upadku.
 */
export function drawHare(ctx, hare, { spread = 0, ear = 0, mood = 0, wide = 0, snow = 0, skis = true } = {}) {
  const { i, pose } = hare;
  const [fur, furShade, inner] = FUR[i];
  const [suit, shade, light] = [PLAYER_COLORS[i], SHADE[i], LIGHT[i]];
  const sq = hare.squash.value * 0.02;
  ctx.save();
  ctx.scale(1 - sq * 0.6, 1 + sq);

  const legs = (side) => {
    const s = pose.split * side;
    const foot = [s * 19, -7];
    const knee = at(foot, 23, pose.shin + (s > 0 ? 0.25 * s : -0.55 * s));
    return { foot, knee };
  };
  const front = legs(1);
  const rear = legs(-1);
  const base = at([0, -7], 23, pose.shin);
  const hip = at(base, 24, pose.thigh);
  hip[1] += pose.drop;
  const neck = at(hip, 32, pose.back);
  const head = at(neck, 17, pose.back * 0.45 + pose.head * 0.5);

  if (skis) ski(ctx, light, -spread * 0.13, -5 - spread * 4, -3 + pose.split * -16);
  limb(ctx, [rear.foot, rear.knee, hip], 13, shade);
  boot(ctx, rear.foot);
  const armFar = at(at(neck, 5, pose.back + Math.PI), 27, Math.PI - pose.far);
  limb(ctx, [at(neck, 5, pose.back + Math.PI), armFar], 10, shade);
  mitten(ctx, armFar, light);

  // Tułów w kombinezonie i numer startowy
  limb(ctx, [hip, at(neck, 4, pose.back + Math.PI)], 24, suit, light);
  ctx.save();
  const mid = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2];
  ctx.translate(...mid);
  ctx.rotate(pose.back);
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.roundRect(-10, -9, 20, 17, 3);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '900 15px Grandstander, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(i + 1), 0, 1.5);
  ctx.restore();
  // Ogonek
  ctx.fillStyle = '#fffaf2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  const tail = at(hip, 14, pose.back - Math.PI / 2);
  ctx.arc(tail[0], tail[1] + 2, 6.5, 0, TAU);
  ctx.stroke();
  ctx.fill();

  if (skis) ski(ctx, suit, spread * 0.05, -3, 3 + pose.split * 16);
  limb(ctx, [front.foot, front.knee, hip], 14, suit, light);
  boot(ctx, front.foot);

  ctx.save();
  ctx.translate(...head);
  ctx.rotate(pose.back * 0.2 + pose.head * 0.45);
  paintHead(ctx, { fur, furShade, inner, suit, shade, light, ear, mood, wide, blink: hare.blink < 0, snow });
  ctx.restore();

  const shoulder = at(neck, 6, pose.back + Math.PI);
  const hand = at(shoulder, 28, Math.PI - pose.near);
  limb(ctx, [shoulder, hand], 11, suit, light);
  mitten(ctx, hand, light);
  ctx.restore();
  return { neck };
}

function boot(ctx, [x, y]) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 5, 22, 11, 4);
  ctx.fill();
}

function mitten(ctx, [x, y], color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

function paintHead(ctx, o) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  // Uszy: dalsze i bliższe, kładą się z wiatrem
  for (const [dx, da, color, near] of [[-1, 0.2, o.furShade, 0], [-7, 0, o.fur, 1]]) {
    ctx.save();
    ctx.translate(dx, -13);
    ctx.rotate(o.ear * (near ? 1 : 0.9) + da);
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.bezierCurveTo(-11, -18, -7, -38, 1, -43);
    ctx.bezierCurveTo(9, -36, 10, -16, 6, 2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.stroke();
    ctx.fill();
    if (near) {
      ctx.beginPath();
      ctx.moveTo(-2.5, -4);
      ctx.bezierCurveTo(-5, -18, -3, -31, 1, -36);
      ctx.bezierCurveTo(5, -30, 5, -16, 3, -4);
      ctx.fillStyle = o.inner;
      ctx.fill();
    }
    ctx.restore();
  }
  // Głowa z wystającym pyszczkiem
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(11, 6, 11, 8.5, 0.1, 0, TAU);
  ctx.stroke();
  const face = ctx.createRadialGradient(5, -6, 2, 0, 0, 20);
  face.addColorStop(0, o.fur);
  face.addColorStop(1, o.furShade);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff6ea';
  ctx.beginPath();
  ctx.ellipse(11, 6, 11, 8.5, 0.1, 0, TAU);
  ctx.fill();
  // Kask z paskiem i podniesionymi goglami
  ctx.beginPath();
  ctx.arc(0, -1, 18.5, Math.PI * 0.98, -0.32);
  ctx.quadraticCurveTo(4, -9, -18.5, 1);
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.stroke();
  const cap = ctx.createLinearGradient(0, -20, 0, 2);
  cap.addColorStop(0, o.light);
  cap.addColorStop(1, o.suit);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath();
  ctx.arc(0, -1, 18.5, -2.15, -1.75);
  ctx.lineTo(-1, -8);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(12, -11);
  ctx.rotate(0.62);
  ctx.beginPath();
  ctx.roundRect(-8, -4.5, 15, 9, 4);
  ctx.fillStyle = '#ffcf6b';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.fillRect(-5, -2.5, 4, 2.4);
  ctx.restore();
  // Oko, nos, zęby
  const eye = 5.2 + o.wide * 1.6;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(6.5, -1.5, eye * 0.82, o.blink && !o.wide ? 0.8 : eye, 0, 0, TAU);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  if (!o.blink || o.wide) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(8, -1, 2.7 - o.wide * 0.9, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e8697c';
  ctx.beginPath();
  ctx.ellipse(21, 2.5, 3.4, 2.8, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (o.wide) { ctx.fillStyle = INK; ctx.ellipse(14, 11, 3.2, 4.2, 0, 0, TAU); ctx.fill(); } else {
    ctx.moveTo(8, 10 - o.mood * 1.5);
    ctx.quadraticCurveTo(14, 10 + o.mood * 5, 19, 8 - o.mood);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14.5, 9.6 + o.mood * 1.2, 4, 4.4);
  }
  if (o.snow > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha *= o.snow;
    ctx.beginPath();
    ctx.ellipse(-2, -17, 15, 8, -0.1, 0, TAU);
    ctx.ellipse(6, -20, 8, 6, 0, 0, TAU);
    ctx.fill();
  }
}

/** Po upadku zając toczy się w rosnącej kuli śniegu, z której wystają uszy i narty. */
export function drawBall(ctx, i, r, spin) {
  const [fur, , inner] = FUR[i];
  ctx.save();
  ctx.translate(0, -r);
  ctx.rotate(spin);
  ctx.save();
  ctx.rotate(0.7); ctx.translate(0, r * 0.5); ski(ctx, PLAYER_COLORS[i], 0, 0, 0); ctx.restore();
  ctx.save();
  ctx.rotate(-0.9); ctx.translate(0, r * 0.35); ski(ctx, LIGHT[i], 0, 0, 0); ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  for (const a of [-0.25, 0.2]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, -r - 12, 7, 20, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = fur; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -r - 12, 3.4, 13, 0, 0, TAU); ctx.fillStyle = inner; ctx.fill();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.7, '#e9eafb');
  g.addColorStop(1, '#b7bce0');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(96,104,166,.55)';
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0.4, 2.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 3.2, 5); ctx.stroke();
  ctx.fillStyle = SHADE[i];
  ctx.beginPath(); ctx.arc(r * 0.62, r * 0.2, 7, 0, TAU); ctx.fill(); // rękawica wystająca z kuli
  ctx.restore();
}
