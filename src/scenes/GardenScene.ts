/** The word garden: each word on the active list is a flower, a bud or a seed, depending on how well it is known. */
import Phaser from 'phaser';
import { setupCamera } from '../game/hidpi';
import { prefersReducedMotion } from '../audio/prefs';
import { hearWord } from '../audio/wordAudio';
import { getActiveWeek } from '../spelling/store';
import { wordStatus, type WordStatus } from '../spelling/mastery';
import {
  BAND, CREAM, FocusNav, INK, INK_CSS, PLUM_SOFT, PLUM_SOFT_CSS, RASPBERRY_CSS,
  makeStoryButton, serifStyle, type Focusable
} from '../game/storybookUi';

const COLS = 7;
const CELL_W = 126;
const CELL_H = 118;
const PETALS = [0xe8588a, 0xf2a03d, 0xb779d6, 0xf26b5b, 0x5aa9e6];

/** One plant drawn at the origin; its base sits on y = 0 and it reaches up to about -70. */
function drawPlant(g: Phaser.GameObjects.Graphics, status: WordStatus, tint: number): void {
  if (status === 'untested') {
    g.fillStyle(0x7a5230, 1).fillEllipse(0, -4, 54, 18);
    g.lineStyle(2, INK, 1).strokeEllipse(0, -4, 54, 18);
    g.fillStyle(0xe9d49a, 1).fillEllipse(0, -10, 14, 9);
    g.lineStyle(1.5, INK, 1).strokeEllipse(0, -10, 14, 9);
    return;
  }
  const height = status === 'secure' ? 62 : 38;
  g.lineStyle(5, INK, 1).lineBetween(0, 0, 0, -height);
  g.lineStyle(3, 0x4f9a52, 1).lineBetween(0, 0, 0, -height);
  g.fillStyle(0x62b565, 1).fillEllipse(-12, -height * 0.4, 22, 11).fillEllipse(12, -height * 0.55, 22, 11);
  g.lineStyle(1.5, INK, 1).strokeEllipse(-12, -height * 0.4, 22, 11).strokeEllipse(12, -height * 0.55, 22, 11);
  if (status === 'practicing') {
    g.fillStyle(0x62b565, 1).fillEllipse(0, -height - 8, 18, 24);
    g.lineStyle(2, INK, 1).strokeEllipse(0, -height - 8, 18, 24);
    g.fillStyle(tint, 1).fillEllipse(0, -height - 14, 9, 11);
    return;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 15, py = -height - 4 + Math.sin(a) * 15;
    g.fillStyle(tint, 1).fillCircle(px, py, 11);
    g.lineStyle(2, INK, 1).strokeCircle(px, py, 11);
  }
  g.fillStyle(0xffd96b, 1).fillCircle(0, -height - 4, 9);
  g.lineStyle(2, INK, 1).strokeCircle(0, -height - 4, 9);
}

const STATUS_NOTE: Record<WordStatus, string> = {
  secure: 'in full bloom',
  practicing: 'growing',
  untested: 'a seed, waiting'
};

export class GardenScene extends Phaser.Scene {
  constructor() {
    super('Garden');
  }

  create(): void {
    setupCamera(this);
    const nav = new FocusNav(this);
    const calm = prefersReducedMotion();
    const week = getActiveWeek();
    const words = week?.words ?? [];
    const status = words.map(w => wordStatus(week?.progress[w]));
    const blooms = status.filter(s => s === 'secure').length;

    // Sky and lawn, filling tall screens too.
    this.add.rectangle(480, 270, 960, 540 + BAND * 2, 0xcdeaf2);
    this.add.rectangle(480, 450 + BAND / 2 + 130, 960, 260 + BAND, 0xa9d98f);

    const hy = -BAND * 0.6;
    this.add.text(44, 38 + hy, 'Word Garden', serifStyle(32, INK_CSS)).setOrigin(0, 0.5);
    this.add.text(46, 66 + hy, words.length ? `${blooms} of ${words.length} in bloom` : 'No words yet', serifStyle(15, PLUM_SOFT_CSS, { fontStyle: 'italic' })).setOrigin(0, 0.5);

    // Caption card: the word that was just tapped, shown big.
    const cy = 466 + BAND * 0.5;
    const card = this.add.graphics({ x: 24, y: cy - 30 });
    card.fillStyle(INK, 0.25).fillRoundedRect(3, 5, 640, 60, 12);
    card.fillStyle(CREAM, 1).fillRoundedRect(0, 0, 640, 60, 12);
    card.lineStyle(2, INK, 1).strokeRoundedRect(0, 0, 640, 60, 12);
    const caption = this.add.text(40, cy, words.length ? 'Tap a flower to hear its word.' : "A grown-up adds this week's words in Grown-ups.",
      serifStyle(20, INK_CSS, { fontStyle: 'italic' })).setOrigin(0, 0.5);
    const fitCaption = (): void => { caption.setScale(caption.width > 608 ? 608 / caption.width : 1); };
    fitCaption();

    const focus: Focusable[] = [];
    const cols = Math.min(COLS, Math.max(1, words.length));
    const rows = Math.ceil(words.length / cols);
    const top = 190 + BAND * 0.1 - (rows - 1) * 6;
    words.forEach((word, i) => {
      const inRow = Math.min(cols, words.length - Math.floor(i / cols) * cols);
      const x = 480 + ((i % cols) - (inRow - 1) / 2) * CELL_W;
      const y = top - 30 + Math.floor(i / cols) * CELL_H;
      const g = this.add.graphics();
      drawPlant(g, status[i], PETALS[i % PETALS.length]);
      g.y = 34;
      const label = this.add.text(0, 48, word, serifStyle(17, INK_CSS, { fontStyle: 'bold' })).setOrigin(0.5, 0);
      if (label.width > CELL_W - 12) label.setScale((CELL_W - 12) / label.width);
      const plant = this.add.container(x, y, [g, label]).setSize(CELL_W - 16, CELL_H - 10);
      plant.setInteractive({ useHandCursor: true });
      const pick = (): void => {
        caption.setText(`${word} · ${STATUS_NOTE[status[i]]}`).setColor(status[i] === 'secure' ? RASPBERRY_CSS : INK_CSS);
        caption.setFontSize(34);
        fitCaption();
        void hearWord(word).catch(() => undefined);
        if (calm) return;
        this.tweens.killTweensOf(plant);
        plant.setScale(1);
        this.tweens.add({ targets: plant, scale: 1.15, duration: 120, yoyo: true, ease: 'Sine.easeOut' });
      };
      plant.on('pointerup', pick);
      focus.push({ target: plant, w: CELL_W - 20, h: 100, label: () => `${word}, ${STATUS_NOTE[status[i]]}`, activate: pick });
    });

    const back = makeStoryButton(this, 840, cy, 160, 50, 'Back', () => this.scene.start('Title'), { fill: PLUM_SOFT, fontSize: 21 });
    focus.forEach((item, k) => nav.add(item, k === 0));
    nav.add(back, !focus.length);
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Title'));
  }
}
