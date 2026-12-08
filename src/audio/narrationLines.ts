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
  ...SEEK_LINES
} as const;

export const levelCompleteLine = (id: number): string => `Level ${id} complete!`;
/** The title read aloud when a sticker is tapped in the book. */
export const levelTitleLine = (title: string): string => title;

/** Every per-level line that needs a clip. */
export const LEVEL_LINES: string[] = levels.flatMap(l => [levelCompleteLine(l.id), levelTitleLine(l.title)]);
