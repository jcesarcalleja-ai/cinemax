import plataformas from '../data/plataformas.json'
import type { Movie, MovieDetails, Paged, Video } from './types'

// Las peticiones a TMDB pasan por nuestro intermediario gratuito (Cloudflare Workers, carpeta worker/):
// él añade la clave, así que la clave de TMDB NO está en la web que se descarga el iPhone.
declare const __TMDB_API__: string
const API = __TMDB_API__.replace(/\/$/, '') + '/3'
// Español de España: títulos oficiales en España, sinopsis en castellano y carteles en español cuando existen.
const LANG = 'es-ES'
const REGION = 'ES'

const memory = new Map<string, Promise<unknown>>()

export class TmdbError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const qs = new URLSearchParams({ language: LANG })
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v))
  const url = `${API}/${path}?${qs}`
  const hit = memory.get(url)
  if (hit) return hit as Promise<T>
  const p = fetch(url)
    .then(async (r) => {
      if (!r.ok) {
        const msg = r.status === 401 ? 'El servidor de datos no tiene una clave de TMDB válida.' : `Error ${r.status} al cargar datos.`
        throw new TmdbError(msg, r.status)
      }
      return (await r.json()) as T
    })
    .catch((e) => {
      memory.delete(url) // no guardamos errores: se reintenta la próxima vez
      throw e instanceof TmdbError ? e : new TmdbError('Sin conexión. Mostrando lo guardado si lo hay.', 0)
    })
  memory.set(url, p)
  return p
}

/* ----------------------------- Listas ----------------------------- */

// Disponibilidad gratuita en España según JustWatch (a través de TMDB)
const FREE_ES = { watch_region: 'ES', with_watch_monetization_types: 'free|ads' }

const list = (path: string, extra: Record<string, string | number> = {}) =>
  tmdb<Paged<Movie>>(path, { region: REGION, ...extra }).then((r) => r.results.filter((m) => m.poster_path))

export const api = {
  trending: () => list('trending/movie/week'),
  popular: () => list('movie/popular'),
  topRated: () => list('movie/top_rated'),
  byGenre: (genreId: number) =>
    list('discover/movie', { with_genres: genreId, sort_by: 'popularity.desc', 'vote_count.gte': 300 }),
  byCompany: (companyId: number, page = 1) =>
    tmdb<Paged<Movie>>('discover/movie', {
      with_companies: companyId,
      sort_by: 'primary_release_date.desc',
      'vote_count.gte': 50,
      page,
    }),
  recommendations: (id: number) => list(`movie/${id}/recommendations`),
  search: (query: string, page = 1, year?: number) =>
    tmdb<Paged<Movie>>('search/movie', { query, page, include_adult: 'false', primary_release_year: year }),
  discover: (params: { genre?: number; year?: number; page?: number; sort?: string; spanish?: boolean; free?: boolean }) =>
    tmdb<Paged<Movie>>('discover/movie', {
      with_genres: params.genre,
      primary_release_year: params.year,
      page: params.page ?? 1,
      sort_by: params.sort ?? 'popularity.desc',
      'vote_count.gte': params.free ? 5 : 20,
      include_adult: 'false',
      with_origin_country: params.spanish ? 'ES' : undefined,
      ...(params.free ? FREE_ES : {}),
    }),
  /** Cine español (producción española), por popularidad */
  spanish: () => list('discover/movie', { with_origin_country: 'ES', sort_by: 'popularity.desc', 'vote_count.gte': 50 }),
  /** Películas que en España se pueden ver gratis legalmente (con o sin anuncios) en alguna plataforma */
  freeES: () => list('discover/movie', { ...FREE_ES, sort_by: 'popularity.desc', 'vote_count.gte': 50 }),
  /** Sagas de TMDB (Iron Man, X-Men…): todas sus películas */
  collection: (id: number) => tmdb<{ id: number; name: string; parts: Movie[] }>(`collection/${id}`),
  details: (id: number) =>
    tmdb<MovieDetails>(`movie/${id}`, {
      append_to_response: 'credits,videos,recommendations,watch/providers,translations',
      // Tráileres en castellano primero, después versión original (inglés) y sin idioma.
      include_video_language: 'es,en,null',
    }),
  movie: (id: number) => tmdb<MovieDetails>(`movie/${id}`),
}

/** Todas las películas de una saga de Marvel (varias colecciones + sueltas), por fecha de estreno */
export async function franchiseMovies(collections: number[], extra: number[] = []): Promise<Movie[]> {
  const [cols, singles] = await Promise.all([
    Promise.allSettled(collections.map((c) => api.collection(c))),
    Promise.allSettled(extra.map((id) => api.movie(id))),
  ])
  const all: Movie[] = [
    ...cols.flatMap((r) => (r.status === 'fulfilled' ? r.value.parts : [])),
    ...singles.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])),
  ]
  return all
    .filter((m, i, a) => m.poster_path && a.findIndex((x) => x.id === m.id) === i)
    .sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999'))
}

