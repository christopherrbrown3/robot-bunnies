import Phaser from 'phaser';
import { EXTRA_HEIGHT, LOGICAL_HEIGHT, RES, setupCamera } from '../../game/hidpi';
import { makeButton, makePanel, pinToScreen, textStyle, burst } from '../../game/ui';
import { FormatScene } from '../../game/levelFlow';
import { ParallaxLayer, THEMES, addGround, ensureThemeArt, preloadIllustration, type ThemeKey } from '../../game/themes';
import { gateTexture } from '../../game/art';
import { plusOne, flowerShower } from '../../game/juice';
import { play } from '../../audio/sfx';
import { speak } from '../../audio/speech';
import { NARRATION } from '../../audio/narrationLines';
import { loadPrefs, prefersReducedMotion } from '../../audio/prefs';

/** Lane Run: Lyla auto-runs along a three-lane path to the gate; the player only picks lanes. */

const LANE_Y = [338, 408, 478];
const LANE_SCALE = [0.8, 0.9, 1];
const LYLA_X = 330;
const SPEED = 210; // px per second, constant
const GAP_START = 170, GAP_MIN = 90, GAP_MAX = 380;

interface Flavor {
  chaser: 'monkey' | 'tiger';
  obstacles: string[];
  chaserLine: string;
  line: string;
}

export const FLAVORS: Partial<Record<ThemeKey, Flavor>> = {
  zoo: { chaser: 'monkey', obstacles: ['🍌', '🧺', '🎈', '🥥'], chaserLine: 'Ooh ooh!', line: NARRATION.runnerZoo },
  castle: { chaser: 'tiger', obstacles: ['🛡️', '👑', '🪑', '🏺'], chaserLine: 'Grrr... hehe!', line: NARRATION.runnerCastle }
};

interface Thing { obj: Phaser.GameObjects.GameObject & { x: number; y: number }; lane: number; x: number; kind: 'flower' | 'block'; done: boolean }

export class RunnerScene extends FormatScene {
  private flavor!: Flavor;
  private theme!: ThemeKey;
  private far?: ParallaxLayer;
  private groundRows: Phaser.GameObjects.TileSprite[] = [];
  private lyla!: Phaser.GameObjects.Image;
  private chaser!: Phaser.GameObjects.Image;
  private things: Thing[] = [];
  private gate?: Phaser.GameObjects.Image;
  private lane = 1;
  private prevLane = 1;
  private laneY = LANE_Y[1];
  private dist = 0;
  private trackLen = 12000;
  private gateX = 0;
  private gap = GAP_START;
  private bump = 0;
  private collected = 0;
  private running = false;
  private arrived = false;
  private frameT = 0;
  private hud!: Phaser.GameObjects.Text;
  private progressDot!: Phaser.GameObjects.Image;
  private swipe: { x: number; y: number } | null = null;

  constructor() {
    super('FormatRunner');
  }

  init(): void {
    super.init();
    this.things = [];
    this.groundRows = [];
    this.lane = 1; this.prevLane = 1; this.laneY = LANE_Y[1];
    this.dist = 0; this.gap = GAP_START; this.bump = 0; this.collected = 0;
    this.running = false; this.arrived = false; this.far = undefined; this.gate = undefined;
    this.swipe = null;
  }

  protected buildFormat(): void {
    this.theme = this.level.play.scene;
    this.flavor = FLAVORS[this.theme] ?? FLAVORS.zoo!;
    setupCamera(this).setBackgroundColor('#ffe9a8');
    if (this.textures.exists(`painted-scenery-${this.theme}`) || this.theme !== 'zoo' && this.theme !== 'castle') { this.build(); return; }
    // The painted backdrop loads lazily; the procedural one is the fallback if it fails.
    let built = false;
    const go = (): void => { if (!built && this.scene.isActive()) { built = true; this.build(); } };
    this.load.once('complete', go);
    this.load.once('loaderror', go);
    preloadIllustration(this, this.theme);
    this.time.delayedCall(1500, go);
    this.load.start();
  }

