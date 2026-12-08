import levels from '../content/levels.json';

/** Fixed lines spoken outside cutscene captions. Each one has a pre-generated clip (npm run narration). */
export const NARRATION = {
  keyHint: 'Psst, Lyla! Here is a key! The king is secretly EVIL. He controls robot bunnies with his phone!',
  paintDoor: 'Tap the paints in rainbow order: red, orange, yellow, green, blue, purple.',
  ridensee: 'Ridensee to the rescue!',
  bossStars: 'Tap the glowing stars to shoot arrows!',
  shrink: 'Tap Lyla to shrink!',
  newSticker: 'New sticker!',
  stonesLetters: 'Hop across the clouds in A B C order! Tap the next letter.',
  stonesNumbers: 'Count up to cross the river! Tap the next number.',
  stonesWhich: 'Which one comes next?',
  stonesDone: 'You made it across!',
  letterA: 'A.', letterB: 'B.', letterC: 'C.', letterD: 'D.', letterE: 'E.',
  letterF: 'F.', letterG: 'G.', letterH: 'H.', letterI: 'I.', letterJ: 'J.',
  num1: 'One.', num2: 'Two.', num3: 'Three.', num4: 'Four.', num5: 'Five.',
  num6: 'Six.', num7: 'Seven.', num8: 'Eight.', num9: 'Nine.', num10: 'Ten.'
} as const;

/** Spoken names for the stones format: letters a–j and numbers 1–10. */
export const STONE_LETTER_LINES: readonly string[] = [NARRATION.letterA, NARRATION.letterB, NARRATION.letterC, NARRATION.letterD, NARRATION.letterE, NARRATION.letterF, NARRATION.letterG, NARRATION.letterH, NARRATION.letterI, NARRATION.letterJ];
export const STONE_NUMBER_LINES: readonly string[] = [NARRATION.num1, NARRATION.num2, NARRATION.num3, NARRATION.num4, NARRATION.num5, NARRATION.num6, NARRATION.num7, NARRATION.num8, NARRATION.num9, NARRATION.num10];

export const levelCompleteLine = (id: number): string => `Level ${id} complete!`;
/** The title read aloud when a sticker is tapped in the book. */
export const levelTitleLine = (title: string): string => title;

/** Every per-level line that needs a clip. */
export const LEVEL_LINES: string[] = levels.flatMap(l => [levelCompleteLine(l.id), levelTitleLine(l.title)]);