/* ----------------------------- Imágenes ----------------------------- */
// Los carteles se piden en varios tamaños (srcset) para que el iPhone (pantalla x3)
// descargue el más nítido que necesita, sin bajar nunca de calidad.

const IMG = 'https://image.tmdb.org/t/p'

export function posterSrc(path: string | null, base: 'w342' | 'w500' | 'w780' | 'original' = 'w500') {
  if (!path) return undefined
  return {
    src: `${IMG}/${base}${path}`,
    srcSet: `${IMG}/w342${path} 342w, ${IMG}/w500${path} 500w, ${IMG}/w780${path} 780w, ${IMG}/original${path} 2000w`,
  }
}

export function backdropSrc(path: string | null) {
  if (!path) return undefined
  return {
    src: `${IMG}/w1280${path}`,
    srcSet: `${IMG}/w780${path} 780w, ${IMG}/w1280${path} 1280w, ${IMG}/original${path} 3840w`,
  }
}

export const profileSrc = (path: string | null) => (path ? `${IMG}/w185${path}` : undefined)
export const logoSrc = (path: string | null) => (path ? `${IMG}/w92${path}` : undefined)

/* ----------------------------- Sinopsis ----------------------------- */

interface Translation {
  iso_639_1: string
  iso_3166_1: string
  data: { overview?: string; title?: string }
}

/** Devuelve la sinopsis en castellano; si no hay, la de español de Latinoamérica; si no, la original avisando. */
export function bestOverview(m: MovieDetails): { text: string; note?: string } {
  if (m.overview?.trim()) return { text: m.overview }
  const tr = (m as MovieDetails & { translations?: { translations: Translation[] } }).translations?.translations ?? []
  const es = tr.find((t) => t.iso_639_1 === 'es' && t.data.overview?.trim())
  if (es) return { text: es.data.overview!, note: 'Sinopsis en español de Latinoamérica (no hay versión de España).' }
  const en = tr.find((t) => t.iso_639_1 === 'en' && t.data.overview?.trim())
  if (en) return { text: en.data.overview!, note: 'Sinopsis aún no traducida al castellano: se muestra la original en inglés.' }
  return { text: 'Sinopsis todavía no disponible.' }
}

/** Argumento solo si lo hay en español (para la propuesta de Inicio) */
export function sinopsisES(m?: MovieDetails) {
  if (!m) return undefined
  if (m.overview?.trim()) return m.overview
  const tr = (m as MovieDetails & { translations?: { translations: Translation[] } }).translations?.translations ?? []
  return tr.find((t) => t.iso_639_1 === 'es' && t.data.overview?.trim())?.data.overview
}

/* ----------------------------- Tráileres ----------------------------- */

export interface TrailerInfo {
  video: Video & { iso_3166_1?: string; size?: number }
  audio: string // idioma del audio, según TMDB
  quality?: string // calidad máxima declarada en TMDB (HD / Full HD / 4K)
  subtitlesHint: boolean // pedimos a YouTube subtítulos en español (solo si el vídeo los tiene)
}

export function qualityLabel(size?: number) {
  if (!size) return undefined
  if (size >= 2160) return '4K'
  if (size >= 1080) return 'Full HD'
  if (size >= 720) return 'HD'
  return 'SD'
}

/**
 * Solo tráileres de YouTube publicados como "oficiales" en TMDB (canales de los estudios/distribuidoras).
 * Prioridad: castellano (España) → español → versión original. Dentro de cada grupo: tráiler > teaser, más resolución.
 */
export function pickTrailers(videos: Video[] = []): TrailerInfo[] {
  const yt = videos.filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
  // Solo vídeos marcados como oficiales: si no hay ninguno, no se muestra tráiler (nada de subidas de terceros).
  const pool = yt.filter((v) => v.official) as TrailerInfo['video'][]

  const langRank = (v: TrailerInfo['video']) =>
    v.iso_639_1 === 'es' && v.iso_3166_1 === 'ES' ? 0 : v.iso_639_1 === 'es' ? 1 : 2
  const sorted = [...pool].sort(
    (a, b) =>
      langRank(a) - langRank(b) ||
      (a.type === 'Trailer' ? 0 : 1) - (b.type === 'Trailer' ? 0 : 1) ||
      (b.size ?? 0) - (a.size ?? 0) ||
      b.published_at.localeCompare(a.published_at),
  )

  // TMDB a veces etiqueta como "español" un tráiler en versión original subtitulada: lo detectamos por el título.
  const isVose = (v: Video) => /\bV\.?\s?O\.?\s?S\.?\s?E?\b|subtitulad|\bVOSE\b/i.test(v.name)

  const ranked = sorted.map((v) => {
    const r = langRank(v)
    const vose = r < 2 && isVose(v)
    return {
      video: v,
      rank: vose ? 1.5 : r, // el doblado al castellano va siempre antes que la V.O.S.E.
      audio: vose
        ? 'V.O. subtitulada en español'
        : r === 0
          ? 'Castellano'
          : r === 1
            ? 'Español (Latinoamérica)'
            : v.iso_639_1 === 'en'
              ? 'V.O. inglés'
              : 'V.O.',
      quality: qualityLabel(v.size),
      subtitlesHint: r === 2,
    }
  })
  return ranked
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 8)
    .map(({ rank: _rank, ...t }) => t)
}

