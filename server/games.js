import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/** Gra to każdy katalog w games/, który ma game.json. Nic więcej nie trzeba rejestrować. */
export function discoverGames(root) {
  const dir = join(root, 'games');
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'game.json')))
    .map((d) => ({ id: d.name, ...JSON.parse(readFileSync(join(dir, d.name, 'game.json'), 'utf8')) }))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}
