/**
 * Wyłącza gesty systemowe telefonu, które przeszkadzają w grze: powiększanie podwójnym stuknięciem
 * i szczypaniem, zaznaczanie oraz lupę po przytrzymaniu, menu obrazka, odbijanie strony.
 * Druga połowa zabezpieczeń jest na górze app.css (touch-action, user-select, touch-callout).
 */
const CONTROLS = 'button, input, a, label, #overlay';

export function blockGestures() {
  const inGame = () => document.body.dataset.screen === 'game';
  // Gdy Safari pokazuje pasek adresu, ekran musi dać się przewinąć jednym palcem, żeby go zwinąć.
  const mayScroll = (e) => document.documentElement.classList.contains('bar-visible') && e.touches.length === 1 && !e.target.closest('#touch');

  const guard = (e) => {
    if (!inGame() || !e.cancelable || e.target.closest?.(CONTROLS) || mayScroll(e)) return;
    e.preventDefault(); // zdarzenia pointer, na których stoją przyciski gry, działają dalej
  };
  for (const type of ['touchstart', 'touchmove', 'touchend']) document.addEventListener(type, guard, { passive: false });

  // Szczypanie w Safari
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });

  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(type, (e) => {
      const el = e.target instanceof Element ? e.target : e.target.parentElement;
      const wanted = el?.closest('input') || (!inGame() && matchMedia('(pointer: fine)').matches);
      if (!wanted) e.preventDefault();
    });
  }
}
