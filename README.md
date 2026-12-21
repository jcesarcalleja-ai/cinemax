# CINEMAX

PWA de catálogo de cine (React + Vite + TypeScript + Tailwind), en castellano, pensada para Safari de iPhone.

**Web:** https://jcesarcalleja-ai.github.io/cinemax/

## Arrancar en el PC

```
cd C:\Users\Jcesar\cinemax
npm run dev
```

- En el PC: http://localhost:5173
- En el iPhone (misma Wi-Fi): http://<IP-del-PC>:5173 (la IP sale en la consola al arrancar, línea «Network … Wi-Fi»)

## Publicar cambios

Cada `git push` a `main` hace que GitHub compile y publique la web sola (`.github/workflows/deploy.yml`).

## Estructura

```
public/                  Iconos (favicon.svg es el original; los PNG se generan con `npm run icons`)
src/data/mcu.ts          Películas del UCM: fases, orden de estreno y cronológico
src/lib/tmdb.ts          Cliente de TMDB (es-ES), imágenes en alta resolución, tráileres oficiales
src/store/favorites.ts   Favoritos guardados en el iPhone (localStorage)
src/pages/               Inicio, Buscar, Marvel, Favoritos, Perfil y ficha de película
src/components/          Cartel, filas horizontales, portada, navegación inferior, reproductor
vite.config.ts           PWA (manifest + service worker con caché)
```

## Clave de TMDB

- En el PC: archivo `.env.local` (no se sube nunca) con `TMDB_API_KEY=tu_clave`
- En GitHub: secreto del repositorio `TMDB_API_KEY`

La clave se inserta al compilar. GitHub Pages no tiene servidor, así que queda dentro del JavaScript publicado:
es una clave de solo lectura y gratuita; si alguien abusara de ella, se regenera en themoviedb.org → Ajustes → API.

Este producto usa la API de TMDB, pero TMDB no lo respalda ni lo certifica.
