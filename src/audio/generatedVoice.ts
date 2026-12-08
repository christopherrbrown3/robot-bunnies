/**
 * Optional on-device storybook voice (Kokoro, voice af_bella) for words that have
 * no pre-generated clip. Off by default; a grown-up turns it on in Parent Corner.
 *
 * - Speech never waits for it: speak() plays an already-made clip or falls back to
 *   the browser voice straight away, and missing words are made in the background.
 * - The model runs in a Web Worker (src/audio/kokoro.worker.ts) that is only created
 *   after opting in, so the main bundle and the offline precache do not grow.
 * - Made clips are kept in IndexedDB keyed by the lowercase text, so each word is
 *   made once and afterwards plays from this device, offline too.
 */
import { KOKORO_DOWNLOAD_MB, KOKORO_MODEL, KOKORO_REVISION, type FailStage, type WorkerIn, type WorkerOut } from './kokoroConfig';
import { loadPrefs, savePrefs } from './prefs';

export type VoiceEngine = 'off' | 'idle' | 'downloading' | 'starting' | 'ready' | 'failed';
export interface VoiceState {
  engine: VoiceEngine;
  /** Download progress 0..100 while engine is 'downloading'. */
  percent: number;
  /** Words still waiting to be made. */
  pending: number;
  /** The model is already on this device, so 'downloading' is only loading it from storage. */
  fromCache?: boolean;
  /** Plain-language explanation shown to a grown-up when engine is 'failed'. */
  message?: string;
  /** Short technical code for bug reports, e.g. "start: RangeError: …". */
  detail?: string;
  stage?: FailStage;
  /** The model finished downloading and is saved, so trying again does not download it again. */
  downloadSaved?: boolean;
}
export const VOICE_STATE_EVENT = 'robot-bunnies:voice-state';

const DB_NAME = 'robot-bunnies-voice';
const STORE = 'clips';
const MODEL_URL = `https://huggingface.co/${KOKORO_MODEL}/resolve/${KOKORO_REVISION}/onnx/model_quantized.onnx`;

/** Set while the voice maker is starting; still set on the next launch if the page was killed meanwhile. */
const ATTEMPT_KEY = 'robot-bunnies.voice.attempt';
/** Give up if nothing happens for this long (download, then starting the model on a slow iPad). */
const STALL_DOWNLOAD_MS = 60_000;
const STALL_START_MS = 150_000;

const state: VoiceState = { engine: 'idle', percent: 0, pending: 0 };
let worker: Worker | null = null;
let nextId = 1;
const waiting = new Map<number, (wav: ArrayBuffer | null) => void>();
const queue = new Map<string, string>();
let draining = false;
let lastActivity = 0;
let watchdog: number | undefined;
let makeFailures = 0;

const attemptFlag = (on: boolean): void => {
  try { if (on) localStorage.setItem(ATTEMPT_KEY, String(Date.now())); else localStorage.removeItem(ATTEMPT_KEY); } catch { /* private mode */ }
};
const attemptWasInterrupted = (): boolean => {
  try { return localStorage.getItem(ATTEMPT_KEY) !== null; } catch { return false; }
};

/** Same key for "Cat", "cat." and " cat ": one clip per word. */
export function voiceKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase().replace(/[.!?,;:]+$/, '');
}

export function generatedVoiceEnabled(): boolean {
  return loadPrefs().generatedVoice;
}

/** iPads (including iPadOS reporting as a Mac) and iPhones. */
export function isAppleTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function voiceState(): VoiceState {
  return { ...state, engine: generatedVoiceEnabled() ? state.engine : 'off' };
}

function emit(patch: Partial<VoiceState>): void {
  Object.assign(state, patch, { pending: queue.size });
  window.dispatchEvent(new CustomEvent(VOICE_STATE_EVENT, { detail: voiceState() }));
}

// ---- storage -------------------------------------------------------------

