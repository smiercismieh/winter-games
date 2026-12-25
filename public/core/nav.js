/**
 * Menu obsługiwane klawiaturą: strzałki (lub WASD) przenoszą zaznaczenie na najbliższy element
 * w danym kierunku, Enter i spacja klikają, Esc cofa. Elementy z tym samym data-row trzymają się razem:
 * w lewo i w prawo nie da się z nich wyskoczyć do innego rzędu.
 */
const DIRS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
};

export function setupNav({ scope, onMove }) {
  addEventListener('keydown', (e) => {
    const dir = DIRS[e.code];
    const root = scope();
    if (!dir || !root || e.metaKey || e.ctrlKey || e.altKey) return;
    const current = document.activeElement;
    const typing = current?.matches?.('input');
    if (typing && (dir[0] || e.code.startsWith('Key'))) return;
    const items = [...root.querySelectorAll('button:not(:disabled), input, a[href]')].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    e.preventDefault();
    if (!items.includes(current)) return items[0].focus();
    const { row } = current.dataset;
    const next = nearest(current, dir[0] && row ? items.filter((el) => el.dataset.row === row) : items, dir);
    if (next) { next.focus(); onMove?.(next); }
  });
}

function nearest(from, items, [dx, dy]) {
  const a = from.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const x = b.left + b.width / 2 - ax;
    const y = b.top + b.height / 2 - ay;
    const along = x * dx + y * dy;
    // W pionie liczy się wyraźnie inny wiersz, w poziomie wyraźnie inna kolumna.
    if (along < (dx ? a.width / 4 : a.height / 2)) continue;
    const score = along + Math.abs(x * dy + y * dx) * 2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  return best;
}
