import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Fila } from '../components/Fila'
import { MovieRow } from '../components/MovieRow'
import { Rejilla } from '../components/Rejilla'
import { QuitarFiltros, Selector } from '../components/Selector'
import { DURACIONES, generosDe, NOTAS, pasa, plataformasDe } from '../lib/filtros'
import { genreName } from '../lib/genres'
import { apetece, useApagados } from '../store/apagados'
import { usePerfil, useVistas, vistasAhora } from '../store/gustos'

const FILTROS = ['genero', 'nota', 'anio', 'en', 'dura', 'orden'] as const
type Filtro = (typeof FILTROS)[number]

export default function ParaTi() {
  const perfil = usePerfil()
  const vistas = useVistas()
  const apagados = useApagados()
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
  const generos = useMemo(() => generosDe(todas), [todas])

  const lista = todas.filter((m) => !ocultas.has(m.id) && pasa(m, f) && apetece(m, apagados, f.genero))
  if (f.orden === 'nota') lista.sort((a, b) => b.vote_average - a.vote_average)
  if (f.orden === 'nuevas') lista.sort((a, b) => b.release_date.localeCompare(a.release_date))

  const poner = (k: Filtro, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const selector = (k: Filtro, nombre: string, opciones: [string, string][]) => (
    <Selector nombre={nombre} valor={f[k]} opciones={opciones} onChange={(v) => poner(k, v)} />
  )

  return (
    <div>
      <div className="pt-safe px-4">
        <h1 className="pt-6 text-2xl font-extrabold tracking-tight">Para ti</h1>
        {perfil ? (
          <p className="mt-1 text-sm text-neutral-400">
            Elegidas según las {vistas.size} películas y las series que has visto. Si ya has visto alguna, toca «¿Vista?».
            <span className="mt-1 block">
              {todas.length.toLocaleString('es-ES')} recomendaciones · actualizadas el{' '}
              {new Date(perfil.creado + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}, se renuevan solas cada día
            </span>
            <span className="mt-1 block">
              {apagados.length > 0 && `Sin ${new Intl.ListFormat('es').format(apagados.map((g) => genreName(g).toLowerCase()))}, salvo que elijas ese género. `}
              <Link to="/perfil" className="-my-3 inline-block py-3 font-semibold text-red-300 underline">
                {apagados.length > 0 ? 'Cambiar' : 'Quitar géneros que no me apetecen'}
              </Link>
            </span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-300">
            Aquí saldrán películas elegidas para ti.{' '}
            <Link to="/perfil" className="font-semibold text-red-300 underline">
              Actívalas en Perfil
            </Link>
          </p>
        )}
      </div>

      {perfil && (
        <div className="pt-safe sticky top-0 z-30 mb-3 border-b border-white/10 bg-bg">
          <Fila id="filtros" className="gap-2 px-4 py-3">
            {activo && (
              <QuitarFiltros onClick={() => setParams({}, { replace: true })} />
            )}
            {selector('genero', 'Género', generos)}
            {selector('nota', 'Nota', NOTAS)}
            {selector('en', 'Plataforma', plataformasDe(todas))}
            {selector('anio', 'Año', [['2020', '2020 en adelante'], ['2010', '2010 – 2019'], ['2000', '2000 – 2009']])}
            {selector('dura', 'Duración', DURACIONES)}
            {selector('orden', 'Ordenar', [['nota', 'Mejor nota'], ['nuevas', 'Más nuevas']])}
          </Fila>
        </div>
      )}

      {perfil && activo && (
        <div className="px-4">
          <p className="mb-3 text-[13px] text-neutral-300">
            {lista.length === 1 ? '1 película' : `${lista.length} películas`}
            {!f.orden && lista.length > 1 && '. Primero, las que más te pueden gustar.'}
          </p>
          {lista.length === 0 && (
            <p className="py-14 text-center text-muted">
              No hay ninguna película así.
              <br />
              Quita algún filtro.
            </p>
          )}
          <Rejilla clave={`parati?${params}`} lista={lista} />
        </div>
      )}

      {!activo &&
        perfil?.filas.map((x) => (
          <MovieRow
            key={x.id}
            title={x.titulo}
            subtitle={x.sub}
            movies={x.id === 'repetidas' ? x.pelis : x.pelis.filter((m) => !ocultas.has(m.id) && apetece(m, apagados))}
            size={x.id === 'top' ? 'lg' : 'md'}
            marcable={x.id !== 'repetidas'}
          />
        ))}
    </div>
  )
}
