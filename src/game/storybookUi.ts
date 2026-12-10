/**
 * Storybook look for the title and map: warm cream paper, ink plum, raspberry,
 * teal and gold. Ink-outlined "letterpress" buttons, note cards, painted
 * fallbacks for the cover, and keyboard focus for every control on these
 * screens (Tab / arrows to move, Enter / Space to press, Escape to close).
 */
import Phaser from 'phaser';
import { play } from '../audio/sfx';
import { prefersReducedMotion } from '../audio/prefs';
import { UPDATE_READY_EVENT, installUpdate, isUpdateReady } from '../updates';
import { circle, lin, makeTexture, rad, roundRect, star } from './art';
import { EXTRA_HEIGHT, LOGICAL_HEIGHT } from './hidpi';
import { FONT, MIN_BUTTON_HIT_SIZE, textStyle } from './ui';

export const INK = 0x3a1d47;
export const INK_CSS = '#3a1d47';
export const CREAM = 0xfbf1dc;
export const CREAM_CSS = '#fbf1dc';
export const PAPER = 0xf4e4c4;
export const RASPBERRY = 0xc22a5e;
export const RASPBERRY_CSS = '#c22a5e';
export const TEAL = 0x1d7f86;
export const TEAL_CSS = '#1d7f86';
export const GOLD = 0xe0a92e;
export const GOLD_CSS = '#e0a92e';
export const PLUM_SOFT = 0x6a4a78;
export const PLUM_SOFT_CSS = '#6a4a78';

/** Storybook serif for headings; body copy and buttons keep the rounded UI font. */
export const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

/** Half the extra height a 4:3 screen adds above and below the 960×540 design area. */
export const BAND = EXTRA_HEIGHT / 2;

