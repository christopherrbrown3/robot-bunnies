import Phaser from 'phaser';
import { COVER_HEIGHT, EXTRA_HEIGHT, setupCamera } from '../../game/hidpi';
import { burst, makeBubble, makeButton, makeItemPicture, textStyle } from '../../game/ui';
import type { ItemPicture } from '../../game/itemPictures';
import { FormatScene } from '../../game/levelFlow';
import { FocusNav, type Focusable } from '../../game/storybookUi';
import { flowerShower, plusOne } from '../../game/juice';
import { loadPrefs, prefersReducedMotion } from '../../audio/prefs';
import { speak } from '../../audio/speech';
import { NARRATION } from '../../audio/narrationLines';
import { play } from '../../audio/sfx';

/** A picture to match (its first letter decides where it goes). */
interface Item { say: keyof typeof NARRATION; picture: ItemPicture; name: string; letter: string }
/** A place a picture can go: a flowerpot (holds several) or a robot part (holds one). */
interface Slot { letter: string; x: number; y: number; w: number; h: number; label: string; cap: number; color: number }
interface Layout { kind: 'pots' | 'robot'; title: string; intro: string; done: string; items: Item[]; slots: Slot[] }

const it = (say: keyof typeof NARRATION, picture: ItemPicture, name: string): Item => ({ say, picture, name, letter: name[0].toUpperCase() });

/** Level 11: sort seed packets into flowerpots by their first letter. Words avoid the spelling lists. */
export const POTS: Layout = {
  kind: 'pots',
  title: 'Plant the seeds!',
  intro: NARRATION.seedsIntro,
  done: NARRATION.seedsDone,
  items: [
    it('swTent', 'tent', 'Tent'), it('swSnail', 'snail', 'Snail'), it('swGuitar', 'guitar', 'Guitar'),
    it('swTurtle', 'turtle', 'Turtle'), it('swGrapes', 'grapes', 'Grapes'), it('swSnake', 'snake', 'Snake')
  ],
  slots: [
    { letter: 'S', x: 200, y: 395, w: 170, h: 150, label: 'pot S', cap: 2, color: 0xd9744b },
    { letter: 'T', x: 480, y: 395, w: 170, h: 150, label: 'pot T', cap: 2, color: 0xc8643f },
    { letter: 'G', x: 760, y: 395, w: 170, h: 150, label: 'pot G', cap: 2, color: 0xe08a55 }
  ]
};

/** Level 17: match picture parts to their letters to build a robot. */
export const ROBOT: Layout = {
  kind: 'robot',
  title: 'Build the robot!',
  intro: NARRATION.robotIntro,
  done: NARRATION.robotDone,
  items: [
    it('swDrum', 'drum', 'Drum'), it('swKite', 'kite', 'Kite'), it('swGrapes', 'grapes', 'Grapes'),
    it('swZebra', 'zebra', 'Zebra'), it('swUmbrella', 'umbrella', 'Umbrella'), it('swPenguin', 'penguin', 'Penguin')
  ],
  slots: [
    { letter: 'K', x: 640, y: 130, w: 140, h: 100, label: 'robot head', cap: 1, color: 0x7fa6d6 },
    { letter: 'Z', x: 640, y: 255, w: 150, h: 130, label: 'robot body', cap: 1, color: 0x3fa6a0 },
    { letter: 'P', x: 530, y: 255, w: 66, h: 120, label: 'left arm', cap: 1, color: 0x9a7bd0 },
    { letter: 'G', x: 750, y: 255, w: 66, h: 120, label: 'right arm', cap: 1, color: 0x9a7bd0 },
    { letter: 'D', x: 600, y: 395, w: 70, h: 110, label: 'left leg', cap: 1, color: 0x9a7bd0 },
    { letter: 'U', x: 680, y: 395, w: 70, h: 110, label: 'right leg', cap: 1, color: 0x9a7bd0 }
  ]
};

