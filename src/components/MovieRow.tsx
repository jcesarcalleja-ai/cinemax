import { Link } from 'react-router'
import type { Movie } from '../lib/types'
import { Poster } from './Poster'

interface Props {
  title: string
  movies?: Movie[]
  loading?: boolean
  size?: 'md' | 'lg'
  ranked?: boolean
}

/** Fila horizontal de carteles con desplazamiento suave e imán (scroll-snap). */
export function MovieRow({ title, movies, loading, size = 'md', ranked }: Props) {
  const w = size === 'lg' ? 'w-[42vw] max-w-[200px]' : 'w-[30vw] max-w-[150px]'
  const sizes = size === 'lg' ? '(max-width: 480px) 42vw, 200px' : '(max-width: 480px) 30vw, 150px'

  if (!loading && (!movies || movies.length === 0)) return null

  return (
    <section className="animate-fade-in mb-7">
      <h2 className="mb-2.5 px-4 text-[17px] font-bold tracking-tight">{title}</h2>
      <div className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4">
        {loading || !movies
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${w} shrink-0`}>
                <div className="skeleton aspect-[2/3] rounded-md" />
              </div>
            ))
          : movies.map((m, i) => (
              <Link
                key={m.id}
                to={`/pelicula/${m.id}`}
                className={`pressable relative shrink-0 snap-start ${ranked ? 'flex items-end' : ''}`}
              >
                {ranked && (
                  <span
                    className="-mr-3 text-[88px] leading-[0.8] font-black text-bg select-none"
                    style={{ WebkitTextStroke: '2px #6b6b6b' }}
                  >
                    {i + 1}
                  </span>
                )}
                <div className={w}>
                  <Poster path={m.poster_path} title={m.title} sizes={sizes} eager={i < 3} />
                </div>
              </Link>
            ))}
      </div>
    </section>
  )
}