  private build(): void {
    const theme = THEMES[this.theme];
    const art = ensureThemeArt(this, this.theme, true);
    const painted = art.far.startsWith('painted-scenery-');
    this.trackLen = Math.round(this.level.play.length * 1.7);
    this.gateX = this.trackLen;

    this.far = new ParallaxLayer(this, art.far, LOGICAL_HEIGHT / 2, -50);
    this.far.set(0);
    if (!painted) this.add.image(0, 180, art.mid).setOrigin(0, 0.5).setScrollFactor(0).setDepth(-40).setAlpha(0.9);
    // Path: three rows of ground tiles, back to front, so the lanes read as a road.
    for (let i = 0; i < 6; i++) {
      this.groundRows.push(addGround(this, art.ground, 480, 302 + 70 * i, 960).setDepth(-20 + i));
    }
    // Soft lane dividers.
    for (const y of [(LANE_Y[0] + LANE_Y[1]) / 2 + 36, (LANE_Y[1] + LANE_Y[2]) / 2 + 36]) {
      this.add.rectangle(480, y, 960, 3, 0xffffff, 0.3).setDepth(-5);
    }
    this.add.image(480, 505 + EXTRA_HEIGHT / 2, art.fg).setDepth(500).setAlpha(0.95);

    this.lyla = this.add.image(LYLA_X, this.laneY, 'lyla-run0').setOrigin(0.5, 0.93);
    this.chaser = this.add.image(LYLA_X - this.gap, this.laneY, this.flavor.chaser).setOrigin(0.5, 0.95);
    if (this.flavor.chaser === 'tiger') this.chaser.setScale(0.8);
    this.layoutThings();
    this.gate = this.add.image(0, LANE_Y[1] + 52, gateTexture(this, theme.gate.main, theme.gate.dark, theme.gate.style)).setOrigin(0.5, 1).setDepth(300);
    this.updateThings();
    this.buildHud();
    this.buildInput();
    this.showIntro();
  }

  /** A deterministic string of flower trails and friendly obstacles along the track. */
  private layoutThings(): void {
    let seed = (this.level.play.layoutSeed ?? this.level.id * 7) + 3;
    const rnd = (): number => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    let x = 700;
    while (x < this.trackLen - 700) {
      const kind = rnd();
      const next = Math.floor(rnd() * 3);
      if (kind < 0.55) {
        // A trail of flowers that stays in one lane.
        for (let i = 0; i < 4; i++) this.addThing('flower', next, x + i * 90);
        x += 4 * 90 + 190;
      } else {
        // An obstacle in one lane, flowers in another.
        const other = (next + 1 + Math.floor(rnd() * 2)) % 3;
        this.addThing('block', next, x);
        for (let i = -1; i <= 1; i++) this.addThing('flower', other, x + i * 90);
        x += 420;
      }
    }
  }

  private addThing(kind: Thing['kind'], lane: number, x: number): void {
    const s = LANE_SCALE[lane];
    let obj: Thing['obj'];
    if (kind === 'flower') {
      obj = this.add.image(0, 0, ['flower', 'flower-b', 'flower-c'][Math.floor(x / 90) % 3]).setScale(1.05 * s).setOrigin(0.5, 1);
    } else {
      const e = this.flavor.obstacles[Math.floor(x / 420) % this.flavor.obstacles.length];
      obj = this.add.text(0, 0, e, textStyle(Math.round(64 * s), '#000000', false)).setOrigin(0.5, 1);
    }
    this.things.push({ obj, lane, x, kind, done: false });
  }

  private buildHud(): void {
    const root = this.add.container(0, 0).setDepth(800);
    const pill = makePanel(this, 120, 48, 190, 60);
    const icon = this.add.image(68, 48, 'flower-icon').setScale(1.2);
    this.hud = this.add.text(105, 48, '× 0', textStyle(30, '#c0307a')).setOrigin(0, 0.5);
    // Progress strip along the top.
    const bar = this.add.rectangle(560, 48, 460, 10, 0xffffff, 0.8).setStrokeStyle(2, 0x8f6fc0, 1);
    const flag = this.add.image(790, 40, 'flower-icon').setScale(1.1);
    this.progressDot = this.add.image(330, 40, 'lyla-stand').setScale(0.28).setOrigin(0.5, 0.8);
    const back = makeButton(this, 905, 48, 80, 56, '🗺', () => this.leave(), { color: 0x8f53b5, fontSize: 26 });
    root.add([pill, icon, this.hud, bar, flag, this.progressDot, back]);
    pinToScreen(root);
    // Big lane buttons stacked in the top-right corner, in the sky above every lane, for fingers and keyboards alike.
    const up = makeButton(this, 905, 134, 80, 80, '▲', () => this.moveLane(-1), { color: 0x7445c5, fontSize: 34 });
    const down = makeButton(this, 905, 224, 80, 80, '▼', () => this.moveLane(1), { color: 0x7445c5, fontSize: 34 });
    up.setDepth(810); down.setDepth(810);
    pinToScreen(up); pinToScreen(down);
  }

