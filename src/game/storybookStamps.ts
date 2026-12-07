/**
 * Discovery stamps for the storybook map. readDiscoveryStamps() (gameplay's
 * src/game/discoveries.ts) returns the IDs of levels where Lyla made an
 * optional discovery: one stamp per level.
 *
 * Read through an adapter so the map builds whether or not that module is in
 * this build: the glob matches nothing when the file is missing, and any error
 * while reading shows no stamps. On integration this can become a direct import.
 */
type DiscoveriesModule = { readDiscoveryStamps?: () => number[] };

const modules = import.meta.glob<DiscoveriesModule>('./discoveries.ts', { eager: true });

/** True once the build includes discoveries, so the map can show the stamp tally. */
export const hasDiscoveries = Object.values(modules).some(m => typeof m.readDiscoveryStamps === 'function');

/** IDs of levels with a discovery stamp; empty when unavailable. */
export function discoveryStampIds(): Set<number> {
  for (const m of Object.values(modules)) {
    if (typeof m.readDiscoveryStamps !== 'function') continue;
    try {
      const ids = m.readDiscoveryStamps();
      return new Set(Array.isArray(ids) ? ids.filter(n => Number.isInteger(n)) : []);
    } catch {
      return new Set();
    }
  }
  return new Set();
}
