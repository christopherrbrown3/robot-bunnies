/**
 * Shared level plumbing for levels that are not side-scrolling platformers.
 *
 * A "format" level (runner, seek, stones, workshop) plays its own mini-game and
 * then runs the same single spelling prompt, saves the same campaign progress
 * and shows the same Level Complete panel as a platformer level, so mastery,
 * stickers and resume behave identically.
 */
import Phaser from 'phaser';
import levelsJson from '../content/levels.json';
import type { LevelFormat, LevelOutline } from '../content/types';
import { burst, makeButton, makePanel, pinToScreen, textStyle } from './ui';
import { COVER_HEIGHT, EXTRA_HEIGHT } from './hidpi';
import {
  CAMPAIGN_LEVEL_COUNT, getOrStartCampaign, markCampaignLevelComplete, prioritizeCurrentWeek, resolveCampaignPrompt,
  saveLevelProgress, type LevelProgress, type SavedCampaign
} from '../spelling/campaign';
import { punctuationInLists } from '../spelling/store';
import { presentSpelling } from '../ui/SpellingPanel';
import { loadPrefs, prefersReducedMotion } from '../audio/prefs';
import { speak, stopSpeech } from '../audio/speech';
import { NARRATION, levelCompleteLine } from '../audio/narrationLines';
import { earnStickers } from './stickers';

const levels = levelsJson as LevelOutline[];

/** Scene key for each format; GameScene hands a level over to its format scene. */
export const FORMAT_SCENES: Record<LevelFormat, string> = {
  runner: 'FormatRunner',
  seek: 'FormatSeek',
  stones: 'FormatStones',
  workshop: 'FormatWorkshop'
};

/** The "Level N complete!" panel with flower count, sticker reveal and Next / Map buttons. */
export function showLevelCompletePanel(
  scene: Phaser.Scene,
  o: { level: LevelOutline; levelIndex: number; flowers: number; totalFlowers: number; stillHere: () => boolean }
): void {
  const { level } = o;
  const last = o.levelIndex + 1 >= CAMPAIGN_LEVEL_COUNT;
  const root = scene.add.container(0, EXTRA_HEIGHT / 2).setScrollFactor(0).setDepth(900);
  const dim = scene.add.rectangle(480, 270, 960, COVER_HEIGHT, 0x1e1238, 0.5).setInteractive();
  const panel = makePanel(scene, 480, 270, 580, 380);
  const title = scene.add.text(480, 135, `Level ${level.id} complete!`, textStyle(38, '#6e3b9d')).setOrigin(0.5);
  const lyla = scene.add.image(275, 290, 'lyla-cheer').setScale(1.1);
  const icon = scene.add.image(400, 250, 'flower-icon').setScale(1.4);
  const count = scene.add.text(435, 250, `× ${o.flowers}`, textStyle(40, '#c0307a')).setOrigin(0, 0.5);
  const total = scene.add.text(450, 312, `${o.totalFlowers} flowers in Lyla's fanny pack`, textStyle(18, '#6a5080', false)).setOrigin(0.5);
  root.add([dim, panel, title, lyla, icon, count, total]);
  revealSticker(scene, root, level.id);
  if (loadPrefs().narration) void speak(levelCompleteLine(level.id), 1).then(() => o.stillHere() && speak(NARRATION.newSticker, 1));
  burst(scene, 480, 135, 12, 'sparkle-gold', 950);
  scene.tweens.add({ targets: lyla, y: 270, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });

  const nextLabel = last ? 'See the ending ▶' : `Level ${level.id + 1} ▶`;
  const next = makeButton(scene, 600, 400, 260, 66, nextLabel, () => goNextLevel(scene, o.levelIndex), { color: 0x7445c5, fontSize: 26 });
  const map = makeButton(scene, 360, 400, 180, 66, '🗺 Map', () => scene.scene.start('Map'), { color: 0x8f53b5, fontSize: 24 });
  root.add([next, map]);
  pinToScreen(root);
}

/** Pop this level's sticker onto the complete panel; skipped quietly if its art cannot load. */
function revealSticker(scene: Phaser.Scene, root: Phaser.GameObjects.Container, id: number): void {
  const key = `sticker-${id}`;
  const show = (): void => {
    if (!root.active) return;
    const img = scene.add.image(655, 238, key).setAngle(-8);
    const target = 128 / Math.max(img.width, img.height);
    const label = scene.add.text(655, 322, 'New sticker!', textStyle(20, '#c0307a')).setOrigin(0.5);
    root.add([img, label]);
    if (prefersReducedMotion()) { img.setScale(target); return; }
    img.setScale(0);
    label.setAlpha(0);
    scene.tweens.add({ targets: img, scale: target, angle: 6, duration: 520, delay: 500, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: label, alpha: 1, duration: 300, delay: 800 });
    scene.time.delayedCall(500, () => burst(scene, 655, 238, 10, 'sparkle-gold', 950));
  };
  if (scene.textures.exists(key)) { show(); return; }
  scene.load.once(`filecomplete-image-${key}`, show);
  scene.load.image(key, `${import.meta.env.BASE_URL}art/stickers/sticker-${id}.png`);
  scene.load.start();
}

