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

  /** A painted-feeling meadow: sky gradient, sun, drifting clouds, rolling hills and grass, filling tall screens too. */
  private drawMeadow(calm: boolean): void {
    const top = -BAND, bottom = 540 + BAND, h = bottom - top;
    const g = this.add.graphics().setDepth(-1000);
    g.fillGradientStyle(0x86cdee, 0x86cdee, 0xe6f7f4, 0xe6f7f4, 1).fillRect(0, top, 960, h);
    // Sun with soft rings.
    for (const [r, a] of [[130, 0.14], [92, 0.2], [62, 0.35]] as const) g.fillStyle(0xfff0a0, a).fillCircle(800, top + 100, r);
    g.fillStyle(0xffe27a, 1).fillCircle(800, top + 100, 40);
    // Hills, far to near, each with a lighter ridge.
    const hills: Array<[number, number, number, number, number, number]> = [
      [220, 205, 620, 200, 0x9fd9a6, 0xb6e4b8], [720, 220, 700, 190, 0x8cd097, 0xa3dcaa],
      [480, 285, 1100, 170, 0x79c482, 0x92d39a], [60, 335, 520, 150, 0x6fba7a, 0x86cb8e]
    ];
    for (const [x, y, w, hh, dark, light] of hills) {
      const yy = y + BAND * 0.2;
      g.fillStyle(dark, 1).fillEllipse(x, yy + hh / 2, w, hh);
      g.fillStyle(light, 0.7).fillEllipse(x - w * 0.08, yy + hh / 2 - 6, w * 0.82, hh - 14);
    }
    // Front lawn.
    const lawn = 385 + BAND * 0.35;
    g.fillGradientStyle(0xa9d98f, 0xa9d98f, 0x8cc678, 0x8cc678, 1).fillRect(0, lawn, 960, bottom - lawn);
    // Grass blades and little meadow flowers, placed by a fixed pattern so it never shimmers.
    for (let i = 0; i < 90; i++) {
      const x = (i * 97) % 970, y = lawn + 6 + ((i * 53) % Math.max(1, bottom - lawn - 8));
      g.fillStyle(i % 3 ? 0x7cc06c : 0x95d27e, 1).fillTriangle(x - 4, y, x + 4, y, x + (i % 2 ? 9 : -9), y - 9 - (i % 4) * 2);
    }
    for (let i = 0; i < 26; i++) {
      const x = (i * 211 + 40) % 960, y = lawn + 14 + ((i * 71) % Math.max(1, bottom - lawn - 24));
      g.fillStyle([0xffffff, 0xffe27a, 0xf7a3c7][i % 3], 1).fillCircle(x, y, 3.5);
    }
    // Clouds drift slowly (still when motion is reduced).
    const cloud = (x: number, y: number, s: number): void => {
      const c = this.add.graphics({ x, y }).setDepth(-999).setScale(s).setAlpha(0.95);
      c.fillStyle(0xffffff, 1).fillEllipse(0, 0, 120, 38).fillEllipse(-30, -14, 60, 40).fillEllipse(18, -20, 70, 48).fillEllipse(48, -4, 52, 32);
      if (!calm) this.tweens.add({ targets: c, x: x + 40, duration: 14000 + x * 10, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    };
    cloud(380, top + 70, 0.9); cloud(560, top + 150, 1.1); cloud(130, top + 180, 1);
  }

  create(): void {
    setupCamera(this);
    const nav = new FocusNav(this);
    const calm = prefersReducedMotion();
    const week = getActiveWeek();
    const words = week?.words ?? [];
    const status = words.map(w => wordStatus(week?.progress[w]));
    const blooms = status.filter(s => s === 'secure').length;

    this.drawMeadow(calm);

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
    // Two rows get big flowers; a third row needs them a little smaller to fit above the caption.
    const big = rows <= 2;
    const sc = big ? 1.6 : 1.2;
    const pitch = (big ? 160 : 108) + BAND * 0.2;
    const boxH = 64 * sc + 34;
    const base0 = (big ? 235 : 190) + BAND * 0.15;
    words.forEach((word, i) => {
      const inRow = Math.min(cols, words.length - Math.floor(i / cols) * cols);
      const x = 450 + ((i % cols) - (inRow - 1) / 2) * CELL_W;
      const y = base0 + Math.floor(i / cols) * pitch - boxH / 2 + 14;
      const g = this.add.graphics();
      drawPlant(g, status[i], PETALS[i % PETALS.length]);
      g.setScale(sc).y = boxH / 2 - 14;
      if (!calm && status[i] !== 'untested') {
        this.tweens.add({ targets: g, angle: { from: -2.5, to: 2.5 }, duration: 1700 + (i % 5) * 230, yoyo: true, repeat: -1, delay: (i * 137) % 900, ease: 'Sine.easeInOut' });
      }
      const label = this.add.text(0, boxH / 2 - 6, word, serifStyle(18, INK_CSS, { fontStyle: 'bold' })).setOrigin(0.5, 0);
      if (label.width > CELL_W - 12) label.setScale((CELL_W - 12) / label.width);
      const plant = this.add.container(x, y, [g, label]).setSize(CELL_W - 16, boxH);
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
      focus.push({ target: plant, w: CELL_W - 20, h: boxH, label: () => `${word}, ${STATUS_NOTE[status[i]]}`, activate: pick });
    });

    // Lyla sits in the corner, watching the garden grow.
    const lyla = this.add.image(900, 438 + BAND * 0.5, 'lyla-stand').setOrigin(0.5, 0.93).setScale(0.95).setDepth(2);
    if (!calm) this.tweens.add({ targets: lyla, scaleY: 0.97, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const back = makeStoryButton(this, 840, cy, 160, 50, 'Back', () => this.scene.start('Title'), { fill: PLUM_SOFT, fontSize: 21 });
    focus.forEach((item, k) => nav.add(item, k === 0));
    nav.add(back, !focus.length);
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Title'));
  }
}