/** On 4:3 screens the design area is stretched vertically about its middle so content fills the taller canvas. */
const STRETCH = 1 + EXTRA_HEIGHT / 500;
const ty = (y: number): number => 270 + (y - 270) * STRETCH;
const POT_SCALE = 1.2;
const PETAL_COLORS = [0xff8fc0, 0xb779d6, 0xffa53d];
const FLOWER_KEYS = ['flower', 'flower-b', 'flower-c'];

interface Piece {
  item: Item;
  c: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  pic: Phaser.GameObjects.Container;
  ring: Phaser.GameObjects.Graphics;
  hx: number;
  hy: number;
  placed: boolean;
  focus: Focusable;
}

interface Spot {
  slot: Slot;
  c: Phaser.GameObjects.Container;
  count: number;
  pieces: Piece[];
  focus: Focusable;
}

export class WorkshopScene extends FormatScene {
  private layout!: Layout;
  private nav!: FocusNav;
  private pieces: Piece[] = [];
  private spots: Spot[] = [];
  private selected?: Piece;
  private held?: { piece: Piece; dx: number; dy: number; sx: number; sy: number; moved: boolean };
  private celebrating = false;
  private tile = 100;
  private lyla!: Phaser.GameObjects.Image;
  private gears: Phaser.GameObjects.Graphics[] = [];

  constructor() {
    super('FormatWorkshop');
  }

  init(): void {
    super.init();
    this.pieces = [];
    this.spots = [];
    this.selected = undefined;
    this.held = undefined;
    this.celebrating = false;
    this.gears = [];
  }

  protected buildFormat(): void {
    setupCamera(this);
    const base = this.level.id === 17 ? ROBOT : POTS;
    const pots = base.kind === 'pots';
    this.tile = pots ? 118 : 112;
    this.layout = { ...base, slots: base.slots.map(sl => ({ ...sl, x: pots ? sl.x - 40 : sl.x, y: ty(sl.y) })) };
    this.nav = new FocusNav(this);
    this.drawBackdrop();
    this.buildLyla();
    this.add.text(480, ty(40), this.layout.title, textStyle(32, '#ffffff', true, { stroke: '#3d2560', strokeThickness: 6 })).setOrigin(0.5).setDepth(5);

    this.layout.slots.forEach(s => this.buildSpot(s));
    this.buildTray();

    const hear = makeButton(this, 880, ty(44), 100, 64, '🔊', () => this.say(this.layout.intro), { color: 0x8f53b5, fontSize: 28 }).setDepth(5);
    this.nav.add({ target: hear, w: 100, h: 64, label: () => 'Hear the instructions again', activate: () => this.say(this.layout.intro) });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('gameout', () => this.cancelHold());
    this.cameras.main.fadeIn(300);
    this.time.delayedCall(450, () => {
      if (this.state === 'playing' && !this.pieces.some(piece => piece.placed)) this.say(this.layout.intro);
    });
  }

  // ------------------------------------------------------------ scenery

