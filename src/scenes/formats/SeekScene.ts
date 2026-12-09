/** Seek-and-find: Lyla asks for things by sound or letter, hidden in a painted scene (levels 6, 14, 16). */
import Phaser from 'phaser';
import { EXTRA_HEIGHT, LOGICAL_HEIGHT, setupCamera } from '../../game/hidpi';
import { circle, makeTexture } from '../../game/art';
import { burst, makeBubble, makeButton, makeItemPicture, textStyle } from '../../game/ui';
import { plusOne } from '../../game/juice';
import { FormatScene } from '../../game/levelFlow';
import { SEEK_COMMON, SEEK_LEVELS, seekPrompt, type SeekItem, type SeekLevel, type SeekRound } from '../../game/seekData';
import { loadPrefs, prefersReducedMotion } from '../../audio/prefs';
import { speak } from '../../audio/speech';

/** One load attempt per painted background per session; failures keep the procedural backdrop. */
const attempted = new Set<string>();

const HIT = 92;
const GOLD = 0xffd75e;

interface Spot {
  item: SeekItem;
  node: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Arc;
  done: boolean;
}

function gearTexture(scene: Phaser.Scene): void {
  makeTexture(scene, 'seek-gear', 104, 104, ctx => {
    const c = 52;
    ctx.fillStyle = '#b07a1e';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.save(); ctx.translate(c, c); ctx.rotate(a);
      ctx.beginPath(); ctx.roundRect(-8, -50, 16, 20, 4); ctx.fill(); ctx.restore();
    }
    circle(ctx, c, c, 40); ctx.fillStyle = '#e0a63a'; ctx.fill();
    ctx.strokeStyle = '#7a4d10'; ctx.lineWidth = 3; ctx.stroke();
    circle(ctx, c, c, 28); ctx.fillStyle = '#f6d37a'; ctx.fill();
    ctx.strokeStyle = '#a8761c'; ctx.lineWidth = 2; ctx.stroke();
  });
}

export class SeekScene extends FormatScene {
  private cfg!: SeekLevel;
  private root!: Phaser.GameObjects.Container;
  private itemLayer!: Phaser.GameObjects.Container;
  private bubble?: Phaser.GameObjects.Container;
  private pips: Phaser.GameObjects.Image[] = [];
  private pipRow!: Phaser.GameObjects.Container;
  private spots: Spot[] = [];
  private roundIndex = 0;
  private found = 0;
  private misses = 0;
  private busy = false;
  private awarded = 0;
  private focus = -1;
  private ring?: Phaser.GameObjects.Arc;

  constructor() {
    super('FormatSeek');
  }

  init(): void {
    super.init();
    this.roundIndex = 0; this.found = 0; this.misses = 0; this.busy = false; this.awarded = 0;
    this.focus = -1; this.spots = []; this.pips = []; this.bubble = undefined;
  }

  private get round(): SeekRound { return this.cfg.rounds[this.roundIndex]; }
  private get top(): number { return 46 - EXTRA_HEIGHT / 2; }
  private get bottom(): number { return 494 + EXTRA_HEIGHT / 2; }

