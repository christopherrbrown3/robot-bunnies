/** Narration clips, then clips made on this device (opt-in), then browser text-to-speech, with graceful failure (FINAL_SPEC §4, step 2). */
import { playNarration, playNarrationBlob, stopNarration, unlockNarration } from './narration';
import { getGeneratedClip, noteMissingClip } from './generatedVoice';

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';
}

let cachedVoice: SpeechSynthesisVoice | null | undefined;

/** Gimmick voices that sound robotic or silly; never pick these. */
const NOVELTY = /zarvox|trinoids|whisper|bells|boing|bubbles|cellos|albert|bad news|good news|jester|organ|superstar|wobble|deranged|hysterical|junior|ralph|fred|kathy|pipe|grandma|grandpa|rocko|eddy|flo|reed|sandy|shelley/i;
const PREFERRED = /samantha|ava|allison|susan|karen|nicky|zoe|serena|moira|tessa|female/i;

/** Higher is clearer: installed Premium/Enhanced voices beat Compact ones. */
function scoreVoice(v: SpeechSynthesisVoice): number {
  let score = 0;
  if (v.lang === 'en-US' || v.lang === 'en_US') score += 20;
  else if (v.lang.toLowerCase().startsWith('en')) score += 8;
  if (/premium/i.test(v.name)) score += 60;
  else if (/enhanced|siri/i.test(v.name)) score += 45;
  else if (/neural|natural|online/i.test(v.name)) score += 40;
  if (/compact/i.test(v.name)) score -= 10;
  if (PREFERRED.test(v.name)) score += 10;
  if (v.localService) score += 5;
  return score;
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined && cachedVoice !== null) return cachedVoice;
  const voices = window.speechSynthesis.getVoices()
    .filter(v => v.lang.toLowerCase().startsWith('en') && !NOVELTY.test(v.name));
  if (!voices.length) return null;
  cachedVoice = voices.reduce((best, v) => (scoreVoice(v) > scoreVoice(best) ? v : best));
  return cachedVoice;
}

if (speechAvailable()) {
  try { window.speechSynthesis.addEventListener?.('voiceschanged', () => { cachedVoice = undefined; }); } catch { /* old Safari */ }
}

/** Prime speech from a user gesture so later automatic prompts can speak on iPad. */
export function unlockSpeech(): void {
  unlockNarration();
  if (!speechAvailable()) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

/**
 * Bumped by every speak() and stopSpeech(). A speak() that finds the number changed was
 * interrupted by a newer line, so it must stay silent instead of falling back to the
 * browser voice (that fallback is what made the old voice talk over or after the new one).
 */
let speechRun = 0;

export function stopSpeech(): void {
  speechRun++;
  stopNarration();
  if (speechAvailable()) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}

/**
 * Speak text. Resolves true when speech started (and ended), false when TTS is
 * unavailable or errored, so callers can show the visual Peek fallback.
 */
export async function speak(text: string, rate = 0.85): Promise<boolean> {
  stopSpeech();
  const run = speechRun;
  // Interrupted by a newer line or by stopSpeech(): its clip was paused, which is not a failure.
  const superseded = (): boolean => run !== speechRun;
  const played = await playNarration(text, () => !superseded());
  if (played || superseded()) return true;
  const made = await getGeneratedClip(text);
  if (superseded()) return true;
  if (made && await playNarrationBlob(made)) return true;
  if (superseded()) return true;
  if (!made) noteMissingClip(text);
  return speakWithBrowser(text, rate);
}

function speakWithBrowser(text: string, rate: number): Promise<boolean> {
  if (!speechAvailable()) return Promise.resolve(false);
  return new Promise(resolve => {
    let started = false;
    let settled = false;
    const done = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = rate;
      const voice = pickVoice();
      if (voice) u.voice = voice;
      u.onstart = () => { started = true; };
      u.onend = () => done(true);
      u.onerror = () => done(started);
      window.speechSynthesis.speak(u);
      // Some Safari versions never fire events when speech is blocked or voiceless.
      window.setTimeout(() => done(started || window.speechSynthesis.speaking), 2500 + text.length * 90);
      window.setTimeout(() => { if (!started && !window.speechSynthesis.speaking) done(false); }, 1600);
    } catch {
      done(false);
    }
  });
}
