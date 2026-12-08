/** The sticker book: one slot per level, filled in as Lyla finishes each page of the story. */
import Phaser from 'phaser';
import { setupCamera } from '../game/hidpi';
import { circle, makeTexture, star } from '../game/art';
import { levels } from '../game/flow';
import { CAMPAIGN_LEVEL_COUNT, getOrStartCampaign } from '../spelling/campaign';
import { loadPrefs, prefersReducedMotion } from '../audio/prefs';
import { speak } from '../audio/speech';
import { levelTitleLine } from '../audio/narrationLines';
import { earnStickers, readStickers } from '../game/stickers';
import {
  BAND, CREAM, CREAM_CSS, FocusNav, GOLD, INK, INK_CSS, PLUM_SOFT, PLUM_SOFT_CSS, RASPBERRY_CSS,
  makeStoryButton, paperTexture, serifStyle, type Focusable
} from '../game/storybookUi';

const COLS = 8;
const CELL_W = 108;
const CELL_H = 112;
const SLOT_R = 40;
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const stickerKey = (id: number): string => `sticker-${id}`;

interface Slot { image: Phaser.GameObjects.Image; num: Phaser.GameObjects.Text }

/** A cream round sticker with a gold star, shown until (or instead of) the painted art. */
function placeholderTexture(scene: Phaser.Scene): string {
  const key = 'sb-sticker-placeholder';
  const s = SLOT_R * 2 + 12, c = s / 2;
  makeTexture(scene, key, s, s, ctx => {
    circle(ctx, c, c + 3, SLOT_R); ctx.fillStyle = 'rgba(58,29,71,0.35)'; ctx.fill();
    circle(ctx, c, c, SLOT_R); ctx.fillStyle = CREAM_CSS; ctx.fill();
    ctx.strokeStyle = INK_CSS; ctx.lineWidth = 2.5; ctx.stroke();
    circle(ctx, c, c, SLOT_R - 6); ctx.strokeStyle = 'rgba(194,42,94,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = hex(GOLD); star(ctx, c, c - 12, 13, 6); ctx.fill();
    ctx.strokeStyle = INK_CSS; ctx.lineWidth = 1.6; ctx.stroke();
  });
  return key;
}

/** The faded dashed outline of a sticker not yet earned. */
function emptyTexture(scene: Phaser.Scene): string {
  const key = 'sb-sticker-empty';
  const s = SLOT_R * 2 + 12, c = s / 2;
  makeTexture(scene, key, s, s, ctx => {
    circle(ctx, c, c, SLOT_R); ctx.fillStyle = 'rgba(58,29,71,0.06)'; ctx.fill();
    ctx.strokeStyle = INK_CSS; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]); ctx.globalAlpha = 0.4;
    circle(ctx, c, c, SLOT_R); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  });
  return key;
}

export class StickerBookScene extends Phaser.Scene {
  constructor() {
    super('StickerBook');
  }