/** Cutscene (if the next level has one) then the next level, or the ending after the last. */
export function goNextLevel(scene: Phaser.Scene, levelIndex: number): void {
  if (levelIndex + 1 >= CAMPAIGN_LEVEL_COUNT) {
    scene.scene.start('Cutscene', { id: 'ending', next: 'Finale' });
    return;
  }
  const cut = levels[levelIndex + 1].play.cutscene;
  if (cut) scene.scene.start('Cutscene', { id: cut, next: 'Game' });
  else scene.scene.start('Game');
}

/**
 * Base class for format scenes. Subclasses build their mini-game in `buildFormat()`
 * and call `finishWithSpelling()` when the player has finished it; everything else
 * (campaign, spelling prompt, saving, Level Complete) is handled here.
 *
 * Contract for subclasses:
 * - no timers, lives or fail states; wrong choices only wobble and let the player retry;
 * - respect `prefersReducedMotion()`; lay out in 960×540 logical px with `setupCamera(this)`;
 * - implement `debugSolve()` so the automated playthrough can finish the mini-game.
 */
export abstract class FormatScene extends Phaser.Scene {
  level!: LevelOutline;
  levelIndex = 0;
  campaign!: SavedCampaign;
  progress!: LevelProgress;
  flowerCount = 0;
  /** 'playing' while the mini-game runs, then 'spelling', then 'done'. Read by the e2e script. */
  state: 'playing' | 'spelling' | 'done' = 'playing';

  init(): void {
    this.state = 'playing';
    this.flowerCount = 0;
  }

  create(): void {
    try {
      this.campaign = getOrStartCampaign();
    } catch {
      this.scene.start('Title');
      return;
    }
    if (this.campaign.nextLevelIndex >= CAMPAIGN_LEVEL_COUNT) { this.scene.start('Finale'); return; }
    this.levelIndex = this.campaign.nextLevelIndex;
    this.level = levels[this.levelIndex];
    this.progress = this.campaign.level ?? {
      levelIndex: this.levelIndex, promptResolved: false, checkpointX: null, flowers: 0, collected: [], flags: []
    };
    this.flowerCount = this.progress.flowers;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { stopSpeech(); this.time.paused = false; });
    if (this.progress.promptResolved) {
      // Reloaded after the word was spelled: go straight to the end of the level.
      this.finishLevel();
      return;
    }
    this.buildFormat();
  }

  /** Build the mini-game. Call `this.finishWithSpelling()` when it is done. */
  protected abstract buildFormat(): void;

  /** Complete the mini-game for the automated playthrough (must end in finishWithSpelling). */
  abstract debugSolve(): void;

  /** Tell the campaign flowers were picked up in the mini-game. */
  protected addFlowers(n: number): void {
    this.flowerCount += n;
    try {
      this.campaign = saveLevelProgress(this.campaign, this.levelIndex, { flowers: this.flowerCount });
      this.progress = this.campaign.level ?? this.progress;
    } catch (error) {
      this.listChanged(error);
    }
  }

  /** Run the level's one spelling prompt, then the Level Complete panel. */
  protected async finishWithSpelling(): Promise<void> {
    if (this.state !== 'playing') return;
    this.state = 'spelling';
    stopSpeech();
    try {
      this.campaign = prioritizeCurrentWeek(this.campaign, this.levelIndex);
    } catch (error) {
      this.listChanged(error);
      return;
    }
    const step = this.campaign.steps[this.levelIndex];
    const trig = this.level.play.trigger;
    const result = await presentSpelling({
      word: step.word,
      weekId: step.weekId,
      title: trig.title,
      story: trig.story,
      badge: step.source === 'previous'
        ? `✨ Bonus review word from an earlier week · Level ${this.level.id}`
        : `🌸 This week's word · Level ${this.level.id} of ${CAMPAIGN_LEVEL_COUNT}`,
      successLine: trig.success,
      punctuation: punctuationInLists(),
      leaveLabel: '⏸ Save & leave',
      onResolved: outcome => {
        // Save immediately, before any celebration: never re-present on reload.
        try {
          this.campaign = resolveCampaignPrompt(this.campaign, this.levelIndex, outcome);
          this.flowerCount += 3;
          this.campaign = saveLevelProgress(this.campaign, this.levelIndex, { flowers: this.flowerCount });
          this.progress = this.campaign.level ?? this.progress;
          this.progress.promptResolved = true;
        } catch (error) {
          console.error(error);
        }
      }
    });
    if (result === 'left') { this.scene.start('Map'); return; }
    this.finishLevel();
  }

  private finishLevel(): void {
    this.state = 'done';
    try {
      this.campaign = markCampaignLevelComplete(this.campaign, this.levelIndex, this.flowerCount);
    } catch (error) {
      this.listChanged(error);
      return;
    }
    earnStickers(this.campaign.nextLevelIndex);
    this.time.delayedCall(400, () => showLevelCompletePanel(this, {
      level: this.level,
      levelIndex: this.levelIndex,
      flowers: this.flowerCount,
      totalFlowers: this.campaign.totalFlowers,
      stillHere: () => this.state === 'done'
    }));
  }

  /** Back to the map, e.g. from a pause button. */
  protected leave(): void {
    this.scene.start('Map');
  }

  private listChanged(error: unknown): void {
    console.error(error);
    this.scene.start('Map');
  }
}
