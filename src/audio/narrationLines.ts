import levels from '../content/levels.json';
import { SEEK_LINES } from '../game/seekData';
import { narrationKey } from './narrationKey';

/** "Sun starts with S." spoken when a Workshop picture lands in the right place. */
const STARTS_WITH = {
  swSnail: 'Snail starts with S.', swSnake: 'Snake starts with S.', swTurtle: 'Turtle starts with T.',
  swTent: 'The tent starts with T.', swGuitar: 'Guitar starts with G.',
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
  letterA: 'A.', letterB: 'B.', letterC: 'The letter C is for cat.', letterD: 'D.', letterE: 'Letter E.',
  letterF: 'The letter F is for fish.', letterG: 'Letter G.', letterH: 'Letter H, like hat.', letterI: 'Letter I.', letterJ: 'J.',
  num1: 'One.', num2: 'Two.', num3: 'Three.', num4: 'Four.', num5: 'Five.',
  num6: 'Six.', num7: 'Seven.', num8: 'Number eight.', num9: 'Nine.', num10: 'Ten.'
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

// Give ambiguous words the same kind of context a teacher would read aloud.
const prompts: Readonly<Record<string, string>> = {
  a: 'A, like a rabbit.',
  am: 'Am I next? I am ready.',
  any: 'Any color will do. Any.',
  are: 'Are you ready? Are.',
  as: 'As tall as you. As.',
  ate: 'Spell ate. I ate my lunch.',
  ball: 'Ball. Roll the ball to me.',
  be: 'Be. Be kind to your friends.',
  bear: 'Bear. A bear lives in the woods.',
  bee: 'Bee. A bee makes honey.',
  been: 'Spell been. I have been there before.',
  beg: 'Beg. A dog can beg for a treat.',
  bell: 'Bell. Ring the bell.',
  bin: 'Bin. Put the paper in the bin.',
  blue: 'Blue. The sky is blue.',
  bow: 'Bow. Pull back the string on the bow.',
  bread: 'Bread. I like toast made from bread.',
  bun: 'Bun. Put the burger on a bun.',
  but: 'But. I wanted to go, but it was raining.',
  buy: 'Buy. I will buy a book.',
  by: 'By. Stand by the door.',
  cot: 'Cot. I slept on a cot.',
  do: 'Do. What should we do today?',
  eight: 'Eight. Seven plus one is eight.',
  eye: 'Eye, like the eye you see with.',
  fat: 'Fat. The fat cat sat on the mat.',
  feet: 'Feet. My shoes go on my feet.',
  flower: 'Flower. A flower grew in the garden.',
  for: 'For. I made this for you.',
  four: 'Four. A dog has four legs.',
  fur: 'Fur. A bunny has soft fur.',
  he: 'He likes apples. He.',
  here: 'Here. Come over here.',
  high: 'High. The kite is high in the sky.',
  him: 'Him. I gave him a hug.',
  horse: 'Horse. The horse runs across the field.',
  i: 'I like to play. I like to jump.',
  if: 'If it rains, we can play inside. If.',
  in: 'In. The toy is in the box.',
  is: 'Is the dog asleep? Is.',
  it: 'It is cold outside. It.',
  its: 'Its. The dog wagged its tail.',
  jam: 'Jam. I put strawberry jam on toast.',
  know: 'Know. I know the answer.',
  live: 'Live in a house. We live here.',
  made: 'Made. I made a paper hat.',
  mail: 'Mail. A letter came in the mail.',
  mat: 'Mat. Wipe your feet on the mat.',
  morning: 'Morning. I eat breakfast in the morning.',
  need: 'Need. We need a key to open the door.',
  new: 'New. I have a new coat.',
  night: 'Night. We can see the moon at night.',
  no: 'No. The opposite of yes is no.',
  nose: 'Nose. I smell with my nose.',
  not: 'Not. This coat is not wet.',
  one: 'One. I have one apple.',
  or: 'Or. Would you like milk or water?',
  our: 'Our. This is our classroom.',
  pet: 'Pet. My dog is my pet.',
  pick: 'Pick. Pick a card from the deck.',
  rain: 'Rain. The rain fell from the clouds.',
  read: 'Read. I read books every day.',
  red: 'Red. A stop sign is red.',
  right: 'Right. Turn right at the corner.',
  ring: 'Ring. She wears a ring on her finger.',
  road: 'Road. The car drives down the road.',
  rose: 'Rose. A rose grows in the garden.',
  sail: 'Sail. The boat will sail across the lake.',
  see: 'See. I can see the stars.',
  seed: 'Seed. Plant a seed in the soil.',
  she: 'She likes to draw. She.',
  shoe: 'Shoe. Put a shoe on your foot.',
  sink: 'Sink. Wash your hands in the sink.',
  sleigh: 'Sleigh. The reindeer pulled the sleigh.',
  so: 'So. It was raining, so I took an umbrella.',
  some: 'Some. I would like some milk.',
  sun: 'Sun. The sun is in the sky.',
  sunday: 'Sunday. Sunday comes after Saturday.',
  tail: 'Tail. The cat has a long tail.',
  the: 'The dog barked. The.',
  their: 'Their. This is their dog.',
  there: 'There. Put the book over there.',
  to: 'To. We are going to the park.',
  too: 'Too. This box is too heavy.',
  two: 'Two. One plus one is two.',
  tune: 'Tune. I hummed a tune.',
  us: 'Us? You can play with us.',
  use: 'Use a pencil to write. Use.',
  very: 'Very. The soup is very hot.',
  way: 'Way. Which way should we go?',
  we: 'We. We are friends.',
  were: 'Were. We were at the park yesterday.',
  wet: 'Wet. My boots got wet in the rain.',
  what: 'What? What is in the box?',
  when: 'When? When will lunch be ready?',
  where: 'Where? Where is my hat?',
  which: 'Which? Which book should we read?',
  who: 'Who? Who is at the door?',
  win: 'Win. Can we win the game?',
  wood: 'Wood. The table is made of wood.',
  would: 'Would. Would you like to play?',
  write: 'Write. Write your name on the paper.',
  you: 'You. You can do it.',
  your: 'Your. Is this your book?'
};

export function spellingNarration(word: string): { key: string; text: string; file: string } {
  const lookup = `${word}.`;
  const key = narrationKey(lookup);
  const text = Object.prototype.hasOwnProperty.call(prompts, word) ? prompts[word] : lookup;
  // Word clips use CacheFirst. A new URL lets returning players hear a changed prompt.
  const version = text === lookup ? '' : `-${narrationKey(text)}`;
  return { key, text, file: `w-${key}${version}.m4a` };
}
