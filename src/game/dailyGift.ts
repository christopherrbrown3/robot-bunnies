/** A gentle once-a-day bunny gift on the title screen. Remembers only the last day it was opened. */
import Phaser from 'phaser';
import { speak } from '../audio/speech';
import { DAILY_FACTS } from '../audio/narrationLines';
import { localDateKey } from '../spelling/mastery';
import { BAND, PLUM_SOFT, FocusNav, makeStoryButton, makeStoryNote } from './storybookUi';
import { flowerShower, sparkleRing } from './juice';

const KEY = 'robot-bunnies.daily-gift.v1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function lastOpened(): string | undefined {
  try {
    const v = window.localStorage.getItem(KEY);
    return v && DATE_RE.test(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

function markOpened(day: string): void {
  try { window.localStorage.setItem(KEY, day); } catch { /* private mode: the gift just shows again */ }
}

/** Adds today's wrapped gift (if unopened) at the given spot. Opening it shows and speaks a bunny fact. */
export function addDailyGift(scene: Phaser.Scene, nav: FocusNav, x: number, y: number): void {
  const today = localDateKey();
  if (lastOpened() === today) return;
  const gift = makeStoryButton(scene, x, y, 96, 56, '🎁', () => {
    markOpened(today);
    nav.remove(gift);
    gift.target.destroy();
    const fact = DAILY_FACTS[Math.floor(Math.random() * DAILY_FACTS.length)];
    const note = makeStoryNote(scene, 480, 150 - BAND * 0.2, `🎁 ${fact}`, 430).setDepth(50);
    scene.time.delayedCall(5000, () => note.destroy());
    flowerShower(scene, x, y + 10);
    sparkleRing(scene, x, y);
    void speak(fact);
  }, { fill: PLUM_SOFT, fontSize: 28, ariaLabel: 'Daily bunny gift' });
  nav.add(gift);
}
