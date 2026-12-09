import Phaser from 'phaser';
import { EXTRA_HEIGHT, LOGICAL_HEIGHT, RES, setupCamera } from '../../game/hidpi';
import { circle, ellipse, fillStroke, gateTexture, gloss, lin, makeTexture, rad, roundRect } from '../../game/art';
import { burst, makeButton, pinToScreen, textStyle } from '../../game/ui';
import { flowerShower, plusOne } from '../../game/juice';
import { FocusNav, type Focusable } from '../../game/storybookUi';
import { FormatScene } from '../../game/levelFlow';
import { loadPrefs, prefersReducedMotion } from '../../audio/prefs';
import { play, playCheer } from '../../audio/sfx';
import { speak, stopSpeech } from '../../audio/speech';
import { NARRATION, STONE_LETTER_LINES, STONE_NUMBER_LINES } from '../../audio/narrationLines';

type Ctx = CanvasRenderingContext2D;

const STONE_W = 132;
const STONE_H = 100;
export const STEPS = 10;
const START_X = 140;
const STEP_DX = 210;
const LANES = [190, 310, 430];
const HOME_Y = 310;
const CAM_LEAD = 300;
/** Lyla's feet sit this far above a stone's centre (the top face of the stone). */
const FEET = 14;
const FLOWER_STEPS = new Set([2, 4, 6, 8, 10]);

/** Everything that differs between the cloud-hopping level and the river level. */
interface Kit {
  river: boolean;
  stone: string;
  label: (i: number) => string;
  line: (i: number) => string;
  intro: string;
  bubble: string;
  ink: string;
  gate: string;
}

const LETTERS = 'ABCDEFGHIJ';

export const KITS: Record<'sky' | 'river', Kit> = {
  sky: {
    river: false, stone: 'st-cloud', label: i => LETTERS[i], line: i => STONE_LETTER_LINES[i],
    intro: NARRATION.stonesLetters, bubble: 'Hop the clouds in ABC order!', ink: '#5a3d9a', gate: 'cloud'
  },
  river: {
    river: true, stone: 'st-stone', label: i => String(i + 1), line: i => STONE_NUMBER_LINES[i],
    intro: NARRATION.stonesNumbers, bubble: 'Count up: 1, 2, 3 …', ink: '#3b3a5c', gate: 'wood'
  }
};

