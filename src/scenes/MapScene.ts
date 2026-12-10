/** The storybook map: five chapters along one trail, discovery stamps, and the next thing to play. */
import Phaser from 'phaser';
import { COVER_HEIGHT, LOGICAL_HEIGHT, setupCamera } from '../game/hidpi';
import { burst, MIN_BUTTON_HIT_SIZE, textStyle } from '../game/ui';
import { circle, makeTexture, star } from '../game/art';
import { PARENT_EVENT, levels, refreshOnDataChange, startAdventure } from '../game/flow';
import { CAMPAIGN_LEVEL_COUNT, clearCampaign, getOrStartCampaign, type SavedCampaign } from '../spelling/campaign';
import { getActiveWeek, loadSpellingData } from '../spelling/store';
import { loadPrefs, prefersReducedMotion } from '../audio/prefs';
import { CUTSCENES, STORYBOOK_ORDER } from '../game/cutscenes';
import { actForLevel, storyActs, type StoryAct } from '../game/storyActs';
import { readDiscoveryStamps } from '../game/discoveries';
import { earnStickers } from '../game/stickers';
import {
  BAND, CREAM, CREAM_CSS, FocusNav, GOLD, INK, INK_CSS, PAPER, PLUM_SOFT, PLUM_SOFT_CSS, RASPBERRY, RASPBERRY_CSS, TEAL,
  addStoryUpdateButton, makeStoryButton, paperTexture, serifStyle, type Focusable
} from '../game/storybookUi';

const NODE_R = 27;
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Trail rows, spread a little further apart on taller (4:3) screens. */
function rowYs(): number[] {
  return [166 - BAND * 0.25, 254, 342 + BAND * 0.25];
}

/** Node positions: a snake of 8 / 8 / 7 across three rows. */
function trailPositions(count: number): Array<[number, number]> {
  const ys = rowYs();
  const out: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    if (i < 8) out.push([90 + i * 111, ys[0]]);
    else if (i < 16) out.push([867 - (i - 8) * 111, ys[1]]);
    else out.push([115 + (i - 16) * 120, ys[2]]);
  }
  return out;
}

type NodeState = 'done' | 'current' | 'locked';

function nodeTexture(scene: Phaser.Scene, state: NodeState, act: StoryAct): string {
  const key = `sb-node-${state}-${act.color.toString(16)}`;
  const s = NODE_R * 2 + 16, c = s / 2;
  makeTexture(scene, key, s, s, ctx => {
    // Ink drop shadow, then the medallion.
    circle(ctx, c, c + 3, NODE_R); ctx.fillStyle = 'rgba(58,29,71,0.35)'; ctx.fill();
    circle(ctx, c, c, NODE_R);
    ctx.fillStyle = state === 'done' ? hex(act.color) : state === 'current' ? CREAM_CSS : '#efdfbf';
    ctx.fill();
    if (state === 'current') {
      ctx.strokeStyle = hex(act.color); ctx.lineWidth = 6; circle(ctx, c, c, NODE_R - 3); ctx.stroke();
    }
    ctx.strokeStyle = INK_CSS; ctx.lineWidth = 2.5;
    if (state === 'locked') { ctx.globalAlpha = 0.45; ctx.setLineDash([4, 4]); }
    circle(ctx, c, c, NODE_R); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (state === 'done') {
      ctx.strokeStyle = 'rgba(251,241,220,0.55)'; ctx.lineWidth = 1.2; circle(ctx, c, c, NODE_R - 5); ctx.stroke();
    }
  });
  return key;
}

function generateMapBits(scene: Phaser.Scene): void {
  makeTexture(scene, 'sb-stamp', 18, 18, ctx => {
    ctx.fillStyle = hex(GOLD); star(ctx, 9, 9.5, 8, 3.8); ctx.fill();
    ctx.strokeStyle = INK_CSS; ctx.lineWidth = 1.4; ctx.stroke();
  });
  makeTexture(scene, 'sb-check', 22, 22, ctx => {
    circle(ctx, 11, 11, 9); ctx.fillStyle = hex(GOLD); ctx.fill(); ctx.strokeStyle = INK_CSS; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6.5, 11.5); ctx.lineTo(9.8, 14.5); ctx.lineTo(15.5, 7.5); ctx.lineWidth = 2.4; ctx.stroke();
  });
  makeTexture(scene, 'sb-halo', 110, 110, ctx => {
    const g = ctx.createRadialGradient(55, 55, 20, 55, 55, 55);
    g.addColorStop(0, 'rgba(255,205,90,0.7)'); g.addColorStop(1, 'rgba(255,205,90,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 110, 110);
  });
}

