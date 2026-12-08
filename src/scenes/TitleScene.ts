import Phaser from 'phaser';
import { setupCamera } from '../game/hidpi';
import { textStyle } from '../game/ui';
import { PARENT_EVENT, hasActiveList, levels, refreshOnDataChange, startAdventure } from '../game/flow';
import { addDailyGift } from '../game/dailyGift';
import { consumeJustUpdated, versionLabel } from '../updates';
import { CAMPAIGN_LEVEL_COUNT, peekCampaign } from '../spelling/campaign';
import { loadPrefs, prefersReducedMotion, savePrefs } from '../audio/prefs';
import {
  BAND, CREAM_CSS, FocusNav, PLUM_SOFT, RASPBERRY, TEAL, addStoryUpdateButton, drawOrnament,
  fallbackCoverTexture, makeStoryButton, makeStoryNote, placeCover, scrimTexture, serifStyle
} from '../game/storybookUi';

/** The painted cover (dark open left half for the title, Lyla and the pink castle on the right). JPEG so older iPads decode it. */
const COVER_KEY = 'storybook-cover';
const COVER_URL = `${import.meta.env.BASE_URL}art/storybook-cover.jpg`;
let coverFailed = false;

/** Left column of the cover, where the title and buttons sit. */
const COL = 252;

export class TitleScene extends Phaser.Scene {
  private note?: Phaser.GameObjects.Container;

  constructor() {
    super('Title');
  }

