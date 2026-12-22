import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(() => {
  const isStandaloneNative = process.env.STANDALONE_BUILD === 'true';
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(!isStandaloneNative
        ? [
            VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Mochi Meadows 2: The Dawn Duet',
          short_name: 'MochiMeadows',
          description:
            'A cozy open-world adventure across 5 interconnected layers. Roam islands, dive reefs, soar to Cirrus Kingdom, and restore the Moon’s Lullaby offline or online.',
          theme_color: '#5fb0e6',
          background_color: '#3c2a6b',
          display: 'standalone',
          orientation: 'landscape',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json,webp}'],
          globIgnores: ['assets/aistudio/**', 'sw.js', 'workbox-*.js'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
          ]
        : [
            {
              name: 'standalone-pwa-stub',
              resolveId(id: string) {
                if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
              },
              load(id: string) {
                if (id === '\0virtual:pwa-register') {
                  return 'export function registerSW() { return () => Promise.resolve(); }';
                }
              },
            },
          ]),
      {
        name: 'exclude-aistudio-attachments-from-dist',
        closeBundle() {
          const copiedAttachmentsDir = path.resolve(__dirname, 'dist', 'assets', 'aistudio');
          if (fs.existsSync(copiedAttachmentsDir)) {
            fs.rmSync(copiedAttachmentsDir, { recursive: true, force: true });
          }
        },
      },
      {
        name: 'disable-hmr-client-ws',
        apply: 'serve',
        transform: {
          order: 'post',
          handler(code: string, id: string) {
            if (process.env.DISABLE_HMR !== 'true') return null;
            if (!id.replace(/\\/g, '/').includes('vite/dist/client/client.mjs')) return null;
            let next = code;
            let changed = false;
            const connectTarget = 'transport.connect(createHMRHandler(handleMessage));';
            if (next.includes(connectTarget)) {
              next = next.replace(connectTarget, '/* HMR WebSocket disabled via DISABLE_HMR=true */');
              changed = true;
            }
            const sendTarget = 'this.transport.send(payload).catch((err) => {\n\t\t\tthis.logger.error(err);\n\t\t});';
            if (next.includes(sendTarget)) {
              next = next.replace(sendTarget, '/* HMR send disabled via DISABLE_HMR=true */');
              changed = true;
            }
            return changed ? { code: next, map: null } : null;
          },
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three/')) {
              return 'three-vendor';
            }
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Prevent Vite 8's forwardConsole from calling ws.send() on a closed/disabled HMR socket.
      forwardConsole: false,
    },
  };
});