  private drawBackdrop(): void {
    const pots = this.layout.kind === 'pots';
    const g = this.add.graphics().setDepth(-1000);
    const top = pots ? 0xbfe9d2 : 0x5a4d98;
    const bottom = pots ? 0xfff3cf : 0xb9a6e8;
    g.fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, -EXTRA_HEIGHT, 960, COVER_HEIGHT);
    g.setScrollFactor(0, 0).setPosition(0, 0);
    const d = this.add.graphics().setDepth(-999);
    const t = -EXTRA_HEIGHT / 2;
    if (pots) this.drawGreenhouse(d, t); else this.drawGadgetWall(d, t);
  }

  private drawGreenhouse(d: Phaser.GameObjects.Graphics, top: number): void {
    const bench = ty(440);
    // Sunshine through the roof.
    d.fillStyle(0xfff3a0, 0.35).fillCircle(820, top + 20, 150);
    d.fillStyle(0xfff3a0, 0.5).fillCircle(820, top + 20, 90);
    // Glass panes with a white frame.
    d.lineStyle(5, 0xffffff, 0.55);
    for (let x = 0; x <= 960; x += 160) d.lineBetween(x, top, x, bench);
    for (let y = ty(80); y < bench; y += 130 * STRETCH) d.lineBetween(0, y, 960, y);
    d.fillStyle(0xffffff, 0.2);
    for (let x = 20; x < 960; x += 320) d.fillPoints([
      new Phaser.Math.Vector2(x, top), new Phaser.Math.Vector2(x + 40, top),
      new Phaser.Math.Vector2(x - 60, bench), new Phaser.Math.Vector2(x - 100, bench)], true);
    // A visible crossbar gives the hanging vines a place to grow from.
    const vineRail = top + 10;
    d.lineStyle(5, 0xffffff, 0.55).lineBetween(0, vineRail, 960, vineRail);
    for (const x of [70, 230, 730]) {
      d.lineStyle(3, 0x4f9a52, 1).lineBetween(x, vineRail, x, top + 64 + (x % 3) * 8);
      for (let i = 0; i < 4; i++) d.fillStyle(i % 2 ? 0x62b565 : 0x4f9a52, 1).fillEllipse(x + (i % 2 ? 9 : -9), top + 20 + i * 14, 20, 11);
    }
    // A wooden shelf of little potted plants, behind everything.
    const shelf = ty(284);
    for (let x = 36; x < 940; x += 78) {
      const h = 22 + ((x * 7) % 5) * 7;
      d.fillStyle(0xc87a50, 1).fillRoundedRect(x - 16, shelf - 24, 32, 24, 4);
      d.fillStyle(0x5aa862, 1).fillEllipse(x, shelf - 24 - h / 2, 26, h + 8);
      if ((x / 78) % 2 < 1) d.fillStyle(PETAL_COLORS[Math.floor(x / 78) % 3], 1).fillCircle(x, shelf - 24 - h, 8);
    }
    d.fillStyle(0xa8764a, 1).fillRect(0, shelf, 960, 12);
    d.fillStyle(0x8a5b36, 1).fillRect(0, shelf + 12, 960, 5);
    // Big leafy corner plants.
    for (const [x, flip] of [[24, 1], [936, -1]] as const) {
      for (let i = 0; i < 5; i++) d.fillStyle(i % 2 ? 0x4f9a52 : 0x62b565, 1).fillEllipse(x + flip * (i * 14), bench - 40 - i * 34, 70, 24);
    }
    // The potting bench.
    d.fillStyle(0xa8764a, 1).fillRect(0, bench, 960, COVER_HEIGHT);
    d.fillStyle(0x8a5b36, 1).fillRect(0, bench, 960, 14);
    d.fillStyle(0x000000, 0.08).fillRect(0, bench + 14, 960, 10);
    for (let x = 80; x < 960; x += 200) d.lineStyle(2, 0x8a5b36, 0.5).lineBetween(x, bench + 30, x + 60, bench + 30);
  }

  private drawGadgetWall(d: Phaser.GameObjects.Graphics, top: number): void {
    const floor = ty(462);
    // Pegboard dots.
    d.fillStyle(0xffffff, 0.14);
    for (let x = 20; x < 960; x += 40) for (let y = top + 20; y < floor; y += 40) d.fillCircle(x, y, 4);
    // Tool silhouettes hanging on the board.
    d.lineStyle(7, 0xffffff, 0.22);
    d.lineBetween(900, ty(210), 900, ty(330)); d.fillStyle(0xffffff, 0.22).fillCircle(900, ty(205), 16);
    d.lineBetween(330, ty(270), 360, ty(230)); d.strokeCircle(366, ty(222), 12);
    // A glowing monitor between the parts and the robot.
    const mx = 400, my = ty(150);
    d.fillStyle(0x2c2352, 1).fillRoundedRect(mx - 70, my - 52, 140, 104, 12);
    d.fillStyle(0x7fe6d8, 0.9).fillRoundedRect(mx - 60, my - 42, 120, 84, 8);
    d.lineStyle(4, 0x2c2352, 0.8).beginPath().moveTo(mx - 44, my + 4).lineTo(mx - 22, my - 16).lineTo(mx, my + 14).lineTo(mx + 22, my - 22).lineTo(mx + 44, my + 2).strokePath();
    d.fillStyle(0x2c2352, 1).fillRect(mx - 8, my + 52, 16, 12).fillRoundedRect(mx - 30, my + 62, 60, 8, 4);
    // Shelf with little gadget jars.
    const shelf = ty(110);
    d.fillStyle(0x6a5aa8, 1).fillRect(745, shelf, 215, 10);
    for (let i = 0; i < 4; i++) {
      const x = 780 + i * 52;
      d.fillStyle([0xffd96b, 0xff8fc0, 0x7fe6d8, 0xf5a65b, 0xa9c8ff][i], 1).fillRoundedRect(x - 18, shelf - 34, 36, 34, 8);
      d.fillStyle(0xffffff, 0.45).fillRoundedRect(x - 12, shelf - 28, 10, 22, 4);
    }
    // Short cables plugged into the pegboard.
    const sockets = top + 14;
    d.fillStyle(0xffd96b, 0.6).fillCircle(180, sockets, 4);
    d.fillStyle(0xff8fc0, 0.6).fillCircle(520, sockets, 4);
    d.lineStyle(5, 0xffd96b, 0.6).beginPath().moveTo(180, sockets).lineTo(180, top + 30).lineTo(210, top + 56).lineTo(210, top + 90).strokePath();
    d.lineStyle(5, 0xff8fc0, 0.6).beginPath().moveTo(520, sockets).lineTo(520, top + 24).lineTo(496, top + 50).strokePath();
    // The workbench.
    d.fillStyle(0x4a3d7a, 1).fillRect(0, floor, 960, COVER_HEIGHT);
    d.fillStyle(0x62529b, 1).fillRect(0, floor, 960, 12);
    d.fillStyle(0xffffff, 0.12).fillRect(0, floor + 12, 960, 3);
    // Slowly turning gears.
    this.addGear(372, ty(395), 46, 0xf0b44c, 1);
    this.addGear(448, ty(362), 30, 0x7fe6d8, -1.6);
    this.addGear(430, ty(430), 24, 0xff8fc0, 1.4);
  }

  private addGear(x: number, y: number, r: number, color: number, speed: number): void {
    const g = this.add.graphics({ x, y }).setDepth(-998).setAlpha(0.9);
    const pts: Phaser.Math.Vector2[] = [];
    const teeth = 10;
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const rr = Math.floor(i / 2) % 2 ? r : r * 0.8;
      pts.push(new Phaser.Math.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
    }
    g.fillStyle(color, 1).fillPoints(pts, true);
    g.fillStyle(0x4a3d7a, 1).fillCircle(0, 0, r * 0.32);
    this.gears.push(g);
    if (!prefersReducedMotion()) this.tweens.add({ targets: g, angle: speed * 360, duration: 24000, repeat: -1 });
  }

  /** Lyla watches from the corner and cheers when a picture lands in the right place. */
  private buildLyla(): void {
    const pots = this.layout.kind === 'pots';
    this.lyla = this.add.image(888, ty(pots ? 447 : 455) + 12, 'lyla-stand').setOrigin(0.5, 0.93).setDepth(12).setScale(1.15);
    if (!prefersReducedMotion()) {
      this.tweens.add({ targets: this.lyla, scaleY: 1.15 * 1.02, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private cheer(): void {
    const y = this.lyla.y;
    this.lyla.setTexture('lyla-cheer');
    this.time.delayedCall(1100, () => { if (!this.celebrating) this.lyla.setTexture('lyla-stand'); });
    if (prefersReducedMotion()) return;
    this.tweens.add({ targets: this.lyla, y: y - 26, duration: 160, yoyo: true, repeat: 1, ease: 'Quad.easeOut', onComplete: () => this.lyla.setY(y) });
  }

  // ------------------------------------------------------------ build

  private buildSpot(slot: Slot): void {
    const pots = this.layout.kind === 'pots';
    const c = this.add.container(slot.x, slot.y).setDepth(2);
    const g = this.add.graphics();
    const label = `${slot.letter}${slot.letter.toLowerCase()}`;
    if (pots) {
      g.fillStyle(0x000000, 0.14).fillEllipse(0, 56, 150, 22);
      g.fillStyle(slot.color, 1).fillPoints([
        new Phaser.Math.Vector2(-62, -30), new Phaser.Math.Vector2(62, -30),
        new Phaser.Math.Vector2(46, 56), new Phaser.Math.Vector2(-46, 56)], true);
      g.fillStyle(Phaser.Display.Color.ValueToColor(slot.color).darken(12).color, 1).fillRoundedRect(-72, -52, 144, 28, 10);
      g.fillStyle(0x6b4a2b, 1).fillEllipse(0, -50, 120, 14);
      c.add([g, this.add.text(0, 14, label, textStyle(56, '#ffffff', true, { stroke: '#7a3a1f', strokeThickness: 6 })).setOrigin(0.5)]);
    } else {
      g.fillStyle(0x000000, 0.22).fillRoundedRect(-slot.w / 2, -slot.h / 2, slot.w, slot.h, 16);
      g.lineStyle(4, 0xffffff, 0.75).strokeRoundedRect(-slot.w / 2, -slot.h / 2, slot.w, slot.h, 16);
      c.add([g, this.add.text(0, 0, label, textStyle(slot.w < 100 ? 34 : 46, '#ffffff', true, { stroke: '#3d2560', strokeThickness: 5 })).setOrigin(0.5)]);
    }
    if (pots) c.setScale(POT_SCALE);
    c.setSize(slot.w, slot.h).setInteractive({ useHandCursor: true });
    const spot: Spot = {
      slot, c, count: 0, pieces: [],
      focus: { target: c, w: slot.w * (pots ? POT_SCALE : 1), h: slot.h * (pots ? POT_SCALE : 1), label: () => slot.label, activate: () => this.onSpotChosen(spot) }
    };
    c.on('pointerdown', () => this.onSpotChosen(spot));
    this.spots.push(spot);
    this.nav.add(spot.focus);
  }

  private buildTray(): void {
    const pots = this.layout.kind === 'pots';
    this.layout.items.forEach((item, i) => {
      const hx = pots ? 480 + (i - 2.5) * 148 : 88 + (i % 2) * 138;
      const hy = ty(pots ? 165 : 150 + Math.floor(i / 2) * 125);
      const c = this.add.container(hx, hy).setDepth(10);
      const bg = this.add.graphics();
      const ring = this.add.graphics().setVisible(false);
      const T = this.tile;
      ring.lineStyle(6, 0xe0a92e, 1).strokeRoundedRect(-T / 2 - 6, -T / 2 - 6, T + 12, T + 12, 20);
      const pic = makeItemPicture(this, item.picture, 0, pots ? 8 : 0, T * 0.72, Math.round(T * 0.55));
      c.add([bg, ring, pic]);
      c.setSize(T, T + 8).setInteractive({ useHandCursor: true });
      const piece: Piece = {
        item, c, bg, pic, ring, hx, hy, placed: false,
        focus: { target: c, w: T, h: T, label: () => item.name, activate: () => this.toggleSelect(piece, true) }
      };
      this.drawTile(piece);
      c.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(piece, p));
      this.pieces.push(piece);
      this.nav.add(piece.focus);
    });
    this.load.start();
  }

  private drawTile(p: Piece): void {
    const pots = this.layout.kind === 'pots';
    const T = this.tile;
    p.bg.clear();
    p.bg.fillStyle(0x000000, 0.18).fillRoundedRect(-T / 2 + 3, -T / 2 + 6, T, T, 16);
    p.bg.fillStyle(pots ? 0xfff3d6 : 0xe8f0ff, 1).fillRoundedRect(-T / 2, -T / 2, T, T, 16);
    p.bg.lineStyle(4, pots ? 0xd9a34a : 0x6e8fcf, 1).strokeRoundedRect(-T / 2, -T / 2, T, T, 16);
    if (pots) p.bg.fillStyle(0xf59ec4, 1).fillRoundedRect(-T / 2 + 4, -T / 2 + 4, T - 8, 20, 10);
  }

  // ------------------------------------------------------------ input

  private onDown(piece: Piece, p: Phaser.Input.Pointer): void {
    if (piece.placed || this.celebrating) return;
    this.held = { piece, dx: piece.c.x - p.worldX, dy: piece.c.y - p.worldY, sx: p.worldX, sy: p.worldY, moved: false };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const h = this.held;
    if (!h) return;
    if (!h.moved && Phaser.Math.Distance.Between(h.sx, h.sy, p.worldX, p.worldY) < 12) return;
    if (!h.moved) {
      h.moved = true;
      this.setSelected(undefined);
      h.piece.c.setDepth(100).setScale(1.12);
      this.tweens.killTweensOf(h.piece.c);
    }
    h.piece.c.setPosition(p.worldX + h.dx, p.worldY + h.dy);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const h = this.held;
    this.held = undefined;
    if (!h) return;
    if (!h.moved) { this.toggleSelect(h.piece); return; }
    const spot = this.spotAt(p.worldX, p.worldY);
    if (spot) this.tryPlace(h.piece, spot);
    else this.sendHome(h.piece);
  }

  private cancelHold(): void {
    const h = this.held;
    this.held = undefined;
    if (h?.moved) this.sendHome(h.piece);
  }

  private spotAt(x: number, y: number): Spot | undefined {
    let best: Spot | undefined;
    let bestD = Infinity;
    for (const s of this.spots) {
      const k = this.layout.kind === 'pots' ? POT_SCALE : 1;
      const dx = Math.abs(x - s.slot.x), dy = Math.abs(y - s.slot.y);
      if (dx > (s.slot.w * k) / 2 + 30 || dy > (s.slot.h * k) / 2 + 30) continue;
      const d = dx + dy;
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  private toggleSelect(piece: Piece, fromKeyboard = false): void {
    if (piece.placed || this.celebrating) return;
    play('tap');
    if (this.selected === piece && !fromKeyboard) { this.setSelected(undefined); return; }
    this.setSelected(piece);
    if (fromKeyboard) { const first = this.spots.find(s => s.count < s.slot.cap); if (first) this.nav.focus(first.focus); }
  }

  private setSelected(piece: Piece | undefined): void {
    if (this.selected) { this.selected.ring.setVisible(false); this.selected.c.setScale(1); }
    this.selected = piece;
    if (piece) {
      piece.ring.setVisible(true);
      piece.c.setScale(1.1);
    }
  }

  private onSpotChosen(spot: Spot): void {
    if (this.celebrating) return;
    if (this.held?.moved) return;
    if (!this.selected) { play('tap'); return; }
    this.tryPlace(this.selected, spot);
  }

  // ------------------------------------------------------------ placing

  private tryPlace(piece: Piece, spot: Spot): void {
    if (piece.placed) return;
    if (piece.item.letter === spot.slot.letter && spot.count < spot.slot.cap) { this.place(piece, spot, false); return; }
    // Wrong place: a gentle wobble, then back to the tray to try again.
    play('gentle');
    this.setSelected(undefined);
    this.sendHome(piece);
    if (!prefersReducedMotion()) {
      this.tweens.add({ targets: spot.c, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => spot.c.setAngle(0) });
    }
  }

  private sendHome(piece: Piece): void {
    piece.c.setScale(1).setDepth(10);
    if (prefersReducedMotion()) { piece.c.setPosition(piece.hx, piece.hy).setAngle(0); return; }
    this.tweens.add({ targets: piece.c, x: piece.hx, y: piece.hy, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: piece.c, angle: { from: -8, to: 8 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => piece.c.setAngle(0) });
  }

  private place(piece: Piece, spot: Spot, instant: boolean): void {
    piece.placed = true;
    this.setSelected(undefined);
    this.tweens.killTweensOf(piece.c);
    this.nav.remove(piece.focus);
    spot.pieces.push(piece);
    const n = spot.count++;
    if (spot.count >= spot.slot.cap) this.nav.remove(spot.focus);
    const quick = instant || prefersReducedMotion();
    play(this.layout.kind === 'robot' ? 'pop' : 'tile');
    const cue = instant ? undefined : this.sayLine(NARRATION[piece.item.say]);
    piece.ring.setVisible(false);
    piece.c.setScale(1).setAngle(0).setDepth(20);
    const done = (): void => { if (this.layout.kind === 'robot') this.snapRobotPart(piece, spot, quick); else this.growFlower(piece, spot, n, quick); };
    const to = this.layout.kind === 'robot'
      ? { x: spot.slot.x, y: spot.slot.y }
      : { x: spot.slot.x + (n ? 36 : -36), y: spot.slot.y - 36 };
    if (quick) { piece.c.setPosition(to.x, to.y); done(); }
    else this.tweens.add({ targets: piece.c, x: to.x, y: to.y, duration: 240, ease: 'Cubic.easeOut', onComplete: done });
    if (!instant) this.cheer();
    this.afterPlace(spot, cue);
  }

  /** Piece becomes the robot part, with a little pop. */
  private snapRobotPart(piece: Piece, spot: Spot, quick: boolean): void {
    const { w, h, color } = spot.slot;
    piece.c.setSize(w, h).setDepth(8);
    piece.c.disableInteractive();
    piece.bg.clear();
    piece.bg.fillStyle(0x000000, 0.2).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 14);
    piece.bg.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    piece.bg.fillStyle(0xffffff, 0.28).fillRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, 14, 7);
    piece.bg.lineStyle(4, 0x3d2560, 0.8).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    piece.bg.fillStyle(0xffffff, 0.8).fillCircle(-w / 2 + 9, -h / 2 + 9, 3).fillCircle(w / 2 - 9, -h / 2 + 9, 3)
      .fillCircle(-w / 2 + 9, h / 2 - 9, 3).fillCircle(w / 2 - 9, h / 2 - 9, 3);
    piece.pic.setScale(w < 100 ? 0.55 : 0.8).setY(0);
    spot.c.setVisible(false);
    if (quick) return;
    burst(this, spot.slot.x, spot.slot.y, 8, 'sparkle-gold', 60);
    this.tweens.add({ targets: piece.c, scale: { from: 1.3, to: 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  /** The packet drops into the pot and a flower grows. */
  private growFlower(piece: Piece, spot: Spot, n: number, quick: boolean): void {
    const fx = spot.slot.x + (n ? 44 : -44);
    const rim = spot.slot.y - 48 * POT_SCALE;
    const top = rim - 96 - n * 20;
    piece.c.disableInteractive();
    const stem = this.add.graphics().setDepth(1);
    stem.lineStyle(7, 0x3f9a4c, 1).lineBetween(fx, rim, fx, top + 18);
    stem.fillStyle(0x4cb25a, 1).fillEllipse(fx + (n ? 16 : -16), (rim + top) / 2 + 6, 26, 12);
    const flower = this.add.image(fx, top, FLOWER_KEYS[(n + spot.slot.letter.charCodeAt(0)) % 3]).setDepth(1);
    const size = 92 / flower.width;
    if (quick) {
      piece.c.setVisible(false);
      flower.setScale(size);
      return;
    }
    stem.setAlpha(0);
    flower.setScale(0);
    this.tweens.add({ targets: piece.c, scale: 0.2, alpha: 0, duration: 260, onComplete: () => piece.c.setVisible(false) });
    this.tweens.add({ targets: stem, alpha: 1, duration: 300, delay: 120 });
    this.tweens.add({ targets: flower, scale: size, duration: 520, delay: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: flower, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, delay: 800, ease: 'Sine.easeInOut' });
    this.time.delayedCall(300, () => { burst(this, fx, top, 8, 'sparkle-gold', 60); plusOne(this, fx, top - 30, '🌸'); });
  }

  private afterPlace(spot: Spot, cue?: Promise<void>): void {
    const placed = this.pieces.filter(p => p.placed).length;
    if (this.layout.kind === 'pots') {
      if (spot.count >= spot.slot.cap) this.addFlowers(1);
    } else if (placed === 3) {
      this.addFlowers(1);
    }
    if (placed < this.pieces.length) return;
    if (this.layout.kind === 'robot') this.addFlowers(2);
    if (cue) {
      const layout = this.layout;
      this.time.delayedCall(900, () => {
        void cue.then(() => { if (this.sys.isActive() && this.layout === layout) this.celebrate(); });
      });
    }
  }

  // ------------------------------------------------------------ finish

  private celebrate(): void {
    if (this.celebrating || this.state !== 'playing') return;
    this.celebrating = true;
    void this.sayLine(this.layout.done);
    play('correct');
    this.lyla.setTexture('lyla-cheer');
    if (this.layout.kind === 'pots') flowerShower(this, 480, 300);
    if (this.layout.kind === 'pots' && !prefersReducedMotion()) {
      this.tweens.killTweensOf(this.lyla);
      this.tweens.add({ targets: this.lyla, y: this.lyla.y - 22, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    }
    else this.wakeRobot();
    this.time.delayedCall(prefersReducedMotion() ? 300 : 900, () => {
      const next = makeButton(this, 480, ty(497), 260, 64, 'Next ▶', () => void this.finishWithSpelling(), { color: 0x7445c5, fontSize: 28 }).setDepth(30);
      this.nav.add({ target: next, w: 260, h: 64, label: () => 'Next', activate: () => void this.finishWithSpelling() }, true);
    });
  }

  /** Eyes light up, the robot hops and waves, and Lyla cheers. */
  private wakeRobot(): void {
    const part = (label: string): Piece | undefined => this.spots.find(s => s.slot.label === label)?.pieces[0];
    const head = part('robot head');
    const body = part('robot body');
    const slot = this.layout.slots[0];
    let face: Phaser.GameObjects.Graphics | undefined;
    if (head) {
      head.pic.setVisible(false);
      face = this.add.graphics().setDepth(9);
      face.fillStyle(0xfff3a0, 1).fillCircle(slot.x - 30, slot.y - 8, 14).fillCircle(slot.x + 30, slot.y - 8, 14);
      face.fillStyle(0x3d2560, 1).fillCircle(slot.x - 30, slot.y - 8, 6).fillCircle(slot.x + 30, slot.y - 8, 6);
      face.lineStyle(5, 0x3d2560, 1).beginPath().arc(slot.x, slot.y + 8, 22, 0.2, Math.PI - 0.2).strokePath();
      face.lineStyle(4, 0x3d2560, 1).lineBetween(slot.x, slot.y - 50, slot.x, slot.y - 68);
      face.fillStyle(0xff6fb8, 1).fillCircle(slot.x, slot.y - 72, 8);
    }
    if (body) {
      body.pic.setVisible(false);
      body.c.add(this.add.text(0, 0, '💛', textStyle(50)).setOrigin(0.5));
    }
    const lyla = this.lyla;
    lyla.setTexture('lyla-cheer');
    makeBubble(this, 830, ty(190), 'Beep boop! Hello, Lyla!', 200).setDepth(13);
    flowerShower(this, 640, 200);
    if (prefersReducedMotion()) return;
    const arm = part('right arm');
    if (arm) this.tweens.add({ targets: arm.c, angle: { from: -20, to: 25 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const robot: Phaser.GameObjects.GameObject[] = this.pieces.map(p => p.c);
    if (face) robot.push(face);
    this.tweens.add({ targets: robot.filter(o => o !== arm?.c), y: '-=16', duration: 320, yoyo: true, repeat: 3, ease: 'Quad.easeOut' });
    this.tweens.killTweensOf(lyla);
    this.tweens.add({ targets: lyla, y: lyla.y - 22, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
  }

  debugSolve(): void {
    for (const piece of this.pieces) {
      if (piece.placed) continue;
      const spot = this.spots.find(s => s.slot.letter === piece.item.letter && s.count < s.slot.cap);
      if (spot) this.place(piece, spot, true);
    }
    void this.finishWithSpelling();
  }

  // ------------------------------------------------------------ speech

  private say(line: string): void {
    void this.sayLine(line);
  }

  private async sayLine(line: string): Promise<void> {
    if (!loadPrefs().narration) return;
    await speak(line, 1);
  }
}
