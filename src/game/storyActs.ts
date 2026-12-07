/**
 * The adventure's five story acts, as chapters of Lyla's storybook map.
 *
 * PROPOSED grouping (not Zoey's; see docs/DECISIONS.md, "Act breakdown"):
 * each act ends near one of the existing story cutscenes, so the chapters
 * follow the beats the game already tells.
 */
import { levels } from './flow';

export interface StoryAct {
  /** Roman numeral shown on the chapter tab. */
  numeral: string;
  title: string;
  /** Accent colour (0xRRGGBB) for this chapter's tab, trail and medallions. */
  color: number;
  /** Text colour that reads on `color`. */
  ink: string;
  /** The accent, deepened where needed so small text reads on cream paper. */
  deep: string;
  /** First and last level index (inclusive). */
  first: number;
  last: number;
}

const ACT_STARTS: Array<Omit<StoryAct, 'first' | 'last'> & { start: number }> = [
  { numeral: 'I', title: 'The Pink Castle', color: 0xc22a5e, ink: '#fbf1dc', deep: '#c22a5e', start: 0 },
  { numeral: 'II', title: 'Sky & Gardens', color: 0x1d7f86, ink: '#fbf1dc', deep: '#1d7f86', start: 3 },
  { numeral: 'III', title: 'Zoo, River & Snow', color: 0xd99a1e, ink: '#3a1d47', deep: '#8a5a00', start: 7 },
  { numeral: 'IV', title: "The King's Secret", color: 0x6f4aa0, ink: '#fbf1dc', deep: '#6f4aa0', start: 12 },
  { numeral: 'V', title: 'The Brave Finale', color: 0xd4573f, ink: '#fbf1dc', deep: '#b8432d', start: 18 }
];

/** The acts, clamped to however many levels the content has. */
export function storyActs(count = levels.length): StoryAct[] {
  const starts = ACT_STARTS.filter(a => a.start < count);
  return starts.map(({ start, ...act }, k) => ({
    ...act,
    first: start,
    last: (k + 1 < starts.length ? starts[k + 1].start : count) - 1
  }));
}

export function actForLevel(index: number, acts = storyActs()): StoryAct {
  return acts.find(a => index >= a.first && index <= a.last) ?? acts[acts.length - 1];
}
