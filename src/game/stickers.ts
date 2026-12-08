/**
 * Stickers are kept for good: finishing a level earns its sticker, and starting
 * a new adventure never takes one back. One marker per level id, like discovery stamps.
 */
import levels from '../content/levels.json';

const prefix = 'robot-bunnies.stickers.v1.';

/** IDs of levels whose sticker has been earned, in level order. */
export function readStickers(): number[] {
  try {
    return levels.map(l => l.id).filter(id => localStorage.getItem(prefix + id) === '1');
  } catch {
    return [];
  }
}

/** Earn the stickers for the first `finished` levels (the campaign's nextLevelIndex). */
export function earnStickers(finished: number): void {
  try {
    levels.slice(0, Math.max(0, finished)).forEach(l => localStorage.setItem(prefix + l.id, '1'));
  } catch { /* storage unavailable: the book just stays as it was */ }
}
