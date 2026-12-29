import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ErrorBox } from '../components/Layout'
import { CloseIcon, PlayIcon, SearchIcon } from '../components/Icons'
import { Fila } from '../components/Fila'
import { Poster } from '../components/Poster'
import { useDebounced } from '../hooks/useAsync'
import { isPlayable, STREAMS } from '../data/streams'
import { GENRES } from '../lib/genres'
import { api, year as yearOf } from '../lib/tmdb'
import type { Movie, Paged } from '../lib/types'

const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: THIS_YEAR + 1 - 1950 + 1 }, (_, i) => THIS_YEAR + 1 - i)

export default function Search() {
  // Los filtros viven en la URL: al volver atrás desde una película, la búsqueda sigue ahí.
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const genre = Number(params.get('genero')) || undefined
  const year = Number(params.get('anio')) || undefined
  // Filtros especiales: películas que se ven en CINEMAX, gratis en España en otras plataformas, cine español
  const onlyCinemax = params.get('cinemax') === '1'
  const free = params.get('gratis') === '1'
  const spanish = params.get('espanol') === '1'
  const q = useDebounced(text.trim(), 400)

  const [movies, setMovies] = useState<Movie[]>([])
  // La página vuelve a 1 en cuanto cambia cualquier filtro
  const filterKey = `${q}|${genre}|${year}|${onlyCinemax}|${free}|${spanish}`
  const [pg, setPg] = useState({ key: filterKey, page: 1 })
  const page = pg.key === filterKey ? pg.page : 1
  const setPage = (n: number) => setPg({ key: filterKey, page: n })
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const sentinel = useRef<HTMLDivElement>(null)

  const setParam = (k: string, v?: string | number) => {
    const next = new URLSearchParams(params)
    if (v === undefined || v === '') next.delete(k)
    else next.set(k, String(v))
    setParams(next, { replace: true })
  }

  useEffect(() => setParam('q', q || undefined), [q]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cargar resultados (página 1 al cambiar los filtros; siguientes al llegar al final)
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(undefined)
    const req: Promise<Paged<Movie>> = onlyCinemax && !q
      ? Promise.all(STREAMS.map((x) => api.movie(x.id))).then((results) => ({
          page: 1,
          total_pages: 1,
          total_results: results.length,
          results: results.map((m) => ({ ...m, genre_ids: m.genres.map((g) => g.id) })),
        }))
      : q
        ? api.search(q, page, year)
        : api.discover({ genre, year, page, spanish, free })
    req
      .then((r) => {
        if (!alive) return
        // El buscador de TMDB no filtra por género ni por estos filtros: lo hacemos aquí
        const results = r.results.filter(
          (m) =>
            m.poster_path &&
            (!genre || m.genre_ids?.includes(genre)) &&
            (!year || !onlyCinemax || m.release_date?.startsWith(String(year))) &&
            (!onlyCinemax || isPlayable(m.id)) &&
            (!q || !spanish || (m as Movie & { original_language?: string }).original_language === 'es'),
        )
        setMovies((prev) => {
          const merged = page === 1 ? results : [...prev, ...results]
          return merged.filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i)
        })
        setTotalPages(Math.min(r.total_pages, 20))
      })
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [q, genre, year, page, onlyCinemax, free, spanish])

  // Carga infinita
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !loading && page < totalPages) setPage(page + 1)
      },
      { rootMargin: '600px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [loading, page, totalPages]) // eslint-disable-line react-hooks/exhaustive-deps

  const heading = q
    ? `Resultados para «${q}»`
    : onlyCinemax
      ? 'Para ver ahora en CINEMAX'
      : free
        ? 'Gratis en España en otras plataformas legales'
        : spanish
          ? 'Cine español'
          : genre || year
            ? 'Resultados'
            : 'Explora el catálogo'
  const chip = (on: boolean) =>
    `pressable shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-neutral-300'}`

  return (
    <div>
      <div className="pt-safe sticky top-0 z-30 bg-bg/90 backdrop-blur-xl">
        <div className="px-4 pt-3 pb-2">
          <h1 className="mb-3 text-2xl font-extrabold tracking-tight">Buscar</h1>
          <label className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2.5 ring-brand/60 focus-within:ring-2">
            <SearchIcon width={20} height={20} className="shrink-0 text-muted" />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Títulos en español o en versión original"
              enterKeyHint="search"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="w-full bg-transparent text-white outline-none placeholder:text-neutral-500"
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
            {text && (
              <button onClick={() => setText('')} aria-label="Borrar" className="text-muted">
                <CloseIcon width={18} height={18} />
              </button>
            )}
          </label>
        </div>

        {/* Filtros */}
        <Fila id="filtros" className="gap-2 px-4 pb-3">
          <select
            value={year ?? ''}
            onChange={(e) => setParam('anio', e.target.value || undefined)}
            className={`shrink-0 appearance-none rounded-full border px-3.5 py-1.5 text-sm font-medium ${year ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-white'}`}
          >
            <option value="">Año ▾</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button onClick={() => setParam('cinemax', onlyCinemax ? undefined : '1')} className={chip(onlyCinemax)}>
            ▶ En CINEMAX
          </button>
          <button onClick={() => setParam('gratis', free ? undefined : '1')} className={chip(free)}>
            Gratis en España
          </button>
          <button onClick={() => setParam('espanol', spanish ? undefined : '1')} className={chip(spanish)}>
            Cine español
          </button>
          <Link to="/marvel" className={chip(false)}>
            Marvel
          </Link>
          {GENRES.map((g) => (
            <button
              key={g.id}
              onClick={() => setParam('genero', genre === g.id ? undefined : g.id)}
              className={chip(genre === g.id)}
            >
              {g.name}
            </button>
          ))}
        </Fila>
      </div>

      <div className="px-4 pt-2">
        <h2 className="mb-3 text-[15px] font-semibold text-neutral-300">{heading}</h2>
        {free && (
          <p className="-mt-2 mb-3 text-[11px] text-muted">
            {q
              ? 'El filtro «Gratis» no se aplica al buscar por título: entra en la ficha para ver dónde está gratis.'
              : 'Según JustWatch (vía TMDB): RTVE Play, Pluto TV, Rakuten TV gratis, Plex… Se abren en su plataforma.'}
          </p>
        )}

        {error && movies.length === 0 ? (
          <ErrorBox message={error} onRetry={() => setPage(1)} />
        ) : !loading && movies.length === 0 ? (
          <p className="py-16 text-center text-muted">
            No hemos encontrado películas.
            <br />
            Prueba con otro título o quita algún filtro.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-x-2 gap-y-4">
            {movies.map((m) => (
              <Link key={m.id} to={`/pelicula/${m.id}`} className="pressable animate-fade-in">
                <div className="relative">
                  <Poster path={m.poster_path} title={m.title} sizes="(max-width: 640px) 32vw, 210px" />
                  {isPlayable(m.id) ? (
                    <span className="absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded bg-brand px-1 py-0.5 text-[9px] font-bold tracking-wide shadow">
                      <PlayIcon width={9} height={9} /> VER
                    </span>
                  ) : (
                    free &&
                    !q && (
                      <span className="absolute top-1.5 left-1.5 rounded bg-white px-1 py-0.5 text-[9px] font-bold tracking-wide text-black shadow">
                        GRATIS
                      </span>
                    )
                  )}
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs font-medium">{m.title}</p>
                <p className="text-[11px] text-muted">{yearOf(m.release_date)}</p>
              </Link>
            ))}
            {loading &&
              Array.from({ length: 9 }).map((_, i) => <div key={i} className="skeleton aspect-[2/3] rounded-md" />)}
          </div>
        )}
        <div ref={sentinel} className="h-4" />
      </div>
    </div>
  )
}
