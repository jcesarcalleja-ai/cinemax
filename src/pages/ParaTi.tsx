import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BotonVista } from '../components/BotonVista'
import { Fila } from '../components/Fila'
import { MovieRow } from '../components/MovieRow'
import { Poster } from '../components/Poster'
import { GENRES } from '../lib/genres'
import { runtimeText, year } from '../lib/tmdb'
import { usePerfil, useVistas, vistasAhora, type Plataforma, type Recomendada } from '../store/gustos'

const PLATAFORMAS: [Plataforma, string][] = [
  ['netflix', 'Netflix'],
  ['prime', 'Prime Video'],
  ['disney', 'Disney+'],
  ['hbo', 'HBO Max'],
  ['gratis', 'Gratis'],
]
const TANDA = 60
/** Cuántos carteles se habían cargado con cada combinación de filtros, para volver al mismo punto */
const cargadas = new Map<string, number>()
const FILTROS = ['genero', 'nota', 'anio', 'en', 'dura', 'orden'] as const
type Filtro = (typeof FILTROS)[number]

/** ¿Pasa la película los filtros elegidos? */
function pasa(m: Recomendada, f: Record<Filtro, string>) {
  const a = Number(year(m.release_date))
  return (
    (!f.genero || !!m.genre_ids?.includes(Number(f.genero))) &&
    (!f.nota || m.vote_average >= Number(f.nota)) &&
    (!f.anio || (a >= Number(f.anio) && a < Number(f.anio) + 10)) &&
    (!f.en || !!m.en?.includes(f.en as Plataforma)) &&
    (!f.dura || (!!m.min && (f.dura === 'corta' ? m.min < 100 : f.dura === 'media' ? m.min >= 100 && m.min <= 130 : m.min > 130)))
  )
}

export default function ParaTi() {
  const perfil = usePerfil()
  const vistas = useVistas()
  // Las vistas al entrar no se muestran. Las que marques ahora siguen a la vista (por si te equivocas) hasta que salgas.
  const [ocultas] = useState(vistasAhora)
  // Los filtros viven en la dirección: al volver de una ficha siguen puestos
  const [params, setParams] = useSearchParams()
  const f = Object.fromEntries(FILTROS.map((k) => [k, params.get(k) ?? ''])) as Record<Filtro, string>
  const activo = FILTROS.some((k) => f[k])

  const todas = useMemo(() => {
    if (perfil?.todas) return perfil.todas
    const filas = (perfil?.filas ?? []).filter((x) => x.id !== 'repetidas').flatMap((x) => x.pelis)
    return filas.filter((m, i) => filas.findIndex((x) => x.id === m.id) === i)
  }, [perfil])
  const generos = useMemo(() => GENRES.filter((g) => todas.some((m) => m.genre_ids?.includes(g.id))), [todas])

  const lista = todas.filter((m) => !ocultas.has(m.id) && pasa(m, f))
  if (f.orden === 'nota') lista.sort((a, b) => b.vote_average - a.vote_average)
  if (f.orden === 'nuevas') lista.sort((a, b) => b.release_date.localeCompare(a.release_date))

  // Pueden salir cientos: se van dibujando según bajas
  const clave = params.toString()
  const [vistasHasta, setVistasHasta] = useState({ clave, n: cargadas.get(clave) ?? TANDA })
  const n = vistasHasta.clave === clave ? vistasHasta.n : TANDA
  const final = useRef<HTMLDivElement>(null)
  const quedan = lista.length > n
  useEffect(() => {
    const el = final.current
    if (!el || !quedan) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        cargadas.set(clave, n + TANDA)
        setVistasHasta({ clave, n: n + TANDA })
      },
      { rootMargin: '900px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [clave, n, quedan])

  const poner = (k: Filtro, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const selector = (k: Filtro, nombre: string, opciones: [string, string][]) => (
    <select
      key={k}
      aria-label={nombre}
      value={f[k]}
      onChange={(e) => poner(k, e.target.value)}
      className={`shrink-0 appearance-none rounded-full border px-3.5 py-1.5 text-sm font-medium text-white ${f[k] ? 'border-brand bg-brand' : 'border-line bg-surface'}`}
    >
      <option value="">{nombre} ▾</option>
      {opciones.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )

  return (
    <div>
      <div className="pt-safe px-4">
        <h1 className="pt-6 text-2xl font-extrabold tracking-tight">Para ti</h1>
        {perfil ? (
          <p className="mt-1 text-xs text-muted">
            A partir de {vistas.size} películas y las series que has visto en Netflix y Prime Video. Lo que ya
            has visto no se recomienda: toca el ✓ de un cartel si ya la viste.
            <span className="mt-1 block">
              {todas.length.toLocaleString('es-ES')} recomendaciones · actualizadas el{' '}
              {new Date(perfil.creado + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}, se renuevan solas cada día
            </span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-300">
            Todavía no has activado tus recomendaciones en este dispositivo.{' '}
            <Link to="/perfil" className="font-semibold text-red-300 underline">
              Activarlas en Perfil
            </Link>
          </p>
        )}
      </div>

      {perfil && (
        <div className="pt-safe sticky top-0 z-30 mb-3 bg-bg/90 backdrop-blur-xl">
          <Fila id="filtros" className="gap-2 px-4 py-3">
            {activo && (
              <button
                onClick={() => setParams({}, { replace: true })}
                className="pressable shrink-0 rounded-full border border-white bg-white px-3.5 py-1.5 text-sm font-semibold text-black"
              >
                ✕ Quitar filtros
              </button>
            )}
            {selector('genero', 'Género', generos.map((g) => [String(g.id), g.name]))}
            {selector('nota', 'Nota', [['8', '8 o más'], ['7.5', '7,5 o más'], ['7', '7 o más'], ['6.5', '6,5 o más'], ['6', '6 o más']])}
            {selector('en', 'Plataforma', PLATAFORMAS.filter(([k]) => todas.some((m) => m.en?.includes(k))))}
            {selector('anio', 'Año', [['2020', '2020 en adelante'], ['2010', '2010 – 2019'], ['2000', '2000 – 2009']])}
            {todas.some((m) => m.min) &&
              selector('dura', 'Duración', [['corta', 'Menos de 1 h 40'], ['media', 'De 1 h 40 a 2 h 10'], ['larga', 'Más de 2 h 10']])}
            {selector('orden', 'Ordenar', [['nota', 'Mejor nota'], ['nuevas', 'Más nuevas']])}
          </Fila>
        </div>
      )}

      {perfil && activo && (
        <div className="px-4">
          <p className="mb-3 text-[13px] text-neutral-300">
            {lista.length === 1 ? '1 película' : `${lista.length} películas`}
            {!f.orden && lista.length > 1 && ', primero las que más te pegan'}
          </p>
          {lista.length === 0 && (
            <p className="py-14 text-center text-muted">
              Ninguna recomendación cumple todo eso.
              <br />
              Prueba a quitar algún filtro.
            </p>
          )}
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
                {m.min ? <p className="text-[11px] text-muted">{runtimeText(m.min)}</p> : null}
              </Link>
            ))}
          </div>
          <div ref={final} className="h-4" />
        </div>
      )}

      {!activo &&
        perfil?.filas.map((x) => (
          <MovieRow
            key={x.id}
            title={x.titulo}
            subtitle={x.sub}
            movies={x.id === 'repetidas' ? x.pelis : x.pelis.filter((m) => !ocultas.has(m.id))}
            size={x.id === 'top' ? 'lg' : 'md'}
            marcable={x.id !== 'repetidas'}
          />
        ))}
    </div>
  )
}
