/**
 * Pre-generated narration clips for the game's fixed lines. speak() tries these
 * first and falls back to on-device text-to-speech for anything without a clip.
 */
import { narrationKey } from './narrationKey';
import { primeMedia } from './primeMedia';

const BASE = `${import.meta.env.BASE_URL}audio/narration/`;

let manifest: Promise<Record<string, string>> | null = null;
let player: HTMLAudioElement | null = null;

function loadManifest(): Promise<Record<string, string>> {
  manifest ??= fetch(`${BASE}manifest.json`)
    .then(r => {
      if (!r.ok) throw new Error('Narration manifest unavailable');
      return r.json() as Promise<Record<string, string>>;
    })
    .catch(() => {
      manifest = null;
      return {};
    });
  return manifest;
}

function element(): HTMLAudioElement {
  player ??= new Audio();
  return player;
}

/** Prime the clip player from a user gesture (iPad autoplay rules). */
export function unlockNarration(): void {
  primeMedia(element());
}

export function stopNarration(): void {
  if (!endCurrent) return;
  endCurrent();
  if (player) {
    try { player.pause(); } catch { /* ignore */ }
  }
}

/** Resolves true when a clip existed and played to the end, false so the caller can fall back. */
export async function playNarration(text: string, isCurrent: () => boolean): Promise<boolean> {
  const clips = await loadManifest();
  if (!isCurrent()) return false;
  const file = clips[narrationKey(text)] ?? clips[narrationKey(text.toLowerCase())];
  if (!file) return false;
  // Fetch a full response for Workbox. Safari media loads can request byte ranges,
  // which the precache cannot serve directly and the word cache cannot store.
  const clip = await fetch(BASE + file).then(r => r.ok ? r.blob() : null).catch(() => null);
  return clip && isCurrent() ? playNarrationBlob(clip) : false;
}

let blobUrl: string | null = null;

/** Play a clip made on this device (src/audio/generatedVoice.ts) through the same unlocked player. */
export function playNarrationBlob(blob: Blob): Promise<boolean> {
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = URL.createObjectURL(blob);
  return playSrc(blobUrl);
}

/** Ends the clip that is playing (as "not finished") when another one takes over the player. */
let endCurrent: (() => void) | null = null;

function playSrc(src: string): Promise<boolean> {
  const el = element();
  endCurrent?.();
  el.muted = false;
  el.src = src;
  return new Promise(resolve => {
    let settled = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      endCurrent = null;
      resolve(ok);
    };
    endCurrent = () => finish(false);
    el.onended = () => finish(true);
    el.onerror = () => finish(false);
    el.onpause = () => { if (el.paused) finish(el.ended); };
    try {
      const attempt = el.play();
      if (attempt) attempt.catch(() => finish(false));
    } catch { finish(false); }
  });
}
