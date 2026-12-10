import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { createReadStream, readFileSync } from 'node:fs';

declare const process: { env: Record<string, string | undefined> };

// The deploy workflow passes the base path GitHub Pages reports: '/' for the
// custom domain, '/robot-bunnies/' for christopherrbrown3.github.io.
const pagesBase = process.env.BASE_PATH && /^\/([\w.-]+\/)*$/.test(process.env.BASE_PATH)
  ? process.env.BASE_PATH : undefined;

// Which version is installed: package version, the commit GitHub Actions built, and the build date.
const commit = /^[0-9a-f]{7,40}$/i.test(process.env.GITHUB_SHA ?? '') ? (process.env.GITHUB_SHA as string).slice(0, 7) : 'local';

// The opt-in on-device voice (src/audio/generatedVoice.ts) loads its voice file from this site
// instead of huggingface.co. It is copied from node_modules, so it always matches kokoro-js,
// and is kept out of the precache (cached on first use instead). The onnxruntime .wasm is
// emitted by Vite itself (see src/audio/kokoro.worker.ts).
const kokoroFiles: Record<string, string> = {
  'kokoro/af_bella.bin': 'node_modules/kokoro-js/voices/af_bella.bin'
};
function kokoroAssets(): Plugin {
  return {
    name: 'kokoro-assets',
    generateBundle() {
      for (const [fileName, from] of Object.entries(kokoroFiles)) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(from) });
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = Object.keys(kokoroFiles).find(p => req.url?.split('?')[0].endsWith(`/${p}`));
        if (!path) return next();
        res.setHeader('Content-Type', 'application/octet-stream');
        createReadStream(kokoroFiles[path]).pipe(res);
      });
    }
  };
}

export default defineConfig(({ command, isPreview }) => ({
  // Dev server at '/'; production build and `vite preview` use the Pages path.
  base: command === 'serve' && !isPreview ? '/' : (pagesBase ?? '/robot-bunnies/'),
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
    __APP_COMMIT__: JSON.stringify(commit),
    __APP_BUILT__: JSON.stringify(new Date().toISOString())
  },
  plugins: [
    kokoroAssets(),
    VitePWA({
      // 'prompt': a new version downloads in the background and waits until someone taps
      // Update (src/updates.ts), instead of reloading the page in the middle of a level.
      registerType: 'prompt',
      includeAssets: ['icons/bunny.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: "Robot Bunnies: Lyla's Spelling Quest",
        short_name: 'Robot Bunnies',
        description: 'A gentle 23-level bunny platformer for practicing weekly spelling words',
        theme_color: '#8051d6',
        background_color: '#f7edff',
        display: 'standalone',
        orientation: 'landscape',
        scope: './',
        start_url: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/bunny.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp,woff2,json,m4a}'],
        // Stickers are only needed in the book and on the level-complete panel, so they are
        // cached the first time they are seen instead of adding 2.6 MB to the first install.
        // Original spelling-word clips (w-<hash>.m4a) are cached on first use. Precache
        // the revised clips (w-<hash>-<revision>.m4a) so the corrected prompts work offline.
        // The opt-in voice maker (worker script, wasm, voice) is only fetched after a grown-up
        // turns it on, so it is cached on first use rather than precached for everyone.
        globIgnores: ['art/stickers/**', 'art/cutscenes/**', 'audio/narration/w-????????.m4a', 'kokoro/**', 'assets/kokoro/**'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.includes('/art/stickers/'),
          handler: 'CacheFirst',
          options: { cacheName: 'stickers', expiration: { maxEntries: 40 } }
        }, {
          urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/(assets\/)?kokoro\//.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'kokoro-runtime', expiration: { maxEntries: 12 } }
        }, {
          urlPattern: ({ url }) => /\/audio\/narration\/w-[^/]+\.m4a$/.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'word-clips', expiration: { maxEntries: 700 } }
        }, {
          // Painted cutscene panels: cached the first time each is seen, not precached.
          urlPattern: ({ url }) => url.pathname.includes('/art/cutscenes/'),
          handler: 'CacheFirst',
          options: { cacheName: 'cutscenes', expiration: { maxEntries: 20 } }
        }],
        cleanupOutdatedCaches: true
      }
    })
  ],
  build: { target: ['es2020', 'safari15'], sourcemap: false },
  worker: {
    format: 'es',
    rollupOptions: { output: { entryFileNames: 'assets/kokoro/[name]-[hash].js', chunkFileNames: 'assets/kokoro/[name]-[hash].js', assetFileNames: 'assets/kokoro/[name]-[hash][extname]' } }
  },
  server: { port: 5173 }
}));
