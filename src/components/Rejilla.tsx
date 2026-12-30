import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { haceTexto } from '../lib/filtros'
import { nota, runtimeText, year } from '../lib/tmdb'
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
          <div key={m.id} className="relative">
          <Link to={`/pelicula/${m.id}`} className="pressable block">
            <Poster path={m.poster_path} title={m.title} sizes="(max-width: 640px) 32vw, 210px" />
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-tight font-medium">{m.title}</p>
            <p className="mt-0.5 text-[13px] text-neutral-400">
              <span className="font-semibold text-gold">★ {nota(m.n ?? m.vote_average)}</span> · {year(m.release_date)}
            </p>
            {m.ult ? (
              <p className="text-[13px] text-neutral-300">
                Vista {haceTexto(m.ult)}
                {(m.veces ?? 1) > 1 && ` · ×${m.veces}`}
              </p>
            ) : m.min ? (
              <p className="text-[13px] text-neutral-400">{runtimeText(m.min)}</p>
            ) : null}
          </Link>
          <BotonVista m={m} />
          </div>
        ))}
      </div>
      <div ref={final} className="h-4" />
    </>
  )
}
