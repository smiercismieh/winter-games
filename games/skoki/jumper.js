// Skoczek: szkielet z kilku kątów, więc każda poza płynnie przechodzi w następną. Kombinezon, kask i narty w kolorze gracza.
import { PLAYER_COLORS } from '/shared/constants.js';

const TAU = Math.PI * 2;
export const SHADE = ['#a81f3d', '#0b7470', '#a86400', '#5a3fb0'];
export const LIGHT = ['#ff9aa8', '#8ff0e2', '#ffd98a', '#c3b0ff'];
const INK = '#1f1a38';
const SKIN = ['#f0c3a0', '#e7b48e', '#f4cfae', '#d9a27c'];

// Kąty od pionu, dodatnie do przodu. shin: łydka, thigh: udo, back: tułów, near i far: ręce (0 w dół, dodatnie do przodu),
// elbow: zgięcie łokci, head: głowa względem tułowia, split: wykrok telemarku, vee: rozchylenie nart w locie, tip: kąt nart
const POSES = {
  sit: { shin: 0.18, thigh: -1.42, back: 0.16, near: -0.35, far: -0.25, elbow: -0.1, head: -0.05, split: 0, vee: 0, tip: 0 },
  ready: { shin: 0.62, thigh: -1.2, back: 0.62, near: -0.5, far: -0.4, elbow: 0.1, head: -0.35, split: 0, vee: 0, tip: 0 },
  tuck: { shin: 0.82, thigh: -1.2, back: 1.4, near: -1.72, far: -1.62, elbow: -0.08, head: -0.95, split: 0, vee: 0, tip: 0 },
  spring: { shin: 0.62, thigh: 0.42, back: 0.86, near: -1.2, far: -1.05, elbow: -0.1, head: -0.5, split: 0, vee: 0.3, tip: 0 },
  telemark: { shin: 0.12, thigh: -0.28, back: 0.02, near: 1.62, far: -1.62, elbow: 0.12, head: 0, split: 1, vee: 0, tip: 0 },
  both: { shin: 0.55, thigh: -0.72, back: 0.42, near: 1.15, far: 0.85, elbow: 0.25, head: -0.25, split: 0, vee: 0, tip: 0 },
  stand: { shin: 0.1, thigh: -0.08, back: 0.04, near: 0.16, far: -0.14, elbow: 0.25, head: 0, split: 0, vee: 0, tip: 0 },
  brake: { shin: 0.42, thigh: -0.5, back: 0.2, near: 0.7, far: 0.5, elbow: 0.35, head: -0.1, split: 0, vee: 0, tip: 0 },
  cheer: { shin: 0.08, thigh: -0.08, back: -0.1, near: 2.7, far: -2.72, elbow: 0.1, head: -0.12, split: 0, vee: 0, tip: 0 },
  sad: { shin: 0.2, thigh: -0.24, back: 0.34, near: 0.1, far: 0.14, elbow: 0.1, head: 0.42, split: 0, vee: 0, tip: 0 },
  roll: { shin: 0.5, thigh: -1.3, back: 1.0, near: 1.4, far: 2.3, elbow: 0.7, head: 0.3, split: 0.2, vee: 0, tip: 0 },
};
POSES.fly = { ...POSES.spring };

export class Jumper {
  constructor(i) {
    this.i = i;
    this.pose = { ...POSES.sit };
  }

  /** Dochodzi do pozy. W locie (fly) lean to położenie na nartach z symulacji, a shake drżenie tuż przed saltem. */
  aim(name, dt, { rate = 11, lean = 0, shake = 0, time = 0 } = {}) {
    const k = 1 - Math.exp(-dt * rate);
    const goal = POSES[name];
    if (name === 'fly') {
      const body = 0.06 + ((lean + 1) / 2) ** 1.05 * 1.36; // 0 stoi, 1,4 leży płasko
      const flap = shake * Math.sin(time * 31) * 0.12;
      Object.assign(goal, {
        shin: body * 0.9 - 0.02 + flap * 0.3, thigh: body + 0.02, back: body * 1.02 + 0.1 + flap, near: -body - 0.14 + flap * 3, far: -body + 0.1 - flap * 3,
        elbow: -0.06, head: -0.32 - body * 0.32, split: 0, vee: 1, tip: 0,
      });
    }
    for (const key of Object.keys(goal)) this.pose[key] += (goal[key] - this.pose[key]) * k;
  }

  set(name) { Object.assign(this.pose, POSES[name]); }
}

const at = (p, len, a) => [p[0] + Math.sin(a) * len, p[1] - Math.cos(a) * len];

function limb(ctx, points, w, color, light) {
  const path = () => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path(); ctx.lineWidth = w + 3.6; ctx.strokeStyle = INK; ctx.stroke();
  path(); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
  if (light) {
    ctx.save();
    ctx.translate(-w * 0.16, -w * 0.2);
    path(); ctx.lineWidth = w * 0.3; ctx.strokeStyle = light; ctx.globalAlpha *= 0.65; ctx.stroke();
    ctx.restore();
  }
}

/** Narta skokowa: długa i szeroka, z zadartym dziobem. */
export function ski(ctx, color, light, angle, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-66, -1.8);
  ctx.lineTo(62, -2.4);
  ctx.quadraticCurveTo(76, -3, 84, -9.5);
  ctx.quadraticCurveTo(81, 0.5, 64, 1.8);
  ctx.lineTo(-66, 1.8);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = light;
  ctx.fillRect(22, -1.9, 34, 2.1);
  ctx.fillRect(-52, -1.5, 16, 2);
  ctx.restore();
}