const shuffle = <T>(a: T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

// ------------------------------------------------------------------ art

function drawCloudStone(ctx: Ctx, w: number, h: number): void {
  ctx.shadowColor = 'rgba(60,80,140,0.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
  for (const [x, y, r] of [[34, 58, 24], [56, 44, 30], [84, 44, 28], [102, 58, 22]]) {
    circle(ctx, x, y, r); ctx.fillStyle = rad(ctx, x, y, r, [[0, '#ffffff'], [0.7, '#f4f8ff'], [1, '#cddcf5']], x - 6, y - 8); ctx.fill();
  }
  roundRect(ctx, 14, 52, w - 28, 32, 16); ctx.fillStyle = lin(ctx, 0, 52, 0, 84, [[0, '#ffffff'], [1, '#c8d8f2']]); ctx.fill();
  ctx.shadowColor = 'transparent';
  gloss(ctx, 48, 34, 16, 5, 0.9, -0.3);
  void h;
}

function drawRiverStone(ctx: Ctx, w: number): void {
  ellipse(ctx, w / 2, 58, 62, 34); ctx.fillStyle = '#6f8199'; ctx.fill();
  ellipse(ctx, w / 2, 48, 62, 36);
  fillStroke(ctx, lin(ctx, 0, 14, 0, 84, [[0, '#eef2f7'], [0.5, '#c3cedb'], [1, '#98a8bb']]), '#6a7b90', 3);
  ctx.save(); ellipse(ctx, w / 2, 48, 61, 35); ctx.clip();
  ctx.fillStyle = 'rgba(110,190,120,0.55)';
  for (const [x, y, rx, ry] of [[24, 62, 16, 7], [100, 40, 12, 6], [86, 70, 14, 6]]) { ellipse(ctx, x, y, rx, ry); ctx.fill(); }
  ctx.restore();
  gloss(ctx, 50, 28, 20, 5, 0.8, -0.2);
}

function drawBird(ctx: Ctx): void {
  ellipse(ctx, 22, 18, 14, 10); ctx.fillStyle = '#7fc8ff'; ctx.fill();
  circle(ctx, 34, 12, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(40, 11); ctx.lineTo(48, 14); ctx.lineTo(40, 16); ctx.closePath(); ctx.fillStyle = '#ffb347'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, 16); ctx.lineTo(0, 10); ctx.lineTo(10, 22); ctx.closePath(); ctx.fillStyle = '#4fa8ff'; ctx.fill();
  ellipse(ctx, 22, 12, 9, 5, -0.5); ctx.fillStyle = '#4fa8ff'; ctx.fill();
  circle(ctx, 35, 11, 1.8); ctx.fillStyle = '#2a1a4a'; ctx.fill();
}

function drawFish(ctx: Ctx): void {
  ctx.beginPath(); ctx.moveTo(8, 17); ctx.lineTo(0, 6); ctx.lineTo(0, 28); ctx.closePath(); ctx.fillStyle = '#ff8a4c'; ctx.fill();
  ellipse(ctx, 28, 17, 20, 11); ctx.fillStyle = lin(ctx, 0, 6, 0, 28, [[0, '#ffb067'], [1, '#ff7a3c']]); ctx.fill();
  ellipse(ctx, 28, 21, 14, 4); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
  circle(ctx, 40, 14, 3.2); ctx.fillStyle = '#ffffff'; ctx.fill();
  circle(ctx, 41, 14, 1.6); ctx.fillStyle = '#2a1a4a'; ctx.fill();
}

/** Periodic bumps so the strip tiles with no seam. */
const bump = (x: number, w: number, waves: Array<[number, number, number]>): number =>
  waves.reduce((sum, [cycles, amp, phase]) => sum + amp * Math.sin((x / w) * Math.PI * 2 * cycles + phase), 0);

function skyTexture(scene: Phaser.Scene, key: string, colors: [string, string, string], horizon: number): void {
  makeTexture(scene, key, 960, LOGICAL_HEIGHT, ctx => {
    ctx.fillStyle = lin(ctx, 0, 0, 0, horizon, [[0, colors[0]], [0.55, colors[1]], [1, colors[2]]]);
    ctx.fillRect(0, 0, 960, LOGICAL_HEIGHT);
    ctx.fillStyle = rad(ctx, 790, EXTRA_HEIGHT / 2 + 80, 110, [[0, 'rgba(255,250,210,0.95)'], [0.25, 'rgba(255,240,170,0.5)'], [1, 'rgba(255,240,170,0)']]);
    ctx.fillRect(660, 0, 300, 300);
  });
}

function cloudStrip(scene: Phaser.Scene, key: string, h: number, alpha: number, scale: number, spots: Array<[number, number]>): void {
  makeTexture(scene, key, 960, h, ctx => {
    ctx.globalAlpha = alpha;
    for (const [x, y] of spots) {
      const cy = h * y;
      for (const [dx, dy, r] of [[0, 0, 26], [28, -14, 34], [62, -4, 28], [88, 6, 22], [-22, 8, 20], [40, 10, 30]]) {
        circle(ctx, x + dx * scale, cy + dy * scale, r * scale); ctx.fillStyle = '#ffffff'; ctx.fill();
      }
    }
  }, true);
}

function ensureArt(scene: Phaser.Scene): void {
  makeTexture(scene, 'st-cloud', STONE_W, STONE_H, ctx => drawCloudStone(ctx, STONE_W, STONE_H));
  makeTexture(scene, 'st-stone', STONE_W, STONE_H, ctx => drawRiverStone(ctx, STONE_W));
  makeTexture(scene, 'st-bird', 50, 28, drawBird);
  makeTexture(scene, 'st-fish', 48, 34, drawFish);
  skyTexture(scene, 'st-sky', ['#4fa8ff', '#8fd0ff', '#e6f6ff'], LOGICAL_HEIGHT);
  skyTexture(scene, 'st-rsky', ['#7fd4ff', '#c0ecff', '#eefbff'], EXTRA_HEIGHT / 2 + 110);
  cloudStrip(scene, 'st-clouds-far', 220, 0.75, 1, [[70, 0.4], [330, 0.62], [580, 0.38], [820, 0.6]]);
  cloudStrip(scene, 'st-clouds-mid', 260, 0.9, 1.5, [[90, 0.5], [420, 0.45], [690, 0.55]]);
  makeTexture(scene, 'st-sea', 960, 120, ctx => {
    ctx.beginPath(); ctx.moveTo(0, 120);
    for (let x = 0; x <= 960; x += 8) ctx.lineTo(x, 46 + bump(x, 960, [[3, 14, 0], [7, 7, 1], [12, 3, 2]]));
    ctx.lineTo(960, 120); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 30, 0, 120, [[0, '#ffffff'], [1, '#d4e4fa']]); ctx.fill();
  }, true);
  makeTexture(scene, 'st-hills', 960, 130, ctx => {
    ctx.beginPath(); ctx.moveTo(0, 130);
    for (let x = 0; x <= 960; x += 8) ctx.lineTo(x, 62 + bump(x, 960, [[2, 20, 1], [5, 9, 0], [9, 3, 2]]));
    ctx.lineTo(960, 130); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 30, 0, 130, [[0, '#8fd8a4'], [1, '#5fbf86']]); ctx.fill();
  }, true);
  makeTexture(scene, 'st-water', 960, LOGICAL_HEIGHT, ctx => {
    const top = EXTRA_HEIGHT / 2 + 108;
    ctx.fillStyle = lin(ctx, 0, top, 0, LOGICAL_HEIGHT, [[0, '#8fe0f4'], [0.4, '#4cb8e8'], [1, '#2d86c8']]);
    ctx.fillRect(0, top, 960, LOGICAL_HEIGHT - top);
  });
  makeTexture(scene, 'st-waves', 960, 36, ctx => {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    for (const [y, cycles, amp] of [[12, 8, 4], [27, 6, 3]]) {
      ctx.beginPath();
      for (let x = 0; x <= 960; x += 6) { const v = y + bump(x, 960, [[cycles, amp, y]]); if (x === 0) ctx.moveTo(x, v); else ctx.lineTo(x, v); }
      ctx.stroke();
    }
  }, true);
}

