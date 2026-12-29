import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Fila } from '../components/Fila'
import { MovieRow } from '../components/MovieRow'
import { Poster } from '../components/Poster'
import { FRANCHISES, MARVEL_ENTERTAINMENT, MCU, PHASE_INFO, SAGAS, type McuEntry } from '../data/mcu'
import { useAsync } from '../hooks/useAsync'
import { hayPosicion } from '../hooks/usePosicion'
import { api, backdropSrc, dateES, franchiseMovies, year } from '../lib/tmdb'
import type { MovieDetails } from '../lib/types'

type Mode = 'personajes' | 'fases' | 'estreno' | 'cronologico'
const MODES: { id: Mode; label: string }[] = [
  { id: 'personajes', label: 'Personajes' },
  { id: 'fases', label: 'Fases' },
  { id: 'estreno', label: 'Estreno' },
  { id: 'cronologico', label: 'Cronológico' },
]

type Item = McuEntry & { tmdb?: MovieDetails }

export default function Marvel() {
  const [params, setParams] = useSearchParams()
  const mode = (params.get('orden') as Mode) || 'personajes'

  // Datos oficiales de TMDB (título en España, cartel, sinopsis) para cada película del UCM
  const details = useAsync(
    () =>
      Promise.allSettled(MCU.map((m) => api.movie(m.id))).then((rs) =>
        Object.fromEntries(rs.map((r, i) => [MCU[i].id, r.status === 'fulfilled' ? r.value : undefined])),
      ),
    [],
  )
  const others = useAsync(
    () =>
      api
        .byCompany(MARVEL_ENTERTAINMENT)
        .then((r) => r.results.filter((m) => m.poster_path && !MCU.some((x) => x.id === m.id))),
    [],
  )

  const items: Item[] = useMemo(() => MCU.map((m) => ({ ...m, tmdb: details.data?.[m.id] })), [details.data])
  const today = new Date().toISOString().slice(0, 10)
  const released = items.filter((m) => m.date <= today)
  const latest = [...released].sort((a, b) => b.date.localeCompare(a.date))[0]
  const next = items.filter((m) => m.date > today).sort((a, b) => a.date.localeCompare(b.date))[0]

  const bd = backdropSrc(latest?.tmdb?.backdrop_path ?? null)

  return (
    <div>
      {/* Cabecera con la última película estrenada */}
      <div className="relative h-[52vh] max-h-[460px] min-h-[320px] overflow-hidden">
        {bd ? (
          <img
            src={bd.src}
            srcSet={bd.srcSet}
            sizes="100vw"
            alt=""
            className="animate-fade-in absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="skeleton absolute inset-0" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-black/50" />
        <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
          <span className="inline-block bg-brand px-2 py-0.5 text-[28px] leading-none font-black tracking-tight">
            UNIVERSO MARVEL
          </span>
          <p className="mt-2 text-sm text-neutral-300">
            {MCU.length} películas · 6 fases · 2 sagas
          </p>
          {latest && (
            <Link to={`/pelicula/${latest.id}`} className="mt-3 block text-sm">
              <span className="text-muted">Último estreno: </span>
              <span className="font-semibold">{latest.tmdb?.title ?? latest.title}</span>
            </Link>
          )}
          {next && (
            <p className="mt-1 text-sm">
              <span className="text-muted">Próximo: </span>
              <span className="font-semibold">{next.tmdb?.title ?? next.title}</span>
              <span className="text-muted"> · {dateES(next.date)}</span>
            </p>
          )}
        </div>
      </div>

      {/* Selector de orden */}
      <div className="pt-safe sticky top-0 z-30 bg-bg/90 px-4 py-3 backdrop-blur-xl">
        <div className="grid grid-cols-4 rounded-lg bg-surface-2 p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setParams({ orden: m.id }, { replace: true })}
              className={`rounded-md py-1.5 text-[13px] font-semibold transition-all duration-200 ${mode === m.id ? 'bg-brand text-white shadow' : 'text-neutral-400'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div key={mode} className="animate-fade-in pt-2">
        {mode === 'personajes' && <ByHero />}
        {mode === 'fases' && <ByPhase items={items} loading={details.loading} />}
        {mode === 'estreno' && (
          <List items={[...items].sort((a, b) => a.date.localeCompare(b.date))} loading={details.loading} showEra={false} />
        )}
        {mode === 'cronologico' && (
          <>
            <p className="px-4 pb-3 text-xs text-muted">
              Orden en el que transcurre la historia dentro del universo. Las fechas son las del propio relato.
            </p>
            <List items={[...items].sort((a, b) => a.chrono - b.chrono)} loading={details.loading} showEra />
          </>
        )}
      </div>

      <div className="mt-8">
        <MovieRow title="Más héroes y villanos de Marvel" movies={others.data} loading={others.loading} />
      </div>
    </div>
  )
}

/** Marvel por personaje: Iron Man, Spider-Man, X-Men… (incluye películas de Sony y Fox) */
function ByHero() {
  const { hash } = useLocation()
  const data = useAsync(
    () => Promise.all(FRANCHISES.map((f) => franchiseMovies(f.collections, f.extra))),
    [],
  )
  // Si venimos de un atajo de Inicio (/marvel#spider-man), bajar hasta ese personaje (salvo al volver atrás)
  const [volviendo] = useState(hayPosicion)
  useEffect(() => {
    if (!hash || !data.data || volviendo) return
    document.getElementById(`saga-${hash.slice(1)}`)?.scrollIntoView({ block: 'start' })
  }, [hash, data.data, volviendo])
  return (
    <>
      <Fila id="personajes" className="mb-4 gap-2 px-4">
        {FRANCHISES.map((f) => (
          <a
            key={f.slug}
            href={`#saga-${f.slug}`}
            onClick={(e) => {
              e.preventDefault()
              document.getElementById(`saga-${f.slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className="pressable shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-neutral-200"
          >
            {f.name}
          </a>
        ))}
      </Fila>
      {FRANCHISES.map((f, i) => (
        <div key={f.slug} id={`saga-${f.slug}`} className="scroll-mt-[calc(var(--safe-top)+64px)]">
          <MovieRow
            title={data.data ? `${f.name} · ${data.data[i].length}` : f.name}
            movies={data.data?.[i]}
            loading={data.loading}
            withYear
          />
        </div>
      ))}
      <p className="px-4 pb-2 text-[11px] text-muted">
        Incluye las películas de Marvel Studios, Sony (Spider-Man) y 20th Century Fox (X-Men, Deadpool, 4 Fantásticos).
      </p>
    </>
  )
}

function ByPhase({ items, loading }: { items: Item[]; loading: boolean }) {
  return (
    <>
      {SAGAS.map((saga) => (
        <section key={saga.name} className="mb-4">
          <h2 className="px-4 pt-2 pb-3 text-xl font-extrabold tracking-tight">
            {saga.name}
          </h2>
          {saga.phases.map((p) => {
            const list = items.filter((m) => m.phase === p).sort((a, b) => a.date.localeCompare(b.date))
            return (
              <div key={p} className="mb-6">
                <div className="mb-2 flex items-baseline gap-2 px-4">
                  <span className="h-4 w-1 self-center rounded-full bg-brand" />
                  <h3 className="text-[17px] font-bold">{PHASE_INFO[p].title}</h3>
                  <span className="text-xs text-muted">
                    {PHASE_INFO[p].years} · {list.length} películas
                  </span>
                </div>
                <Fila id={`fase-${p}`} listo={!loading} className="snap-x snap-mandatory scroll-px-4 gap-2.5 px-4">
                  {list.map((m) => (
                    <Link key={m.id} to={`/pelicula/${m.id}`} className="pressable w-[34vw] max-w-[170px] shrink-0 snap-start">
                      {loading ? (
                        <div className="skeleton aspect-[2/3] rounded-md" />
                      ) : (
                        <Poster path={m.tmdb?.poster_path ?? null} title={m.title} sizes="(max-width: 500px) 34vw, 170px" />
                      )}
                      <p className="mt-1.5 line-clamp-2 text-xs leading-tight font-semibold">{m.tmdb?.title ?? m.title}</p>
                      <p className="text-[11px] text-muted">{year(m.date)}</p>
                    </Link>
                  ))}
                </Fila>
              </div>
            )
          })}
        </section>
      ))}
    </>
  )
}

function List({ items, loading, showEra }: { items: Item[]; loading: boolean; showEra: boolean }) {
  const [open, setOpen] = useState<number>()
  return (
    <ol className="space-y-3 px-4">
      {items.map((m, i) => (
        <li key={m.id} className="animate-slide-up" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
          <div className="flex gap-3 rounded-xl bg-surface p-2.5">
            <Link to={`/pelicula/${m.id}`} className="pressable relative w-[92px] shrink-0">
              {loading ? (
                <div className="skeleton aspect-[2/3] rounded-md" />
              ) : (
                <Poster path={m.tmdb?.poster_path ?? null} title={m.title} sizes="92px" />
              )}
              <span className="absolute -top-1.5 -left-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold shadow">
                {i + 1}
              </span>
            </Link>
            <div className="min-w-0 flex-1 py-0.5">
              <Link to={`/pelicula/${m.id}`}>
                <h3 className="text-[15px] leading-tight font-bold">{m.tmdb?.title ?? m.title}</h3>
              </Link>
              <p className="mt-1 text-xs text-muted">
                {PHASE_INFO[m.phase].title} · {dateES(m.date)}
              </p>
              {showEra && (
                <p className="mt-1 inline-block rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-medium text-neutral-200">
                  {m.era === 'Por confirmar' ? 'Época por confirmar' : `Transcurre en: ${m.era}`}
                </p>
              )}
              <button
                onClick={() => setOpen(open === m.id ? undefined : m.id)}
                className="mt-1.5 text-left"
              >
                <p className={`text-[13px] leading-snug text-neutral-300 ${open === m.id ? '' : 'line-clamp-3'}`}>
                  {m.tmdb?.overview || (loading ? 'Cargando sinopsis…' : 'Sinopsis todavía no disponible.')}
                </p>
                {open !== m.id && m.tmdb?.overview && <span className="text-xs font-semibold text-neutral-500">Leer más</span>}
              </button>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