  protected buildFormat(): void {
    this.cfg = SEEK_LEVELS.find(l => l.levelId === this.level.id) ?? SEEK_LEVELS[0];
    setupCamera(this).setBackgroundColor(`#${this.cfg.fallback[0].toString(16).padStart(6, '0')}`);
    gearTexture(this);
    this.root = this.add.container(0, 0);
    this.buildBackdrop();
    this.itemLayer = this.add.container(0, 0).setDepth(5);
    this.root.add(this.itemLayer);

    const lyla = this.add.image(62, this.bottom - 6, 'lyla-cheer');
    lyla.setScale(96 / lyla.height).setDepth(8);
    this.pipRow = this.add.container(480, this.bottom).setDepth(8);
    const again = makeButton(this, 862, this.bottom, 170, 56, '🔊 Again', () => this.sayPrompt(), { color: 0x8f53b5, fontSize: 21 });
    again.setDepth(8);
    this.root.add([lyla, this.pipRow, again]);

    this.setupKeys();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.busy = true; });
    this.cameras.main.fadeIn(300);
    this.startRound();
  }

  /** Painted background (lazy-loaded once) over a procedural gradient that also fills the 4:3 side bands. */
  private buildBackdrop(): void {
    const [a, b] = this.cfg.fallback;
    const g = this.add.graphics().setDepth(0);
    g.fillGradientStyle(a, a, b, b, 1);
    g.fillRect(0, -EXTRA_HEIGHT / 2, 960, LOGICAL_HEIGHT);
    this.root.add(g);
    const key = this.cfg.art;
    const show = (): void => {
      if (!this.sys.isActive() || !this.textures.exists(key)) return;
      const img = this.add.image(480, 270, key).setDepth(1);
      const src = this.textures.get(key).getSourceImage() as { width: number; height: number };
      img.setScale(960 / src.width, 540 / src.height);
      this.root.add(img);
      this.root.sendToBack(img);
      this.root.sendToBack(g);
    };
    if (this.textures.exists(key)) { show(); return; }
    if (attempted.has(key)) return;
    attempted.add(key);
    this.load.image(key, `${import.meta.env.BASE_URL}art/seek/${key.replace('seek-', '')}.jpg`);
    this.load.once(Phaser.Loader.Events.COMPLETE, show);
  }

  private say(text: string): Promise<boolean> {
    return loadPrefs().narration ? speak(text, 1) : Promise.resolve(false);
  }

  private wait(ms: number): Promise<void> {
    return new Promise(res => this.time.delayedCall(ms, () => res()));
  }

  private sayPrompt(): void {
    void this.say(seekPrompt(this.level.id, this.roundIndex));
  }

  private startRound(): void {
    const r = this.round;
    this.found = 0; this.misses = 0; this.focus = -1; this.ring?.destroy(); this.ring = undefined;
    this.bubble?.destroy();
    const text = seekPrompt(this.level.id, this.roundIndex);
    // Leave the moon at the top right uncovered even on shorter screens.
    const meadow = this.cfg.levelId === 6;
    const bubble = makeBubble(this, meadow ? 430 : 480, this.top + 6, text, meadow ? 530 : 600, false, r.clue ? 48 : 0).setDepth(9);
    if (r.clue) bubble.add(makeItemPicture(this, r.clue, -262, 0, 40, 24));
    this.root.add(bubble);
    this.bubble = bubble;
    this.buildPips(r.items.filter(i => i.target).length);
    this.spots = r.items.map((item, i) => this.makeSpot(item, i));
    this.load.start();
    this.busy = false;
    this.sayPrompt();
  }

  private buildPips(n: number): void {
    this.pipRow.removeAll(true);
    this.pips = [];
    for (let i = 0; i < n; i++) {
      const p = this.add.image((i - (n - 1) / 2) * 44, 0, 'sparkle-gold').setScale(1.3).setTint(0x9a8aae).setAlpha(0.8);
      this.pipRow.add(p);
      this.pips.push(p);
    }
  }

  private makeSpot(item: SeekItem, order: number): Spot {
    const kind = this.round.kind;
    const glow = this.add.circle(0, 0, 40, 0xffffff, kind === 'signs' ? 0 : 0.3);
    const parts: Phaser.GameObjects.GameObject[] = [glow];
    if (kind === 'items') {
      if (item.picture) parts.push(makeItemPicture(this, item.picture, 0, 2, 76, 56));
    } else if (kind === 'signs') {
      glow.setFillStyle(0xffffff, 0);
      parts.push(this.add.text(0, 0, item.letter ?? '', textStyle(60, '#4a2a10', true, { stroke: '#f6dba8', strokeThickness: 4 })).setOrigin(0.5));
    } else {
      glow.setFillStyle(0xffffff, 0.12);
      parts.push(this.add.image(0, 0, 'seek-gear'));
      parts.push(this.add.text(0, 0, item.letter ?? '', textStyle(42, '#5a3708', true, { stroke: '#fff3cf', strokeThickness: 4 })).setOrigin(0.5));
    }
    const node = this.add.container(item.x, item.y, parts);
    const k = item.scale ?? 1;
    node.setScale(k).setSize(kind === 'signs' ? 140 : HIT, kind === 'signs' ? 100 : HIT).setInteractive({ useHandCursor: true });
    const spot: Spot = { item, node, glow, done: false };
    node.on('pointerup', () => this.tap(spot));
    this.itemLayer.add(node);
    if (!prefersReducedMotion()) {
      node.setScale(0).setAlpha(0);
      this.tweens.add({ targets: node, scale: k, alpha: 1, duration: 320, delay: 90 * order, ease: 'Back.easeOut' });
      this.tweens.add({
        targets: glow, alpha: { from: 0.55, to: 1 }, scale: { from: 1, to: 1.14 }, duration: 1100 + order * 130, yoyo: true,
        repeat: -1, ease: 'Sine.easeInOut'
      });
    }
    return spot;
  }

  private nextTarget(): Spot | undefined {
    return this.spots.find(s => s.item.target && !s.done);
  }

  private tap(spot: Spot): void {
    if (this.busy || spot.done || this.state !== 'playing') return;
    const r = this.round;
    const correct = spot.item.target && (!r.ordered || this.nextTarget() === spot);
    if (!correct) { this.wrong(spot); return; }
    this.right(spot);
  }

  private wrong(spot: Spot): void {
    this.misses++;
    const n = spot.node;
    if (prefersReducedMotion()) {
      spot.glow.setFillStyle(0xff9ab0, 0.7);
      this.time.delayedCall(350, () => spot.glow.setFillStyle(0xffffff, 0.3));
    } else {
      this.tweens.add({ targets: n, angle: { from: -14, to: 14 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => n.setAngle(0) });
    }
    void this.say(SEEK_COMMON.retry);
    if (this.misses >= 2) this.hintTarget();
  }

  /** After two wrong taps the right one pulses brightly. A gentle nudge, never a penalty. */
  private hintTarget(): void {
    const t = this.nextTarget();
    if (!t) return;
    t.glow.setFillStyle(GOLD, 0.75);
  }

  private right(spot: Spot): void {
    spot.done = true;
    this.found++;
    this.misses = 0;
    spot.node.disableInteractive();
    spot.glow.setFillStyle(GOLD, 0.9);
    const { x, y } = spot.item;
    if (prefersReducedMotion()) {
      this.pips[this.found - 1]?.clearTint();
    } else {
      burst(this, x, y, 10, 'sparkle-gold', 60);
      plusOne(this, x, y, '★');
      this.tweens.add({ targets: spot.node, scale: (spot.item.scale ?? 1) * 1.35, duration: 180, yoyo: true, ease: 'Sine.easeOut' });
      this.slotGear(spot);
      const pip = this.pips[this.found - 1];
      pip?.clearTint();
      if (pip) this.tweens.add({ targets: pip, scale: { from: 2.2, to: 1.3 }, duration: 300, ease: 'Back.easeOut' });
    }
    if (prefersReducedMotion()) this.slotGear(spot);
    this.pips[this.found - 1]?.clearTint().setAlpha(1);
    const total = this.pips.length;
    const complete = this.found >= total;
    this.busy = true;
    const line = this.round.foundLine?.(spot.item, this.found);
    void (async () => {
      await Promise.all([line ? this.say(line) : Promise.resolve(false), this.wait(1100)]);
      if (!this.sys.isActive() || this.state !== 'playing') return;
      if (!complete) { this.busy = false; this.refocus(); return; }
      this.finishRound();
    })();
  }

  /** A found gear spins into its socket in the clock wall. */
  private slotGear(spot: Spot): void {
    const to = this.cfg.sockets?.[this.found - 1];
    if (this.round.kind !== 'gears' || !to) return;
    if (prefersReducedMotion()) { spot.node.setPosition(to[0], to[1]).setScale(0.7); return; }
    this.tweens.add({ targets: spot.node, x: to[0], y: to[1], scale: 0.7, angle: 360, delay: 250, duration: 650, ease: 'Cubic.easeInOut' });
  }

  private async finishRound(): Promise<void> {
    const r = this.round;
    this.addFlowers(r.flowers);
    this.awarded += r.flowers;
    const last = this.roundIndex + 1 >= this.cfg.rounds.length;
    if (r.kind === 'gears' && !prefersReducedMotion()) {
      this.spots.forEach(s => this.tweens.add({ targets: s.node, angle: 720, duration: 1400, ease: 'Sine.easeInOut' }));
    }
    await Promise.all([this.say(SEEK_COMMON.roundDone), this.wait(1500)]);
    if (!this.sys.isActive() || this.state !== 'playing') return;
    if (last) { void this.finishWithSpelling(); return; }
    this.clearItems();
    this.roundIndex++;
    this.startRound();
  }

  private clearItems(): void {
    this.tweens.killTweensOf(this.spots.flatMap(s => [s.node, s.glow]));
    this.spots.forEach(s => s.node.destroy());
    this.spots = [];
  }

  // Keyboard: Tab / arrows move a focus ring over the things to find, Enter / Space taps.
  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const move = (d: number, e?: KeyboardEvent): void => { e?.preventDefault(); this.moveFocus(d); };
    kb.on('keydown-TAB', (e: KeyboardEvent) => move(e.shiftKey ? -1 : 1, e));
    kb.on('keydown-RIGHT', () => move(1));
    kb.on('keydown-DOWN', () => move(1));
    kb.on('keydown-LEFT', () => move(-1));
    kb.on('keydown-UP', () => move(-1));
    const activate = (e: KeyboardEvent): void => { e.preventDefault(); const s = this.spots[this.focus]; if (s) this.tap(s); };
    kb.on('keydown-ENTER', activate);
    kb.on('keydown-SPACE', activate);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private moveFocus(d: number): void {
    const open = this.spots.map((s, i) => ({ s, i })).filter(o => !o.s.done);
    if (!open.length) return;
    const at = open.findIndex(o => o.i === this.focus);
    this.focus = at === -1 ? open[d > 0 ? 0 : open.length - 1].i : open[(at + d + open.length) % open.length].i;
    this.refocus();
  }

  private refocus(): void {
    const s = this.spots[this.focus];
    if (!s || s.done) { this.ring?.setVisible(false); return; }
    if (!this.ring) {
      this.ring = this.add.circle(0, 0, 52, 0xffffff, 0).setStrokeStyle(5, 0xc0307a, 1).setDepth(7);
      this.root.add(this.ring);
    }
    this.ring.setVisible(true).setPosition(s.node.x, s.node.y);
  }

  debugSolve(): void {
    if (this.state !== 'playing') return;
    this.busy = true;
    this.addFlowers(this.cfg.rounds.reduce((n, r) => n + r.flowers, 0) - this.awarded);
    void this.finishWithSpelling();
  }
}
