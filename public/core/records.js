// Własne rekordy na trasach i skoczniach, np. najdłuższe skoki. Każda przeglądarka pamięta swoje, więc każdy gracz widzi własne.
const key = (game) => `gorlicjada.${game}.records`;

function read(game) {
  try { return JSON.parse(localStorage.getItem(key(game))) ?? {}; } catch { return {}; }
}

/** Rekord na trasie o tym id albo null. */
export function recordOf(game, stage) {
  const best = read(game)[stage]?.d;
  return Number.isFinite(best) ? best : null;
}

/** Zapisuje wynik, jeśli jest lepszy od dotychczasowego. Zwraca true, gdy to nowy rekord. */
export function beatRecord(game, stage, value) {
  if (value <= (recordOf(game, stage) ?? 0)) return false;
  try { localStorage.setItem(key(game), JSON.stringify({ ...read(game), [stage]: { d: value } })); } catch { /* tryb prywatny: rekord przepada */ }
  return true;
}
