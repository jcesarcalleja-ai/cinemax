import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Fila } from '../components/Fila'
import { Hero } from '../components/Hero'
import { ErrorBox, TopBar } from '../components/Layout'
import { MovieRow } from '../components/MovieRow'
import { FRANCHISES, MARVEL_STUDIOS } from '../data/mcu'
import { STREAMS } from '../data/streams'
import { useAsync } from '../hooks/useAsync'
import { api } from '../lib/tmdb'
import type { Movie } from '../lib/types'
import { useFavorites } from '../store/favorites'
import { usePerfil, vistasAhora } from '../store/gustos'
import { useContinueWatching } from '../store/progress'

const GENRE_ROWS = [
  { id: 28, title: 'Acción' },
  { id: 27, title: 'Terror' },
  { id: 878, title: 'Ciencia ficción' },
  { id: 35, title: 'Comedia' },
  { id: 18, title: 'Drama' },
  { id: 53, title: 'Suspense' },
  { id: 16, title: 'Animación' },
  { id: 12, title: 'Aventuras' },
  { id: 14, title: 'Fantasía' },
]

export default function Home() {
  const favorites = useFavorites()
  const seed = favorites[0]
  // Recomendaciones según el historial de Netflix y Prime (si se han activado en Perfil)
  const perfil = usePerfil()
  const [yaVistas] = useState(vistasAhora) // las que marques como vistas dejan de recomendarse
  const [elegidas, ...otras] = (perfil?.filas ?? []).filter((f) => ['top', 'novedades', 'netflix', 'prime', 'sagas'].includes(f.id))
    .map((f) => ({ ...f, pelis: f.pelis.filter((m) => !yaVistas.has(m.id)) }))

  const trending = useAsync(api.trending, [])
  const popular = useAsync(api.popular, [])
  const nowPlaying = useAsync(api.nowPlaying, [])
  const upcoming = useAsync(api.upcoming, [])
  const topRated = useAsync(api.topRated, [])
  // Películas que se pueden ver dentro de CINEMAX (licencia abierta o dominio público)
  const watchable = useAsync(() => Promise.all(STREAMS.map((s) => api.movie(s.id))), [])
  const continuing = useContinueWatching()
  const progress = useMemo(() => Object.fromEntries(continuing.map((p) => [p.id, p.t / p.d])), [continuing])
  const marvel = useAsync(
    () => api.byCompany(MARVEL_STUDIOS).then((r) => r.results.filter((m) => m.poster_path)),
    [],
  )
  const recs = useAsync(() => (seed ? api.recommendations(seed.id) : api.topRated()), [seed?.id])
  const genres = useAsync(() => Promise.all(GENRE_ROWS.map((g) => api.byGenre(g.id))), [])
  const spanish = useAsync(api.spanish, [])
  // Gratis y legal en España en otras plataformas (RTVE Play, Pluto TV, Rakuten TV gratis, Plex…)
  const freeES = useAsync(api.freeES, [])

  // Destacada: una de las 5 más vistas de la semana, que cambia cada día
  const featured = useMemo(() => {
    const list = trending.data?.filter((m) => m.backdrop_path && m.overview) ?? []
    return list.length ? list[new Date().getDate() % Math.min(5, list.length)] : undefined
  }, [trending.data])

  if (trending.error && !trending.data) {
    return (
      <>
        <TopBar />
        <div className="pt-[calc(var(--safe-top)+72px)]">
          <ErrorBox message={trending.error.message} onRetry={trending.retry} />
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar />
      <Hero movie={featured} badge="Top de la semana" />
      <div className="mt-6">
        <MovieRow
          title="Seguir viendo"
          movies={continuing as unknown as Movie[]}
          progress={progress}
          linkTo={(m) => `/ver/${m.id}`}
        />
        <MovieRow title="Para ver ahora en CINEMAX" movies={watchable.data} loading={watchable.loading} size="lg" />

        {elegidas && (
          <MovieRow title={elegidas.titulo} subtitle={elegidas.sub} movies={elegidas.pelis} size="lg" moreTo="/para-ti" />
        )}

        {/* Marvel: categoría principal */}
        <section className="mb-3">
          <div className="mb-2.5 flex items-baseline justify-between px-4">
            <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
              <span className="bg-brand px-1.5 text-[15px] font-black">MARVEL</span> Por personaje
            </h2>
            <Link to="/marvel" className="text-xs font-semibold text-neutral-400">
              Ver todo ›
            </Link>
          </div>
          <Fila id="marvel-personajes" className="gap-2 px-4">
            {FRANCHISES.map((f) => (
              <Link
                key={f.slug}
                to={`/marvel?orden=personajes#${f.slug}`}
                className="pressable shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-neutral-200"
              >
                {f.name}
              </Link>
            ))}
          </Fila>
        </section>
        <MovieRow title="Universo Marvel" movies={marvel.data} loading={marvel.loading} size="lg" moreTo="/marvel?orden=fases" />

        {otras.map((f) => (
          <MovieRow key={f.id} title={f.titulo} subtitle={f.sub} movies={f.pelis} moreTo="/para-ti" />
        ))}
        <MovieRow title="Tendencias esta semana" movies={trending.data?.slice(0, 10)} loading={trending.loading} ranked />
        <MovieRow
          title="Gratis en España en otras plataformas"
          subtitle="Legales y sin suscripción (con o sin anuncios). Se abren en su plataforma."
          movies={freeES.data}
          loading={freeES.loading}
          moreTo="/buscar?gratis=1"
        />
        <MovieRow title="Ahora en cines" movies={nowPlaying.data} loading={nowPlaying.loading} size="lg" />
        <MovieRow title="Populares en CINEMAX" movies={popular.data} loading={popular.loading} />
        {(seed || !perfil) && (
          <MovieRow
            title={seed ? `Porque te gusta «${seed.title}»` : 'Recomendadas para ti'}
            movies={recs.data}
            loading={recs.loading}
          />
        )}
        <MovieRow title="Próximos estrenos" movies={upcoming.data} loading={upcoming.loading} />
        <MovieRow title="Las mejor valoradas" movies={topRated.data} loading={topRated.loading} />
        {GENRE_ROWS.map((g, i) => (
          <MovieRow
            key={g.id}
            title={g.title}
            movies={genres.data?.[i]}
            loading={genres.loading}
            moreTo={`/buscar?genero=${g.id}`}
          />
        ))}
        <MovieRow title="Cine español" movies={spanish.data} loading={spanish.loading} moreTo="/buscar?espanol=1" />
      </div>
    </>
  )
}
