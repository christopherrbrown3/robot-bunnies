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

  mkdirSync(OUT, { recursive: true });
  const manifestPath = join(OUT, 'manifest.json');
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  const todo = lines.filter(l => !existsSync(join(OUT, `${narrationKey(l)}.m4a`)));
  if (todo.length) {
    const { KokoroTTS } = await import('kokoro-js');
    const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
    for (const line of todo) {
      const key = narrationKey(line);
      const wav = join(tmp, `${key}.wav`);
      await (await tts.generate(line, { voice: VOICE, speed: SPEED })).save(wav);
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', wav, join(OUT, `${key}.m4a`)]);
      console.log(`generated ${key}: ${line}`);
    }
  }
  for (const l of lines) manifest[narrationKey(l)] = `${narrationKey(l)}.m4a`;
  const live = new Set(lines.map(narrationKey));
  for (const k of Object.keys(manifest)) if (!live.has(k)) delete manifest[k];
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${lines.length} lines, ${todo.length} generated.`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
