/// <reference lib="webworker" />
/**
 * Runs Kokoro text-to-speech off the main thread so the game never stalls while
 * a voice is being made. Only loaded after a grown-up turns the option on.
 *
 * Network: the onnxruntime .wasm (bundled by Vite) and the af_bella voice file
 * (copied out of node_modules by vite.config.ts) are served from this site. Only the model itself (~88 MB)
 * comes from Hugging Face, pinned to one commit. Requests carry no user data:
 * the text being spoken never leaves this worker.
 */
import { KokoroTTS } from 'kokoro-js';
import { env } from '@huggingface/transformers';
// Vite emits this next to the worker; pointing onnxruntime at it stops transformers.js
// from defaulting to cdn.jsdelivr.net.
import ortWasmUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url';
import { KOKORO_MODEL, KOKORO_REVISION, KOKORO_SPEED, KOKORO_VOICE, type FailStage, type WorkerIn, type WorkerOut } from './kokoroConfig';

declare const self: DedicatedWorkerGlobalScope;

const post = (msg: WorkerOut, transfer: Transferable[] = []): void => self.postMessage(msg, transfer);

let base = '';
let tts: Promise<KokoroTTS> | null = null;

/** A failure that remembers which step of starting the voice it happened in. */
class StageError extends Error {
  constructor(readonly stage: FailStage, detail: string) { super(detail); }
}

const detailOf = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 300);
const isQuota = (error: unknown): boolean => /quota|storage|disk|full/i.test(detailOf(error));
/** WebAssembly SIMD (needed by onnxruntime): Safari 16.4 / iPadOS 16.4 and newer. */
const SIMD_PROBE = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);

function checkSupport(): void {
  if (typeof WebAssembly !== 'object') throw new StageError('support', 'WebAssembly is not available');
  let simd = false;
  try { simd = WebAssembly.validate(SIMD_PROBE); } catch { simd = false; }
  if (!simd) throw new StageError('support', 'WebAssembly SIMD is not available');
}

/** kokoro-js fetches voices from huggingface.co unless the cache already holds them; seed it from our copy. */
async function seedVoice(): Promise<void> {
  const remote = `https://huggingface.co/${KOKORO_MODEL}/resolve/main/voices/${KOKORO_VOICE}.bin`;
  const cache = await caches.open('kokoro-voices');
  if (await cache.match(remote)) return;
  const local = await fetch(`${base}kokoro/${KOKORO_VOICE}.bin`);
  if (!local.ok) throw new Error('voice file missing');
  await cache.put(remote, new Response(await local.arrayBuffer(), { headers: { 'content-type': 'application/octet-stream' } }));
}

function load(): Promise<KokoroTTS> {
  tts ??= (async () => {
    checkSupport();
    env.remotePathTemplate = `{model}/resolve/${KOKORO_REVISION}/`;
    env.allowLocalModels = false;
    const onnx = env.backends.onnx as { wasm?: { wasmPaths?: { wasm: string }; numThreads?: number } };
    if (onnx.wasm) {
      onnx.wasm.wasmPaths = { wasm: new URL(ortWasmUrl, self.location.href).href };
      // GitHub Pages cannot enable cross-origin isolation, so threads are unavailable anyway.
      onnx.wasm.numThreads = 1;
    }
    try { await seedVoice(); } catch (error) {
      throw new StageError(isQuota(error) ? 'storage' : 'download', `voice file: ${detailOf(error)}`);
    }
    const files = new Map<string, { loaded: number; total: number }>();
    let starting = false;
    let model: KokoroTTS;
    try {
      model = await KokoroTTS.from_pretrained(KOKORO_MODEL, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status !== 'progress' || !p.file) return;
          files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
          let loaded = 0; let total = 0;
          for (const f of files.values()) { loaded += f.loaded; total += f.total; }
          post({ type: 'progress', loaded, total });
          // Everything has arrived: from here the model is unpacked into memory.
          if (!starting && total > 0 && loaded >= total) { starting = true; post({ type: 'phase', phase: 'starting' }); }
        }
      });
    } catch (error) {
      // Quota errors surface while saving the download; anything after the last byte is memory or the browser.
      throw new StageError(isQuota(error) ? 'storage' : starting ? 'start' : 'download', detailOf(error));
    }
    post({ type: 'phase', phase: 'testing' });
    try {
      const probe = await model.generate('Hi.', { voice: KOKORO_VOICE, speed: KOKORO_SPEED });
      if (!probe.audio?.length) throw new Error('empty audio');
    } catch (error) {
      throw new StageError('test', detailOf(error));
    }
    return model;
  })();
  tts.catch(() => { tts = null; });
  return tts;
}

self.onmessage = async (event: MessageEvent<WorkerIn>) => {
  const msg = event.data;
  if (msg.type === 'load') {
    base = msg.base;
    try { await load(); post({ type: 'ready' }); }
    catch (error) {
      post(error instanceof StageError
        ? { type: 'failed', stage: error.stage, detail: error.message }
        : { type: 'failed', stage: 'start', detail: detailOf(error) });
    }
    return;
  }
  if (msg.type === 'generate') {
    try {
      const model = await load();
      const audio = await model.generate(msg.text, { voice: KOKORO_VOICE, speed: KOKORO_SPEED });
      const wav = audio.toWav() as ArrayBuffer;
      post({ type: 'audio', id: msg.id, wav }, [wav]);
    } catch {
      post({ type: 'audio', id: msg.id, wav: null });
    }
  }
};
