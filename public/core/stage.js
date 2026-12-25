import { Cinema, Look } from './cinema.js';

/** Kolejne poziomy jakości: rozdzielczość i to, czy działa etap filmowy. */
const QUALITY = [{ res: 1, film: true }, { res: 0.72, film: true }, { res: 0.9, film: false }, { res: 0.6, film: false }];
/** Safari kopiuje płótno na kartę graficzną wolno, więc scena ma tam ograniczoną liczbę pikseli. */
const SLOW_COPY = /^((?!chrome|android).)*safari/i.test(globalThis.navigator?.userAgent ?? '');
const COPY_LIMIT = 2.2e6;
const SLOW_MS = 19.5; // poniżej ok. 51 klatek na sekundę
const WINDOW = 75;

/**
 * Płótno na cały ekran. Świat gry ma stały rozmiar i zawsze mieści się w kadrze razem z marginesem
 * po bokach (`WORLD.margin`), a to, co wystaje poza niego, gra wypełnia tłem.
 * Gdy świat ma pole `crop: { top, bottom }`, boki obrazu są ścianami planszy: szerokość wypełnia okno kosztem
 * góry i dołu, a w bardzo szerokim oknie reszta znika za kurtyną. W menu (`region().open`) kurtyny nie ma.
 * Gdy urządzenie nie nadąża, zmniejsza się rozdzielczość płótna, nie płynność.
 */
export class Stage {
  /** screen: płótno WebGL z gotowym obrazem, ui: napisy nad nim. Bez nich gra rysuje wprost na canvas. */
  constructor(canvas, screen = null, ui = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.screen = screen;
    this.ui = ui;
    this.uiCtx = ui?.getContext('2d');
    this.cinema = screen && Cinema.create(screen);
    this.plain = new Look();
    this.view = null;
    this.world = { w: 1200, h: 675 };
    this.region = () => ({ top: 0, bottom: innerHeight });
    this.dirty = true;
    this.level = 0;
    this.fps = 60;
    this.samples = [];
    this.trial = null;
    addEventListener('resize', () => { this.dirty = true; });
  }

  show(view, world, region) {
    this.view = view;
    this.world = world;
    this.region = region ?? (() => ({ top: 0, bottom: innerHeight }));
    this.dirty = true;
  }

  layout() {
    this.dirty = false;
    const { res, film } = QUALITY[this.level];
    this.film = film && !!this.cinema;
    const vw = innerWidth;
    const vh = innerHeight;
    const sharp = Math.min(2, devicePixelRatio || 1);
    let dpr = sharp * res;
    if (this.film && SLOW_COPY) dpr = Math.min(dpr, res * Math.sqrt(COPY_LIMIT / (vw * vh)));
    const w = Math.round(vw * dpr);
    const h = Math.round(vh * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.cinema) {
      this.canvas.style.visibility = this.film ? 'hidden' : '';
      this.screen.hidden = this.ui.hidden = !this.film;
      if (this.film) {
        this.cinema.resize(w, h);
        this.uiScale = Math.max(1, sharp / dpr); // napisy zostają ostre nawet przy mniejszej scenie
        const [uw, uh] = [Math.round(w * this.uiScale), Math.round(h * this.uiScale)];
        if (this.ui.width !== uw || this.ui.height !== uh) { this.ui.width = uw; this.ui.height = uh; }
      }
    }
    const { top, bottom, left = 0, right = vw, open = false } = this.region();
    const rh = Math.max(120, bottom - top);
    const crop = (!open && this.world.crop) || { top: 0, bottom: 0 };
    const spare = crop.top + crop.bottom;
    const scale = Math.min((right - left) / (this.world.w + 2 * (this.world.margin ?? 0)), rh / (this.world.h - spare));
    const width = this.world.w * scale;
    const ox = Math.max(left, Math.min(right - width, (vw - width) / 2)); // pośrodku okna, chyba że z boku coś stoi
    const slack = rh - this.world.h * scale;
    const oy = top + slack * (spare && slack < 0 ? crop.top / spare : 0.75); // nadmiar wysokości oddajemy niebu
    this.cam = {
      film: this.film, px: scale * dpr, x: ox * dpr, y: oy * dpr, w, h,
      left: -ox / scale, right: (vw - ox) / scale, top: -oy / scale, bottom: (vh - oy) / scale,
      walled: spare > 0, // boki planszy to boki obrazu, więc gra nie musi ich rysować
    };
    // Napisy z wynikiem trzymają się boiska, nie krawędzi okna
    const root = document.documentElement.style;
    root.setProperty('--court-left', `${Math.max(0, ox)}px`);
    root.setProperty('--court-right', `${Math.max(0, vw - ox - width)}px`);
    document.body.classList.toggle('walled', spare > 0);
    this.view?.resize(this.cam);
  }

  /** Wołane co klatkę z czasem od poprzedniej. Dobiera rozdzielczość do możliwości urządzenia. */
  measure(ms) {
    if (ms > 250) { this.samples.length = 0; return; } // karta była w tle
    this.samples.push(ms);
    if (this.samples.length < WINDOW) return;
    const median = this.samples.sort((a, b) => a - b)[WINDOW >> 1];
    this.samples = [];
    this.fps = Math.round(1000 / median);
    if (this.trial) {
      if (median <= this.trial.before * 0.88) this.trial = null;
      else if (this.level < QUALITY.length - 1) this.setLevel(this.level + 1);
      else {
        // Żaden poziom nic nie dał (np. ekran 30 Hz albo tryb oszczędzania): wracamy do ładnego obrazu.
        this.setLevel(this.trial.from);
        this.locked = true;
        this.trial = null;
      }
    } else if (!this.locked && median > SLOW_MS && this.level < QUALITY.length - 1) {
      this.trial = { from: this.level, before: median };
      this.setLevel(this.level + 1);
    }
  }

  setLevel(level) {
    this.level = level;
    this.dirty = true;
  }

  draw(state, frame) {
    if (this.dirty) this.layout();
    const { ctx, cam, uiCtx } = this;
    const look = this.view.look ?? this.plain;
    look.begin(frame.dt);
    if (!this.film) {
      const [sx, sy] = look.sway;
      ctx.setTransform(cam.px, 0, 0, cam.px, cam.x + sx * cam.px, cam.y + sy * cam.px);
      this.view.draw(ctx, state, { ...frame, cam, ui: ctx, still: (paint) => paint(ctx) });
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cam.w, cam.h);
    ctx.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    // Napisy idą na osobną warstwę, więc światła sceny ich nie przyciemniają
    uiCtx.setTransform(1, 0, 0, 1, 0, 0);
    uiCtx.clearRect(0, 0, this.ui.width, this.ui.height);
    const { x, y, zoom, sx, sy } = this.cinema.lens(look, cam, cam.w, cam.h);
    const u = this.uiScale;
    const k = cam.px * zoom * u;
    uiCtx.setTransform(k, 0, 0, k, (x + (cam.x - x - sx * cam.px) * zoom) * u, (y + (cam.y - y - sy * cam.px) * zoom) * u);
    // Duże napisy stoją w miejscu, gdy kamera najeżdża na zwycięzcę
    const still = (paint) => {
      uiCtx.save();
      uiCtx.setTransform(cam.px * u, 0, 0, cam.px * u, cam.x * u, cam.y * u);
      paint(uiCtx);
      uiCtx.restore();
    };
    this.view.draw(ctx, state, { ...frame, cam, ui: uiCtx, still });
    if (!this.cinema.render(this.canvas, look, cam)) this.setLevel(QUALITY.findIndex((q) => !q.film)); // karta graficzna odpadła
  }
}
