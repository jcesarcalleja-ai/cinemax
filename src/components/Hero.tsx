import { isPlayable } from '../data/streams'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Movie } from '../lib/types'
import { posterSrc, year } from '../lib/tmdb'
import { genreName } from '../lib/genres'
import { toggleFavorite, useIsFavorite } from '../store/favorites'
import { CheckIcon, InfoIcon, PlayIcon, PlusIcon } from './Icons'

/** Gran cartel destacado, al estilo de las plataformas de streaming en móvil. */
export function Hero({ movie, badge }: { movie?: Movie; badge?: string }) {
  const nav = useNavigate()
  const fav = useIsFavorite(movie?.id ?? -1)
  const [loaded, setLoaded] = useState(false)

  if (!movie) {
    return (
      <div className="px-4 pt-[calc(var(--safe-top)+64px)]">
        <div className="skeleton mx-auto aspect-[2/3] w-full max-w-[420px] rounded-xl" />
      </div>
    )
  }

  // Cartel en tamaño original: en un iPhone ocupa casi toda la anchura, así que pedimos la máxima resolución.
  const img = posterSrc(movie.poster_path, 'w780')
  const genres = (movie.genre_ids ?? []).map(genreName).filter(Boolean).slice(0, 3)

  return (
    <div className="relative">
      {/* Fondo difuminado con los colores del cartel */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        {img && <img src={img.src} alt="" className="h-full w-full scale-125 object-cover opacity-40 blur-3xl" />}
        <div className="absolute inset-0 bg-gradient-to-b from-bg/30 via-bg/60 to-bg" />
      </div>

      <div className="px-4 pt-[calc(var(--safe-top)+64px)] pb-2">
        <Link
          to={`/pelicula/${movie.id}`}
          className="relative mx-auto block aspect-[2/3] w-full max-w-[420px] overflow-hidden rounded-xl shadow-[0_20px_60px_-10px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
        >
          {!loaded && <div className="skeleton absolute inset-0" />}
          {img && (
            <img
              src={img.src}
              srcSet={img.srcSet}
              sizes="(max-width: 480px) 92vw, 420px"
              alt={movie.title}
              fetchPriority="high"
              onLoad={() => setLoaded(true)}
              className={`h-full w-full object-cover transition-opacity duration-700 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            />
          )}
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-4 text-center">
            {badge && (
              <span className="mb-2 inline-block rounded-sm bg-brand px-1.5 py-0.5 text-[11px] font-bold tracking-wide uppercase">
                {badge}
              </span>
            )}
            <p className="text-[13px] text-white/85">
              {[year(movie.release_date), ...genres].filter(Boolean).join('  •  ')}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {/* Si se puede ver en CINEMAX, «Reproducir»; si no, solo el tráiler (nunca se presenta como película) */}
              <button
                onClick={(e) => {
                  e.preventDefault()
                  nav(isPlayable(movie.id) ? `/ver/${movie.id}` : `/pelicula/${movie.id}?trailer=1`)
                }}
                className={`pressable flex items-center justify-center gap-1.5 rounded-md py-2.5 font-semibold ${isPlayable(movie.id) ? 'bg-brand text-white' : 'bg-white text-black'}`}
              >
                <PlayIcon width={20} height={20} /> {isPlayable(movie.id) ? 'Reproducir' : 'Tráiler'}
              </button>
              <button
                onClick={(e) => {
                  e.preventDefault()
                  toggleFavorite(movie)
                }}
                className="pressable flex items-center justify-center gap-1.5 rounded-md bg-white/20 py-2.5 font-semibold backdrop-blur-md"
              >
                {fav ? <CheckIcon width={20} height={20} /> : <PlusIcon width={20} height={20} />} Mi lista
              </button>
            </div>
          </div>
        </Link>
        <Link to={`/pelicula/${movie.id}`} className="mt-3 flex items-center justify-center gap-1 text-sm text-muted">
          <InfoIcon width={16} height={16} /> Más información
        </Link>
      </div>
    </div>
  )
}
