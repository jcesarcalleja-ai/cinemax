import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Publicada en GitHub Pages: https://jcesarcalleja-ai.github.io/cinemax/
// En local (npm run dev) se sirve en la raíz.
export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  // Intermediario de TMDB (Cloudflare Workers, carpeta worker/). La clave de TMDB vive allí, no en la web.
  const tmdbApi = (env.TMDB_PROXY_URL ?? 'https://cinemax-api.cinemax-pwa.workers.dev').trim()
  const tmdbHost = new URL(tmdbApi).hostname
  const base = command === 'build' ? '/cinemax/' : '/'

  return {
    base,
    define: { __TMDB_API__: JSON.stringify(tmdbApi) },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: base,
          name: 'CINEMAX',
          short_name: 'CINEMAX',
          description: '¿Qué peli me veo? Recomendaciones para ti y las que viste hace tiempo.',
          lang: 'es',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'any', // permite girar el iPhone para ver películas en horizontal
          background_color: '#0a0a0a',
          theme_color: '#0a0a0a',
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallback: `${base}index.html`,
          globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,vtt}'],
          // hls.js solo hace falta fuera de Safari: no se descarga por adelantado en el iPhone
          globIgnores: ['**/hls-*.js'],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Datos de TMDB: se usa la red, y si falla o tarda, la última copia guardada.
              // (expresión regular y no función: el service worker no ve las variables de este archivo)
              urlPattern: new RegExp(`^https://${tmdbHost.replace(/\./g, '\\.')}/`),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'tmdb-datos',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 7 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Carteles y fondos: se guardan y se reutilizan (no cambian nunca).
              urlPattern: ({ url }) => url.hostname === 'image.tmdb.org',
              handler: 'CacheFirst',
              options: {
                cacheName: 'tmdb-imagenes',
                expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    server: { host: true }, // permite abrirla desde el iPhone en la misma Wi-Fi
  }
})
