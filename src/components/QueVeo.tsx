import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { DURACIONES, generosDe, haceAnios, haceTexto, pasa, PLATAFORMAS, plataformasDe, type Filtros } from '../lib/filtros'
import { genreName } from '../lib/genres'
import { posterSrc, runtimeText, year } from '../lib/tmdb'
import { useHistorial, usePerfil, useVistas, type Recomendada } from '../store/gustos'
import { BotonVista } from './BotonVista'
import { Fila } from './Fila'
import { InfoIcon } from './Icons'
import { Poster } from './Poster'
import { Selector } from './Selector'

type Modo = 'nueva' | 'volver'
interface Estado {
  modo: Modo
  f: Filtros
  i: number
}
/** Se recuerda mientras la app está abierta: al volver de una ficha sigue la misma propuesta */
let recordado: Estado = { modo: 'nueva', f: {}, i: 0 }

/** Número estable para barajar: cambia cada día, no en cada dibujado */
function azar(id: number) {
  let h = 2166136261
  for (const c of `${id}${new Date().toDateString()}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h ^ (h >>> 15)) >>> 0
}
/** Cuánto apetece repetirla: buena, vista hace tiempo y, si ya la repetiste, mejor */
const valor = (m: Recomendada) => (m.n ?? m.vote_average) + Math.min(haceAnios(m.ult!), 8) * 0.25 + ((m.veces ?? 1) - 1) * 0.6

/** «¿Qué peli me veo?»: propone una película, nueva o de las que viste hace tiempo, y otra, y otra… */
export function QueVeo() {
  const perfil = usePerfil()
  const vistas = useVistas()
  const historial = useHistorial()
  const [estado, setEstado] = useState(recordado)
  const cambia = (e: Partial<Estado>) => {
    recordado = { ...estado, ...e }
    setEstado(recordado)
  }
  const { modo, f, i } = estado

  const base = useMemo<Recomendada[]>(
    () =>
      modo === 'nueva'
        ? (perfil?.todas ?? []).filter((m) => !vistas.has(m.id) && m.vote_average >= 6.3)
        : historial
            .filter((m) => m.ult && haceAnios(m.ult) >= 2 && m.vote_average >= 6 && Number(year(m.release_date)) >= 2000)
            .sort((a, b) => valor(b) - valor(a)),
    [modo, perfil, vistas, historial],
  )
  // Se baraja entre las que más encajan, no entre todas
  const lista = useMemo(
    () => base.filter((m) => pasa(m, f)).slice(0, 120).sort((a, b) => azar(a.id) - azar(b.id)),
    [base, f],
  )
  const m = lista[i % (lista.length || 1)]
  const siguiente = lista[(i + 1) % (lista.length || 1)]
  const filtro = (k: keyof Filtros, v: string) => cambia({ f: { ...f, [k]: v }, i: 0 })
  const donde = PLATAFORMAS.filter(([k]) => m?.en?.includes(k)).map(([, t]) => t)

  return (
    <section className="px-4 pt-[calc(var(--safe-top)+62px)]">
      <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">¿Qué peli me veo?</h1>

      <div className="mt-3 grid grid-cols-2 rounded-lg bg-surface-2 p-1">
        {([['nueva', 'Una nueva'], ['volver', 'Volver a ver']] as [Modo, string][]).map(([k, t]) => (
          <button
            key={k}
            onClick={() => cambia({ modo: k, i: 0 })}
            aria-pressed={modo === k}
            className={`rounded-md py-2 text-sm font-semibold transition-colors ${modo === k ? 'bg-brand text-white' : 'text-neutral-400'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <Fila id="queveo-filtros" className="-mx-4 gap-2 px-4 py-3">
        <Selector nombre="Me apetece" valor={f.genero} opciones={generosDe(base)} onChange={(v) => filtro('genero', v)} />
        <Selector nombre="La tengo en" valor={f.en} opciones={plataformasDe(base)} onChange={(v) => filtro('en', v)} />
        <Selector nombre="Duración" valor={f.dura} opciones={DURACIONES} onChange={(v) => filtro('dura', v)} />
      </Fila>

      {m ? (
        <div className="relative overflow-hidden rounded-2xl bg-surface ring-1 ring-white/10">
          <img src={posterSrc(m.poster_path, 'w342')?.src} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-2xl" />
          <div key={m.id} className="animate-fade-in relative flex gap-3.5 p-3.5">
            <Link to={`/pelicula/${m.id}`} className="pressable relative w-[42%] max-w-[190px] shrink-0 self-start">
              <Poster path={m.poster_path} title={m.title} sizes="(max-width: 480px) 40vw, 190px" eager />
              {modo === 'nueva' && <BotonVista id={m.id} title={m.title} />}
            </Link>
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-3 text-lg leading-tight font-extrabold">{m.title}</h2>
              <p className="mt-1.5 text-[13px] text-neutral-300">
                <span className="font-semibold text-gold">★ {m.vote_average.toFixed(1).replace('.', ',')}</span> · {year(m.release_date)}
                {m.min ? ` · ${runtimeText(m.min)}` : ''}
              </p>
              <p className="mt-1 line-clamp-1 text-xs text-muted">{(m.genre_ids ?? []).slice(0, 3).map(genreName).filter(Boolean).join(' · ')}</p>
              <p className="mt-2 line-clamp-3 text-xs text-neutral-200">
                {m.ult ? `La viste ${haceTexto(m.ult)}${(m.veces ?? 1) > 1 ? ` y ya van ${m.veces} veces` : ''}` : m.motivo}
              </p>
              {donde.length > 0 && <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-green-400">En {donde.join(', ')}</p>}
            </div>
          </div>
          <div className="relative grid grid-cols-2 gap-2 px-3.5 pb-3.5">
            <Link to={`/pelicula/${m.id}`} className="pressable flex items-center justify-center gap-1.5 rounded-md bg-white/15 py-2.5 font-semibold">
              <InfoIcon width={18} height={18} /> Ver ficha
            </Link>
            <button onClick={() => cambia({ i: (i + 1) % lista.length })} className="pressable rounded-md bg-brand py-2.5 font-bold">
              Dame otra
            </button>
          </div>
          {/* La siguiente se va descargando: al pedir otra, sale al momento */}
          {siguiente && siguiente !== m && (
            <img {...posterSrc(siguiente.poster_path)} sizes="(max-width: 480px) 40vw, 190px" alt="" className="pointer-events-none absolute h-px w-px opacity-0" />
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface px-6 py-10 text-center text-sm text-muted">
          {modo === 'volver' && !historial.length ? 'Tus películas vistas se están actualizando.' : 'No hay ninguna que cumpla todo eso.'}
          <button onClick={() => cambia({ f: {}, i: 0 })} className="pressable mx-auto mt-4 block rounded-md bg-surface-2 px-4 py-2 font-semibold text-white">
            Quitar filtros
          </button>
        </div>
      )}
    </section>
  )
}