interface StoredClip { key: string; data: ArrayBuffer; type: string; createdAt: string }
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('no IndexedDB'));
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { dbPromise = null; reject(request.error ?? new Error('Could not open voice storage.')); };
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error ?? new Error('Voice storage failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Voice storage was interrupted.'));
  }));
}

/** A made clip for this text, or null. Never throws and never starts the model. */
export async function getGeneratedClip(text: string): Promise<Blob | null> {
  if (!generatedVoiceEnabled()) return null;
  try {
    const clip = await run<StoredClip | undefined>('readonly', s => s.get(voiceKey(text)) as IDBRequest<StoredClip | undefined>);
    return clip ? new Blob([clip.data], { type: clip.type }) : null;
  } catch { return null; }
}

async function hasClip(key: string): Promise<boolean> {
  try { return (await run<number>('readonly', s => s.count(key))) > 0; } catch { return false; }
}

export async function countGeneratedClips(): Promise<number> {
  try { return await run<number>('readonly', s => s.count()); } catch { return 0; }
}

// ---- engine ----------------------------------------------------------------

/** True when the model is already in this browser's cache, so starting needs no download. */
export async function modelDownloaded(): Promise<boolean> {
  try { return !!(await (await caches.open('transformers-cache')).match(MODEL_URL)); } catch { return false; }
}

/** Best guess at "not on mobile data". Safari cannot tell, so it counts as OK when online. */
export function onUnmeteredNetwork(): boolean {
  if (typeof navigator === 'undefined' || !navigator.onLine) return false;
  const c = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
  return !(c?.saveData || c?.type === 'cellular');
}

/** What a grown-up should read for each way starting the voice can fail. */
export function explainFailure(stage: FailStage, online: boolean, downloadSaved: boolean): string {
  const apple = isAppleTouchDevice();
  const saved = downloadSaved ? ' The download is saved, so trying again will not download it again.' : '';
  switch (stage) {
    case 'support':
      return apple
        ? "This iPad's software is too old to make the storybook voice on the device (it needs iPadOS 16.4 or newer). The built-in voice keeps working."
        : "This browser cannot make the storybook voice on the device. The built-in voice keeps working.";
    case 'storage':
      return `There is not enough free space on this device to keep the voice (about ${KOKORO_DOWNLOAD_MB} MB). Free some space in Settings → General → iPad Storage, then try again.`;
    case 'download':
      return online
        ? 'The voice download was interrupted (the Wi-Fi may have dropped, or Safari paused the page). Keep this screen open on Wi-Fi and try again.'
        : 'This device is offline. Connect to Wi-Fi to download the voice.';
    case 'start':
      return `The voice finished downloading but this device ran out of memory while starting it.${saved} Close other apps and Safari tabs, then try again. Older iPads may not be able to run it; the built-in voice keeps working.`;
    case 'test':
      return `The voice started but could not make a test word.${saved} Close other apps and tabs, then try again.`;
    case 'make':
      return 'The voice stopped making words (the device may be low on memory). Words made so far are kept. Close other apps and tabs, then try again.';
    case 'crash':
      return `The page restarted while the voice was starting, which usually means the device ran out of memory.${saved} Close other apps and Safari tabs, then try again. On an older iPad it may not fit; the built-in voice keeps working.`;
    case 'stalled':
      return `The voice stopped responding.${saved} Keep this screen open on Wi-Fi and try again.`;
  }
}

/** Text a grown-up can copy and send when the voice will not start. */
export function voiceDiagnostics(): string {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return [
    'Robot Bunnies voice report',
    `stage: ${state.stage ?? '-'}`,
    `detail: ${state.detail ?? '-'}`,
    `download saved: ${state.downloadSaved ? 'yes' : 'no'}`,
    `online: ${navigator.onLine}`,
    `memory: ${nav.deviceMemory ?? 'unknown'} GB`,
    `device: ${navigator.userAgent}`
  ].join('\n');
}