// ------------------------------------------------------------------ scene

interface Choice {
  value: number;
  stone: Phaser.GameObjects.Container;
  bob: Phaser.GameObjects.Container;
  txt: Phaser.GameObjects.Text;
  focus: Focusable;
  x: number;
  y: number;
}

interface Drift { sprite: Phaser.GameObjects.TileSprite; factor: number; speed: number; base: number }

export class StonesScene extends FormatScene {
  /** How many stones Lyla has crossed (read by tests). */
  crossed = 0;
  private kit!: Kit;
  private lyla!: Phaser.GameObjects.Image;
  private lylaScale = 1;
  private nav!: FocusNav;
  private choices: Choice[] = [];
  private wrongHere = 0;
  private busy = false;
  private drifts: Drift[] = [];
  private cheerers: Phaser.GameObjects.Image[] = [];
  private strip: Phaser.GameObjects.Text[] = [];
  private bubble?: Phaser.GameObjects.Container;
  private homeX = START_X;
  private homeY = HOME_Y;
  private gate?: Phaser.GameObjects.Image;
  private glow?: Phaser.GameObjects.Arc;

  constructor() {
    super('FormatStones');
  }

  init(): void {
    super.init();
    this.crossed = 0;
    this.homeX = START_X;
    this.homeY = HOME_Y;
    this.busy = false;
    this.wrongHere = 0;
    this.choices = [];
    this.drifts = [];
    this.cheerers = [];
    this.strip = [];
    this.bubble = undefined;
    this.gate = undefined;
    this.glow = undefined;
  }

