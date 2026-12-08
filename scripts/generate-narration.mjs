// Generates public/audio/narration/*.m4a with Kokoro (Apache-2.0), voice af_bella.
// Run on macOS (uses afconvert):  npm run narration   (kokoro-js is a dependency)
// Only lines that have no clip yet are generated; delete a file to regenerate it.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = 'public/audio/narration';
const VOICE = 'af_bella';
const SPEED = 0.9;
const WORD_SPEED = 0.85;

const tmp = mkdtempSync(join(tmpdir(), 'rb-narration-'));
try {
  const bundled = join(tmp, 'lines.mjs');
  await build({
    stdin: {
      contents: `export { CUTSCENES } from './src/game/cutscenes';
export { NARRATION, LEVEL_LINES } from './src/audio/narrationLines';
export { narrationKey } from './src/audio/narrationKey';`,
      resolveDir: process.cwd(), loader: 'ts'
    },
    bundle: true, format: 'esm', platform: 'node', outfile: bundled, logLevel: 'error'
  });
  const { CUTSCENES, NARRATION, LEVEL_LINES, narrationKey } = await import(pathToFileURL(bundled).href);

  const lines = [...new Set([
    ...Object.values(CUTSCENES).flatMap(c => c.panels.map(p => p.caption)),
    ...Object.values(NARRATION),
    ...LEVEL_LINES
  ])];

  // Spelling words are spoken as "word." (see hearWord), looked up case-insensitively.
  const words = [...new Set(readFileSync('scripts/word-list.txt', 'utf8').split('\n')
    .map(w => w.trim().toLowerCase()).filter(w => w && !w.startsWith('#')))].map(w => `${w}.`);
  const jobs = [...lines.map(text => ({ text, file: `${narrationKey(text)}.m4a`, speed: SPEED })),
    ...words.map(text => ({ text, file: `w-${narrationKey(text)}.m4a`, speed: WORD_SPEED }))];

  mkdirSync(OUT, { recursive: true });
  const manifestPath = join(OUT, 'manifest.json');
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  const todo = jobs.filter(j => !existsSync(join(OUT, j.file)));
  if (todo.length) {
    const { KokoroTTS } = await import('kokoro-js');
    const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
    for (const job of todo) {
      const key = narrationKey(job.text);
      const wav = join(tmp, `${key}.wav`);
      await (await tts.generate(job.text, { voice: VOICE, speed: job.speed })).save(wav);
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', wav, join(OUT, job.file)]);
      console.log(`generated ${job.file}: ${job.text}`);
    }
  }
  for (const j of jobs) manifest[narrationKey(j.text)] = j.file;
  const live = new Set(jobs.map(j => narrationKey(j.text)));
  for (const k of Object.keys(manifest)) if (!live.has(k)) delete manifest[k];
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${jobs.length} clips (${lines.length} lines, ${words.length} words), ${todo.length} generated.`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
