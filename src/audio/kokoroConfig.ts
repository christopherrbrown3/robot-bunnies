/** Settings shared by the on-device voice worker and the main thread (no imports, so it stays tiny). */
export const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
/** Pinned Hugging Face commit, so the downloaded model never changes under us. */
export const KOKORO_REVISION = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
export const KOKORO_VOICE = 'af_bella';
export const KOKORO_SPEED = 0.85;
/** model_quantized.onnx (92.4 MB) + onnxruntime wasm (21.6 MB) + voice and tokenizer. */
export const KOKORO_DOWNLOAD_MB = 115;

export type WorkerIn =
  | { type: 'load'; base: string }
  | { type: 'generate'; id: number; text: string };

/** Where in starting the voice something went wrong. */
export type FailStage = 'support' | 'download' | 'storage' | 'start' | 'test' | 'make' | 'crash' | 'stalled';

export type WorkerOut =
  | { type: 'progress'; loaded: number; total: number }
  /** The download finished; the model is now being unpacked into memory. */
  | { type: 'phase'; phase: 'starting' | 'testing' }
  | { type: 'ready' }
  | { type: 'failed'; stage: FailStage; detail: string }
  | { type: 'audio'; id: number; wav: ArrayBuffer | null };