  protected buildFormat(): void {
    const cam = setupCamera(this);
    const river = this.level.play.scene === 'river' || this.level.id === 10;
    this.kit = KITS[river ? 'river' : 'sky'];
    ensureArt(this);
    cam.setScroll(0, -EXTRA_HEIGHT / 2);
    cam.setBackgroundColor(river ? '#7fd4ff' : '#4fa8ff');
    this.buildBackdrop();
    this.buildBanks();

    this.lyla = this.add.image(this.homeX, this.homeY - FEET, 'lyla-stand').setOrigin(0.5, 1).setDepth(20);
    this.lylaScale = 112 / this.lyla.height;
    this.lyla.setScale(this.lylaScale);
    if (!prefersReducedMotion()) {
      this.tweens.add({ targets: this.lyla, scaleY: this.lylaScale * 1.03, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    this.nav = new FocusNav(this);
    this.buildHud();
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    cam.scrollX = this.homeX - CAM_LEAD;
    this.showChoices();
    this.time.delayedCall(500, () => {
      if (!this.busy && this.crossed === 0 && this.wrongHere === 0) void this.say(this.kit.intro);
    });
  }

  // ---------------------------------------------------------------- backdrop

  private screenLayer(key: string, y: number, h: number, factor: number, speed: number, depth: number, alpha = 1): void {
    const t = this.add.tileSprite(0, y, 960, h, key).setOrigin(0, 0).setScrollFactor(0, 0).setDepth(depth).setAlpha(alpha);
    t.setTileScale(1 / RES, 1 / RES);
    this.drifts.push({ sprite: t, factor, speed, base: 0 });
  }

  private buildBackdrop(): void {
    const off = EXTRA_HEIGHT / 2;
    if (!this.kit.river) {
      this.add.image(0, 0, 'st-sky').setOrigin(0, 0).setScrollFactor(0, 0).setDepth(-20);
      this.screenLayer('st-clouds-far', off + 20, 220, 0.06, 6, -18, 0.8);
      this.screenLayer('st-clouds-mid', off + 200, 260, 0.14, 10, -16, 0.7);
      this.screenLayer('st-sea', LOGICAL_HEIGHT - 120, 120, 0.35, 0, -12);
      this.screenLayer('st-sea', LOGICAL_HEIGHT - 60, 120, 0.7, 0, 30);
      for (let i = 0; i < 3; i++) this.addCheerer(150 + i * 300, off + 60 + (i % 2) * 40, i);
      return;
    }
    this.add.image(0, 0, 'st-rsky').setOrigin(0, 0).setScrollFactor(0, 0).setDepth(-20);
    this.screenLayer('st-clouds-far', off, 220, 0.04, 4, -19, 0.6);
    this.screenLayer('st-hills', off - 20, 130, 0.08, 0, -18);
    this.add.image(0, 0, 'st-water').setOrigin(0, 0).setScrollFactor(0, 0).setDepth(-17);
    [[130, 0.2, 14], [215, 0.32, -18], [300, 0.5, 22], [385, 0.7, -26], [470, 0.95, 30]].forEach(([y, factor, speed], i) =>
      this.screenLayer('st-waves', off + y, 36, factor, speed, -14 + i * 0.1, 0.5 + i * 0.1));
  }

  private addCheerer(x: number, y: number, i: number): void {
    const bird = this.add.image(x, y, 'st-bird').setScrollFactor(0.3, 0).setDepth(-5);
    this.cheerers.push(bird);
    if (prefersReducedMotion()) return;
    this.tweens.add({ targets: bird, y: y + 14, duration: 1400 + i * 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: bird, scaleY: 0.7, duration: 240 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private buildBanks(): void {
    const bank = (x: number, flip: boolean): void => {
      this.add.image(x, HOME_Y + 14, this.kit.stone).setScale(2.2, 1.3).setFlipX(flip).setDepth(5);
    };
    bank(this.homeX - 10, false);
    bank(START_X + (STEPS + 1) * STEP_DX + 40, true);
    const endX = START_X + (STEPS + 1) * STEP_DX + 40;
    this.gate = this.add.image(endX + 90, HOME_Y - 10, gateTexture(this, this.kit.river ? '#c9a06a' : '#ffffff', this.kit.river ? '#6a4a2a' : '#8fb0e0', this.kit.gate as 'cloud' | 'wood'))
      .setOrigin(0.5, 1).setDepth(6).setScale(0.9);
    this.glow = this.add.circle(endX + 90, HOME_Y - 110, 70, 0xfff3a6, 0).setDepth(5);
  }

  private buildHud(): void {
    const off = EXTRA_HEIGHT / 2;
    const row = new Phaser.GameObjects.Container(this, 480, off + 30);
    const gap = 40;
    for (let i = 0; i < STEPS; i++) {
      const t = this.add.text((i - (STEPS - 1) / 2) * gap, 0, this.kit.label(i), textStyle(22, '#ffffff', true, { stroke: '#7445c5', strokeThickness: 5 }))
        .setOrigin(0.5).setAlpha(0.35);
      this.strip.push(t);
      row.add(t);
    }
    this.add.existing(row);
    row.setDepth(100);
    pinToScreen(row);
    const back = makeButton(this, 58, off + 36, 84, 64, '🗺', () => this.leave(), { color: 0x8f53b5, fontSize: 28 });
    back.setDepth(100);
    pinToScreen(back);
  }

  update(_time: number, delta: number): void {
    if (!this.drifts.length) return;
    const sx = this.cameras.main.scrollX;
    const calm = prefersReducedMotion();
    for (const d of this.drifts) {
      if (!calm) d.base += d.speed * delta / 1000;
      d.sprite.tilePositionX = (d.base + sx * d.factor) * RES;
    }
  }

  // ---------------------------------------------------------------- play

  private say(line: string): Promise<boolean> {
    return loadPrefs().narration ? speak(line, 0.95) : Promise.resolve(false);
  }

  private showBubble(): void {
    const off = EXTRA_HEIGHT / 2;
    const b = this.add.container(480, off + 96);
    const inner = new Phaser.GameObjects.Text(this, 0, 0, this.kit.bubble, textStyle(26, '#ffffff', true, { stroke: '#7445c5', strokeThickness: 7 })).setOrigin(0.5);
    b.add(inner);
    b.setDepth(100);
    pinToScreen(b);
    this.bubble = b;
  }

  private hideBubble(): void {
    const b = this.bubble;
    if (!b) return;
    this.bubble = undefined;
    this.tweens.add({ targets: b, alpha: 0, duration: 300, onComplete: () => b.destroy() });
  }

  /** Put out the next three stones: one with the right letter or number and two others. */
  private showChoices(): void {
    const k = this.crossed;
    const others = shuffle(Array.from({ length: STEPS }, (_, i) => i).filter(i => i !== k)).slice(0, 2);
    const values = shuffle([k, ...others]);
    const lanes = shuffle(LANES);
    const x = START_X + (k + 1) * STEP_DX;
    const calm = prefersReducedMotion();
    this.choices = values.map((value, i) => {
      const cx = x + (i - 1) * 10 * (k % 2 ? 1 : -1);
      const cy = lanes[i];
      const stone = this.add.container(cx, cy).setDepth(10).setSize(STONE_W + 20, STONE_H + 10);
      const bob = new Phaser.GameObjects.Container(this, 0, 0);
      const img = new Phaser.GameObjects.Image(this, 0, 0, this.kit.stone);
      const txt = new Phaser.GameObjects.Text(this, 0, -6, this.kit.label(value), textStyle(58, '#ffffff', true, { stroke: this.kit.ink, strokeThickness: 9 })).setOrigin(0.5);
      bob.add([img, txt]);
      stone.add(bob);
      stone.setInteractive({ useHandCursor: true });
      const focus: Focusable = {
        target: stone, w: STONE_W, h: STONE_H,
        label: () => `Stone ${this.kit.label(value)}`,
        activate: () => this.pick(value)
      };
      stone.on('pointerup', () => this.pick(value));
      if (!calm) {
        stone.setScale(0);
        this.tweens.add({ targets: stone, scale: 1, duration: 360, delay: 120 + i * 90, ease: 'Back.easeOut' });
        this.tweens.add({ targets: bob, y: 4, duration: 1100 + i * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      return { value, stone, bob, txt, focus, x: cx, y: cy };
    });
    this.choices.sort((a, b) => a.y - b.y);
    this.choices.forEach((c, i) => this.nav.add(c.focus, i === 0));
    this.wrongHere = 0;
    this.busy = false;
    if (k === 0) this.showBubble();
  }

  private pick(value: number): void {
    if (this.busy || this.state !== 'playing') return;
    const c = this.choices.find(ch => ch.value === value);
    if (!c) return;
    if (value === this.crossed) this.hop(c);
    else this.wrong(c);
  }

  private wrong(c: Choice): void {
    play('gentle');
    void this.say(this.kit.line(c.value));
    this.wrongHere++;
    if (!prefersReducedMotion()) {
      this.tweens.killTweensOf(c.bob);
      c.bob.setPosition(0, 0).setAngle(0);
      this.tweens.add({ targets: c.bob, angle: { from: -10, to: 10 }, duration: 90, yoyo: true, repeat: 2, ease: 'Sine.easeInOut', onComplete: () => c.bob.setAngle(0) });
      this.tweens.add({ targets: c.stone, y: c.y + 14, duration: 200, yoyo: true, ease: 'Sine.easeInOut', delay: 80 });
    }
    if (this.wrongHere === 2) this.hint();
  }

  /** After a couple of misses, the right stone glows and wiggles (no pressure, no penalty). */
  private hint(): void {
    const right = this.choices.find(ch => ch.value === this.crossed);
    if (!right) return;
    this.time.delayedCall(700, () => {
      if (this.state === 'playing' && !this.busy && this.choices.includes(right)) void this.say(NARRATION.stonesWhich);
    });
    if (prefersReducedMotion()) { burst(this, right.x, right.y, 6, 'sparkle-gold', 40); return; }
    this.tweens.add({ targets: right.stone, scale: 1.14, duration: 380, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' });
    burst(this, right.x, right.y - 30, 8, 'sparkle-gold', 40);
  }

  private hop(c: Choice): void {
    this.busy = true;
    stopSpeech();
    for (const ch of this.choices) this.nav.remove(ch.focus);
    this.hideBubble();
    const calm = prefersReducedMotion();
    const fromX = this.lyla.x, fromY = this.lyla.y;
    const toX = c.x, toY = c.y - FEET;
    const base = this.lylaScale;
    const land = (): void => this.land(c);
    play('jump');
    this.lyla.setTexture('lyla-jump');
    if (calm) {
      this.lyla.setPosition(toX, toY);
      this.time.delayedCall(150, land);
      return;
    }
    this.tweens.add({
      targets: this.lyla, scaleX: base * 1.12, scaleY: base * 0.84, duration: 90, ease: 'Sine.easeOut',
      onComplete: () => {
        this.lyla.setScale(base * 0.92, base * 1.1);
        this.tweens.addCounter({
          from: 0, to: 1, duration: 560, ease: 'Sine.easeInOut',
          onUpdate: tw => {
            const t = tw.getValue() ?? 0;
            this.lyla.x = fromX + (toX - fromX) * t;
            this.lyla.y = fromY + (toY - fromY) * t - Math.sin(Math.PI * t) * 110;
            this.lyla.setScale(base * (0.92 + 0.08 * t), base * (1.1 - 0.1 * t));
          },
          onComplete: land
        });
      }
    });
  }

  private land(c: Choice): void {
    const calm = prefersReducedMotion();
    const base = this.lylaScale;
    this.crossed++;
    this.homeX = c.x;
    this.homeY = c.y;
    this.tweens.add({ targets: c.txt, alpha: 0.35, duration: 300 });
    this.lyla.setPosition(c.x, c.y - FEET).setTexture('lyla-stand');
    this.strip[this.crossed - 1]?.setAlpha(1).setColor('#ffe066');
    const cue = this.say(this.kit.line(c.value));
    play('pop');
    burst(this, c.x, c.y - 10, 8, 'sparkle', 60);
    this.cheer(c.x, c.y);
    if (!calm) {
      this.lyla.setScale(base * 1.2, base * 0.8);
      this.tweens.add({ targets: this.lyla, scaleX: base, scaleY: base, duration: 320, ease: 'Back.easeOut' });
      this.tweens.add({ targets: c.stone, y: c.y + 10, duration: 130, yoyo: true, ease: 'Sine.easeOut' });
    } else {
      this.lyla.setScale(base);
    }
    // The other stones drift away; the one Lyla chose stays behind as part of the path.
    for (const ch of this.choices) {
      if (ch === c) { this.tweens.killTweensOf(ch.bob); ch.bob.setPosition(0, 0); continue; }
      if (calm) { ch.stone.destroy(); continue; }
      this.tweens.add({ targets: ch.stone, alpha: 0, scale: 0.6, y: ch.y + 30, duration: 450, onComplete: () => ch.stone.destroy() });
    }
    if (FLOWER_STEPS.has(this.crossed)) {
      this.addFlowers(1);
      play('flower');
      plusOne(this, c.x, c.y - 120);
      flowerShower(this, c.x, c.y - 70);
    }
    this.panTo(c.x - CAM_LEAD);
    const choices = this.choices;
    const last = this.crossed >= STEPS;
    const delay = last ? (calm ? 500 : 1100) : (calm ? 200 : 650);
    this.time.delayedCall(delay, () => {
      void cue.then(() => {
        if (!this.sys.isActive() || this.state !== 'playing' || this.choices !== choices) return;
        if (last) this.crossToGate();
        else this.showChoices();
      });
    });
  }

  private panTo(x: number): void {
    const cam = this.cameras.main;
    if (prefersReducedMotion()) { cam.scrollX = x; return; }
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, scrollX: x, duration: 650, ease: 'Sine.easeInOut' });
  }

  /** Birds flap up, or fish leap out of the river, to celebrate a landing. */
  private cheer(x: number, y: number): void {
    if (prefersReducedMotion()) return;
    if (!this.kit.river) {
      const bird = this.cheerers[this.crossed % this.cheerers.length];
      if (!bird) return;
      this.tweens.add({ targets: bird, angle: { from: -25, to: 0 }, scale: { from: 1.5, to: 1 }, duration: 500, ease: 'Back.easeOut' });
      burst(this, this.cameras.main.scrollX + bird.x, bird.y, 5, 'sparkle', 60);
      return;
    }
    for (const dx of [-90, 90]) {
      const fish = this.add.image(x + dx, y + 55, 'st-fish').setDepth(8);
      const dir = dx < 0 ? 1 : -1;
      this.tweens.addCounter({
        from: 0, to: 1, duration: 800, ease: 'Linear',
        onUpdate: tw => {
          const t = tw.getValue() ?? 0;
          fish.x = x + dx + dir * 60 * t;
          fish.y = y + 55 - Math.sin(Math.PI * t) * 90;
          fish.setAngle(dir * (-50 + 100 * t));
          fish.setFlipX(dir < 0);
        },
        onComplete: () => { burst(this, fish.x, fish.y, 5, 'sparkle', 8); fish.destroy(); }
      });
    }
  }

  private crossToGate(): void {
    const endX = START_X + (STEPS + 1) * STEP_DX + 40;
    const calm = prefersReducedMotion();
    this.panTo(endX - 520);
    const base = this.lylaScale;
    const toX = endX - 30, toY = HOME_Y + 14 - FEET - 4;
    const fromX = this.lyla.x, fromY = this.lyla.y;
    const arrive = (): void => {
      this.lyla.setPosition(toX, toY).setTexture('lyla-cheer').setScale(base);
      play('portal');
      playCheer();
      this.say(NARRATION.stonesDone);
      this.celebrate(endX);
      this.time.delayedCall(calm ? 900 : 2400, () => { void this.finishWithSpelling(); });
    };
    play('jump');
    this.lyla.setTexture('lyla-jump');
    if (calm) { arrive(); return; }
    this.tweens.addCounter({
      from: 0, to: 1, duration: 650, ease: 'Sine.easeInOut',
      onUpdate: tw => {
        const t = tw.getValue() ?? 0;
        this.lyla.x = fromX + (toX - fromX) * t;
        this.lyla.y = fromY + (toY - fromY) * t - Math.sin(Math.PI * t) * 120;
      },
      onComplete: arrive
    });
  }

  private celebrate(endX: number): void {
    flowerShower(this, endX, HOME_Y - 40);
    if (this.glow && !prefersReducedMotion()) {
      this.glow.setAlpha(0.7);
      this.tweens.add({ targets: this.glow, scale: 1.5, alpha: 0.2, duration: 500, yoyo: true, repeat: 2 });
    }
    if (this.gate && !prefersReducedMotion()) this.tweens.add({ targets: this.gate, angle: { from: -4, to: 4 }, duration: 140, yoyo: true, repeat: 3, onComplete: () => this.gate?.setAngle(0) });
    if (!prefersReducedMotion()) {
      this.tweens.add({ targets: this.lyla, y: this.lyla.y - 24, duration: 220, yoyo: true, repeat: 3, ease: 'Quad.easeOut' });
    }
    for (const bird of this.cheerers) this.tweens.add({ targets: bird, angle: { from: -20, to: 20 }, duration: 160, yoyo: true, repeat: 5 });
  }

  debugSolve(): void {
    if (this.state !== 'playing') return;
    this.busy = true;
    this.tweens.killAll();
    for (const k of Array.from({ length: STEPS }, (_, i) => i)) if (k >= this.crossed && FLOWER_STEPS.has(k + 1)) this.addFlowers(1);
    this.crossed = STEPS;
    void this.finishWithSpelling();
  }
}
