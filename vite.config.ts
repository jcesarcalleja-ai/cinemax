import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Publicada en GitHub Pages: https://jcesarcalleja-ai.github.io/cinemax/
// En local (npm run dev) se sirve en la raíz.
export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const key = (env.TMDB_API_KEY ?? '').trim()
  const base = command === 'build' ? '/cinemax/' : '/'

  if (command === 'build' && !key) throw new Error('Falta TMDB_API_KEY (en .env.local o en los secretos de GitHub)')

  return {
    base,
    // La clave se inserta al compilar: no está en el código del repositorio.
    define: { __TMDB_KEY__: JSON.stringify(key) },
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
          description: 'Tu catálogo de cine: Marvel, estrenos, populares y mucho más.',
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
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Datos de TMDB: se usa la red, y si falla o tarda, la última copia guardada.
              urlPattern: ({ url }) => url.hostname === 'api.themoviedb.org',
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