function fail(stage: FailStage, detail: string): void {
  stopWorker();
  attemptFlag(false);
  void modelDownloaded().then(downloadSaved => emit({
    engine: 'failed', stage, detail: `${stage}: ${detail}`, downloadSaved,
    message: explainFailure(stage, navigator.onLine, downloadSaved)
  }));
}

function armWatchdog(): void {
  window.clearInterval(watchdog);
  lastActivity = Date.now();
  watchdog = window.setInterval(() => {
    const limit = state.engine === 'starting' ? STALL_START_MS : STALL_DOWNLOAD_MS;
    if ((state.engine === 'downloading' || state.engine === 'starting') && Date.now() - lastActivity > limit) {
      fail('stalled', `no progress for ${Math.round((Date.now() - lastActivity) / 1000)}s in ${state.engine}`);
    }
    if (state.engine !== 'downloading' && state.engine !== 'starting') window.clearInterval(watchdog);
  }, 5000);
}

/** WebAssembly SIMD (iPadOS / Safari 16.4+): without it the model cannot run, so do not download it. */
function wasmSimdSupported(): boolean {
  try {
    return typeof WebAssembly === 'object' && WebAssembly.validate(new Uint8Array(
      [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  } catch { return false; }
}

function startWorker(): void {
  if (worker || !generatedVoiceEnabled()) return;
  if (!wasmSimdSupported()) {
    emit({ engine: 'failed', stage: 'support', detail: 'support: WebAssembly SIMD is not available', message: explainFailure('support', navigator.onLine, false) });
    return;
  }
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined' || typeof caches === 'undefined') {
    emit({ engine: 'failed', stage: 'support', detail: 'support: Worker, WebAssembly or Cache API missing', message: explainFailure('support', navigator.onLine, false) });
    return;
  }
  try {
    worker = new Worker(new URL('./kokoro.worker.ts', import.meta.url), { type: 'module', name: 'kokoro' });
  } catch (error) {
    emit({ engine: 'failed', stage: 'support', detail: `support: ${String(error).slice(0, 200)}`, message: explainFailure('support', navigator.onLine, false) });
    return;
  }
  emit({ engine: 'downloading', percent: 0, message: undefined, detail: undefined, stage: undefined, downloadSaved: false, fromCache: false });
  armWatchdog();
  void modelDownloaded().then(fromCache => { if (state.engine === 'downloading') emit({ fromCache }); });
  worker.onmessage = (event: MessageEvent<WorkerOut>) => {
    const msg = event.data;
    lastActivity = Date.now();
    if (msg.type === 'progress') {
      if (state.engine === 'downloading' && msg.total > 0) {
        const percent = Math.min(99, Math.floor((msg.loaded / msg.total) * 100));
        if (percent !== state.percent) emit({ percent });
      }
    } else if (msg.type === 'phase') {
      attemptFlag(true);
      emit({ engine: 'starting', percent: 99, fromCache: false });
    } else if (msg.type === 'ready') {
      attemptFlag(false);
      makeFailures = 0;
      emit({ engine: 'ready', percent: 100 });
    } else if (msg.type === 'failed') {
      fail(msg.stage, msg.detail);
    } else if (msg.type === 'audio') {
      waiting.get(msg.id)?.(msg.wav);
      waiting.delete(msg.id);
    }
  };
  worker.onerror = event => fail(state.engine === 'ready' ? 'make' : 'start', event.message || 'worker crashed');
  worker.postMessage({ type: 'load', base: import.meta.env.BASE_URL } satisfies WorkerIn);
}

function stopWorker(): void {
  worker?.terminate();
  worker = null;
  window.clearInterval(watchdog);
  for (const resolve of waiting.values()) resolve(null);
  waiting.clear();
  queue.clear();
}

function generate(text: string): Promise<ArrayBuffer | null> {
  if (!worker) return Promise.resolve(null);
  const id = nextId++;
  return new Promise(resolve => {
    waiting.set(id, resolve);
    worker?.postMessage({ type: 'generate', id, text } satisfies WorkerIn);
  });
}

async function drain(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    while (worker && queue.size) {
      const [key, text] = queue.entries().next().value as [string, string];
      const already = await hasClip(key);
      const wav = already ? null : await generate(text);
      if (!already && !wav) {
        // A word that cannot be made is skipped; several in a row means the voice maker is in trouble.
        if (++makeFailures >= 3) { fail('make', 'three words in a row could not be made'); break; }
      } else if (wav) makeFailures = 0;
      if (wav && wav.byteLength > 1000) {
        try {
          await run('readwrite', s => s.put({ key, data: wav, type: 'audio/wav', createdAt: new Date().toISOString() } satisfies StoredClip));
        } catch { /* storage full: the browser voice still works */ }
      }
      queue.delete(key);
      emit({});
    }
    // On iPad, give the memory back as soon as the words are made, before anyone plays.
    if (worker && !queue.size && isAppleTouchDevice()) {
      stopWorker();
      emit({ engine: 'idle', percent: 0 });
    }
  } finally { draining = false; }
}

function enqueue(text: string): void {
  const key = voiceKey(text);
  if (!key || key.length > 200 || queue.has(key)) return;
  queue.set(key, text);
  emit({});
  startWorker();
  void drain();
}

/**
 * speak() had no clip for this text. Make one in the background for next time, but
 * never start a download from gameplay on an iPad: there the model only loads from
 * Parent Corner (memory), and on other devices only once it is already downloaded.
 */
export function noteMissingClip(text: string): void {
  if (!generatedVoiceEnabled() || state.engine === 'failed') return;
  if (worker) { enqueue(text); return; }
  if (isAppleTouchDevice()) return;
  void modelDownloaded().then(cached => { if (cached) enqueue(text); });
}

/**
 * Parent Corner: make clips for these words now (on save, or "Prepare now").
 * Returns how many still need making; 0 means every word is ready.
 */
export async function prepareWords(words: readonly string[], allowDownload: boolean): Promise<number> {
  if (!generatedVoiceEnabled()) return 0;
  const missing: string[] = [];
  for (const w of words) if (!(await hasClip(voiceKey(w)))) missing.push(w);
  if (!missing.length) return 0;
  if (!worker && !allowDownload && !(await modelDownloaded())) return missing.length;
  if (state.engine === 'failed') emit({ engine: 'idle', message: undefined, detail: undefined, stage: undefined });
  for (const w of missing) enqueue(`${w}.`);
  return missing.length;
}

export function setGeneratedVoiceEnabled(on: boolean): void {
  savePrefs({ generatedVoice: on });
  if (!on) stopWorker();
  emit({ engine: on ? (worker ? state.engine : 'idle') : 'off', percent: worker ? state.percent : 0 });
}

/** Remove the downloaded model and every made clip (frees the storage). */
export async function eraseGeneratedVoice(): Promise<void> {
  stopWorker();
  dbPromise?.then(db => db.close()).catch(() => undefined);
  dbPromise = null;
  await Promise.all([
    new Promise<void>(resolve => {
      try {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      } catch { resolve(); }
    }),
    ...['transformers-cache', 'kokoro-voices', 'kokoro-runtime'].map(name =>
      (typeof caches === 'undefined' ? Promise.resolve(false) : caches.delete(name)).catch(() => false))
  ]);
  emit({ engine: generatedVoiceEnabled() ? 'idle' : 'off', percent: 0 });
}

// If the page was killed after the download, while the model was being unpacked (iPad out of memory), say so
// instead of silently trying the same thing again.
if (generatedVoiceEnabled() && attemptWasInterrupted()) {
  attemptFlag(false);
  void modelDownloaded().then(downloadSaved => emit({
    engine: 'failed', stage: 'crash', detail: 'crash: page was closed while the voice was starting', downloadSaved,
    message: explainFailure('crash', navigator.onLine, downloadSaved)
  }));
}