  preload(): void {
    // Try once per session; if it's missing or can't be decoded, the painted fallback is used.
    if (coverFailed || this.textures.exists(COVER_KEY)) return;
    this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      if (file.key === COVER_KEY) coverFailed = true;
    });
    this.load.image(COVER_KEY, COVER_URL);
  }

  create(): void {
    setupCamera(this);
    refreshOnDataChange(this);
    this.note = undefined;
    const calm = prefersReducedMotion();
    const nav = new FocusNav(this);

    // Cover art, filling the screen on 16:9 and 4:3 alike.
    const hasCover = this.textures.exists(COVER_KEY) && this.textures.get(COVER_KEY).key !== '__MISSING';
    placeCover(this.add.image(0, 0, hasCover ? COVER_KEY : fallbackCoverTexture(this)));
    if (!hasCover) {
      // The painted fallback leaves Lyla out so she can stand in front of her castle.
      const shadow = this.add.image(812, 506, 'shadow').setScale(1.3, 1.1).setAlpha(0.55);
      const lyla = this.add.image(812, 508, 'lyla-cheer').setOrigin(0.5, 1).setScale(1.3);
      if (!calm) {
        this.tweens.add({ targets: lyla, y: 498, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: shadow, scaleX: 1.15, alpha: 0.4, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
    this.add.image(0, -BAND, scrimTexture(this)).setOrigin(0, 0);
    if (!calm) {
      // A few slow gold motes rising through the title side.
      this.add.particles(0, 0, 'sparkle-gold', {
        x: { min: 30, max: 520 }, y: { min: 380 + BAND, max: 520 + BAND }, lifespan: 7000, frequency: 900,
        speedY: { min: -26, max: -14 }, speedX: { min: -4, max: 4 }, scale: { start: 0.35, end: 0.1 }, alpha: { start: 0.7, end: 0 }
      });
    }

    // Title block, a little higher on taller screens.
    const ty = -BAND * 0.45;
    const title = this.add.text(COL, 136 + ty, 'Robot Bunnies', serifStyle(66, CREAM_CSS, {
      shadow: { offsetX: 0, offsetY: 4, color: 'rgba(194,42,94,0.85)', blur: 0, fill: true }
    })).setOrigin(0.5);
    if (title.width > 440) title.setScale(440 / title.width);
    this.add.text(COL, 194 + ty, "Lyla's Spelling Quest", serifStyle(28, '#ffcf6b', { fontStyle: 'bold italic' })).setOrigin(0.5);
    drawOrnament(this, COL, 226 + ty, 120);
    this.add.text(COL, 250 + ty, 'Story and characters by Zoey', serifStyle(17, CREAM_CSS, { fontStyle: 'italic' })).setOrigin(0.5).setAlpha(0.92);

    // Actions.
    const ready = hasActiveList();
    let playLabel = '▶  Begin the Story';
    if (ready) {
      const saved = peekCampaign();
      if (saved && saved.nextLevelIndex > 0 && saved.nextLevelIndex < CAMPAIGN_LEVEL_COUNT) {
        playLabel = `▶  Continue · Level ${saved.nextLevelIndex + 1}`;
      } else if (saved?.level) {
        playLabel = '▶  Continue · Level 1';
      }
    }
    const by = BAND * 0.25;
    if (!calm) {
      const glow = this.add.ellipse(COL, 318 + by, 400, 92, 0xffc65a, 0.18);
      this.tweens.add({ targets: glow, alpha: 0.05, scaleX: 1.04, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const playBtn = makeStoryButton(this, COL, 314 + by, 376, 74, playLabel, () => {
      if (!ready) { this.needWords(); return; }
      startAdventure(this);
    }, { fill: RASPBERRY, fontSize: 28 });
    nav.add(playBtn, true);
    // Four small buttons in one row, so the layout is the same at 16:9 and 4:3.
    const row = 404 + by, bw = 94, step = 100;
    nav.add(makeStoryButton(this, COL - step * 1.5, row, bw, 60, '🗺 Map', () => {
      if (!ready) { this.needWords(); return; }
      this.scene.start('Map');
    }, { fill: TEAL, fontSize: 17, ariaLabel: 'Story Map' }));
    nav.add(makeStoryButton(this, COL - step * 0.5, row, bw, 60, 'Stickers', () => {
      if (!ready) { this.needWords(); return; }
      this.scene.start('StickerBook');
    }, { fill: RASPBERRY, fontSize: 17, ariaLabel: 'Sticker Book' }));
    nav.add(makeStoryButton(this, COL + step * 0.5, row, bw, 60, 'Garden', () => {
      if (!ready) { this.needWords(); return; }
      this.scene.start('Garden');
    }, { fill: 0x3f8f4a, fontSize: 17, ariaLabel: 'Word Garden' }));
    // Grown-ups always opens, with or without a word list.
    nav.add(makeStoryButton(this, COL + step * 1.5, row, bw, 60, 'Grown-ups', () => window.dispatchEvent(new Event(PARENT_EVENT)), { fill: PLUM_SOFT, fontSize: 16 }));

    const status = ready
      ? `${levels.length} levels · this week's spelling words · no timers`
      : "A grown-up adds this week's spelling words in Grown-ups first.";
    this.add.text(COL, 466 + by, status, textStyle(17, CREAM_CSS, true, { align: 'center', wordWrap: { width: 420 } })).setOrigin(0.5).setAlpha(0.95);

    // Corner controls, pinned to the real screen corners on taller screens.
    const soundBtn = makeStoryButton(this, 908, 44 - BAND, 64, 56, loadPrefs().sound ? '🔊' : '🔇', () => {
      const next = savePrefs({ sound: !loadPrefs().sound });
      soundBtn.setLabel(next.sound ? '🔊' : '🔇');
    }, { fill: PLUM_SOFT, fontSize: 24, ariaLabel: 'Sound on or off' });
    nav.add(soundBtn);
    addStoryUpdateButton(this, nav, 728, 44 - BAND, 250);
    addDailyGift(this, nav, 805, 120 - BAND);
    this.add.text(16, 12 - BAND, versionLabel(), textStyle(12, CREAM_CSS, true)).setAlpha(0.6);

    if (consumeJustUpdated()) this.showNote('Robot Bunnies is up to date! ✨', 2600);
  }

  private showNote(message: string, ms: number, then?: () => void): void {
    this.note?.destroy();
    const note = makeStoryNote(this, COL, 150 - BAND * 0.2, message, 430).setDepth(50);
    this.note = note;
    this.time.delayedCall(ms, () => {
      note.destroy();
      if (this.note === note) this.note = undefined;
      then?.();
    });
  }

  private needWords(): void {
    this.showNote("Ask a grown-up to add this week's spelling words!", 1600, () => window.dispatchEvent(new Event(PARENT_EVENT)));
  }
}
