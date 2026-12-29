import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Fila } from '../components/Fila'
import { MovieRow } from '../components/MovieRow'
import { Rejilla } from '../components/Rejilla'
import { Selector } from '../components/Selector'
import { DURACIONES, generosDe, HACE, NOTAS, pasa, plataformasDe, type Filtros } from '../lib/filtros'
import { useHistorial, usePerfil, vistasAhora, type Recomendada } from '../store/gustos'

const CLAVES = ['hace', 'genero', 'en', 'nota', 'dura', 'orden'] as const

/** Lo que ya has visto, para acordarse y elegir qué repetir. */
export default function Vistas() {
  const perfil = usePerfil()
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
  const nota = (m: Recomendada) => m.n ?? m.vote_average
  const lista = historial.filter((m) => pasa(m, f)).sort((a, b) => {
    if (f.orden === 'nota') return nota(b) - nota(a)
    if (f.orden === 'veces') return (b.veces ?? 1) - (a.veces ?? 1) || nota(b) - nota(a)
    if (f.orden === 'recientes') return (b.ult ?? '').localeCompare(a.ult ?? '')
    return (a.ult ?? '9999').localeCompare(b.ult ?? '9999')
  })

  return (
    <div>
      <div className="pt-safe px-4">
        <h1 className="pt-6 text-2xl font-extrabold tracking-tight">Ya vistas</h1>
        {perfil ? (
          <p className="mt-1 text-xs text-muted">
            {historial.length} películas que has visto, para acordarte y volver a ver alguna. Si alguna no la has visto, toca su ✓.
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-300">
            Activa tus recomendaciones para ver aquí tu historial.{' '}
            <Link to="/perfil" className="font-semibold text-red-300 underline">
              Ir a Perfil
            </Link>
          </p>
        )}
      </div>

      {historial.length > 0 && (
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
            <Selector nombre="Cuándo la vi" valor={f.hace} opciones={HACE} onChange={(v) => poner('hace', v)} />
            <Selector nombre="Género" valor={f.genero} opciones={generos} onChange={(v) => poner('genero', v)} />
            <Selector nombre="Plataforma" valor={f.en} opciones={plataformas} onChange={(v) => poner('en', v)} />
            <Selector nombre="Nota" valor={f.nota} opciones={NOTAS} onChange={(v) => poner('nota', v)} />
            <Selector nombre="Duración" valor={f.dura} opciones={DURACIONES} onChange={(v) => poner('dura', v)} />
            <Selector
              nombre="Ordenar"
              valor={f.orden}
              opciones={[['recientes', 'Vistas hace menos'], ['veces', 'Las que más repito'], ['nota', 'Mejor nota']]}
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
            movies={x.pelis.filter((m) => vistas.has(m.id))}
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
              Ninguna de las que has visto cumple todo eso.
              <br />
              Prueba a quitar algún filtro.
            </p>
          )}
          <Rejilla clave={`vistas?${params}`} lista={lista} />
        </div>
      )}
    </div>
  )
}
