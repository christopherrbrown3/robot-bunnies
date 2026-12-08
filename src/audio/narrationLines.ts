import levels from '../content/levels.json';

/** Fixed lines spoken outside cutscene captions. Each one has a pre-generated clip (npm run narration). */
export const NARRATION = {
  keyHint: 'Psst, Lyla! Here is a key! The king is secretly EVIL. He controls robot bunnies with his phone!',
  paintDoor: 'Tap the paints in rainbow order: red, orange, yellow, green, blue, purple.',
  ridensee: 'Ridensee to the rescue!',
  bossStars: 'Tap the glowing stars to shoot arrows!',
  shrink: 'Tap Lyla to shrink!',
  newSticker: 'New sticker!'
} as const;

export const levelCompleteLine = (id: number): string => `Level ${id} complete!`;
/** The title read aloud when a sticker is tapped in the book. */
export const levelTitleLine = (title: string): string => title;

/** Cheerful bunny facts, one of which is spoken when the daily gift is opened. */
export const DAILY_FACTS: string[] = [
  'Bunnies do a happy hop called a binky!',
  'A bunny can see almost all the way around.',
  'Bunny teeth never stop growing!',
  'Bunnies wiggle their noses to say hello.',
  'Baby bunnies are called kits.',
  'A bunny can hop as high as a fence!',
  'Bunnies love to munch on crunchy carrots.',
  'Bunny ears can turn to hear every tiny sound.'
];

/** Every per-level line that needs a clip, plus the daily facts. */
export const LEVEL_LINES: string[] = [
  ...levels.flatMap(l => [levelCompleteLine(l.id), levelTitleLine(l.title)]),
  ...DAILY_FACTS
];
