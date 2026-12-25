// Siatkogluty: czysta symulacja. Bez DOM, bez zegara, bez Math.random.
import { BTN } from '../../shared/constants.js';

// crop: boki ekranu to ściany boiska. W szerokim oknie wolno za to przyciąć tyle nieba i lodu.
export const WORLD = { w: 1360, h: 800, margin: 0, crop: { top: 110, bottom: 40 } };
export const GROUND = 716;
export const NET = { x: WORLD.w / 2, top: GROUND - 290, r: 9 };
export const HOME = [WORLD.w / 4, (WORLD.w * 3) / 4];
export const BALL_R = 44;
export const BLOB = { headR: 35, bodyR: 46, headY: 91, bodyY: 46, h: 126 };
export const WIN_SCORE = 11;
export const MAX_TOUCHES = 3;

const JUMP = BTN.up | BTN.a;
const SUB = 4; // podkroki fizyki na tick
const DT = 1 / 60 / SUB;
export const BALL_G = 2000;
export const HIT_V = 1300;
export const RUN_V = 505;
export const JUMP_V = 1500;
export const G_HOLD = 3300;
export const G_FREE = 6200;
// W wyskoku ruch gluta przechodzi na piłkę. Lot w jej stronę to ścięcie: mocniej i bardziej w dół.
// Cofanie się to kiwka: tak lekko, że piłka spada tuż za siatką.
const SMASH = 0.5;
const DROP = 0.6;
const TILT = 0.4; // radiany
const TOUCH_GAP = 12; // ticki, w których kolejne zetknięcie to wciąż to samo odbicie
const DEAD_TICKS = 85;
const GHOST_TICKS = 24; // piłka po pojawieniu się chwilę nie koliduje
export const SERVE_Y = GROUND - 334;

const LIMITS = [
  [BLOB.bodyR, NET.x - NET.r - BLOB.bodyR],
  [NET.x + NET.r + BLOB.bodyR, WORLD.w - BLOB.bodyR],
];

export function create(seed = 1) {
  const server = seed & 1;
  return {
    t: 0,
    phase: 'serve', // serve | rally | dead
    timer: GHOST_TICKS,
    server,
    score: [0, 0],
    winner: null,
    touches: [0, 0],
    lastTouch: [-99, -99],
    blobs: [
      // push: dokąd glut napiera (-1…1), liczone także wtedy, gdy stoi przy siatce i dalej nie poleci
      { x: HOME[0], y: GROUND, vx: 0, vy: 0, push: 0 },
      { x: HOME[1], y: GROUND, vx: 0, vy: 0, push: 0 },
    ],
    ball: { x: HOME[server], y: SERVE_Y, vx: 0, vy: 0 },
  };
}

/** Obiekty, które rdzeń interpoluje i wygładza przy rysowaniu. */
export const tracked = (s) => [s.blobs[0], s.blobs[1], s.ball];

export function step(s, inputs) {
  const events = [];
  s.t++;

  if (s.phase === 'dead' && --s.timer <= 0 && s.winner === null) {
    s.phase = 'serve';
    s.timer = GHOST_TICKS;
    s.touches = [0, 0];
    s.ball = { x: HOME[s.server], y: SERVE_Y, vx: 0, vy: 0 };
    events.push({ type: 'serve', k: s.server });
  } else if (s.phase === 'serve' && s.timer > 0) {
    s.timer--;
  }

  for (let i = 0; i < 2; i++) {
    const b = s.blobs[i];
    if (inputs[i] & JUMP && b.y >= GROUND) {
      b.vy = -JUMP_V;
      events.push({ type: 'jump', k: i, x: b.x });
    }
  }

  for (let n = 0; n < SUB; n++) {
    for (let i = 0; i < 2; i++) moveBlob(s.blobs[i], inputs[i], i, events);
    if (s.phase !== 'serve') moveBall(s.ball, events);
    if (s.phase !== 'serve' || s.timer <= 0) {
      for (let i = 0; i < 2; i++) hitBall(s, i, events);
    }
    checkGround(s, events);
  }
  return events;
}

