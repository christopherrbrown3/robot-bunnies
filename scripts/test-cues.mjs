import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Read the actual format tables and run Seek's tap handler without a renderer.
const temp = mkdtempSync(join(tmpdir(), 'rb-cues-test-'));
const out = join(temp, 'cues.mjs');
let formats;
try {
  await build({
    stdin: {
      contents: `export { NARRATION } from './src/audio/narrationLines';
export { ITEM_EMOJI } from './src/game/itemPictures';
export { SEEK_LEVELS } from './src/game/seekData';
export { SeekScene } from './src/scenes/formats/SeekScene';
export { KITS, STEPS } from './src/scenes/formats/StonesScene';
export { POTS, ROBOT } from './src/scenes/formats/WorkshopScene';
export { FLAVORS } from './src/scenes/formats/RunnerScene';`,
      resolveDir: process.cwd(), loader: 'ts'
    },
    bundle: true, format: 'esm', platform: 'node', outfile: out,
    define: {
      'import.meta.env.BASE_URL': '"/robot-bunnies/"',
      __APP_VERSION__: '""', __APP_COMMIT__: '""', __APP_BUILT__: '""'
    },
    plugins: [{
      name: 'browser-stubs',
      setup(build) {
        build.onResolve({ filter: /^virtual:pwa-register$/ }, () => ({ path: 'pwa', namespace: 'stub-pwa' }));
        build.onLoad({ filter: /.*/, namespace: 'stub-pwa' }, () => ({ contents: 'export const registerSW = () => () => {};' }));
        build.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'stub' }));
        build.onLoad({ filter: /^phaser$/, namespace: 'stub' }, () => ({ contents: 'export default { Scene: class {} };' }));
      }
    }]
  });
  formats = await import(pathToFileURL(out).href);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
const { NARRATION, ITEM_EMOJI, SEEK_LEVELS, SeekScene, KITS, STEPS, POTS, ROBOT, FLAVORS } = formats;

// Reviewed picture names, including familiar names for the bunny face and tulip.
const pictureNames = new Map(Object.entries({
  '🌙': 'Moon', '🍄': 'Mushroom', '🐭': 'Mouse', '🦉': 'Owl', '🦋': 'Butterfly', '🐸': 'Frog', '🌷': 'Flower',
  '⭐': 'Star', '🐌': 'Snail', '🌻': 'Sunflower', '🐰': 'Bunny', '🐝': 'Bee',
  '🍐': 'Pear', '🍑': 'Peach', '🍍': 'Pineapple', '🍎': 'Apple', '🍒': 'Cherries', '🍋': 'Lemon', '🍊': 'Orange',
  '⛺': 'Tent', '🎸': 'Guitar', '🐢': 'Turtle', '🍇': 'Grapes', '🐍': 'Snake',
  '🥁': 'Drum', '🪁': 'Kite', '🦓': 'Zebra', '☂️': 'Umbrella', '🐧': 'Penguin'
}));

function checkPicture(picture, name) {
  assert.ok(picture, `Missing painted picture for ${name}`);
  assert.equal(picture, name.toLowerCase(), `Painted picture for ${name}`);
  assert.equal(pictureNames.get(ITEM_EMOJI[picture]), name, `Fallback emoji for ${name}`);
  const file = statSync(new URL(`../public/art/items/${picture}.png`, import.meta.url));
  assert.ok(file.isFile() && file.size > 0 && file.size < 40_000, `PNG for ${name}`);
}

for (const layout of [POTS, ROBOT]) {
  for (const item of layout.items) {
    checkPicture(item.picture, item.name);
    const letter = item.name[0];
    assert.equal(item.letter, letter, `Workshop destination for ${item.name}`);
    const subject = item.name === 'Tent' ? 'The tent' : item.name;
    assert.equal(NARRATION[item.say], `${subject} starts with ${letter}.`);
  }
  for (const slot of layout.slots) {
    assert.equal(layout.items.filter(item => item.letter === slot.letter).length, slot.cap, slot.label);
  }
}

