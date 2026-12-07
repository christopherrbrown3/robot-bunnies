import { freeIntervals, GROUND_Y, type Collectible, type LevelLayout } from './levelPlan';

export const SPRING_LIFT = 850;
export const RUN_SPEED = 215;
export const GRAVITY = 1500;

type Span = [number, number];

interface Placement {
  signX: number | null;
  springX: number | null;
}

/** Fit the entire object in open ground, preferring a position near the chosen story beat. */
function fit(open: Span[], before: number, after: number, preferred: number): number | null {
  let best: number | null = null;
  for (const [left, right] of open) {
    const first = Math.ceil(left + before), last = Math.floor(right - after);
    if (first > last) continue;
    const x = Math.max(first, Math.min(last, preferred));
    if (best === null || Math.abs(x - preferred) < Math.abs(best - preferred)) best = x;
  }
  return best;
}

/** Read-only overlay on the original layout. Reserve the spring's full flight and landing. */
export function placeDiscoveries(level: LevelLayout, christmas: boolean): Placement {
  const blocked: Span[] = [
    [level.trigger.x - 300, level.trigger.x + 320],
    ...level.hazards.map(({ x }): Span => [x - 620, x + 300]),
    ...level.obstacles.map(({ x, w }): Span => [x - 105, x + w + 65]),
    ...level.platforms.map(({ x, w }): Span => [x - 35, x + w + 35]),
    ...level.checkpoints.map((x): Span => [x - 60, x + 80]),
    ...level.targets.map(({ x }): Span => [x - 85, x + 85]),
    ...level.beads.map(({ x }): Span => [x - 55, x + 55])
  ];
  if (level.arenaX !== null) blocked.push([level.arenaX - 260, level.length]);
  if (level.paintDoorX !== null) blocked.push([level.paintDoorX - 280, level.paintDoorX + 300]);
  if (christmas) blocked.push([420, 825], [level.portalX - 520, level.portalX]);
  const open = () => freeIntervals(345, level.portalX - 220, blocked, 0);
  const signX = fit(open(), 98, 98, Math.round(level.length * 0.38));
  if (signX !== null) blocked.push([signX - 150, signX + 150]);
  // Ordinary flowers remain reachable on their original routes.
  for (const { x } of level.flowers) blocked.push([x - 20, x + 20]);
  const flight = Math.ceil(RUN_SPEED * 2 * SPRING_LIFT / GRAVITY);
  const springX = fit(open(), 45, flight + 68, Math.round(level.length * 0.64));
  return { signX, springX };
}

export function springFlowers(x: number): Collectible[] {
  return [0.24, 0.5, 0.76].map((fraction, i) => {
    const t = fraction * 2 * SPRING_LIFT / GRAVITY;
    return {
      id: `discovery-spring-${i}`,
      x: Math.round(x + t * RUN_SPEED),
      y: Math.round(GROUND_Y - 36 - SPRING_LIFT * t + GRAVITY * t * t / 2)
    };
  });
}
