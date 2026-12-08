import levels from '../content/levels.json';
import { SEEK_LINES } from '../game/seekData';

/** "Sun starts with S." spoken when a Workshop picture lands in the right place. */
const STARTS_WITH = {
  swSnail: 'Snail starts with S.', swSnake: 'Snake starts with S.', swTurtle: 'Turtle starts with T.',
  swTent: 'Tent starts with T.', swGuitar: 'Guitar starts with G.',
  swKite: 'Kite starts with K.', swZebra: 'Zebra starts with Z.', swPenguin: 'Penguin starts with P.',
  swGrapes: 'Grapes starts with G.', swDrum: 'Drum starts with D.', swUmbrella: 'Umbrella starts with U.'
} as const;

/** Fixed lines spoken outside cutscene captions. Each one has a pre-generated clip (npm run narration). */
export const NARRATION = {
  keyHint: 'Psst, Lyla! Here is a key! The king is secretly EVIL. He controls robot bunnies with his phone!',
  paintDoor: 'Tap the paints in rainbow order: red, orange, yellow, green, blue, purple.',
  ridensee: 'Ridensee to the rescue!',
  bossStars: 'Tap the glowing stars to shoot arrows!',
  shrink: 'Tap Lyla to shrink!',
  newSticker: 'New sticker!',
  runnerZoo: 'Run, Lyla! Tap up or down to change lanes and pick up flowers. The silly monkey is chasing you!',
  runnerCastle: 'Run, Lyla! Tap up or down to change lanes and pick up flowers. The silly tiger is chasing you!',
  seedsIntro: 'Plant each seed packet in the pot with its first letter!',
  seedsDone: 'Hooray! The whole greenhouse is blooming!',
  robotIntro: 'Build the robot! Match each part to its first letter.',
  robotDone: 'Hooray! The robot is awake! It is going to help Lyla!',
  tryAgain: 'Not quite. Try again!',
  ...STARTS_WITH,
  ...SEEK_LINES,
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