/** Lighten (amt > 0) or darken (amt < 0) a colour. */
function shade(c: number, amt: number): string {
  const ch = (v: number): number => Math.round(Math.max(0, Math.min(255, amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${ch((c >> 16) & 255)},${ch((c >> 8) & 255)},${ch(c & 255)})`;
}

export function serifStyle(size: number, color = INK_CSS, extra: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.Types.GameObjects.Text.TextStyle {
  return textStyle(size, color, true, { fontFamily: SERIF, ...extra });
}

/** Deterministic pseudo-random numbers, so painted textures look the same every time. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, dark: string, light: string, count: number): void {
  const r = seeded(7);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 3 ? dark : light;
    ctx.globalAlpha = 0.05 + r() * 0.07;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ backdrops

/** Cream storybook paper filling the whole screen, with an inked double border. Key: 'sb-paper'. */
export function paperTexture(scene: Phaser.Scene): string {
  const key = `sb-paper-${LOGICAL_HEIGHT}`;
  const w = 960, h = LOGICAL_HEIGHT;
  makeTexture(scene, key, w, h, ctx => {
    ctx.fillStyle = '#f6e9cf'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rad(ctx, w / 2, h * 0.45, w * 0.62, [[0, 'rgba(255,250,236,0.9)'], [0.7, 'rgba(255,250,236,0)'], [1, 'rgba(160,110,70,0.18)']]);
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, '#7a5230', '#ffffff', 2600);
    // Double ink rule with little corner flourishes.
    ctx.strokeStyle = INK_CSS; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.5;
    roundRect(ctx, 7, 7, w - 14, h - 14, 14); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.lineWidth = 1.2;
    roundRect(ctx, 13, 13, w - 26, h - 26, 10); ctx.stroke();
    ctx.globalAlpha = 0.8;
    for (const [cx, cy, sx, sy] of [[13, 13, 1, 1], [w - 13, 13, -1, 1], [13, h - 13, 1, -1], [w - 13, h - 13, -1, -1]]) {
      ctx.strokeStyle = RASPBERRY_CSS; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + sx * 16, cy + sy * 16, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = GOLD_CSS; circle(ctx, cx + sx * 16, cy + sy * 16, 2.6); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  return key;
}

/** A plum wash over the cover's left half so the title and buttons always read. */
export function scrimTexture(scene: Phaser.Scene): string {
  const key = `sb-scrim-${LOGICAL_HEIGHT}`;
  makeTexture(scene, key, 640, LOGICAL_HEIGHT, ctx => {
    ctx.fillStyle = lin(ctx, 0, 0, 640, 0, [[0, 'rgba(30,12,40,0.78)'], [0.55, 'rgba(30,12,40,0.5)'], [1, 'rgba(30,12,40,0)']]);
    ctx.fillRect(0, 0, 640, LOGICAL_HEIGHT);
  });
  return key;
}

/**
 * A painted stand-in for the cover illustration (dusk sky, pink castle on a
 * hill, open dark space on the left), used when the cover can't load: before
 * the art is added, offline on first launch, or on a browser that can't decode it.
 * Lyla is added by the title scene as a sprite in front of the castle.
 */
export function fallbackCoverTexture(scene: Phaser.Scene): string {
  const key = `sb-cover-fallback-${LOGICAL_HEIGHT}`;
  const w = 960, h = LOGICAL_HEIGHT, t = BAND; // t: where the 540-tall design area starts
  makeTexture(scene, key, w, h, ctx => {
    ctx.fillStyle = lin(ctx, 0, 0, 0, h, [[0, '#1c0c2a'], [0.45, '#3f1a4e'], [0.72, '#8a2f5c'], [1, '#c45a6a']]);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = lin(ctx, 0, 0, w, 0, [[0, 'rgba(20,8,30,0.55)'], [0.55, 'rgba(20,8,30,0)']]);
    ctx.fillRect(0, 0, w, h);
    // Stars.
    const r = seeded(23);
    for (let i = 0; i < 140; i++) {
      const x = r() * w, y = r() * (t + 360);
      ctx.globalAlpha = 0.35 + r() * 0.55; ctx.fillStyle = r() > 0.85 ? GOLD_CSS : CREAM_CSS;
      circle(ctx, x, y, 0.6 + r() * 1.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const [x, y, s] of [[612, t + 70, 7], [520, t + 150, 5], [930, t + 200, 6], [700, t + 34, 4]]) {
      ctx.fillStyle = GOLD_CSS; star(ctx, x, y, s, s * 0.28, 4); ctx.fill();
    }
    // Moon with a soft glow.
    ctx.fillStyle = rad(ctx, 850, t + 86, 90, [[0, 'rgba(255,220,140,0.35)'], [1, 'rgba(255,220,140,0)']]);
    ctx.fillRect(740, t - 10, 220, 200);
    ctx.fillStyle = '#ffe6a8'; circle(ctx, 850, t + 86, 32); ctx.fill();
    ctx.fillStyle = 'rgba(200,150,90,0.25)'; circle(ctx, 840, t + 78, 6); ctx.fill(); circle(ctx, 860, t + 98, 4); ctx.fill();
    // Far hills (teal), then the castle hill.
    const hills = (base: number, amp: number, freq: number, phase: number, fill: string | CanvasGradient): void => {
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, base - Math.sin(x / freq + phase) * amp - Math.sin(x / (freq * 0.37)) * amp * 0.3);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    hills(t + 420, 18, 130, 1, '#1f5a63');
    hills(t + 448, 14, 90, 2.4, '#16434d');
    ctx.beginPath(); ctx.moveTo(470, h); ctx.bezierCurveTo(560, t + 420, 640, t + 372, 720, t + 372);
    ctx.bezierCurveTo(820, t + 372, 900, t + 410, 960, t + 430); ctx.lineTo(960, h); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, t + 372, 0, h, [[0, '#2c7a6e'], [1, '#123a3f']]); ctx.fill();
    // The hot pink castle.
    const pink = lin(ctx, 640, 0, 800, 0, [[0, '#f58bbd'], [0.6, '#e85a9a'], [1, '#c43d7e']]);
    const roof = (x: number, y: number, hw: number, hgt: number): void => {
      ctx.beginPath(); ctx.moveTo(x - hw, y); ctx.lineTo(x, y - hgt); ctx.lineTo(x + hw, y); ctx.closePath();
      ctx.fillStyle = RASPBERRY_CSS; ctx.fill(); ctx.strokeStyle = INK_CSS; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = GOLD_CSS; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - hgt); ctx.lineTo(x, y - hgt - 16); ctx.stroke();
      ctx.fillStyle = GOLD_CSS; ctx.beginPath(); ctx.moveTo(x, y - hgt - 16); ctx.lineTo(x + 12, y - hgt - 12); ctx.lineTo(x, y - hgt - 8); ctx.closePath(); ctx.fill();
    };
    const block = (x: number, y: number, bw: number, bh: number): void => {
      ctx.fillStyle = pink; ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = INK_CSS; ctx.lineWidth = 2; ctx.strokeRect(x, y, bw, bh);
    };
    block(650, t + 262, 140, 116);
    for (let x = 650; x < 790; x += 20) { ctx.fillStyle = pink; ctx.fillRect(x, t + 250, 12, 13); ctx.strokeStyle = INK_CSS; ctx.strokeRect(x, t + 250, 12, 13); }
    block(626, t + 214, 40, 164); block(774, t + 214, 40, 164); block(700, t + 188, 40, 76);
    roof(646, t + 214, 26, 54); roof(794, t + 214, 26, 54); roof(720, t + 188, 26, 62);
    // Glowing windows and the door.
    const glow = (x: number, y: number, ww: number, wh: number): void => {
      ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.moveTo(x, y + wh); ctx.lineTo(x, y + ww / 2); ctx.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); ctx.lineTo(x + ww, y + wh); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK_CSS; ctx.lineWidth = 1.5; ctx.stroke();
    };
    glow(638, t + 240, 16, 24); glow(786, t + 240, 16, 24); glow(712, t + 206, 16, 24); glow(680, t + 290, 14, 22); glow(746, t + 290, 14, 22);
    ctx.fillStyle = '#5a2140'; ctx.beginPath(); ctx.moveTo(704, t + 378); ctx.lineTo(704, t + 342); ctx.arc(720, t + 342, 16, Math.PI, 0); ctx.lineTo(736, t + 378); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK_CSS; ctx.stroke();
    // A winding path down to the front.
    ctx.beginPath(); ctx.moveTo(706, t + 378); ctx.bezierCurveTo(690, t + 430, 800, t + 460, 770, h); ctx.lineTo(860, h);
    ctx.bezierCurveTo(880, t + 460, 744, t + 420, 734, t + 378); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, t + 378, 0, h, [[0, '#f2d7a6'], [1, '#c99a68']]); ctx.fill();
    // Foreground meadow with tiny flowers.
    hills(t + 492, 8, 70, 0.6, '#0f2f36');
    const fr = seeded(5);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = ['#ff7ab0', GOLD_CSS, CREAM_CSS, '#5fc7c0'][i % 4];
      circle(ctx, fr() * w, t + 494 + fr() * (h - t - 494), 1.6 + fr() * 1.6); ctx.fill();
    }
    grain(ctx, w, h, '#000000', '#ffffff', 2400);
  });
  return key;
}

/** Fit a cover image over the whole screen, cropping more from the open left side than from the art on the right. */
export function placeCover(image: Phaser.GameObjects.Image): void {
  const w = image.width, h = image.height;
  const scale = Math.max(960 / w, LOGICAL_HEIGHT / h);
  const dw = w * scale, dh = h * scale;
  image.setOrigin(0, 0).setDisplaySize(dw, dh);
  image.setPosition(-(dw - 960) * 0.65, -BAND - (dh - LOGICAL_HEIGHT) / 2);
}

// ------------------------------------------------------------------ controls

/** Anything the keyboard can focus and press. */
export interface Focusable {
  target: Phaser.GameObjects.Container;
  w: number;
  h: number;
  round?: boolean;
  label: () => string;
  activate: () => void;
}

export interface StoryButton extends Focusable {
  setLabel(text: string): void;
}

export interface StoryButtonOptions {
  fill?: number;
  textColor?: string;
  fontSize?: number;
  serif?: boolean;
  /** Spoken/announced label when the visible one is an emoji. */
  ariaLabel?: string;
}

function buttonFace(scene: Phaser.Scene, w: number, h: number, fill: number, pressed: boolean): string {
  const key = `sb-btn-${w}x${h}-${fill.toString(16)}-${pressed ? 1 : 0}`;
  const r = Math.min(18, h / 2 - 2), lip = 5, m = 4;
  makeTexture(scene, key, w + m * 2, h + m * 2 + lip, ctx => {
    const y = m + (pressed ? lip - 1 : 0);
    roundRect(ctx, m, m + lip, w, h, r); ctx.fillStyle = INK_CSS; ctx.fill();
    roundRect(ctx, m, y, w, h, r);
    ctx.fillStyle = lin(ctx, 0, y, 0, y + h, [[0, shade(fill, 0.14)], [1, shade(fill, -0.08)]]); ctx.fill();
    ctx.strokeStyle = INK_CSS; ctx.lineWidth = 2.5; ctx.stroke();
    // A fine inner rule, like an inked plate.
    roundRect(ctx, m + 5, y + 5, w - 10, h - 10, Math.max(4, r - 4));
    ctx.strokeStyle = 'rgba(255,248,232,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  });
  return key;
}

/** An ink-outlined storybook button that fires on release (pointer still over it). */
export function makeStoryButton(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number,
  label: string, onTap: () => void, opts: StoryButtonOptions = {}
): StoryButton {
  const fill = opts.fill ?? RASPBERRY;
  const normal = buttonFace(scene, w, h, fill, false);
  const pressed = buttonFace(scene, w, h, fill, true);
  // Texture: 4px margin all round plus a 5px ink lip below; offset so the face is centred.
  const face = scene.add.image(0, 2.5, normal);
  const text = scene.add.text(0, 0, label, textStyle(opts.fontSize ?? 22, opts.textColor ?? CREAM_CSS, true, {
    align: 'center', fontFamily: opts.serif ? SERIF : FONT,
    shadow: { offsetX: 0, offsetY: 1.5, color: 'rgba(30,10,40,0.35)', blur: 2, fill: true }
  })).setOrigin(0.5);
  const container = scene.add.container(x, y, [face, text]);
  container.setSize(Math.max(w, MIN_BUTTON_HIT_SIZE), Math.max(h, MIN_BUTTON_HIT_SIZE)).setInteractive({ useHandCursor: true });
  let armed = false;
  const show = (down: boolean): void => { face.setTexture(down ? pressed : normal); text.y = down ? 4 : 0; };
  container.on('pointerdown', () => { armed = true; show(true); });
  container.on('pointerout', () => { armed = false; show(false); });
  container.on('pointerup', () => {
    show(false);
    if (!armed) return;
    armed = false;
    play('tap');
    onTap();
  });
  return {
    target: container, w, h,
    label: () => opts.ariaLabel ?? text.text,
    activate: () => {
      show(true);
      scene.time.delayedCall(110, () => { if (container.active) show(false); });
      play('tap');
      onTap();
    },
    setLabel: (s: string) => { text.setText(s); }
  };
}

/** A cream note card with a raspberry ribbon, for short messages. */
export function makeStoryNote(scene: Phaser.Scene, x: number, y: number, message: string, width = 420): Phaser.GameObjects.Container {
  const text = scene.add.text(0, 4, message, serifStyle(21, INK_CSS, { align: 'center', wordWrap: { width: width - 48 } })).setOrigin(0.5);
  const h = Math.max(70, text.height + 40);
  const g = scene.add.graphics();
  g.fillStyle(INK, 0.35).fillRoundedRect(-width / 2 + 4, -h / 2 + 6, width, h, 14);
  g.fillStyle(CREAM, 1).fillRoundedRect(-width / 2, -h / 2, width, h, 14);
  g.lineStyle(2.5, INK, 1).strokeRoundedRect(-width / 2, -h / 2, width, h, 14);
  g.lineStyle(1, RASPBERRY, 0.6).strokeRoundedRect(-width / 2 + 6, -h / 2 + 6, width - 12, h - 12, 10);
  g.fillStyle(RASPBERRY, 1).fillRect(-26, -h / 2 - 6, 52, 14);
  g.lineStyle(2, INK, 1).strokeRect(-26, -h / 2 - 6, 52, 14);
  const note = scene.add.container(x, y, [g, text]);
  if (!prefersReducedMotion()) {
    note.setScale(0.92).setAlpha(0);
    scene.tweens.add({ targets: note, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  }
  return note;
}

/** A small gold ornament: rule, diamond, rule. */
export function drawOrnament(scene: Phaser.Scene, x: number, y: number, half: number, color = GOLD): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.lineStyle(1.5, color, 0.9).lineBetween(-half, 0, -10, 0).lineBetween(10, 0, half, 0);
  g.fillStyle(color, 1).fillPoints([new Phaser.Math.Vector2(0, -6), new Phaser.Math.Vector2(6, 0), new Phaser.Math.Vector2(0, 6), new Phaser.Math.Vector2(-6, 0)], true);
  g.fillCircle(-half - 4, 0, 2).fillCircle(half + 4, 0, 2);
  return g;
}

// ------------------------------------------------------------------ keyboard focus

/** A screen-reader-only live region that names the focused control. */
function announce(text: string): void {
  let el = document.getElementById('sb-live');
  if (!el) {
    el = document.createElement('p');
    el.id = 'sb-live';
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;';
    document.body.appendChild(el);
  }
  el.textContent = text;
}

/** A DOM dialog (Parent Corner, practice summary, spelling panel) or form field owns the keyboard. */
function domHasKeyboard(event: KeyboardEvent): boolean {
  if (document.querySelector('[role="dialog"]:not([hidden])')) return true;
  const t = event.target as HTMLElement | null;
  return !!t && t !== document.body && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || t.isContentEditable);
}

interface Layer { items: Focusable[]; index: number; onEscape?: () => void }

/**
 * Keyboard navigation for a menu scene. Tab / Shift+Tab or the arrow keys move
 * a gold focus ring through the controls in the order they were added; Enter
 * or Space presses the focused one; Escape closes the top layer (an overlay).
 * The ring only shows once the keyboard is used, and hides again on a tap.
 */
export class FocusNav {
  private layers: Layer[] = [{ items: [], index: -1 }];
  private ring: Phaser.GameObjects.Graphics;
  private visible = false;

  constructor(private scene: Phaser.Scene) {
    this.ring = scene.add.graphics().setDepth(1000).setVisible(false);
    const onKey = (e: KeyboardEvent): void => this.onKey(e);
    window.addEventListener('keydown', onKey);
    const hide = (): void => { this.visible = false; this.ring.setVisible(false); };
    scene.input.on('pointerdown', hide);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, () => this.draw());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKey);
      scene.input.off('pointerdown', hide);
    });
  }

  private get top(): Layer { return this.layers[this.layers.length - 1]; }

  add(item: Focusable, preferred = false): Focusable {
    this.top.items.push(item);
    if (preferred) this.top.index = this.top.items.length - 1;
    return item;
  }

  remove(item: Focusable): void {
    for (const layer of this.layers) {
      const k = layer.items.indexOf(item);
      if (k < 0) continue;
      layer.items.splice(k, 1);
      if (layer.index >= layer.items.length) layer.index = layer.items.length - 1;
    }
  }

  /** Focus this item (shows the ring only if the keyboard is in use). */
  focus(item: Focusable): void {
    const k = this.top.items.indexOf(item);
    if (k >= 0) this.top.index = k;
  }

  /** Start an overlay: only its controls take focus until popLayer. */
  pushLayer(onEscape?: () => void): void { this.layers.push({ items: [], index: -1, onEscape }); }

  popLayer(): void { if (this.layers.length > 1) this.layers.pop(); }

  private live(): Focusable[] {
    return this.top.items.filter(i => i.target.active && i.target.visible && i.target.input?.enabled !== false);
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.scene.sys.isActive() || domHasKeyboard(e)) return;
    const items = this.live();
    const layer = this.top;
    const step = (d: number): void => {
      if (!items.length) return;
      const cur = items.indexOf(layer.items[layer.index]);
      const next = !this.visible && cur >= 0 ? cur : ((cur < 0 ? (d > 0 ? -1 : 0) : cur) + d + items.length) % items.length;
      layer.index = layer.items.indexOf(items[next]);
      this.visible = true;
      announce(items[next].label());
    };
    switch (e.key) {
      case 'Tab': e.preventDefault(); step(e.shiftKey ? -1 : 1); break;
      case 'ArrowRight': case 'ArrowDown': e.preventDefault(); step(1); break;
      case 'ArrowLeft': case 'ArrowUp': e.preventDefault(); step(-1); break;
      case 'Enter': case ' ': {
        const item = layer.items[layer.index];
        if (!item || !items.includes(item)) { if (e.key === ' ') e.preventDefault(); step(1); break; }
        e.preventDefault();
        if (e.repeat) break;
        this.visible = true;
        item.activate();
        break;
      }
      case 'Escape':
        if (layer.onEscape) { e.preventDefault(); layer.onEscape(); }
        break;
    }
  }

  private draw(): void {
    const item = this.top.items[this.top.index];
    if (!this.visible || !item || !item.target.active || !item.target.visible) { this.ring.setVisible(false); return; }
    // World position (containers may sit inside an overlay container); the ring is drawn in world space too.
    const m = item.target.getWorldTransformMatrix();
    const x = m.tx, y = m.ty, sx = m.scaleX;
    const g = this.ring.clear().setVisible(true);
    if (item.round) {
      const r = (item.w / 2) * sx + 7;
      g.lineStyle(6, INK, 0.85).strokeCircle(x, y, r + 1);
      g.lineStyle(3.5, GOLD, 1).strokeCircle(x, y, r);
    } else {
      const w = item.w * sx + 14, h = item.h * sx + 16;
      g.lineStyle(6, INK, 0.85).strokeRoundedRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 4, 20);
      g.lineStyle(3.5, GOLD, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h + 2, 18);
    }
  }
}

/**
 * Storybook "new version" button: appears once an update has downloaded (also
 * while the screen is open), joins keyboard focus, and only installs from
 * menus, where progress is already saved.
 */
export function addStoryUpdateButton(scene: Phaser.Scene, nav: FocusNav, x: number, y: number, w: number): void {
  let button: StoryButton | undefined;
  const show = (): void => {
    if (button || !isUpdateReady() || !scene.sys.isActive()) return;
    let busy = false;
    button = makeStoryButton(scene, x, y, w, 50, '✨ New version! Update', () => {
      if (busy) return;
      busy = true;
      button?.setLabel('Updating… 🐰');
      button?.target.disableInteractive();
      installUpdate();
    }, { fill: TEAL, fontSize: 18 });
    button.target.setDepth(90);
    nav.add(button);
    if (!prefersReducedMotion()) scene.tweens.add({ targets: button.target, scale: 1.04, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  };
  show();
  window.addEventListener(UPDATE_READY_EVENT, show);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener(UPDATE_READY_EVENT, show));
}