export function moveBlob(b, input, side, events) {
  const dir = (input & BTN.right ? 1 : 0) - (input & BTN.left ? 1 : 0);
  // Krótki rozbieg i hamowanie: ruch jest miękki, ale nadal precyzyjny.
  const ease = Math.min(1, DT * 28);
  b.vx += (dir * RUN_V - b.vx) * ease;
  if (!dir && Math.abs(b.vx) < 1) b.vx = 0;
  b.push += (dir - b.push) * ease;
  if (!dir && Math.abs(b.push) < 0.01) b.push = 0;
  b.x += b.vx * DT;
  const [lo, hi] = LIMITS[side];
  if (b.x < lo) { b.x = lo; b.vx = 0; }
  if (b.x > hi) { b.x = hi; b.vx = 0; }

  if (b.y < GROUND || b.vy < 0) {
    const g = input & JUMP && b.vy < 0 ? G_HOLD : G_FREE;
    b.vy += g * DT;
    b.y += b.vy * DT;
    if (b.y >= GROUND) {
      events?.push({ type: 'land', k: side, x: b.x, v: b.vy });
      b.y = GROUND;
      b.vy = 0;
    }
  }
}

/** Lot piłki: grawitacja, ściany, siatka. Używa tego też bot do przewidywania. */
export function moveBall(ball, events, dt = DT) {
  ball.vy += BALL_G * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.x < BALL_R) {
    ball.x = BALL_R;
    ball.vx = Math.abs(ball.vx);
    events?.push({ type: 'wall', k: 0, x: 0, y: ball.y });
  } else if (ball.x > WORLD.w - BALL_R) {
    ball.x = WORLD.w - BALL_R;
    ball.vx = -Math.abs(ball.vx);
    events?.push({ type: 'wall', k: 1, x: WORLD.w, y: ball.y });
  }

  const dx = ball.x - NET.x;
  if (ball.y > NET.top) {
    if (Math.abs(dx) < BALL_R + NET.r) {
      const side = dx < 0 ? -1 : 1;
      ball.x = NET.x + side * (BALL_R + NET.r);
      if (ball.vx * side < 0) {
        ball.vx = -ball.vx * 0.8;
        events?.push({ type: 'net', x: NET.x, y: ball.y });
      }
    }
  } else {
    const dy = ball.y - NET.top;
    const d = Math.hypot(dx, dy);
    if (d < BALL_R + NET.r) {
      // Idealnie pionowe trafienie w czubek wytrącamy z równowagi, żeby piłka na nim nie została.
      const nx = Math.abs(dx) < 2 ? (dx < 0 ? -0.15 : 0.15) : dx / d;
      const ny = -Math.sqrt(1 - nx * nx);
      ball.x = NET.x + nx * (BALL_R + NET.r);
      ball.y = NET.top + ny * (BALL_R + NET.r);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 1.75 * vn * nx;
        ball.vy -= 1.75 * vn * ny;
        events?.push({ type: 'net', x: NET.x, y: NET.top });
      }
    }
  }
}

function hitBall(s, side, events) {
  const { ball } = s;
  const b = s.blobs[side];
  const at = contact(ball, b);
  if (!at) return;
  const { nx, ny } = at;
  ball.x = at.x;
  ball.y = at.y;
  // Kierunek zależy od miejsca trafienia. Na tym polega cała gra.
  // W wyskoku dochodzi do tego ruch gluta. Zagrywka jest zawsze taka sama.
  const force = s.phase === 'rally' && b.y < GROUND ? forceOf(b.push, nx) : 0;
  launch(ball, nx, ny, force);
  if (s.phase === 'dead') { ball.vx *= 0.5; ball.vy *= 0.5; }
  onTouch(s, side, events, nx, ny, force);
}

