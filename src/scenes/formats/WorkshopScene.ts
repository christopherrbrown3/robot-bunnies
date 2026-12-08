import Phaser from 'phaser';
import { COVER_HEIGHT, EXTRA_HEIGHT, setupCamera } from '../../game/hidpi';
import { burst, makeBubble, makeButton, textStyle } from '../../game/ui';
import { FormatScene } from '../../game/levelFlow';
import { FocusNav, type Focusable } from '../../game/storybookUi';
import { flowerShower, plusOne } from '../../game/juice';
import { loadPrefs, prefersReducedMotion } from '../../audio/prefs';
import { speak } from '../../audio/speech';
import { NARRATION } from '../../audio/narrationLines';
import { play } from '../../audio/sfx';

/** A picture to match (its first letter decides where it goes). */
interface Item { say: keyof typeof NARRATION; emoji: string; name: string; letter: string }
/** A place a picture can go: a flowerpot (holds several) or a robot part (holds one). */
interface Slot { letter: string; x: number; y: number; w: number; h: number; label: string; cap: number; color: number }
interface Layout { kind: 'pots' | 'robot'; title: string; intro: string; done: string; items: Item[]; slots: Slot[] }

const it = (say: keyof typeof NARRATION, emoji: string, name: string): Item => ({ say, emoji, name, letter: name[0].toUpperCase() });

/** Level 11: sort seed packets into flowerpots by their first letter. Words avoid the spelling lists. */
const POTS: Layout = {
  kind: 'pots',
  title: 'Plant the seeds!',
  intro: NARRATION.seedsIntro,
  done: NARRATION.seedsDone,
  items: [
    it('swTent', '⛺', 'Tent'), it('swSnail', '🐌', 'Snail'), it('swGuitar', '🎸', 'Guitar'),
    it('swTurtle', '🐢', 'Turtle'), it('swGrapes', '🍇', 'Grapes'), it('swSnake', '🐍', 'Snake')
  ],
  slots: [
    { letter: 'S', x: 200, y: 395, w: 170, h: 150, label: 'pot S', cap: 2, color: 0xd9744b },
    { letter: 'T', x: 480, y: 395, w: 170, h: 150, label: 'pot T', cap: 2, color: 0xc8643f },
    { letter: 'G', x: 760, y: 395, w: 170, h: 150, label: 'pot G', cap: 2, color: 0xe08a55 }
  ]
};

