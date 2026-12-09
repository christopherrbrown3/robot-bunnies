/**
 * Run against the production preview with Playwright + Chromium installed:
 *   RB_URL=http://localhost:4173/robot-bunnies/?debug node scripts/e2e-cutscene-skip.cjs
 * Set RB_SCREENSHOTS to an existing directory to save the scene screenshots.
 */
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require('playwright');
const levels = require('../src/content/levels.json');

const url = process.env.RB_URL || 'http://localhost:4173/robot-bunnies/?debug';
const words = ['ship', 'happy', 'rabbit', 'flower', 'jump', 'moon', 'star', 'king'];
const week = { schemaVersion: 2, activeWeekId: 'w1', weeks: [{ id: 'w1', label: 'Test week', words, progress: {}, createdAt: new Date().toISOString() }] };
const formats = { runner: 'FormatRunner', seek: 'FormatSeek', stones: 'FormatStones', workshop: 'FormatWorkshop' };
const cutsceneLevels = levels.filter(level => level.play.cutscene && level.play.format);
const slowBackdropLevel = cutsceneLevels.find(level => level.play.scene === 'night');
const platformer = levels.find(level => level.play.cutscene && !level.play.format);

async function checkViewport(viewport, hasTouch) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport, hasTouch, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(data => {
      localStorage.setItem('robot-bunnies.spelling.v1', JSON.stringify(data));
    }, week);
    await page.goto(url);
    await page.waitForFunction(() => window.__rbGame?.scene.isActive('Title'));
    await page.evaluate(() => window.__rbGame.scene.getScene('Title').scene.start('Map'));
    await page.waitForFunction(() => window.__rbGame.scene.isActive('Map'));
    const canvas = await page.locator('canvas').boundingBox();
    const tap = (x, y) => {
      const position = [canvas.x + x * canvas.width / 960, canvas.y + y * canvas.width / 960];
      return hasTouch ? page.touchscreen.tap(...position) : page.mouse.click(...position);
    };
    const tapButton = async (key, label) => {
      const button = await page.waitForFunction(({ key, label }) => {
        const scene = window.__rbGame.scene.getScene(key);
        if (!scene.sys.isActive()) return null;
        const button = scene.children.list.find(obj => obj.input?.enabled && obj.list?.[1]?.text?.includes(label));
        if (!button) return null;
        const camera = scene.cameras.main;
        return [button.x - camera.scrollX, button.y - camera.scrollY];
      }, { key, label });
      await tap(...await button.jsonValue());
    };
    const saveShot = async (name) => {
      if (process.env.RB_SCREENSHOTS) {
        await page.screenshot({ path: join(process.env.RB_SCREENSHOTS, `${viewport.width}-${name}.png`) });
      }
    };

    const startCutscene = async (level) => {
      await page.evaluate(levelId => {
        const key = 'robot-bunnies.campaign.v2';
        const campaign = JSON.parse(localStorage.getItem(key));
        campaign.nextLevelIndex = levelId - 1;
        campaign.level = null;
        campaign.results = campaign.results.map((_, i) => i < levelId - 1 ? 'independent' : null);
        localStorage.setItem(key, JSON.stringify(campaign));
        window.__rbGame.scene.getScenes(true)[0].scene.start('Map');
      }, level.id);
      await tapButton('Map', `Play Level ${level.id}`);
      await page.waitForFunction(id => {
        const cutscene = window.__rbGame.scene.getScene('Cutscene');
        return cutscene.sys.isActive() && cutscene.dataIn.id === id;
      }, level.play.cutscene);
    };

    const waitForLevel = async (level, key) => {
      await page.waitForFunction(({ id, key }) => {
        const manager = window.__rbGame.scene;
        const scene = manager.getScene(key);
        if (!scene.sys.isActive() || manager.isActive('Cutscene') || scene.level?.id !== id || scene.time.paused) return false;
        switch (key) {
          case 'FormatRunner': return scene.lyla?.active && scene.chaser?.active && scene.things.length > 0;
          case 'FormatSeek': return scene.spots.some(spot => spot.node.active);
          case 'FormatStones': return scene.lyla?.active && scene.choices.length === 3 && scene.choices.every(choice => choice.stone.scaleX >= 0.95);
          case 'FormatWorkshop': return scene.pieces.length > 0 && scene.spots.length > 0;
          case 'Game': return scene.lyla?.body?.enable && scene.layout.length > 0;
        }
      }, { id: level.id, key });
    };

    for (const level of cutsceneLevels) {
      // Holding the unused platformer backdrop used to stall Game before it could redirect.
      if (level === slowBackdropLevel) await page.route('**/art/night.jpg', () => {});
      await startCutscene(level);
      await tapButton('Cutscene', 'Skip');
      const key = formats[level.play.format];
      await waitForLevel(level, key);
      if (key === 'FormatStones') {
        const choicesVisible = await page.evaluate(() => {
          const stones = window.__rbGame.scene.getScene('FormatStones');
          const camera = stones.cameras.main;
          return stones.crossed === 0 && stones.choices.every(({ stone }) => {
            const x = stone.x - camera.scrollX;
            const y = stone.y - camera.scrollY;
            return x > 0 && x < camera.width / camera.zoom && y > 0 && y < camera.height / camera.zoom;
          });
        });
        assert.ok(choicesVisible, `Level ${level.id} starts with all three choices in view`);
      }
      await saveShot(`skip-level-${level.id}`);
      if (key === 'FormatStones' && level === cutsceneLevels.find(item => item.play.format === 'stones')) {
        // Move the reused Stones scene's spawn and camera by actually choosing three pads.
        for (let step = 0; step < 3; step++) {
          const position = await page.waitForFunction(step => {
            const stones = window.__rbGame.scene.getScene('FormatStones');
            const choice = stones.choices.find(choice => choice.value === step);
            if (stones.crossed !== step || stones.busy || !choice || choice.stone.scaleX < 0.95) return null;
            const camera = stones.cameras.main;
            return [choice.x - camera.scrollX, choice.y - camera.scrollY];
          }, step);
          await tap(...await position.jsonValue());
        }
        await page.waitForFunction(() => window.__rbGame.scene.getScene('FormatStones').crossed === 3);
      }
      const word = await page.evaluate(key => {
        const scene = window.__rbGame.scene.getScene(key);
        scene.debugSolve();
        return scene.campaign.steps[scene.levelIndex].word;
      }, key);
      await page.locator('#spell-panel').waitFor();
      await page.keyboard.type(word);
      await page.keyboard.press('Enter');
      await page.locator('#sp-continue').click();
      await page.waitForFunction(id => {
        const campaign = JSON.parse(localStorage.getItem('robot-bunnies.campaign.v2'));
        return campaign.nextLevelIndex === id && campaign.results[id - 1] === 'independent';
      }, level.id);
      console.log(`${viewport.width}×${viewport.height} Level ${level.id}: ${key} initialized and completed after Skip`);
    }

    await startCutscene(platformer);
    await tapButton('Cutscene', 'Skip');
    await waitForLevel(platformer, 'Game');
    console.log(`${viewport.width}×${viewport.height} Level ${platformer.id}: Game initialized after Skip`);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

(async () => {
  await checkViewport({ width: 1024, height: 768 }, true);
  await checkViewport({ width: 1280, height: 720 }, false);
})().catch(error => { console.error(error); process.exitCode = 1; });
