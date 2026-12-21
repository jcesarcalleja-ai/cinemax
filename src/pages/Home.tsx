import { useMemo } from 'react'
import { Hero } from '../components/Hero'
import { ErrorBox, TopBar } from '../components/Layout'
import { MovieRow } from '../components/MovieRow'
import { MARVEL_STUDIOS } from '../data/mcu'
import { STREAMS } from '../data/streams'
import { useAsync } from '../hooks/useAsync'
import { api } from '../lib/tmdb'
import type { Movie } from '../lib/types'
import { useFavorites } from '../store/favorites'
import { useContinueWatching } from '../store/progress'

const GENRE_ROWS = [
  { id: 28, title: 'Acción a tope' },
  { id: 878, title: 'Ciencia ficción' },
  { id: 16, title: 'Animación para todos' },
  { id: 35, title: 'Comedias' },
  { id: 27, title: 'Terror' },
  { id: 18, title: 'Dramas aclamados' },
]

export default function Home() {
  const favorites = useFavorites()
  const seed = favorites[0]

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
        <MovieRow title="Tendencias esta semana" movies={trending.data?.slice(0, 10)} loading={trending.loading} ranked />
        <MovieRow title="Para ver ahora en CINEMAX" movies={watchable.data} loading={watchable.loading} size="lg" />
        <MovieRow title="Ahora en cines" movies={nowPlaying.data} loading={nowPlaying.loading} size="lg" />
        <MovieRow title="Populares en CINEMAX" movies={popular.data} loading={popular.loading} />
        <MovieRow title="Universo Marvel" movies={marvel.data} loading={marvel.loading} />
        <MovieRow
          title={seed ? `Porque te gusta «${seed.title}»` : 'Recomendadas para ti'}
          movies={recs.data}
          loading={recs.loading}
        />
        <MovieRow title="Próximos estrenos" movies={upcoming.data} loading={upcoming.loading} />
        <MovieRow title="Las mejor valoradas" movies={topRated.data} loading={topRated.loading} />
        {GENRE_ROWS.map((g, i) => (
          <MovieRow key={g.id} title={g.title} movies={genres.data?.[i]} loading={genres.loading} />
        ))}
      </div>
    </>
  )
}
