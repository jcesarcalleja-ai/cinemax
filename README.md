# CINEMAX

PWA para decidir **qué película ver** (React + Vite + TypeScript + Tailwind), en castellano, pensada para Safari de iPhone:
propone películas nuevas según lo que has visto y también las que viste hace tiempo, para volver a verlas.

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
src/data/mcu.ts          Marvel: UCM por fases/estreno/cronológico y sagas por personaje (incluye Sony y Fox)
src/data/streams.ts      Películas que se pueden VER en CINEMAX (fuentes autorizadas, calidades y versiones)
src/pages/Watch.tsx      Reproductor (/ver/:id): calidad, versión/audio, subtítulos, progreso, pantalla completa
src/store/progress.ts    Progreso de reproducción («Seguir viendo»), guardado en el iPhone
public/subtitulos/       Subtítulos WebVTT (servidos desde la propia web: Safari los exige del mismo origen)
src/lib/tmdb.ts          Cliente de TMDB (es-ES), imágenes en alta resolución, tráileres oficiales
src/store/favorites.ts   Favoritos guardados en el iPhone (localStorage)
src/pages/               Inicio, Buscar, Marvel, Favoritos, Perfil y ficha de película
src/components/          Cartel, filas horizontales, portada, navegación inferior, reproductor
vite.config.ts           PWA (manifest + service worker con caché)
worker/                  Intermediario gratuito de TMDB en Cloudflare Workers (guarda la clave como secreto)
```

## Reproductor: qué películas se pueden ver

Solo fuentes autorizadas:
- **Películas abiertas de la Fundación Blender** (Creative Commons BY): Sintel, Tears of Steel, Elephants Dream,
  Cosmos Laundromat, Big Buck Bunny, Spring, Agent 327, Wing It!, Coffee Run, Sprite Fright y Caminandes (3).
- **Dominio público en España**: El viaje a la Luna (Méliès, †1938) y Asalto y robo de un tren (Porter, †1941).
  En España los autores fallecidos antes de 1987 tienen 80 años de protección, así que no basta con que una
  película sea de dominio público en EE. UU. (por eso no están Nosferatu, Caligari ni Nanuk).

Para añadir una película: comprobar la licencia, comprobar el archivo con `ffprobe <url>` (debe ser H.264 + AAC
para que Safari de iPhone lo reproduzca) y añadirla a `src/data/streams.ts` con su id de TMDB y la resolución real.
Los subtítulos .srt se convierten a .vtt y se guardan en `public/subtitulos/`.
Admite MP4 y HLS (`.m3u8`, con `hls: true`): Safari lo reproduce de forma nativa y en otros navegadores se usa hls.js.

## Disponibilidad gratuita en España

Para cada película se muestra primero si se ve en CINEMAX; si no, si está gratis (sin o con anuncios) en una plataforma
legal española (RTVE Play, Pluto TV, Rakuten TV, Plex…), y después suscripción, alquiler y compra. Los datos son de
JustWatch a través de TMDB. Esas plataformas se abren fuera de CINEMAX; nunca se presenta un tráiler como película.

## Recomendaciones personales («Para ti»)

Se calculan a partir del historial de Netflix y Prime Video y **se renuevan solas cada madrugada** con GitHub Actions
(`.github/workflows/recomendar.yml`), sin depender del PC. **El repositorio y sus registros son públicos**, así que ni el
historial ni las recomendaciones están aquí: viven en `privado/` (ignorada por git) y en Cloudflare KV. Para verlas hace
falta un código de 12 caracteres (`privado/codigo.txt`) que se escribe una vez en Perfil; el cálculo usa el secreto ADMIN
del Worker (`privado/admin.txt`, secreto `CINEMAX_ADMIN` en GitHub).

```
# solo cuando haya historiales nuevos: privado/netflix.csv (Title,Date) y privado/prime.csv (titulo,tipo,fecha)
node scripts/historial.mjs          # identifica cada título en TMDB (correcciones.json arregla los dudosos)
node scripts/preparar.mjs           # guarda lo visto en el almacén privado
node scripts/recomendar.mjs --ver   # recalcula y publica ya (opcional: si no, se hace solo de madrugada)
```

Las suscripciones que se tienen están en `src/data/plataformas.json` (`"mia": true`); lo usan la app y el cálculo. Los géneros que casi nunca
apetecen se eligen en Perfil (`src/store/apagados.ts`; de serie, animación) y solo salen si se pide ese género.

Las películas marcadas en la app con «Ya la he visto» se guardan en KV (`/marcas` del Worker) y `recomendar.mjs` las tiene en
cuenta. Para hacer pruebas, usar un código inventado con una copia del perfil, nunca el real.

## Clave de TMDB (no está en la web)

La web no lleva ninguna clave. Pide los datos a `https://cinemax-api.cinemax-pwa.workers.dev` (carpeta `worker/`,
Cloudflare Workers, plan gratuito sin tarjeta: 100 000 peticiones al día), que añade la clave y guarda las respuestas
en caché unas horas. La clave vive allí como secreto:

```
cd worker
npx wrangler secret put TMDB_API_KEY   # cambiar la clave
npx wrangler deploy                    # publicar cambios del intermediario
```

Solo acepta consultas de lectura de películas y solo desde la web de CINEMAX (y desde el PC/iPhone en la Wi-Fi de casa).

Este producto usa la API de TMDB, pero TMDB no lo respalda ni lo certifica.