  private buildInput(): void {
    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.moveLane(-1));
    kb?.on('keydown-W', () => this.moveLane(-1));
    kb?.on('keydown-DOWN', () => this.moveLane(1));
    kb?.on('keydown-S', () => this.moveLane(1));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.swipe = { x: p.x, y: p.y }; });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const s = this.swipe;
      this.swipe = null;
      if (!s || !this.running) return;
      const dx = p.x - s.x, dy = p.y - s.y;
      if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) { this.moveLane(dy < 0 ? -1 : 1); return; }
      if (Math.abs(dx) > 30 || Math.abs(dy) > 30) return;
      if (this.input.hitTestPointer(p).length) return;
      this.moveLane(p.y < this.scale.height / 2 ? -1 : 1);
    });
  }

  private moveLane(d: number): void {
    if (!this.running || this.arrived) return;
    const next = Phaser.Math.Clamp(this.lane + d, 0, 2);
    if (next === this.lane) { this.wobble(this.lyla); return; }
    this.prevLane = this.lane;
    this.lane = next;
    play('tap');
  }

  private wobble(o: Phaser.GameObjects.Image): void {
    if (prefersReducedMotion()) return;
    this.tweens.add({ targets: o, angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => o.setAngle(0) });
  }

  private showIntro(): void {
    const g = this.add.container(0, 0).setDepth(900);
    const dim = this.add.rectangle(480, 270, 960, 540 + 2 * EXTRA_HEIGHT, 0x1e1238, 0.35).setInteractive();
    const panel = makePanel(this, 480, 250, 640, 300);
    const title = this.add.text(480, 150, this.level.title, textStyle(36, '#6e3b9d')).setOrigin(0.5);
    const how = this.add.text(480, 235, 'Tap the top or bottom of the screen,\nswipe, or press ▲ ▼ to change lanes.\nPick up flowers and keep ahead!',
      textStyle(24, '#3d2560', true, { align: 'center' })).setOrigin(0.5);
    const chase = this.add.image(250, 340, this.flavor.chaser).setScale(this.flavor.chaser === 'tiger' ? 0.55 : 0.7).setOrigin(0.5, 1);
    const lyla = this.add.image(710, 345, 'lyla-stand').setScale(0.8).setOrigin(0.5, 1);
    const go = makeButton(this, 480, 330, 240, 72, 'Run! ▶', () => {
      g.destroy();
      this.running = true;
      if (loadPrefs().narration) void speak(this.flavor.line, 1);
    }, { color: 0x7445c5, fontSize: 32 });
    g.add([dim, panel, title, how, chase, lyla, go]);
    pinToScreen(g);
    if (!prefersReducedMotion()) this.tweens.add({ targets: go, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.input.keyboard?.once('keydown-ENTER', () => { if (g.active) go.emit('pointerdown'); if (g.active) go.emit('pointerup'); });
  }

  update(_t: number, dtMs: number): void {
    if (!this.lyla || !this.running) return;
    const dt = Math.min(dtMs, 50) / 1000;
    if (!this.arrived) {
      this.dist += SPEED * dt;
      if (this.dist >= this.gateX - 330) this.arrive();
    }
    this.advance(dt);
  }

  private advance(dt: number): void {
    const targetY = LANE_Y[this.lane];
    this.laneY += (targetY - this.laneY) * Math.min(1, dt * 14);
    this.lyla.y = this.laneY;
    const laneIdx = Phaser.Math.Clamp((this.laneY - LANE_Y[0]) / 70, 0, 2);
    const sc = Phaser.Math.Linear(LANE_SCALE[0], LANE_SCALE[2], laneIdx / 2);
    this.lyla.setScale(sc).setDepth(this.laneY);
    this.lyla.x = LYLA_X - this.bump;
    this.bump *= Math.pow(0.002, dt);
    // Run cycle.
    this.frameT += dt;
    const f = this.arrived ? 'stand' : `run${Math.floor(this.frameT * 9) % 4}`;
    this.lyla.setTexture(`lyla-${f}`);
    // Chaser trails behind, gaining a little when Lyla is slow and falling back as she collects.
    const want = LYLA_X - this.gap - this.bump;
    this.chaser.x += (want - this.chaser.x) * Math.min(1, dt * 4);
    this.chaser.y += (this.laneY - this.chaser.y) * Math.min(1, dt * 5);
    const hop = prefersReducedMotion() ? 0 : Math.abs(Math.sin(this.frameT * 8)) * 8;
    this.chaser.setDepth(this.chaser.y - 1).setScale(sc * (this.flavor.chaser === 'tiger' ? 0.8 : 0.95));
    this.chaser.setOrigin(0.5, 0.95 + (prefersReducedMotion() ? 0 : -hop / 120));
    // Scenery.
    this.far?.set(this.dist * 0.2);
    for (const r of this.groundRows) r.tilePositionX = this.dist * RES;
    this.updateThings();
    this.progressDot.x = 330 + 460 * Phaser.Math.Clamp(this.dist / (this.gateX - 330), 0, 1);
  }

  private updateThings(): void {
    const sx = (x: number): number => LYLA_X + (x - this.dist);
    for (const t of this.things) {
      const x = sx(t.x);
      const visible = x > -80 && x < 1040;
      const o = t.obj as unknown as Phaser.GameObjects.Image;
      o.setVisible(visible && !t.done);
      if (!visible || t.done) continue;
      o.x = x;
      o.y = LANE_Y[t.lane] + (t.kind === 'flower' ? -8 : 6);
      o.setDepth(LANE_Y[t.lane] + (t.kind === 'flower' ? -1 : 0));
      if (!this.arrived && t.lane === this.nearLane() && Math.abs(x - this.lyla.x) < 42) this.hit(t);
    }
    if (this.gate) {
      const gx = sx(this.gateX);
      this.gate.x = gx;
      this.gate.setVisible(gx < 1100);
    }
  }

  private nearLane(): number {
    return Phaser.Math.Clamp(Math.round((this.laneY - LANE_Y[0]) / 70), 0, 2);
  }

  private hit(t: Thing): void {
    const o = t.obj as unknown as Phaser.GameObjects.Image;
    if (t.kind === 'flower') {
      t.done = true;
      this.collected++;
      this.hud.setText(`× ${this.collected}`);
      this.gap = Math.min(GAP_MAX, this.gap + 24);
      play('flower');
      plusOne(this, o.x, o.y - 30);
      burst(this, o.x, o.y - 30, 5, 'sparkle-gold', 60);
      return;
    }
    // A friendly bump: the obstacle wobbles, Lyla is bounced back to the lane she came from.
    t.done = true;
    this.bump = 70;
    this.gap = Math.max(GAP_MIN, this.gap - 38);
    this.lane = this.prevLane !== this.lane ? this.prevLane : (this.lane === 1 ? 0 : 1);
    this.wobble(this.lyla);
    play('tap');
    const x = o.x, y = o.y;
    const ghost = this.add.text(x, y, (o as unknown as Phaser.GameObjects.Text).text, textStyle(48, '#000000', false)).setOrigin(0.5, 1).setDepth(700);
    this.tweens.add({ targets: ghost, y: y - 60, angle: 40, alpha: 0, duration: 600, onComplete: () => ghost.destroy() });
    const oops = this.add.text(this.lyla.x, this.lyla.y - 130, 'Boing!', textStyle(26, '#c0307a', true, { stroke: '#ffffff', strokeThickness: 6 })).setOrigin(0.5).setDepth(700);
    this.tweens.add({ targets: oops, y: oops.y - 30, alpha: 0, duration: 700, onComplete: () => oops.destroy() });
  }

  private arrive(): void {
    this.arrived = true;
    this.tweens.add({ targets: this, dist: this.gateX - 330, duration: 400 });
    // The chaser slips back, giggling, while the gate swings open.
    this.gap = GAP_MAX + 200;
    const say = this.add.text(LYLA_X - 160, this.lyla.y - 150, this.flavor.chaserLine, textStyle(24, '#3d2560', true, { stroke: '#ffffff', strokeThickness: 6 })).setOrigin(0.5).setDepth(700);
    this.tweens.add({ targets: say, alpha: 0, delay: 1400, duration: 400, onComplete: () => say.destroy() });
    this.time.delayedCall(700, () => this.finishRun());
  }

  private finishRun(): void {
    if (this.state !== 'playing') return;
    this.running = false;
    const n = Phaser.Math.Clamp(Math.ceil(this.collected / 6), 1, 6);
    this.addFlowers(n);
    flowerShower(this, LYLA_X, this.lyla.y - 40);
    this.time.delayedCall(prefersReducedMotion() ? 100 : 900, () => void this.finishWithSpelling());
  }

  debugSolve(): void {
    if (this.state !== 'playing') return;
    this.running = true;
    this.arrived = true;
    this.collected = Math.max(this.collected, 6);
    this.finishRun();
  }
}