const numberLines = ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.', 'Number eight.', 'Nine.', 'Ten.'];
const letterLines = ['A.', 'B.', 'The letter C is for cat.', 'D.', 'Letter E.',
  'The letter F is for fish.', 'Letter G.', 'Letter H, like hat.', 'Letter I.', 'J.'];
assert.equal(STEPS, numberLines.length);
assert.equal(STEPS, letterLines.length);
for (let i = 0; i < STEPS; i++) {
  assert.equal(KITS.sky.label(i), 'ABCDEFGHIJ'[i]);
  assert.equal(KITS.sky.line(i), letterLines[i]);
  assert.equal(KITS.river.label(i), String(i + 1));
  assert.equal(KITS.river.line(i), numberLines[i]);
}

// Runner obstacles and flowers have sound effects only. The chaser is named in the intro.
assert.equal(FLAVORS.zoo.chaser, 'monkey');
assert.equal(FLAVORS.castle.chaser, 'tiger');
for (const flavor of Object.values(FLAVORS)) {
  assert.ok(flavor.line.endsWith(`The silly ${flavor.chaser} is chasing you!`));
}

globalThis.window = { matchMedia: () => ({ matches: true }) };
for (const level of SEEK_LEVELS) {
  for (const [roundIndex, round] of level.rounds.entries()) {
    const targets = round.items.filter(item => item.target);
    const prompt = NARRATION[`seek${level.levelId}p${roundIndex}`];
    assert.equal(prompt, round.prompt);
    let expectedLine;
    if (round.kind === 'items') {
      const letter = prompt.match(/start with ([A-Z])\b/)?.[1];
      assert.ok(letter, prompt);
      for (const item of round.items) {
        checkPicture(item.picture, item.name);
        assert.equal(item.target, item.name.startsWith(letter), item.id);
      }
      expectedLine = item => `${item.name} starts with ${letter}!`;
    } else if (round.kind === 'signs') {
      const [, name, letter] = prompt.match(/^(\w+) starts with ([A-Z])\./) ?? [];
      assert.ok(name, prompt);
      checkPicture(round.clue, name);
      assert.equal(letter, name[0]);
      assert.deepEqual(targets.map(item => item.letter), [letter]);
      for (const item of round.items) assert.equal(item.target, item.letter === letter, item.id);
      assert.ok(prompt.endsWith(`the letter ${letter}!`));
      expectedLine = item => `That is the ${item.letter} path!`;
    } else {
      const letters = targets.map(item => item.letter);
      assert.ok(round.ordered);
      assert.deepEqual(letters, [...new Set(letters)].sort());
      expectedLine = (item, count) => count === targets.length ? 'The clock is ticking!' : `Gear ${item.letter}! Now find the next letter.`;
    }

    for (const [index, item] of targets.entries()) {
      assert.equal(NARRATION[`seek${level.levelId}r${roundIndex}i${index}`], expectedLine(item, index + 1), item.id);
    }

    // Rotate unordered targets so each item is tapped at every position.
    for (let start = 0; start < (round.ordered ? 1 : targets.length); start++) {
      const scene = new SeekScene();
      scene.init();
      scene.cfg = level;
      scene.level = { id: level.levelId };
      scene.roundIndex = roundIndex;
      scene.sys = { isActive: () => true };
      scene.pips = targets.map(() => ({ clearTint() { return this; }, setAlpha() {} }));
      scene.spots = targets.map(item => ({ item, done: false, node: { disableInteractive() {} }, glow: { setFillStyle() {} } }));
      scene.wait = async () => {};
      scene.slotGear = () => {};
      scene.finishRound = () => {};
      let spoken;
      scene.say = async line => { spoken = line; };
      for (let index = 0; index < targets.length; index++) {
        const spot = scene.spots[(start + index) % targets.length];
        spoken = undefined;
        scene.tap(spot);
        assert.equal(spoken, expectedLine(spot.item, index + 1), `Level ${level.levelId}, ${spot.item.id} tapped #${index + 1}`);
        await new Promise(resolve => setImmediate(resolve));
      }
    }
  }
}
console.log('Passed: format pictures, labels and narration agree, including every Seek tap order position.');
