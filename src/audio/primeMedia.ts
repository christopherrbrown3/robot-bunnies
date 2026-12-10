// A short WAV with actual silent PCM samples, so Safari can finish starting it.
const SILENCE = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';

/** Call in a user gesture to unlock a reusable media element. */
export function primeMedia(el: HTMLAudioElement): void {
  el.src = SILENCE;
  try {
    const attempt = el.play();
    if (attempt) void attempt.catch(() => undefined);
  } catch { /* The real clip can still fall back to speech. */ }
}
