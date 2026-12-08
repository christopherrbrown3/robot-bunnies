/** Stable short key for a spoken line; shared by the runtime and scripts/generate-narration.mjs. */
export function narrationKey(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ');
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