/** The dotted trail, coloured by chapter where Lyla has already walked. */
function trailTexture(scene: Phaser.Scene, pts: Array<[number, number]>, acts: StoryAct[], walked: number): string {
  const key = 'sb-trail';
  if (scene.textures.exists(key)) scene.textures.remove(key);
  // Covers the whole screen; the design area starts BAND down from its top.
  makeTexture(scene, key, 960, LOGICAL_HEIGHT, ctx => {
    ctx.translate(0, BAND);
    const segment = (i: number): void => {
      const [px, py] = pts[i - 1], [x, y] = pts[i];
      ctx.beginPath(); ctx.moveTo(px, py);
      if (py !== y) {
        const side = x > 480 ? 1 : -1;
        ctx.bezierCurveTo(px + side * 62, py, x + side * 62, y, x, y);
      } else ctx.lineTo(x, y);
    };
    ctx.lineCap = 'round';
    for (const [width, color] of [[24, 'rgba(58,29,71,0.28)'], [19, '#ead6b0']] as const) {
      for (let i = 1; i < pts.length; i++) { segment(i); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
    }
    for (let i = 1; i < pts.length; i++) {
      const done = i <= walked;
      segment(i);
      ctx.setLineDash([0.1, 12]); ctx.lineWidth = done ? 6 : 4;
      ctx.strokeStyle = done ? hex(actForLevel(i, acts).color) : 'rgba(58,29,71,0.35)';
      ctx.stroke(); ctx.setLineDash([]);
    }
  });
  return key;
}

export class MapScene extends Phaser.Scene {
  private infoChapter!: Phaser.GameObjects.Text;
  private infoTitle!: Phaser.GameObjects.Text;
  private infoSub!: Phaser.GameObjects.Text;
  private infoStatus!: Phaser.GameObjects.Text;
  private selectMark!: Phaser.GameObjects.Graphics;
  private overlay?: Phaser.GameObjects.Container;
  private nav!: FocusNav;

  constructor() {
    super('Map');
  }

  create(): void {
    setupCamera(this);
    refreshOnDataChange(this);
    this.overlay = undefined;
    let campaign: SavedCampaign;
    try {
      campaign = getOrStartCampaign();
      earnStickers(campaign.nextLevelIndex);
    } catch {
      this.scene.start('Title');
      window.dispatchEvent(new Event(PARENT_EVENT));
      return;
    }
    const week = getActiveWeek(loadSpellingData());
    const finished = campaign.nextLevelIndex >= CAMPAIGN_LEVEL_COUNT;
    const current = Math.min(campaign.nextLevelIndex, CAMPAIGN_LEVEL_COUNT - 1);
    const calm = prefersReducedMotion();
    const acts = storyActs(CAMPAIGN_LEVEL_COUNT);
    const stamps = new Set(readDiscoveryStamps());
    const nav = this.nav = new FocusNav(this);
    generateMapBits(this);

    this.add.image(480, 270, paperTexture(this));

    // Header.
    const hy = -BAND * 0.6;
    this.add.text(44, 38 + hy, "Lyla's Story Map", serifStyle(32, INK_CSS)).setOrigin(0, 0.5);
    this.add.text(46, 66 + hy, `${week?.label ?? ''} · Adventure #${campaign.runNumber + 1}`, serifStyle(15, PLUM_SOFT_CSS, { fontStyle: 'italic' })).setOrigin(0, 0.5);
    const flowers = campaign.totalFlowers + (campaign.level?.flowers ?? 0);
    const found = levels.filter(l => stamps.has(l.id)).length;
    const pillW = 176;
    const pill = this.add.graphics({ x: 924 - pillW, y: 22 + hy });
    pill.fillStyle(INK, 0.3).fillRoundedRect(2, 4, pillW, 40, 20);
    pill.fillStyle(CREAM, 1).fillRoundedRect(0, 0, pillW, 40, 20);
    pill.lineStyle(2.5, INK, 1).strokeRoundedRect(0, 0, pillW, 40, 20);
    this.add.image(924 - pillW + 26, 42 + hy, 'flower-icon').setScale(0.8);
    this.add.text(924 - pillW + 46, 42 + hy, String(flowers), textStyle(22, RASPBERRY_CSS)).setOrigin(0, 0.5);
    {
      this.add.image(924 - 62, 42 + hy, 'sb-stamp').setScale(1.2);
      this.add.text(924 - 46, 42 + hy, String(found), textStyle(22, INK_CSS)).setOrigin(0, 0.5);
    }
    addStoryUpdateButton(this, nav, 600, 40 + hy, 250);

    // Chapter tabs: the table of contents.
    const sy = 104 - BAND * 0.35;
    const tabW = 170, gap = (888 - tabW * acts.length) / Math.max(1, acts.length - 1);
    acts.forEach((act, k) => {
      const x = 36 + tabW / 2 + k * (tabW + gap);
      const doneCount = Math.max(0, Math.min(act.last + 1, campaign.nextLevelIndex) - act.first);
      const total = act.last - act.first + 1;
      const state: NodeState = doneCount >= total ? 'done' : current >= act.first && current <= act.last ? 'current' : 'locked';
      const g = this.add.graphics();
      g.fillStyle(INK, 0.28).fillRoundedRect(-tabW / 2 + 2, -20, tabW, 44, 12);
      g.fillStyle(state === 'done' ? act.color : state === 'current' ? CREAM : PAPER, 1).fillRoundedRect(-tabW / 2, -23, tabW, 44, 12);
      g.lineStyle(state === 'current' ? 3.5 : 2, state === 'current' ? act.color : INK, state === 'locked' ? 0.45 : 1).strokeRoundedRect(-tabW / 2, -23, tabW, 44, 12);
      const onAct = state === 'done' ? act.ink : INK_CSS;
      const kicker = this.add.text(0, -10, `CHAPTER ${act.numeral} · ${doneCount}/${total}`, textStyle(11, state === 'done' ? act.ink : act.deep, true)).setOrigin(0.5).setLetterSpacing(1);
      const name = this.add.text(0, 8, act.title, serifStyle(16, onAct)).setOrigin(0.5);
      if (name.width > tabW - 16) name.setScale((tabW - 16) / name.width);
      const tab = this.add.container(x, sy, [g, kicker, name]).setAlpha(state === 'locked' ? 0.75 : 1);
      tab.setSize(tabW, MIN_BUTTON_HIT_SIZE).setInteractive({ useHandCursor: true });
      // A chapter shows where Lyla is in it, or its first level.
      const pick = (): void => this.showInfo(Math.min(Math.max(act.first, current), act.last), campaign);
      tab.on('pointerup', pick);
      nav.add({ target: tab, w: tabW, h: 44, label: () => `Chapter ${act.numeral}: ${act.title}`, activate: pick });
    });

    // The trail and its level medallions.
    const pts = trailPositions(CAMPAIGN_LEVEL_COUNT);
    this.add.image(0, -BAND, trailTexture(this, pts, acts, finished ? CAMPAIGN_LEVEL_COUNT : current)).setOrigin(0, 0);
    this.selectMark = this.add.graphics().setDepth(5);
    const nodes: Focusable[] = [];
    pts.forEach(([x, y], i) => {
      const act = actForLevel(i, acts);
      const done = i < campaign.nextLevelIndex;
      const isCurrent = i === current && !finished;
      const state: NodeState = done ? 'done' : isCurrent ? 'current' : 'locked';
      if (isCurrent) {
        const halo = this.add.image(x, y, 'sb-halo');
        if (!calm) this.tweens.add({ targets: halo, scale: 1.18, alpha: 0.6, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      const face = this.add.image(0, 0, nodeTexture(this, state, act));
      const num = this.add.text(0, 0, String(i + 1), serifStyle(isCurrent ? 26 : 22, done ? act.ink : INK_CSS)).setOrigin(0.5).setAlpha(state === 'locked' ? 0.55 : 1);
      const parts: Phaser.GameObjects.GameObject[] = [face, num];
      if (done) parts.push(this.add.image(NODE_R - 6, -NODE_R + 6, 'sb-check'));
      // A gold stamp on the medallion once this level's discovery is found.
      if (stamps.has(levels[i].id)) parts.push(this.add.image(-NODE_R + 6, NODE_R - 6, 'sb-stamp').setScale(1.25));
      const node = this.add.container(x, y, parts).setSize(NODE_R * 2 + 20, NODE_R * 2 + 20);
      node.setInteractive(new Phaser.Geom.Circle(NODE_R + 10, NODE_R + 10, NODE_R + 12), Phaser.Geom.Circle.Contains);
      node.input!.cursor = 'pointer';
      const pick = (): void => this.showInfo(i, campaign);
      node.on('pointerup', pick);
      const item: Focusable = { target: node, w: NODE_R * 2, h: NODE_R * 2, round: true, label: () => `Level ${i + 1}: ${levels[i].title}`, activate: pick };
      nodes.push(item);

      if (isCurrent) {
        // Lyla waits on the trail just before her next page, facing the way she's walking
        // (rows are stacked, so standing on top of the medallion would cover the one above).
        const back = i >= 8 && i < 16 ? 1 : -1;
        const lx = x + back * 52;
        const shadow = this.add.image(lx, y + 10, 'shadow').setScale(0.4, 0.42).setAlpha(0.7);
        const lyla = this.add.image(lx, y + 12, 'lyla-stand').setOrigin(0.5, 1).setScale(0.4).setDepth(6).setFlipX(back > 0);
        if (!calm) {
          this.tweens.add({ targets: lyla, y: lyla.y - 6, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          this.tweens.add({ targets: shadow, scaleX: 0.32, alpha: 0.45, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }
      }
    });
    if (finished) {
      const [x, y] = pts[pts.length - 1];
      this.add.image(x + 54, y + 12, 'lyla-cheer').setOrigin(0.5, 1).setScale(0.42).setDepth(6);
    }

    // Info card for the selected level.
    const cy = 420 + BAND * 0.45;
    const card = this.add.graphics({ x: 24, y: cy - 30 });
    card.fillStyle(INK, 0.25).fillRoundedRect(3, 5, 584, 66, 12);
    card.fillStyle(CREAM, 1).fillRoundedRect(0, 0, 584, 66, 12);
    card.lineStyle(2, INK, 1).strokeRoundedRect(0, 0, 584, 66, 12);
    this.infoChapter = this.add.text(40, cy - 17, '', textStyle(11, INK_CSS, true)).setOrigin(0, 0.5).setLetterSpacing(1);
    this.infoStatus = this.add.text(592, cy - 17, '', textStyle(13, INK_CSS, true)).setOrigin(1, 0.5);
    this.infoTitle = this.add.text(40, cy + 2, '', serifStyle(21, INK_CSS)).setOrigin(0, 0.5);
    this.infoSub = this.add.text(40, cy + 22, '', textStyle(13, '#5a3f66', false)).setOrigin(0, 0.5);

    // Footer actions. Play always means the current level: later levels stay locked until it's done.
    const fy = 492 + BAND * 0.6;
    const label = campaign.level ? `▶  Continue Level ${current + 1}` : `▶  Play Level ${current + 1}`;
    const playBtn = makeStoryButton(this, 768, cy + 30, 330, 78, label, () => startAdventure(this), { fill: RASPBERRY, fontSize: 26 });
    this.add.text(768, cy - 26, 'Your next page', serifStyle(15, PLUM_SOFT_CSS, { fontStyle: 'italic' })).setOrigin(0.5);

    nav.add(playBtn, true);
    nodes.forEach(item => nav.add(item));
    nav.add(makeStoryButton(this, 86, fy, 112, 50, '🏠 Home', () => this.scene.start('Title'), { fill: PLUM_SOFT, fontSize: 18, ariaLabel: 'Home' }));
    nav.add(makeStoryButton(this, 218, fy, 136, 50, '📖 Stories', () => this.openStorybook(), { fill: TEAL, fontSize: 18, ariaLabel: 'Stories' }));
    nav.add(makeStoryButton(this, 358, fy, 124, 50, 'Stickers', () => this.scene.start('StickerBook'), { fill: RASPBERRY, fontSize: 18 }));
    nav.add(makeStoryButton(this, 504, fy, 140, 50, 'Grown-ups', () => window.dispatchEvent(new Event(PARENT_EVENT)), { fill: PLUM_SOFT, fontSize: 18 }));
    nav.add(makeStoryButton(this, 664, fy, 148, 50, '↺ Restart', () => this.confirmRestart(), { fill: PLUM_SOFT, fontSize: 18, ariaLabel: 'Restart the story from level 1' }));

    this.showInfo(current, campaign);
    if (campaign.nextLevelIndex === 0 && !campaign.level && campaign.runNumber > 0) burst(this, pts[0][0], pts[0][1], 10, 'sparkle-gold');
  }

  private showInfo(i: number, campaign: SavedCampaign): void {
    const level = levels[i];
    const act = actForLevel(i, storyActs(CAMPAIGN_LEVEL_COUNT));
    const done = i < campaign.nextLevelIndex;
    const next = i === campaign.nextLevelIndex;
    this.infoChapter.setText(`CHAPTER ${act.numeral} · ${act.title.toUpperCase()}`).setColor(act.deep);
    this.infoTitle.setText(`Level ${level.id} · ${level.title}`);
    if (this.infoTitle.width > 548) this.infoTitle.setScale(548 / this.infoTitle.width); else this.infoTitle.setScale(1);
    const extra = new Set(readDiscoveryStamps()).has(level.id) ? '  ★ Discovery found' : '';
    this.infoSub.setText(`${level.setting}. ${level.play.trigger.title}${extra}`);
    if (this.infoSub.width > 548) this.infoSub.setScale(548 / this.infoSub.width); else this.infoSub.setScale(1);
    this.infoStatus.setText(done ? '✓ Done' : next ? '★ Next up!' : `🔒 After Level ${campaign.nextLevelIndex + 1}`)
      .setColor(done ? '#1d6f75' : next ? RASPBERRY_CSS : '#6a5078');
    // Mark the selected medallion.
    const [x, y] = trailPositions(CAMPAIGN_LEVEL_COUNT)[i];
    this.selectMark.clear().lineStyle(2, INK, 0.7).strokeCircle(x, y, NODE_R + 9);
  }

  /** Starts the story over from level 1. Words, stickers and the garden are kept. */
  private confirmRestart(): void {
    if (this.overlay) return;
    const nav = this.nav;
    const root = this.add.container(0, 0).setDepth(100);
    this.overlay = root;
    const close = (): void => { root.destroy(); this.overlay = undefined; nav.popLayer(); };
    nav.pushLayer(close);
    const dim = this.add.rectangle(480, 270, 960, COVER_HEIGHT, 0x1e0f28, 0.62).setInteractive();
    const page = this.add.graphics();
    page.fillStyle(INK, 0.4).fillRoundedRect(204, 136, 560, 270, 18);
    page.fillStyle(CREAM, 1).fillRoundedRect(200, 130, 560, 270, 18);
    page.lineStyle(3, INK, 1).strokeRoundedRect(200, 130, 560, 270, 18);
    root.add([dim, page,
      this.add.text(480, 186, 'Start the story over?', serifStyle(32, INK_CSS)).setOrigin(0.5),
      this.add.text(480, 252, 'Lyla goes back to Level 1.\nStickers and spelling words are kept.', serifStyle(20, '#5a3f66', { align: 'center', fontStyle: 'italic' })).setOrigin(0.5)]);
    const yes = makeStoryButton(this, 360, 344, 220, 58, 'Start over', () => {
      clearCampaign();
      this.scene.restart();
    }, { fill: RASPBERRY, fontSize: 21 });
    const no = makeStoryButton(this, 600, 344, 220, 58, 'Keep playing', close, { fill: TEAL, fontSize: 21 });
    root.add([yes.target, no.target]);
    nav.add(yes);
    nav.add(no, true);
  }

  private openStorybook(): void {
    if (this.overlay) return;
    const nav = this.nav;
    const seen = loadPrefs().seenCutscenes;
    const root = this.add.container(0, 0).setDepth(100);
    this.overlay = root;
    const close = (): void => { root.destroy(); this.overlay = undefined; nav.popLayer(); };
    nav.pushLayer(close);
    const dim = this.add.rectangle(480, 270, 960, COVER_HEIGHT, 0x1e0f28, 0.62).setInteractive();
    const page = this.add.graphics();
    page.fillStyle(INK, 0.4).fillRoundedRect(184, 56, 600, 440, 18);
    page.fillStyle(CREAM, 1).fillRoundedRect(180, 50, 600, 440, 18);
    page.lineStyle(3, INK, 1).strokeRoundedRect(180, 50, 600, 440, 18);
    page.lineStyle(1.2, RASPBERRY, 0.6).strokeRoundedRect(190, 60, 580, 420, 12);
    root.add([dim, page, this.add.text(480, 96, 'Stories So Far', serifStyle(32, INK_CSS)).setOrigin(0.5)]);
    const available = STORYBOOK_ORDER.filter(id => seen.includes(id));
    if (!available.length) {
      root.add(this.add.text(480, 260, 'Stories you see during the adventure\nwill be saved here to watch again.', serifStyle(20, '#5a3f66', { align: 'center', fontStyle: 'italic' })).setOrigin(0.5));
    }
    available.forEach((id, k) => {
      const col = k % 2, row = Math.floor(k / 2);
      const b = makeStoryButton(this, 345 + col * 270, 162 + row * 68, 250, 54, CUTSCENES[id].title, () => {
        this.scene.start('Cutscene', { id, next: 'Map' });
      }, { fill: k % 3 === 0 ? RASPBERRY : k % 3 === 1 ? TEAL : PLUM_SOFT, fontSize: 18 });
      root.add(b.target);
      nav.add(b, k === 0);
    });
    const closeBtn = makeStoryButton(this, 480, 442, 200, 54, 'Close', close, { fill: PLUM_SOFT, fontSize: 21 });
    root.add(closeBtn.target);
    nav.add(closeBtn, !available.length);
  }
}