  create(): void {
    setupCamera(this);
    const nav = new FocusNav(this);
    const calm = prefersReducedMotion();
    try {
      earnStickers(getOrStartCampaign().nextLevelIndex);
    } catch {
      this.scene.start('Map');
      return;
    }
    const count = Math.min(CAMPAIGN_LEVEL_COUNT, levels.length);
    const have = new Set(readStickers());
    const earned = levels.slice(0, count).filter(l => have.has(l.id)).length;

    this.add.image(480, 270, paperTexture(this));

    // Header.
    const hy = -BAND * 0.6;
    this.add.text(44, 38 + hy, "Lyla's Sticker Book", serifStyle(32, INK_CSS)).setOrigin(0, 0.5);
    this.add.text(46, 66 + hy, `${earned} of ${count} collected`, serifStyle(15, PLUM_SOFT_CSS, { fontStyle: 'italic' })).setOrigin(0, 0.5);

    // Caption card: the title of the sticker that was just tapped.
    const cy = 466 + BAND * 0.5;
    const card = this.add.graphics({ x: 24, y: cy - 30 });
    card.fillStyle(INK, 0.25).fillRoundedRect(3, 5, 640, 60, 12);
    card.fillStyle(CREAM, 1).fillRoundedRect(0, 0, 640, 60, 12);
    card.lineStyle(2, INK, 1).strokeRoundedRect(0, 0, 640, 60, 12);
    const caption = this.add.text(40, cy, earned ? 'Tap a sticker to see its page.' : 'Finish a page of the story to earn your first sticker.',
      serifStyle(20, INK_CSS, { fontStyle: 'italic' })).setOrigin(0, 0.5);
    const fitCaption = (): void => { caption.setScale(caption.width > 608 ? 608 / caption.width : 1); };
    fitCaption();

    // The grid: eight to a row, each row centred on the page.
    const placeholder = placeholderTexture(this), empty = emptyTexture(this);
    const top = 150 + BAND * 0.1;
    const slots = new Map<number, Slot>();
    const focus: Focusable[] = [];
    for (let i = 0; i < count; i++) {
      const id = levels[i].id;
      const inRow = Math.min(COLS, count - Math.floor(i / COLS) * COLS);
      const x = 480 + ((i % COLS) - (inRow - 1) / 2) * CELL_W;
      const y = top + Math.floor(i / COLS) * (CELL_H + BAND * 0.06);
      const got = have.has(id);
      const image = this.add.image(0, 0, got ? placeholder : empty);
      const num = this.add.text(0, got ? 14 : 0, String(id), serifStyle(got ? 22 : 26, got ? RASPBERRY_CSS : INK_CSS)).setOrigin(0.5).setAlpha(got ? 1 : 0.4);
      const slot = this.add.container(x, y, [image, num]).setSize(SLOT_R * 2 + 12, SLOT_R * 2 + 12);
      if (!got) continue;
      slots.set(id, { image, num });
      slot.setInteractive({ useHandCursor: true });
      const pick = (): void => {
        caption.setText(`Level ${id} · ${levels[i].title}`);
        if (loadPrefs().narration) void speak(levelTitleLine(levels[i].title), 0.95);
        fitCaption();
        if (calm) return;
        this.tweens.killTweensOf(slot);
        slot.setScale(1);
        this.tweens.add({ targets: slot, scale: 1.18, duration: 120, yoyo: true, ease: 'Sine.easeOut' });
      };
      slot.on('pointerup', pick);
      focus.push({ target: slot, w: SLOT_R * 2, h: SLOT_R * 2, round: true, label: () => `Sticker ${id}: ${levels[i].title}`, activate: pick });
    }

    // Footer.
    const back = makeStoryButton(this, 840, cy, 160, 50, 'Back', () => this.scene.start('Map'), { fill: PLUM_SOFT, fontSize: 21 });
    focus.forEach((item, k) => nav.add(item, k === 0));
    nav.add(back, !focus.length);
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Map'));

    this.loadArt(slots);
  }

  /** Try each earned sticker's painted art once; the placeholder stays when a file is missing. */
  private loadArt(slots: Map<number, Slot>): void {
    const base = import.meta.env.BASE_URL;
    const apply = (id: number): void => {
      const slot = slots.get(id);
      if (!slot || !slot.image.active || !this.textures.exists(stickerKey(id))) return;
      const frame = this.textures.getFrame(stickerKey(id));
      slot.image.setTexture(stickerKey(id)).setScale((SLOT_R * 2) / Math.max(frame.width, frame.height));
      slot.num.setVisible(false);
    };
    let queued = 0;
    for (const id of slots.keys()) {
      if (this.textures.exists(stickerKey(id))) { apply(id); continue; }
      this.load.image(stickerKey(id), `${base}art/stickers/sticker-${id}.png`);
      queued++;
    }
    if (!queued) return;
    this.load.on(Phaser.Loader.Events.FILE_COMPLETE, (key: string) => {
      const id = Number(key.replace('sticker-', ''));
      if (Number.isInteger(id)) apply(id);
    });
    // A missing file is fine: that slot keeps its painted placeholder.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, () => undefined);
    this.load.start();
  }
}