/** Zetknięcie piłki z głową albo brzuchem gluta: kierunek odbicia i miejsce piłki. null, gdy się nie stykają. */
export function contact(ball, b) {
  for (let part = 0; part < 2; part++) {
    const cy = b.y - (part ? BLOB.bodyY : BLOB.headY);
    const reach = (part ? BLOB.bodyR : BLOB.headR) + BALL_R;
    const dx = ball.x - b.x;
    const dy = ball.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= reach) continue;
    let nx = dx / d;
    let ny = dy / d;
    // Piłka wciśnięta w ścianę lub siatkę nie może się zaklinować: wyskakuje górą.
    const x = b.x + nx * reach;
    const free = clampBallX(x, cy + ny * reach, ball.x);
    if (free !== x) {
      nx = Math.max(-0.98, Math.min(0.98, (free - b.x) / reach));
      ny = -Math.sqrt(1 - nx * nx);
    }
    return { nx, ny, x: b.x + nx * reach, y: cy + ny * reach };
  }
  return null;
}

/** Siła ataku. Liczy się piłka z boku: ta nad głową odbija się zawsze tak samo. */
export const forceOf = (push, nx) => push * nx * Math.abs(nx);

/** Prędkość piłki po odbiciu. force: 1 to ścięcie z całym rozpędem, 0 zwykłe odbicie, -1 kiwka. */
export function launch(ball, nx, ny, force) {
  const v = HIT_V * (1 + force * (force > 0 ? SMASH : DROP));
  const tilt = Math.max(0, force) * TILT;
  const down = Math.sin(tilt) * (nx < 0 ? -1 : 1);
  const keep = Math.cos(tilt);
  ball.vx = (nx * keep - ny * down) * v;
  ball.vy = (ny * keep + nx * down) * v;
}

function clampBallX(x, y, from) {
  const c = Math.max(BALL_R, Math.min(WORLD.w - BALL_R, x));
  if (y <= NET.top) return c;
  const gap = BALL_R + NET.r;
  return from < NET.x ? Math.min(c, NET.x - gap) : Math.max(c, NET.x + gap);
}

function onTouch(s, side, events, nx, ny, force) {
  // Czas liczymy od początku odbicia, więc przytrzymywanie piłki zużywa kolejne odbicia.
  if (s.t - s.lastTouch[side] <= TOUCH_GAP) return;
  s.lastTouch[side] = s.t;
  const b = s.blobs[side];
  events.push({ type: 'hit', k: side, x: s.ball.x - nx * BALL_R, y: s.ball.y - ny * BALL_R, nx, ny, air: b.y < GROUND, f: Math.round(force * 100) / 100 });
  if (s.phase === 'dead') return;
  s.phase = 'rally';
  s.touches[1 - side] = 0;
  s.touches[side]++;
  if (s.touches[side] > MAX_TOUCHES) point(s, 1 - side, 'touches', events);
}

function checkGround(s, events) {
  const { ball } = s;
  if (ball.y + BALL_R < GROUND) return;
  const speed = ball.vy;
  ball.y = GROUND - BALL_R;
  if (s.phase === 'rally') {
    events.push({ type: 'ground', x: ball.x, y: GROUND, v: speed });
    point(s, ball.x < NET.x ? 1 : 0, 'ground', events);
  }
  ball.vy = speed > 120 ? -speed * 0.5 : 0;
  ball.vx *= speed > 120 ? 0.75 : 0.98;
}

function point(s, side, why, events) {
  s.phase = 'dead';
  s.timer = DEAD_TICKS;
  s.server = side;
  s.score[side]++;
  // sure: wynik ogłaszamy dopiero po potwierdzeniu przez serwer
  events.push({ type: 'point', k: side, why, sure: true });
  if (s.score[side] >= WIN_SCORE && s.score[side] - s.score[1 - side] >= 2) {
    s.winner = side;
    events.push({ type: 'win', k: side, sure: true });
  }
}
