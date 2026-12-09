// Every generated level layout is playable: reachable flowers, clear hazard
// zones, the spelling trigger before the portal, and deterministic output.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTs } from './lib/load-ts.mjs';

const levels = JSON.parse(readFileSync(new URL('../src/content/levels.json', import.meta.url), 'utf8'));
const { buildLayout, GROUND_Y, LYLA_START_X, PLATFORM_DRIFT, sparklesBefore } = await loadTs('src/game/levelPlan.ts');
const { GRAVITY, RUN_SPEED, SPRING_LIFT, springFlowers } = await loadTs('src/game/discoveryPlacement.ts');

const JUMP_APEX = (760 ** 2) / (2 * 1500); // ≈192px: Lyla's single high jump
const mechanics = { springAt: 0, driftingPlatforms: 0, sparkleTrail: 0 };
let previousMechanic;
for (const level of levels) {
  const a = buildLayout(level);
  assert.deepEqual(a, buildLayout(level), `level ${level.id} layout must be deterministic`);
  assert.equal(a.obstacles.length, level.play.obstacles, `level ${level.id} placed every obstacle`);
  assert.equal(a.platforms.length, level.play.platforms, `level ${level.id} placed every platform`);
  assert.equal(a.beads.length, level.play.beads * 2, `level ${level.id} placed every bead pair`);
  assert.ok(a.trigger.x < a.portalX - 200, `level ${level.id}: spelling trigger comes before the portal`);
  for (const o of a.obstacles) {
    assert.ok(o.h <= 104 && o.h < JUMP_APEX - 60, `level ${level.id}: obstacle ${o.id} is jumpable`);
    for (const h of a.hazards) assert.ok(o.x + o.w < h.x - 600 || o.x > h.x + 280, `level ${level.id}: hazard ${h.id} zone is clear`);
    assert.ok(o.x + o.w < a.trigger.x - 280 || o.x > a.trigger.x + 300, `level ${level.id}: trigger zone is clear`);
  }
  for (const f of a.flowers) {
    assert.ok(f.y > GROUND_Y - JUMP_APEX - 70 && f.y < GROUND_Y, `level ${level.id}: flower ${f.id} reachable`);
    assert.ok(f.x > 0 && f.x < a.length, `level ${level.id}: flower ${f.id} inside the level`);
  }
  for (const p of a.platforms) assert.ok(GROUND_Y - p.y < JUMP_APEX - 20, `level ${level.id}: platform reachable`);
  assert.equal(new Set([...a.flowers, ...a.beads].map(c => c.id)).size, a.flowers.length + a.beads.length, `level ${level.id}: unique collectible IDs`);
  assert.ok(a.checkpoints.every(x => x > 700 && x < a.portalX), `level ${level.id}: checkpoints on the path`);

  const assigned = Object.keys(mechanics).filter(key => level.play[key] !== undefined);
  assert.equal(assigned.length, level.play.format ? 0 : 1, `level ${level.id}: one optional mechanic on each platformer`);
  if (level.play.format) continue;
  const [mechanic] = assigned;
  assert.notEqual(mechanic, previousMechanic, `level ${level.id}: consecutive platformers vary`);
  previousMechanic = mechanic;
  mechanics[mechanic]++;

  const { springAt, driftingPlatforms, sparkleTrail } = level.play;
  const storyZones = [
    [a.trigger.x - 95, a.trigger.x + 95],
    ...a.hazards.map(h => [h.x - 620, h.x + 300]),
    ...(a.paintDoorX === null ? [] : [[a.paintDoorX - 100, a.paintDoorX + 100]])
  ];
  const clear = (left, right, zones) => zones.every(([from, to]) => right <= from || left >= to);
  const solids = [...a.obstacles, ...a.platforms].map(({ x, w }) => [x, x + w]);
  if (springAt !== undefined) {
    const end = springAt + Math.ceil(RUN_SPEED * 2 * SPRING_LIFT / GRAVITY) + 24;
    const zones = [...storyZones, ...solids, ...a.beads.map(b => [b.x - 30, b.x + 30])];
    assert.ok(Number.isInteger(springAt) && springAt > LYLA_START_X && end < (a.arenaX ?? a.portalX));
    assert.ok(clear(springAt - 45, end, zones), `level ${level.id}: mushroom launch and landing are clear`);
    assert.equal(springFlowers(springAt).length, 3);
  }
  if (driftingPlatforms) {
    assert.ok(driftingPlatforms.length && new Set(driftingPlatforms).size === driftingPlatforms.length);
    for (const index of driftingPlatforms) {
      const p = a.platforms[index];
      assert.ok(p, `level ${level.id}: drifting platform index exists`);
      assert.ok(clear(p.x - PLATFORM_DRIFT, p.x + p.w + PLATFORM_DRIFT, [
        ...storyZones, ...a.obstacles.map(o => [o.x, o.x + o.w])
      ]), `level ${level.id}: cloud's full travel is clear`);
      assert.ok(PLATFORM_DRIFT < p.w / 4, `level ${level.id}: cloud stays under its flowers`);
    }
  }
  if (sparkleTrail !== undefined) {
    const o = a.obstacles[sparkleTrail];
    assert.ok(o, `level ${level.id}: shortcut obstacle exists`);
    const sparkles = sparklesBefore(o);
    const start = sparkles[0].x - 25;
    assert.ok(start > LYLA_START_X && o.x + o.w < (a.arenaX ?? a.portalX));
    assert.ok(clear(start, o.x + o.w, storyZones), `level ${level.id}: shortcut bypasses only its own obstacle`);
    assert.ok(clear(start, o.x, solids), `level ${level.id}: sparkle trail is reachable from the ground`);
  }
}
assert.ok(Object.values(mechanics).every(count => count >= 4 && count <= 6), 'each mechanic appears in four to six levels');
console.log(`Passed: ${levels.length} level layouts are deterministic, jumpable, and keep hazard and spelling zones clear.`);
console.log('Passed: platformer mechanics alternate, with clear runways, cloud travel and shortcuts.');
