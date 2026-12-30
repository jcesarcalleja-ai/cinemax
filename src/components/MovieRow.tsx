import { Link } from 'react-router'
import { isPlayable } from '../data/streams'
import { BotonVista, EtiquetaVista } from './BotonVista'
import { useVistas } from '../store/gustos'
import type { Movie } from '../lib/types'
import { Fila } from './Fila'
import { PlayIcon } from './Icons'
import { Poster } from './Poster'

interface Props {
  title: string
  /** motivo: texto bajo el cartel («Porque viste…») */
  movies?: (Movie & { motivo?: string })[]
  loading?: boolean
  size?: 'md' | 'lg'
  ranked?: boolean
  /** Progreso visto (0-1) por película: dibuja la barra roja de "Seguir viendo" */
  progress?: Record<number, number>
  /** Adónde lleva cada cartel (por defecto, a la ficha) */
  linkTo?: (m: Movie) => string
  /** Texto pequeño bajo el título de la fila */
  subtitle?: string
  /** Enlace «Ver todo» */
  moreTo?: string
  /** Muestra también el año debajo de cada cartel */
  withYear?: boolean
  /** Botón ✓ en cada cartel para marcarla como vista */
  marcable?: boolean
  /** Sin «✓ VISTA» (en las filas para volver a ver sobra: lo son todas) */
  sinEtiqueta?: boolean
}

/** Fila horizontal de carteles con desplazamiento suave e imán (scroll-snap). */
export function MovieRow({ title, movies, loading, size = 'md', ranked, progress, linkTo, withYear, subtitle, moreTo, marcable, sinEtiqueta }: Props) {
  const w = size === 'lg' ? 'w-[42vw] max-w-[200px]' : 'w-[30vw] max-w-[150px]'
  const sizes = size === 'lg' ? '(max-width: 480px) 42vw, 200px' : '(max-width: 480px) 30vw, 150px'

  const vistas = useVistas()

  if (!loading && (!movies || movies.length === 0)) return null

  return (
    <section className="animate-fade-in mb-7">
      <div className="mb-2.5 px-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
          {moreTo && (
            <Link to={moreTo} className="-my-3 flex h-11 shrink-0 items-center pl-3 text-[13px] font-semibold text-neutral-300">
              Ver todo ›
            </Link>
          )}
        </div>
        {subtitle && <p className="text-[13px] text-neutral-400">{subtitle}</p>}
      </div>
      <Fila id={title} listo={!loading && !!movies} className="snap-x snap-mandatory scroll-px-4 gap-2 px-4">
        {loading || !movies
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${w} shrink-0`}>
                <div className="skeleton aspect-[2/3] rounded-md" />
              </div>
            ))
          : movies.map((m, i) => (
              <div key={m.id} className="relative shrink-0 snap-start">
              <Link
                to={linkTo ? linkTo(m) : `/pelicula/${m.id}`}
                className={`pressable relative ${ranked ? 'flex' : 'block'}`}
              >
                {ranked && (
                  <span
                    className="-mr-3 self-center text-[88px] leading-[0.8] font-black text-bg select-none"
                    style={{ WebkitTextStroke: '2px #6b6b6b' }}
                  >
                    {i + 1}
                  </span>
                )}
                <div className={`${w} relative`}>
                  <Poster path={m.poster_path} title={m.title} sizes={sizes} eager={size === 'lg' && i < 3} />
                  {isPlayable(m.id) && !progress && (
                    <span className="absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded bg-brand px-1.5 py-0.5 text-xs font-bold shadow">
                      <PlayIcon width={11} height={11} /> Ver
                    </span>
                  )}
                  {vistas.has(m.id) && !progress && !marcable && !sinEtiqueta && (
                    <span className="absolute top-1.5 right-1.5">
                      <EtiquetaVista vista />
                    </span>
                  )}
                  {progress?.[m.id] != null && (
                    <>
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 ring-2 ring-white/80">
                          <PlayIcon width={20} height={20} className="ml-0.5" />
                        </span>
                      </span>
                      <span className="absolute inset-x-1.5 bottom-1.5 h-[3px] overflow-hidden rounded-full bg-white/30">
                        <span className="block h-full bg-brand" style={{ width: `${Math.round(progress[m.id] * 100)}%` }} />
                      </span>
                    </>
                  )}
                  <p className="mt-1.5 line-clamp-2 text-[13px] leading-tight font-semibold">{m.title}</p>
                  {withYear && <p className="text-[13px] text-neutral-400">{m.release_date ? m.release_date.slice(0, 4) : 'Próximamente'}</p>}
                  {m.motivo && <p className="mt-0.5 line-clamp-3 text-[13px] leading-tight text-neutral-400">{m.motivo}</p>}
                </div>
              </Link>
              {marcable && <BotonVista m={m} />}
              </div>
            ))}
      </Fila>
    </section>
  )
}