/* ----------------------------- Dónde verla ----------------------------- */

export interface Provider {
  provider_id: number
  provider_name: string
  logo_path: string | null
}
export interface WatchProviders {
  link?: string
  flatrate?: Provider[]
  rent?: Provider[]
  buy?: Provider[]
  free?: Provider[]
  ads?: Provider[]
}

export function providersES(m: MovieDetails): WatchProviders | undefined {
  const wp = (m as MovieDetails & { 'watch/providers'?: { results: Record<string, WatchProviders> } })['watch/providers']
  return wp?.results?.ES
}

/**
 * Buscadores de cada plataforma: abren la búsqueda con el título, no la película exacta. Que se abra la app o la web
 * depende de cada plataforma. Si no conocemos la plataforma (o es un canal que se paga aparte), se usa la página de TMDB/JustWatch,
 * que enlaza a la ficha exacta de la película en cada servicio.
 */
const SEARCH_URLS: [RegExp, (q: string) => string][] = [
  [/^netflix/i, (q) => `https://www.netflix.com/search?q=${q}`],
  [/^amazon prime video|^amazon video/i, (q) => `https://www.primevideo.com/search?phrase=${q}`],
  [/^apple tv/i, (q) => `https://tv.apple.com/es/search?term=${q}`],
  [/^rakuten/i, (q) => `https://www.rakuten.tv/es/search?q=${q}`],
  [/^movistar/i, (q) => `https://www.movistarplus.es/buscador?q=${q}`],
  [/^rtve/i, (q) => `https://www.rtve.es/play/buscador/?q=${q}`],
  [/^atres/i, (q) => `https://www.atresplayer.com/buscador/?q=${q}`],
  [/^pluto/i, (q) => `https://pluto.tv/es/search/details/?query=${q}`],
  [/^flixol/i, (q) => `https://flixole.com/buscar?q=${q}`],
  [/^mubi$/i, (q) => `https://mubi.com/es/search/films?query=${q}`],
  [/^youtube/i, (q) => `https://www.youtube.com/results?search_query=${q}`],
]

/** Canales que se contratan aparte dentro de Prime Video o Apple TV: no van incluidos en la suscripción */
export const esCanal = (p: Provider) => /(amazon|apple tv) channel$/i.test(p.provider_name.trim())
const conocida = (p: Provider) => plataformas.find((x) => x.tmdb.includes(p.provider_id))
/** Incluida en una suscripción que ya paga */
export const esMiPlataforma = (p: Provider) => !!conocida(p)?.mia
/** ¿Su enlace abre la búsqueda en la plataforma? Si no, abre la página con los enlaces directos */
export const tieneBuscador = (p: Provider) => !esCanal(p) && SEARCH_URLS.some(([re]) => re.test(p.provider_name.trim()))

export function watchUrl(p: Provider, title: string, fallback?: string) {
  if (esCanal(p)) return fallback
  const q = encodeURIComponent(title)
  const hit = SEARCH_URLS.find(([re]) => re.test(p.provider_name.trim()))
  return hit ? hit[1](q) : fallback
}

/** Nombre legible de la plataforma (TMDB a veces lo da en minúsculas, p. ej. «rtve») */
const NICE_NAMES: [RegExp, string][] = [
  [/^rtve/i, 'RTVE Play'],
  [/^pluto/i, 'Pluto TV'],
  [/^atres/i, 'Atresplayer'],
  [/^plex/i, 'Plex'],
]
export function providerName(p: Provider) {
  const n = p.provider_name.trim()
  if (esCanal(p)) return `${n.replace(/ (amazon|apple tv) channel$/i, '').trim()} (canal de pago en ${/amazon/i.test(n) ? 'Prime' : 'Apple TV'})`
  const c = conocida(p)
  if (c) return c.nombre
  if (/^amazon video/i.test(n)) return 'Prime Video (de pago)'
  return NICE_NAMES.find(([re]) => re.test(n))?.[1] ?? n
}

/** Plataformas que aparecen con distinto nombre (canal de Amazon, versión con anuncios…) se agrupan en una. */
export function uniqueProviders(list?: Provider[]) {
  const seen = new Set<string>()
  return (list ?? []).filter((p) => {
    const k = p.provider_name.replace(/ (with ads|amazon channel|apple tv channel)$/i, '').trim().toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/* ----------------------------- Utilidades ----------------------------- */

/** Nota con un decimal y coma: 7,6 */
export const nota = (n: number) => n.toFixed(1).replace('.', ',')

export const year = (date?: string) => (date ? date.slice(0, 4) : '')

export function runtimeText(min?: number | null) {
  if (!min) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`
}

export function dateES(date?: string) {
  if (!date) return 'Fecha por confirmar'
  return new Date(date + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}