/** Level 17: match picture parts to their letters to build a robot. */
const ROBOT: Layout = {
  kind: 'robot',
  title: 'Build the robot!',
  intro: NARRATION.robotIntro,
  done: NARRATION.robotDone,
  items: [
    it('swDrum', '🥁', 'Drum'), it('swKite', '🪁', 'Kite'), it('swGrapes', '🍇', 'Grapes'),
    it('swZebra', '🦓', 'Zebra'), it('swUmbrella', '☂️', 'Umbrella'), it('swPenguin', '🐧', 'Penguin')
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

const TILE = 100;
const FLOWER_KEYS = ['flower', 'flower-b', 'flower-c'];

interface Piece {
  item: Item;
  c: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  pic: Phaser.GameObjects.Text;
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
  }

  protected buildFormat(): void {
    setupCamera(this);
    this.layout = this.level.id === 17 ? ROBOT : POTS;
    this.nav = new FocusNav(this);
    this.drawBackdrop();
    this.add.text(480, 40, this.layout.title, textStyle(32, '#ffffff', true, { stroke: '#3d2560', strokeThickness: 6 })).setOrigin(0.5).setDepth(5);

    this.layout.slots.forEach(s => this.buildSpot(s));
    this.buildTray();

    const hear = makeButton(this, 880, 44, 100, 64, '🔊', () => this.say(this.layout.intro), { color: 0x8f53b5, fontSize: 28 }).setDepth(5);
    this.nav.add({ target: hear, w: 100, h: 64, label: () => 'Hear the instructions again', activate: () => this.say(this.layout.intro) });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('gameout', () => this.cancelHold());
    this.cameras.main.fadeIn(300);
    this.time.delayedCall(450, () => this.say(this.layout.intro));
  }

  // ------------------------------------------------------------ scenery

  private drawBackdrop(): void {
    const pots = this.layout.kind === 'pots';
    const g = this.add.graphics().setDepth(-1000);
    const top = pots ? 0xcdf0d8 : 0x6c5fa8;
    const bottom = pots ? 0xfff6d6 : 0xb9a6e8;
    g.fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, -EXTRA_HEIGHT, 960, COVER_HEIGHT);
    g.setScrollFactor(0, 0).setPosition(0, 0);
    const lines = this.add.graphics().setDepth(-999);
    if (pots) {
      // Greenhouse glass panes.
      lines.lineStyle(4, 0xffffff, 0.45);
      for (let x = 0; x <= 960; x += 160) lines.lineBetween(x, -EXTRA_HEIGHT, x, 470);
      for (let y = 80; y < 470; y += 130) lines.lineBetween(0, y, 960, y);
      lines.fillStyle(0xa8764a, 1).fillRect(0, 440, 960, 100 + EXTRA_HEIGHT);
      lines.fillStyle(0x8a5b36, 1).fillRect(0, 440, 960, 14);
    } else {
      // Pegboard wall and workbench floor.
      lines.fillStyle(0xffffff, 0.16);
      for (let x = 20; x < 960; x += 40) for (let y = -EXTRA_HEIGHT + 20; y < 440; y += 40) lines.fillCircle(x, y, 4);
      lines.fillStyle(0x4a3d7a, 1).fillRect(0, 462, 960, 80 + EXTRA_HEIGHT);
      lines.fillStyle(0x62529b, 1).fillRect(0, 462, 960, 12);
    }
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
    c.setSize(slot.w, slot.h).setInteractive({ useHandCursor: true });
    const spot: Spot = {
      slot, c, count: 0, pieces: [],
      focus: { target: c, w: slot.w, h: slot.h, label: () => slot.label, activate: () => this.onSpotChosen(spot) }
    };
    c.on('pointerdown', () => this.onSpotChosen(spot));
    this.spots.push(spot);
    this.nav.add(spot.focus);
  }

  private buildTray(): void {
    const pots = this.layout.kind === 'pots';
    this.layout.items.forEach((item, i) => {
      const hx = pots ? 130 + i * 140 : 90 + (i % 2) * 130;
      const hy = pots ? 170 : 150 + Math.floor(i / 2) * 125;
      const c = this.add.container(hx, hy).setDepth(10);
      const bg = this.add.graphics();
      const ring = this.add.graphics().setVisible(false);
      ring.lineStyle(6, 0xe0a92e, 1).strokeRoundedRect(-TILE / 2 - 6, -TILE / 2 - 6, TILE + 12, TILE + 12, 20);
      const pic = this.add.text(0, pots ? 6 : 0, item.emoji, textStyle(54, '#3d2560')).setOrigin(0.5);
      c.add([bg, ring, pic]);
      c.setSize(TILE, TILE + 8).setInteractive({ useHandCursor: true });
      const piece: Piece = {
        item, c, bg, pic, ring, hx, hy, placed: false,
        focus: { target: c, w: TILE, h: TILE, label: () => item.name, activate: () => this.toggleSelect(piece, true) }
      };
      this.drawTile(piece);
      c.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(piece, p));
      this.pieces.push(piece);
      this.nav.add(piece.focus);
    });
  }

  private drawTile(p: Piece): void {
    const pots = this.layout.kind === 'pots';
    p.bg.clear();
    p.bg.fillStyle(0x000000, 0.18).fillRoundedRect(-TILE / 2 + 3, -TILE / 2 + 6, TILE, TILE, 16);
    p.bg.fillStyle(pots ? 0xfff3d6 : 0xe8f0ff, 1).fillRoundedRect(-TILE / 2, -TILE / 2, TILE, TILE, 16);
    p.bg.lineStyle(4, pots ? 0xd9a34a : 0x6e8fcf, 1).strokeRoundedRect(-TILE / 2, -TILE / 2, TILE, TILE, 16);
    if (pots) p.bg.fillStyle(0xf59ec4, 1).fillRoundedRect(-TILE / 2 + 4, -TILE / 2 + 4, TILE - 8, 20, 10);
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
      const dx = Math.abs(x - s.slot.x), dy = Math.abs(y - s.slot.y);
      if (dx > s.slot.w / 2 + 30 || dy > s.slot.h / 2 + 30) continue;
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
    if (!instant) void this.sayLine(NARRATION[piece.item.say]);
    piece.ring.setVisible(false);
    piece.c.setScale(1).setAngle(0).setDepth(20);
    const done = (): void => { if (this.layout.kind === 'robot') this.snapRobotPart(piece, spot, quick); else this.growFlower(piece, spot, n, quick); };
    const to = this.layout.kind === 'robot'
      ? { x: spot.slot.x, y: spot.slot.y }
      : { x: spot.slot.x + (n ? 30 : -30), y: spot.slot.y - 30 };
    if (quick) { piece.c.setPosition(to.x, to.y); done(); }
    else this.tweens.add({ targets: piece.c, x: to.x, y: to.y, duration: 240, ease: 'Cubic.easeOut', onComplete: done });
    this.afterPlace(spot, instant);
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
    piece.pic.setFontSize(w < 100 ? 34 : 50).setY(0);
    spot.c.setVisible(false);
    if (quick) return;
    burst(this, spot.slot.x, spot.slot.y, 8, 'sparkle-gold', 60);
    this.tweens.add({ targets: piece.c, scale: { from: 1.3, to: 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  /** The packet drops into the pot and a flower grows. */
  private growFlower(piece: Piece, spot: Spot, n: number, quick: boolean): void {
    const fx = spot.slot.x + (n ? 36 : -36);
    const rim = spot.slot.y - 48;
    const top = rim - 78 - n * 18;
    piece.c.disableInteractive();
    const stem = this.add.graphics().setDepth(1);
    stem.lineStyle(7, 0x3f9a4c, 1).lineBetween(fx, rim, fx, top + 14);
    stem.fillStyle(0x4cb25a, 1).fillEllipse(fx + (n ? 16 : -16), (rim + top) / 2 + 6, 26, 12);
    const flower = this.add.image(fx, top, FLOWER_KEYS[(n + spot.slot.letter.charCodeAt(0)) % 3]).setDepth(1);
    const size = 70 / flower.width;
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

  private afterPlace(spot: Spot, instant: boolean): void {
    const placed = this.pieces.filter(p => p.placed).length;
    if (this.layout.kind === 'pots') {
      if (spot.count >= spot.slot.cap) this.addFlowers(1);
    } else if (placed === 3) {
      this.addFlowers(1);
    }
    if (placed < this.pieces.length) return;
    if (this.layout.kind === 'robot') this.addFlowers(2);
    if (!instant) this.time.delayedCall(900, () => this.celebrate());
  }

  // ------------------------------------------------------------ finish

  private celebrate(): void {
    if (this.celebrating || this.state !== 'playing') return;
    this.celebrating = true;
    void this.sayLine(this.layout.done);
    play('correct');
    if (this.layout.kind === 'pots') flowerShower(this, 480, 300);
    else this.wakeRobot();
    this.time.delayedCall(prefersReducedMotion() ? 300 : 900, () => {
      const next = makeButton(this, 480, 497, 260, 64, 'Next ▶', () => void this.finishWithSpelling(), { color: 0x7445c5, fontSize: 28 }).setDepth(30);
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
    if (body) body.pic.setText('💛');
    const lyla = this.add.image(870, 380, 'lyla-cheer').setDepth(12).setScale(this.layout.kind === 'robot' ? 1.1 : 1);
    makeBubble(this, 850, 190, 'Beep boop! Hello, Lyla!', 200).setDepth(13);
    flowerShower(this, 640, 200);
    if (prefersReducedMotion()) return;
    const arm = part('right arm');
    if (arm) this.tweens.add({ targets: arm.c, angle: { from: -20, to: 25 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const robot: Phaser.GameObjects.GameObject[] = this.pieces.map(p => p.c);
    if (face) robot.push(face);
    this.tweens.add({ targets: robot.filter(o => o !== arm?.c), y: '-=16', duration: 320, yoyo: true, repeat: 3, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: lyla, y: 360, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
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
