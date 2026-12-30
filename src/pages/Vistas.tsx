import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Fila } from '../components/Fila'
import { MovieRow } from '../components/MovieRow'
import { Rejilla } from '../components/Rejilla'
import { QuitarFiltros, Selector } from '../components/Selector'
import { DURACIONES, generosDe, HACE, NOTAS, pasa, plataformasDe, type Filtros } from '../lib/filtros'
import { apetece, useApagados } from '../store/apagados'
import { useHistorial, usePerfil, vistasAhora, type Recomendada } from '../store/gustos'

const CLAVES = ['hace', 'genero', 'en', 'nota', 'dura', 'orden'] as const

/** Lo que ya has visto, para acordarse y elegir qué repetir. */
export default function Vistas() {
  const perfil = usePerfil()
  const apagados = useApagados()
  // Si quitas el ✓ sin querer, la película sigue ahí hasta que salgas de la pantalla
  const [alEntrar] = useState(vistasAhora)
  const historial = useHistorial(alEntrar)
  const [params, setParams] = useSearchParams()
  const f: Filtros = Object.fromEntries(CLAVES.map((k) => [k, params.get(k) ?? '']))
  const activo = CLAVES.some((k) => f[k])
  const poner = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const generos = useMemo(() => generosDe(historial), [historial])
  const plataformas = useMemo(() => plataformasDe(historial), [historial])
  const vistas = useMemo(() => new Set(historial.map((m) => m.id)), [historial])
  // De serie, primero lo que viste hace más tiempo; las que no tienen fecha, al final
  const cuando = (m: Recomendada) => m.ult ?? (m.mt ? new Date(m.mt).toISOString() : '')
  const nota = (m: Recomendada) => m.n ?? m.vote_average
  const lista = historial.filter((m) => pasa(m, f)).sort((a, b) => {
    if (f.orden === 'nota') return nota(b) - nota(a)
    if (f.orden === 'veces') return (b.veces ?? 1) - (a.veces ?? 1) || nota(b) - nota(a)
    if (f.orden === 'recientes') return cuando(b).localeCompare(cuando(a))
    return (a.ult ?? '9999').localeCompare(b.ult ?? '9999')
  })

  return (
    <div>
      <div className="pt-safe px-4">
        <h1 className="pt-6 text-2xl font-extrabold tracking-tight">Ya vistas</h1>
        {perfil ? (
          <p className="mt-1 text-sm text-neutral-400">
            Has visto {historial.length} películas. Elige una para volver a verla. Si alguna no la has visto, toca «✓ Vista» para quitarla.
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-300">
            Aquí saldrán las películas que ya has visto.{' '}
            <Link to="/perfil" className="font-semibold text-red-300 underline">
              Actívalo en Perfil
            </Link>
          </p>
        )}
      </div>

      {historial.length > 0 && (
        <div className="pt-safe sticky top-0 z-30 mb-3 border-b border-white/10 bg-bg">
          <Fila id="filtros" className="gap-2 px-4 py-3">
            {activo && (
              <QuitarFiltros onClick={() => setParams({}, { replace: true })} />
            )}
            <Selector nombre="Cuándo la vi" valor={f.hace} opciones={HACE} onChange={(v) => poner('hace', v)} />
            <Selector nombre="Género" valor={f.genero} opciones={generos} onChange={(v) => poner('genero', v)} />
            <Selector nombre="Plataforma" valor={f.en} opciones={plataformas} onChange={(v) => poner('en', v)} />
            <Selector nombre="Nota" valor={f.nota} opciones={NOTAS} onChange={(v) => poner('nota', v)} />
            <Selector nombre="Duración" valor={f.dura} opciones={DURACIONES} onChange={(v) => poner('dura', v)} />
            <Selector
              nombre="Ordenar"
              valor={f.orden}
              opciones={[['recientes', 'Vistas hace poco'], ['veces', 'Las que más repito'], ['nota', 'Mejor nota']]}
              onChange={(v) => poner('orden', v)}
            />
          </Fila>
        </div>
      )}

      {!activo &&
        perfil?.filasVistas?.map((x) => (
          <MovieRow
            key={x.id}
            title={x.titulo}
            subtitle={x.sub}
            movies={x.pelis.filter((m) => vistas.has(m.id) && (x.id === 'repetidas' || apetece(m, apagados)))}
            size={x.id === 'volver' ? 'lg' : 'md'}
            sinEtiqueta
          />
        ))}

      {historial.length > 0 && (
        <div className="px-4">
          <h2 className="mb-3 text-[17px] font-bold tracking-tight">
            {activo ? (lista.length === 1 ? '1 película' : `${lista.length} películas`) : 'Todas, desde la que viste hace más tiempo'}
          </h2>
          {lista.length === 0 && (
            <p className="py-14 text-center text-muted">
              No has visto ninguna así.
              <br />
              Quita algún filtro.
            </p>
          )}
          <Rejilla clave={`vistas?${params}`} lista={lista} />
        </div>
      )}
    </div>
  )
}
