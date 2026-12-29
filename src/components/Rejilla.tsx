import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { haceTexto } from '../lib/filtros'
import { runtimeText, year } from '../lib/tmdb'
import type { Recomendada } from '../store/gustos'
import { BotonVista } from './BotonVista'
import { Poster } from './Poster'

const TANDA = 60
/** Cuántos carteles se habían cargado en cada lista, para volver al mismo punto */
const cargadas = new Map<string, number>()

/** Rejilla de carteles. Pueden ser cientos: se van dibujando según bajas. `clave` identifica la lista y sus filtros. */
export function Rejilla({ clave, lista }: { clave: string; lista: Recomendada[] }) {
  const [hasta, setHasta] = useState({ clave, n: cargadas.get(clave) ?? TANDA })
  const n = hasta.clave === clave ? hasta.n : TANDA
  const final = useRef<HTMLDivElement>(null)
  const quedan = lista.length > n
  useEffect(() => {
    const el = final.current
    if (!el || !quedan) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        cargadas.set(clave, n + TANDA)
        setHasta({ clave, n: n + TANDA })
      },
      { rootMargin: '900px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [clave, n, quedan])

  return (
    <>
      <div className="grid grid-cols-3 gap-x-2 gap-y-4">
        {lista.slice(0, n).map((m) => (
          <Link key={m.id} to={`/pelicula/${m.id}`} className="pressable">
            <div className="relative">
              <Poster path={m.poster_path} title={m.title} sizes="(max-width: 640px) 32vw, 210px" />
              <BotonVista id={m.id} title={m.title} />
            </div>
            <p className="mt-1.5 line-clamp-1 text-xs font-medium">{m.title}</p>
            <p className="text-[11px] text-muted">
              <span className="font-semibold text-gold">★ {m.vote_average.toFixed(1).replace('.', ',')}</span> · {year(m.release_date)}
            </p>
            {m.ult ? (
              <p className="text-[11px] text-neutral-300">
                Vista {haceTexto(m.ult)}
                {(m.veces ?? 1) > 1 && ` · ×${m.veces}`}
              </p>
            ) : m.min ? (
              <p className="text-[11px] text-muted">{runtimeText(m.min)}</p>
            ) : null}
          </Link>
        ))}
      </div>
      <div ref={final} className="h-4" />
    </>
  )
}
