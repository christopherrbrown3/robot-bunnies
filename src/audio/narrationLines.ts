import levels from '../content/levels.json';
import { SEEK_LINES } from '../game/seekData';

/** Fixed lines spoken outside cutscene captions. Each one has a pre-generated clip (npm run narration). */
export const NARRATION = {
  keyHint: 'Psst, Lyla! Here is a key! The king is secretly EVIL. He controls robot bunnies with his phone!',
  paintDoor: 'Tap the paints in rainbow order: red, orange, yellow, green, blue, purple.',
  ridensee: 'Ridensee to the rescue!',
  bossStars: 'Tap the glowing stars to shoot arrows!',
  shrink: 'Tap Lyla to shrink!',
  newSticker: 'New sticker!',
  ...SEEK_LINES
} as const;

export const levelCompleteLine = (id: number): string => `Level ${id} complete!`;
/** The title read aloud when a sticker is tapped in the book. */
export const levelTitleLine = (title: string): string => title;

/** Every per-level line that needs a clip. */
export const LEVEL_LINES: string[] = levels.flatMap(l => [levelCompleteLine(l.id), levelTitleLine(l.title)]);
