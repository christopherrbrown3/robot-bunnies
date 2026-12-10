/**
 * Hear-the-word priority (FINAL_SPEC §4):
 *   1. the parent's local recording of this exact word,
 *   2. speak(): a storybook-voice clip, then on-device text-to-speech,
 *   3. nothing playable → caller offers Peek → Hide → Spell from memory.
 */
import { getRecording } from './recordings';
import { primeMedia } from './primeMedia';
import { speak, stopSpeech } from './speech';

export type HeardVia = 'recording' | 'tts' | 'none';

let player: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let wordRun = 0;
let endRecording: (() => void) | null = null;

function audioElement(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
  }
  return player;
}

/** Prime the shared audio element from a user gesture (iPad autoplay rules). */
export function unlockWordAudio(): void {
  primeMedia(audioElement());
}

export function stopWordAudio(): void {
  wordRun++;
  stopSpeech();
  endRecording?.();
  if (currentUrl) {
    try { player?.pause(); } catch { /* ignore */ }
  }
}

function playBlob(blob: Blob): Promise<boolean> {
  const el = audioElement();
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = URL.createObjectURL(blob);
  el.muted = false;
  el.src = currentUrl;
  return new Promise(resolve => {
    let settled = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      endRecording = null;
      resolve(ok);
    };
    const timeout = window.setTimeout(() => finish(!el.paused || el.ended), 8000);
    endRecording = () => finish(false);
    el.onended = () => finish(true);
    el.onerror = () => finish(false);
    try {
      const attempt = el.play();
      if (attempt) attempt.catch(() => finish(false));
    } catch {
      finish(false);
    }
  });
}

/** Play a word for spelling. Never displays the word. */
export async function hearWord(word: string): Promise<HeardVia> {
  stopWordAudio();
  const run = wordRun;
  const recording = await getRecording(word);
  if (run !== wordRun) return 'none';
  if (recording && await playBlob(recording.blob)) return 'recording';
  if (run !== wordRun) return 'none';
  // speak() also covers clips without browser speech (pre-generated or made on this device).
  if (await speak(`${word}.`, 0.8)) return 'tts';
  return 'none';
}

/** Play the parent's clip directly (Parent Corner "Play"). */
export async function playRecordingFor(word: string): Promise<boolean> {
  stopWordAudio();
  const run = wordRun;
  const recording = await getRecording(word);
  return recording && run === wordRun ? playBlob(recording.blob) : false;
}
