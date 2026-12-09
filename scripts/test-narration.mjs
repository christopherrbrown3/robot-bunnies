// Every fixed spoken line must have a pre-generated clip (run `npm run narration` after changing lines).
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = 'public/audio/narration';
const tmp = mkdtempSync(join(tmpdir(), 'rb-narration-test-'));
try {
  const out = join(tmp, 'lines.mjs');
  await build({
    stdin: {
      contents: `export { CUTSCENES } from './src/game/cutscenes';
export { NARRATION, LEVEL_LINES, spellingNarration } from './src/audio/narrationLines';
export { narrationKey } from './src/audio/narrationKey';`,
      resolveDir: process.cwd(), loader: 'ts'
    },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error'
  });
  const { CUTSCENES, NARRATION, LEVEL_LINES, narrationKey, spellingNarration } = await import(pathToFileURL(out).href);
  const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8'));
  const lines = [...Object.values(CUTSCENES).flatMap(c => c.panels.map(p => p.caption)), ...Object.values(NARRATION), ...LEVEL_LINES];

  for (const line of lines) {
    const file = manifest[narrationKey(line)];
    assert.equal(file, `${narrationKey(line)}.m4a`, `wrong clip for: ${line}`);
    assert.ok(existsSync(join(DIR, file)) && statSync(join(DIR, file)).size > 1000, `missing or empty clip ${file}`);
  }
  const words = readFileSync('scripts/word-list.txt', 'utf8').split('\n').map(w => w.trim().toLowerCase()).filter(w => w && !w.startsWith('#'));
  for (const w of words) {
    const file = manifest[narrationKey(`${w}.`)];
    assert.equal(file, spellingNarration(w).file, `outdated word clip for: ${w}`);
    assert.ok(existsSync(join(DIR, file)) && statSync(join(DIR, file)).size > 1000, `missing or empty word clip for: ${w}`);
  }
  const who = spellingNarration('who');
  assert.match(who.text, /Who\?.*\bwho\b/i, 'the who prompt needs a spoken example');
  assert.notEqual(who.file, `w-${who.key}.m4a`, 'the who prompt needs a fresh cache URL');
  assert.equal(new Set(Object.values(manifest)).size, Object.keys(manifest).length, 'manifest has duplicate files');
  const byKey = new Map();
  for (const line of [...lines, ...words.map(word => `${word}.`)]) {
    const normalized = line.trim().replace(/\s+/g, ' ');
    const key = narrationKey(normalized);
    assert.equal(byKey.get(key) ?? normalized, normalized, `narration hash collision for ${key}`);
    byKey.set(key, normalized);
  }

  // speak('literal') calls bypass the lists above, so require them to be listed too.
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
  const known = new Set(lines.map(l => narrationKey(l)));
  for (const f of walk('src').filter(f => f.endsWith('.ts'))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\bspeak\(\s*(['"])((?:(?!\1).)+)\1/g)) {
      assert.ok(known.has(narrationKey(m[2])), `${f}: speak("${m[2]}") is not in NARRATION; add it to src/audio/narrationLines.ts`);
    }
  }
  console.log(`Passed: ${lines.length} spoken lines and ${words.length} spelling words each have a narration clip.`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
