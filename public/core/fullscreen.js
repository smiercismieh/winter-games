/**
 * Pełny ekran zależnie od urządzenia. iPhone nie daje go stronom, więc zostają tam dwa sposoby:
 * uruchomienie z ikony na ekranie początkowym albo zwinięcie paska adresu przesunięciem palca.
 */
const root = document.documentElement;

export const isTouch = matchMedia('(pointer: coarse)').matches;
export const canFullscreen = !!document.fullscreenEnabled && typeof root.requestFullscreen === 'function';
export const isStandalone = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
/** Telefon, na którym pasek przeglądarki da się ukryć tylko obejściem. */
export const needsHomeScreen = isTouch && !canFullscreen && !isStandalone;

/**
 * Esc w pełnym ekranie należy do przeglądarki. Grze oddają go Firefox (`keyboardLock`) oraz Chrome i Edge
 * (`keyboard.lock`), ale te dwie tylko pod adresem localhost. Gdzie indziej Esc zamyka pełny ekran,
 * a app.js robi z tego pauzę i przy wznowieniu wraca na pełny ekran.
 */
let entering = null;
export function enterFullscreen() {
  if (!canFullscreen || document.fullscreenElement) return Promise.resolve();
  entering ??= (async () => {
    await root.requestFullscreen({ navigationUI: 'hide', keyboardLock: 'browser' });
    if (isTouch) await screen.orientation?.lock?.('landscape').catch(() => {});
    else await navigator.keyboard?.lock?.(['Escape']).catch(() => {});
  })().finally(() => { entering = null; });
  return entering;
}

/** Safari zwija pasek dopiero, gdy strona się przewija, więc na czas gry dajemy jej trochę zapasu. */
export class BarHider {
  constructor(hint) {
    this.hint = hint;
    this.active = false;
    this.probe = document.createElement('div');
    this.probe.style.cssText = 'position:fixed;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
    if (!needsHomeScreen) return;
    document.body.append(this.probe);
    addEventListener('resize', () => this.sync());
  }

  get barVisible() {
    return this.probe.offsetHeight - innerHeight > 8;
  }

  start() {
    if (!needsHomeScreen) return;
    this.active = true;
    this.sync();
  }

  stop() {
    this.active = false;
    this.sync();
    scrollTo(0, 0);
  }

  sync() {
    const landscape = innerWidth > innerHeight;
    const visible = this.active && landscape && this.barVisible;
    root.classList.toggle('swipe', this.active);
    root.classList.toggle('bar-visible', visible); // tylko wtedy ekran daje się przewinąć
    this.hint.hidden = !visible;
  }
}
