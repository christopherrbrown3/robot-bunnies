/** Small, optional feedback effects ("juice"). Everything here is skipped under reduced motion. */
import Phaser from 'phaser';
import { prefersReducedMotion } from '../audio/prefs';
import { FONT, burst } from './ui';
import { RES } from './hidpi';

/** Bouncy "+1" that pops above a picked-up flower and drifts up. */
export function plusOne(scene: Phaser.Scene, x: number, y: number, label = '+1'): void {
  if (prefersReducedMotion()) return;
  const t = scene.add.text(x, y - 20, label, {
    fontFamily: FONT, fontSize: '26px', color: '#c0307a', fontStyle: 'bold',
    stroke: '#ffffff', strokeThickness: 6, resolution: RES
  }).setOrigin(0.5).setDepth(70).setScale(0.3);
  scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 500, delay: 180, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
}

/** A gentle shower of flowers drifting up and out around a point, plus a sparkle burst. */
export function flowerShower(scene: Phaser.Scene, x: number, y: number): void {
  if (prefersReducedMotion()) return;
  burst(scene, x, y, 12, 'sparkle-gold', 60);
  const keys = ['flower', 'flower-b', 'flower-c'];
  for (let i = 0; i < 9; i++) {
    const f = scene.add.image(x + (i - 4) * 14, y + 10, keys[i % 3]).setDepth(60).setScale(0.2).setAlpha(0.95);
    scene.tweens.add({
      targets: f, x: x + (i - 4) * 40 + (Math.random() - 0.5) * 20, y: y - 90 - Math.random() * 70,
      scale: 0.5, angle: (i % 2 ? 1 : -1) * (30 + Math.random() * 60), duration: 700 + i * 40,
      delay: i * 45, ease: 'Cubic.easeOut'
    });
    scene.tweens.add({ targets: f, alpha: 0, duration: 400, delay: 900 + i * 45, onComplete: () => f.destroy() });
  }
}

/** A soft expanding ring, used for checkpoints. */
export function sparkleRing(scene: Phaser.Scene, x: number, y: number, color = 0xffd75e): void {
  if (prefersReducedMotion()) return;
  const ring = scene.add.circle(x, y, 14, color, 0).setStrokeStyle(4, color, 0.8).setDepth(59);
  scene.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 650, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
}

/** Tracks consecutive flower pickups; the streak relaxes after a short gap. */
export class FlowerStreak {
  private n = 0;
  private last = -99999;
  next(now: number): number {
    this.n = now - this.last < 1400 ? this.n + 1 : 0;
    this.last = now;
    return this.n;
  }
}
