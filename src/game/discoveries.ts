import levels from '../content/levels.json';

const prefix = 'robot-bunnies.discovery-stamps.v1.';
const levelIds = levels.map(level => level.id).sort((a, b) => a - b);

/** Each known level owns one marker, so two tabs can stamp different pages independently. */
export function readDiscoveryStamps(): number[] {
  try {
    return levelIds.filter(id => localStorage.getItem(prefix + id) === '1');
  } catch {
    return [];
  }
}

export function recordDiscoveryStamp(levelId: number): boolean {
  if (!levelIds.includes(levelId)) return false;
  try {
    localStorage.setItem(prefix + levelId, '1');
    return true;
  } catch {
    return false;
  }
}
