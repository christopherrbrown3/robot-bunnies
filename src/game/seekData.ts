/** Seek-and-find content for levels 6, 14 and 16. Pure data (no Phaser) so narration generation can read the spoken lines. */

export interface SeekItem {
  id: string;
  /** Emoji drawn as the tappable sprite (or the sign/gear letter for kind 'sign' / 'gear'). */
  emoji: string;
  /** Name spoken when found, e.g. "Moon". */
  name?: string;
  x: number;
  y: number;
  /** True for things the child is meant to find. */
  target: boolean;
  /** Gears and signs show this letter instead of an emoji. */
  letter?: string;
  scale?: number;
}

export interface SeekRound {
  prompt: string;
  /** Spoken after each correct find (indexed by number found so far - 1); falls back to the item's own line. */
  foundLine?: (item: SeekItem, found: number) => string;
  items: SeekItem[];
  /** Targets must be tapped in array order (alphabet gears). */
  ordered?: boolean;
  /** An emoji shown in the clue bubble, e.g. the pear. */
  clueEmoji?: string;
  flowers: number;
  kind: 'items' | 'signs' | 'gears';
}

export interface SeekLevel {
  levelId: number;
  art: string;
  /** Background colours used until (or without) the painted art. */
  fallback: [number, number];
  rounds: SeekRound[];
  /** Where found gears slot in (clock tower sockets). */
  sockets?: Array<[number, number]>;
}

export const startsWith = (item: SeekItem): string => `${item.name} starts with ${(item.letter ?? item.name ?? '?')[0].toUpperCase()}!`;

const it = (id: string, emoji: string, name: string, x: number, y: number, target: boolean, scale = 1): SeekItem =>
  ({ id, emoji, name, x, y, target, scale });

export const SEEK_LEVELS: SeekLevel[] = [
  {
    levelId: 6,
    art: 'seek-meadow',
    fallback: [0x1d2a5e, 0x3d5a8a],
    rounds: [
      {
        kind: 'items', flowers: 1,
        prompt: 'Find three things that start with M. Mmm!',
        foundLine: startsWith,
        items: [
          it('moon', '🌙', 'Moon', 740, 85, true), it('mushroom', '🍄', 'Mushroom', 180, 305, true),
          it('mouse', '🐭', 'Mouse', 640, 420, true), it('owl', '🦉', 'Owl', 110, 150, false),
          it('butterfly', '🦋', 'Butterfly', 450, 240, false), it('frog', '🐸', 'Frog', 860, 295, false),
          it('flower', '🌷', 'Flower', 380, 470, false)
        ]
      },
      {
        kind: 'items', flowers: 1,
        prompt: 'Now find three things that start with S. Sss!',
        foundLine: startsWith,
        items: [
          it('star', '⭐', 'Star', 560, 150, true), it('snail', '🐌', 'Snail', 470, 440, true),
          it('sunflower', '🌻', 'Sunflower', 850, 440, true), it('owl2', '🦉', 'Owl', 110, 150, false),
          it('rabbit', '🐰', 'Bunny', 330, 360, false), it('bee', '🐝', 'Bee', 260, 230, false),
          it('moon2', '🌙', 'Moon', 740, 85, false)
        ]
      }
    ]
  },
  {
    levelId: 14,
    art: 'seek-orchard',
    fallback: [0x9bd7f5, 0xa8d878],
    rounds: [
      {
        kind: 'signs', flowers: 1, clueEmoji: '🍐',
        prompt: 'Pear starts with P. Tap the sign with the letter P!',
        foundLine: () => 'That is the P path!',
        items: [
          { id: 'sign-t', emoji: '', letter: 'T', x: 296, y: 268, target: false, scale: 1 },
          { id: 'sign-p', emoji: '', letter: 'P', x: 672, y: 268, target: true, scale: 1 }
        ]
      },
      {
        kind: 'items', flowers: 2,
        prompt: 'Now find three fruits that start with P!',
        foundLine: startsWith,
        items: [
          it('pear', '🍐', 'Pear', 840, 100, true), it('peach', '🍑', 'Peach', 600, 150, true),
          it('pineapple', '🍍', 'Pineapple', 480, 440, true), it('apple', '🍎', 'Apple', 130, 105, false),
          it('cherries', '🍒', 'Cherries', 860, 330, false), it('lemon', '🍋', 'Lemon', 190, 340, false),
          it('orange', '🍊', 'Orange', 480, 320, false)
        ]
      }
    ]
  },
  {
    levelId: 16,
    art: 'seek-clock',
    fallback: [0x3a2a1a, 0x8a6a3a],
    sockets: [[880, 125], [782, 210], [900, 252], [815, 305]],
    rounds: [
      {
        kind: 'gears', flowers: 2, ordered: true,
        prompt: 'Find the four gear letters in ABC order to start the clock!',
        foundLine: (item, n) => (n >= 4 ? 'The clock is ticking!' : `Gear ${item.letter}! Now find the next letter.`),
        items: [
          { id: 'g-b', emoji: '', letter: 'B', x: 290, y: 295, target: true },
          { id: 'g-f', emoji: '', letter: 'F', x: 560, y: 450, target: true },
          { id: 'g-m', emoji: '', letter: 'M', x: 740, y: 400, target: true },
          { id: 'g-t', emoji: '', letter: 'T', x: 600, y: 330, target: true }
        ]
      }
    ]
  }
];

export const SEEK_COMMON = {
  retry: 'Try another!',
  roundDone: 'You found them all!',
  hint: 'Tap to hear again.'
} as const;

/** Every fixed spoken line, keyed for narrationLines.ts. */
export const SEEK_LINES: Record<string, string> = (() => {
  const out: Record<string, string> = { seekRetry: SEEK_COMMON.retry, seekRoundDone: SEEK_COMMON.roundDone };
  for (const lvl of SEEK_LEVELS) {
    lvl.rounds.forEach((r, ri) => {
      out[`seek${lvl.levelId}p${ri}`] = r.prompt;
      r.items.filter(i => i.target).forEach((item, k) => {
        if (r.foundLine) out[`seek${lvl.levelId}r${ri}i${k}`] = r.foundLine(item, k + 1);
      });
    });
  }
  return out;
})();

export const seekLine = (levelId: number, round: number, item: number): string => SEEK_LINES[`seek${levelId}r${round}i${item}`];
export const seekPrompt = (levelId: number, round: number): string => SEEK_LINES[`seek${levelId}p${round}`];
