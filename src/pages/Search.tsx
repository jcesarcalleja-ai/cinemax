import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ErrorBox } from '../components/Layout'
import { CloseIcon, SearchIcon } from '../components/Icons'
import { Poster } from '../components/Poster'
import { useDebounced } from '../hooks/useAsync'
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
  const q = useDebounced(text.trim(), 400)

  const [movies, setMovies] = useState<Movie[]>([])
  // La página vuelve a 1 en cuanto cambia cualquier filtro
  const filterKey = `${q}|${genre}|${year}`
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
    const req: Promise<Paged<Movie>> = q
      ? api.search(q, page, year)
      : api.discover({ genre, year, page })
    req
      .then((r) => {
        if (!alive) return
        // El buscador de TMDB no filtra por género: lo hacemos aquí
        const results = r.results.filter((m) => m.poster_path && (!q || !genre || m.genre_ids?.includes(genre)))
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
  }, [q, genre, year, page])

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

  const heading = q ? `Resultados para «${q}»` : genre || year ? 'Resultados' : 'Explora el catálogo'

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
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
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
          {GENRES.map((g) => (
            <button
              key={g.id}
              onClick={() => setParam('genero', genre === g.id ? undefined : g.id)}
              className={`pressable shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${genre === g.id ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-neutral-300'}`}
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-2">
        <h2 className="mb-3 text-[15px] font-semibold text-neutral-300">{heading}</h2>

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
                <Poster path={m.poster_path} title={m.title} sizes="(max-width: 640px) 32vw, 210px" />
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