/**
 * Rysuje skoczka w punkcie (0, 0), gdzie narty dotykają śniegu, twarzą w prawo.
 * skis: false po upadku, gdy narty jadą już osobno, snow: śnieg na kombinezonie.
 */
export function drawJumper(ctx, body, { skis = true, snow = 0 } = {}) {
  const { i, pose } = body;
  const [suit, shade, light] = [PLAYER_COLORS[i], SHADE[i], LIGHT[i]];
  ctx.save();
  const leg = (side) => {
    const s = pose.split * side;
    const foot = [s * 21 + (side < 0 ? -2 : 2) * pose.vee, -5 - (s < 0 ? 0 : 0)];
    const knee = at(foot, 21, pose.shin + (s > 0 ? 0.1 * s : -0.95 * s * -1 * -1));
    return { foot, knee };
  };
  const base = at([0, -5], 21, pose.shin);
  const hip = at(base, 22, pose.thigh);
  hip[1] += pose.split * 9;
  const front = leg(1);
  const rear = leg(-1);
  if (pose.split > 0.05) rear.knee = [rear.foot[0] + 15 * pose.split + (rear.knee[0] - rear.foot[0]) * (1 - pose.split), rear.foot[1] - 14 - 6 * (1 - pose.split)]; // tylne kolano prawie na śniegu
  const neck = at(hip, 29, pose.back);
  const head = at(neck, 11, pose.back + pose.head * 0.6);
  const shoulder = at(neck, 4, pose.back + Math.PI);

  const arm = (a, side) => {
    const elbow = at(shoulder, 14, Math.PI - a);
    const hand = at(elbow, 14, Math.PI - a - pose.elbow * side);
    return { elbow, hand };
  };
  const far = arm(pose.far, 1);
  const near = arm(pose.near, 1);

  if (skis) ski(ctx, shade, light, -pose.vee * 0.09 + pose.tip, 4 + pose.split * -20, -3 - pose.vee * 3);
  limb(ctx, [rear.foot, rear.knee, hip], 8.5, shade);
  boot(ctx, rear.foot, pose.split ? 0.25 * pose.split : pose.shin * 0.3 * pose.vee);
  limb(ctx, [shoulder, far.elbow, far.hand], 6.5, shade);
  glove(ctx, far.hand, shade);

  // Kombinezon: tułów węższy w pasie
  limb(ctx, [hip, at(neck, 5, pose.back + Math.PI)], 14.5, suit, light);
  ctx.save();
  ctx.translate((hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2);
  ctx.rotate(pose.back);
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath(); ctx.roundRect(-7, -8, 14, 13, 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '900 11px Grandstander, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(i + 1), 0, -0.6);
  ctx.restore();

  if (skis) ski(ctx, suit, '#ffffff', pose.vee * 0.05 + pose.tip, 4 + pose.split * 20, -1.5);
  limb(ctx, [front.foot, front.knee, hip], 9.5, suit, light);
  boot(ctx, front.foot, pose.shin * 0.3 * pose.vee);

  ctx.save();
  ctx.translate(...head);
  ctx.rotate(pose.back * 0.62 + pose.head * 0.75);
  helmet(ctx, i, suit, shade, light);
  ctx.restore();

  limb(ctx, [shoulder, near.elbow, near.hand], 7, suit, light);
  glove(ctx, near.hand, light);
  if (snow > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.9 * snow})`;
    for (const [x, y, r] of [[hip[0] - 4, hip[1] - 5, 6], [neck[0] - 5, neck[1] + 3, 5], [head[0] - 3, head[1] - 9, 6], [front.knee[0], front.knee[1] - 3, 4]]) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0.2, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

function boot(ctx, [x, y], tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(-6, -9, 10, 12, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-6, -2.5, 17, 6, 2.5); ctx.fill();
  ctx.restore();
}

function glove(ctx, [x, y], color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); ctx.stroke();
}

function helmet(ctx, i, suit, shade, light) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  // Twarz pod goglami
  ctx.fillStyle = SKIN[i];
  ctx.beginPath(); ctx.ellipse(3.6, 3.4, 6.2, 6.4, 0, 0, TAU); ctx.lineWidth = 2; ctx.stroke(); ctx.fill();
  ctx.beginPath();
  ctx.arc(-0.5, -1, 10.4, 0.62 + Math.PI * 0.35, Math.PI * 2 - 0.12);
  ctx.lineTo(4.5, -1.5);
  ctx.lineTo(2.2, 5.5);
  ctx.closePath();
  ctx.lineWidth = 2.6;
  ctx.stroke();
  const g = ctx.createLinearGradient(-4, -11, 3, 8);
  g.addColorStop(0, light); g.addColorStop(0.45, suit); g.addColorStop(1, shade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-0.5, -1, 10.4, -2.0, -1.62); ctx.lineTo(-1, -5); ctx.closePath(); ctx.fill();
  // Gogle
  ctx.beginPath(); ctx.roundRect(1.6, -5.2, 9.2, 6.6, 2.8);
  ctx.lineWidth = 2; ctx.stroke();
  const v = ctx.createLinearGradient(2, -5, 10, 2);
  v.addColorStop(0, '#ffe7a0'); v.addColorStop(0.5, '#ff9d3a'); v.addColorStop(1, '#7a3b8c');
  ctx.fillStyle = v; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(3.4, -4, 2.6, 1.5);
}
