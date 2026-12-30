import { useMemo, useState } from 'react'
import { Hero } from '../components/Hero'
import { ErrorBox, TopBar } from '../components/Layout'
import { MovieRow } from '../components/MovieRow'
import { QueVeo } from '../components/QueVeo'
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
  // Recomendaciones según el historial de Netflix y Prime (si se han activado en Perfil)
  const perfil = usePerfil()
  const [yaVistas] = useState(vistasAhora) // las que marques como vistas dejan de recomendarse
  const favorites = useFavorites()
  const seed = favorites[0]

  const trending = useAsync(async () => (perfil ? [] : api.trending()), [!perfil])
  const nowPlaying = useAsync(api.nowPlaying, [])
  const upcoming = useAsync(api.upcoming, [])
  // Películas que se pueden ver dentro de CINEMAX (licencia abierta o dominio público)
  const watchable = useAsync(async () => (perfil ? [] : Promise.all(STREAMS.map((s) => api.movie(s.id)))), [!perfil])
  const continuing = useContinueWatching()
  const progress = useMemo(() => Object.fromEntries(continuing.map((p) => [p.id, p.t / p.d])), [continuing])
  const recs = useAsync(async () => (perfil ? [] : seed ? api.recommendations(seed.id) : api.topRated()), [seed?.id, !perfil])
  const genres = useAsync(async () => (perfil ? [] : Promise.all(GENRE_ROWS.map((g) => api.byGenre(g.id)))), [!perfil])
  const spanish = useAsync(async () => (perfil ? [] : api.spanish()), [!perfil])
  // Gratis y legal en España en otras plataformas (RTVE Play, Pluto TV, Rakuten TV gratis, Plex…)
  const freeES = useAsync(async () => (perfil ? [] : api.freeES()), [!perfil])

  // Destacada: una de las 5 más vistas de la semana, que cambia cada día
  const featured = useMemo(() => {
    const list = trending.data?.filter((m) => m.backdrop_path && m.overview) ?? []
    return list.length ? list[new Date().getDate() % Math.min(5, list.length)] : undefined
  }, [trending.data])

  if (trending.error && !trending.data && !perfil) {
    return (
      <>
        <TopBar />
        <div className="pt-[calc(var(--safe-top)+72px)]">
          <ErrorBox message={trending.error.message} onRetry={trending.retry} />
        </div>
      </>
    )
  }

  const seguirViendo = (
    <MovieRow title="Seguir viendo" movies={continuing as unknown as Movie[]} progress={progress} linkTo={(m) => `/ver/${m.id}`} />
  )
  const reproducibles = <MovieRow title="Para ver ahora dentro de CINEMAX" movies={watchable.data} loading={watchable.loading} />
  const deTemporada = (
    <>
      <MovieRow title="Ahora en cines" movies={nowPlaying.data} loading={nowPlaying.loading} />
      <MovieRow title="Tendencias esta semana" movies={trending.data?.slice(0, 10)} loading={trending.loading} ranked />
      <MovieRow title="Próximos estrenos" movies={upcoming.data} loading={upcoming.loading} />
    </>
  )

  // Con tus gustos activados, Inicio responde a «¿qué peli me veo?»
  if (perfil) {
    const nueva = (id: string, enlace = '/para-ti') => {
      const f = perfil.filas.find((x) => x.id === id)
      return (
        f && (
          <MovieRow
            title={f.titulo}
            subtitle={f.sub}
            movies={f.pelis.filter((m) => !yaVistas.has(m.id))}
            size={id === 'top' ? 'lg' : 'md'}
            moreTo={enlace}
          />
        )
      )
    }
    const vista = (id: string, enlace = '/vistas') => {
      const f = perfil.filasVistas?.find((x) => x.id === id)
      return (
        f && (
          <MovieRow
            title={f.titulo}
            subtitle={f.sub}
            movies={f.pelis.filter((m) => yaVistas.has(m.id))}
            size={id === 'volver' ? 'lg' : 'md'}
            moreTo={enlace}
            sinEtiqueta
          />
        )
      )
    }
    return (
      <>
        <TopBar />
        <QueVeo />
        <div className="mt-8">
          {seguirViendo}
          <MovieRow title="De tu lista" movies={favorites.filter((m) => !yaVistas.has(m.id)) as unknown as Movie[]} moreTo="/favoritos" />
          {nueva('top')}
          {nueva('netflix', '/para-ti?en=netflix')}
          {nueva('prime', '/para-ti?en=prime')}
          {vista('volver-plataformas', '/vistas?en=mias')}
          <MovieRow title="Ahora en cines" movies={nowPlaying.data} loading={nowPlaying.loading} />
          <MovieRow title="Próximos estrenos" movies={upcoming.data} loading={upcoming.loading} />
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar />
      <Hero movie={featured} badge="Top de la semana" />
      <div className="mt-6">
        {seguirViendo}
        {reproducibles}
        <MovieRow
          title="Gratis en España en otras plataformas"
          subtitle="Legales y sin suscripción (con o sin anuncios). Se abren en su plataforma."
          movies={freeES.data}
          loading={freeES.loading}
          moreTo="/buscar?gratis=1"
        />
        {deTemporada}
        <MovieRow title={seed ? `Porque te gusta «${seed.title}»` : 'Recomendadas'} movies={recs.data} loading={recs.loading} />
        {GENRE_ROWS.map((g, i) => (
          <MovieRow key={g.id} title={g.title} movies={genres.data?.[i]} loading={genres.loading} moreTo={`/buscar?genero=${g.id}`} />
        ))}
        <MovieRow title="Cine español" movies={spanish.data} loading={spanish.loading} moreTo="/buscar?espanol=1" />
      </div>
    </>
  )
}
