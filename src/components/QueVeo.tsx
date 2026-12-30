import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAsync } from '../hooks/useAsync'
import { DURACIONES, dondeIncluida, generosDe, haceAnios, haceTexto, pasa, plataformasDe, type Filtros } from '../lib/filtros'
import { genreName } from '../lib/genres'
import { api, nota, posterSrc, runtimeText, sinopsisES, year } from '../lib/tmdb'
import { apetece, useApagados } from '../store/apagados'
import { toggleFavorite, useIsFavorite } from '../store/favorites'
import { marcarVista, useHistorial, usePerfil, useVistas, type Recomendada } from '../store/gustos'
import { Fila } from './Fila'
import { CheckIcon, InfoIcon, PlusIcon } from './Icons'
import { Poster } from './Poster'
import { Selector } from './Selector'

type Modo = 'nueva' | 'volver'
interface Estado {
  modo: Modo
  /** en: «mias» (las que ya paga) de serie; '' es «Cualquier sitio» */
  f: Filtros
  /** La película que se está enseñando: no cambia sola aunque lleguen recomendaciones nuevas */
  actual?: number
}
type FiltroTarjeta = 'genero' | 'en' | 'dura'
const NOMBRES: Record<FiltroTarjeta, string> = { genero: 'Me apetece', en: 'La tengo en', dura: 'Duración' }

const KEY_ESTADO = 'cinemax:queveo:v1'
const KEY_FUERA = 'cinemax:descartadas:v1'
function leer<T>(clave: string, si_no: T): T {
  try {
    return (JSON.parse(localStorage.getItem(clave) ?? 'null') as T | null) ?? si_no
  } catch {
    return si_no
  }
}
function guardar(clave: string, dato: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(dato))
  } catch {
    /* almacenamiento bloqueado: se recuerda mientras la app esté abierta */
  }
}
const hoy = () => new Date().toDateString()

/** Modo y plataforma se recuerdan siempre; lo que te apetecía y la propuesta, solo durante el día */
let recordado: Estado = (() => {
  const g = leer<(Estado & { dia: string }) | null>(KEY_ESTADO, null)
  if (!g) return { modo: 'nueva', f: { en: 'mias' } }
  return g.dia === hoy() ? { modo: g.modo, f: g.f, actual: g.actual } : { modo: g.modo, f: { en: g.f.en } }
})()

/** Las descartadas con «Dame otra», de la más antigua a la última: no se vuelven a proponer (sí salen en el resto de la app) */
let descartadas = leer<number[]>(KEY_FUERA, [])
/** Las descartadas desde que se abrió la app se pueden recuperar con «Volver a la anterior» */
const alAbrir = descartadas.length

/** Número estable para barajar: cambia cada día, no en cada dibujado */
function azar(id: number) {
  let h = 2166136261
  for (const c of `${id}${hoy()}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h ^ (h >>> 15)) >>> 0
}
/** Cuánto apetece repetirla: buena, vista hace tiempo y, si ya la repetiste, mejor. Sin fecha, como si hiciera 3 años. */
const valor = (m: Recomendada) => (m.n ?? m.vote_average) + Math.min(m.ult ? haceAnios(m.ult) : 3, 8) * 0.25 + ((m.veces ?? 1) - 1) * 0.6
const paraRepetir = (m: Recomendada) =>
  (m.ult ? haceAnios(m.ult) >= 2 : !m.mt || Date.now() - m.mt > 2 * 31557600000) && m.vote_average >= 6 && Number(year(m.release_date)) >= 2000

function dondeEsta(m: Recomendada) {
  const { mias, otras } = dondeIncluida(m)
  if (mias.length) return { mia: true, texto: `En ${new Intl.ListFormat('es').format(mias)}` }
  if (m.en?.includes('gratis')) return { mia: false, texto: 'Gratis, en otra plataforma' }
  return { mia: false, texto: otras.length ? `En ${otras.join(' y ')} · otra suscripción` : 'No está en tus plataformas' }
}

/** «¿Qué peli me veo?»: propone una película, nueva o de las que viste hace tiempo, y otra, y otra… */
export function QueVeo() {
  const perfil = usePerfil()
  const vistas = useVistas()
  const historial = useHistorial()
  const apagados = useApagados()
  const [estado, setEstado] = useState(recordado)
  const cambia = (e: Partial<Estado>) => {
    recordado = { ...recordado, ...e }
    guardar(KEY_ESTADO, { ...recordado, dia: hoy() })
    setEstado(recordado)
  }
  const { modo, f, actual } = estado
  const [fuera, setFuera] = useState(descartadas)
  const descarta = (ids: number[]) => {
    descartadas = ids
    guardar(KEY_FUERA, ids)
    setFuera(ids)
  }

  const base = useMemo<Recomendada[]>(
    () =>
      modo === 'nueva'
        ? (perfil?.todas ?? []).filter((m) => !vistas.has(m.id) && m.vote_average >= 6.3)
        : historial.filter(paraRepetir).sort((a, b) => valor(b) - valor(a)),
    [modo, perfil, vistas, historial],
  )
  // Se baraja entre las que más encajan, no entre todas. Al descartar una, entra la siguiente que más encaja.
  const cumplen = useMemo(() => base.filter((m) => pasa(m, f) && apetece(m, apagados, f.genero)), [base, f, apagados])
  const lista = useMemo(() => {
    const no = new Set(fuera)
    const porSaga = new Map<number | string, number>()
    return cumplen
      .filter((m) => {
        if (no.has(m.id)) return false
        if (modo === 'nueva' || !m.s) return true
        const n = porSaga.get(m.s) ?? 0 // para repetir, como mucho dos de la misma saga a la vez
        porSaga.set(m.s, n + 1)
        return n < 2
      })
      .slice(0, 120)
      .sort((a, b) => azar(a.id) - azar(b.id))
  }, [cumplen, fuera, modo])
  const m = (actual && !fuera.includes(actual) && cumplen.find((x) => x.id === actual)) || lista[0]
  const siguiente = lista.find((x) => x.id !== m?.id)
  useEffect(() => {
    if (m && m.id !== actual) cambia({ actual: m.id })
  }, [m, actual])

  const filtro = (k: FiltroTarjeta, v: string) => cambia({ f: { ...f, [k]: v }, actual: undefined })
  const anterior = fuera.length > alAbrir ? base.find((x) => x.id === fuera.at(-1)) : undefined
  // Si no hay ninguna, se ofrece quitar solo el filtro que más películas devuelve
  const sobra = useMemo(() => {
    if (m || cumplen.length) return undefined
    return (Object.keys(NOMBRES) as FiltroTarjeta[])
      .filter((k) => f[k])
      .map((k) => {
        const sin = { ...f, [k]: '' }
        return { k, n: base.filter((x) => pasa(x, sin) && apetece(x, apagados, sin.genero)).length }
      })
      .sort((a, b) => b.n - a.n)
      .find((x) => x.n > 0)
  }, [m, cumplen, base, f, apagados])

  return (
    <section className="px-4 pt-[calc(var(--safe-top)+62px)]">
      <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">¿Qué peli me veo?</h1>

      <div className="mt-3 grid grid-cols-2 rounded-lg bg-surface-2 p-1">
        {([['nueva', 'Una nueva'], ['volver', 'Volver a ver']] as [Modo, string][]).map(([k, t]) => (
          <button
            key={k}
            onClick={() => k !== modo && cambia({ modo: k, actual: undefined })}
            aria-pressed={modo === k}
            className={`h-11 rounded-md text-[15px] font-semibold transition-colors ${modo === k ? 'bg-brand text-white' : 'text-neutral-300'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <Fila id="queveo-filtros" className="-mx-4 gap-2 px-4 py-3">
        <Selector nombre={NOMBRES.en} valor={f.en} opciones={plataformasDe(base)} vacio="Cualquier sitio" onChange={(v) => filtro('en', v)} />
        <Selector nombre={NOMBRES.genero} valor={f.genero} opciones={generosDe(base)} onChange={(v) => filtro('genero', v)} />
        <Selector nombre={NOMBRES.dura} valor={f.dura} opciones={DURACIONES} onChange={(v) => filtro('dura', v)} />
      </Fila>

      {m ? (
        <Propuesta
          m={m}
          siguiente={siguiente}
          nueva={modo === 'nueva'}
          onOtra={() => {
            descarta([...fuera, m.id])
            cambia({ actual: siguiente?.id })
          }}
          onVista={() => {
            marcarVista(m, true, () => cambia({ actual: m.id }))
            cambia({ actual: siguiente?.id })
          }}
        />
      ) : (
        <div className="rounded-2xl bg-surface px-6 py-10 text-center text-[15px] text-neutral-300">
          {cumplen.length > 0
            ? 'Ya has pasado todas las que cumplen eso.'
            : modo === 'volver' && !historial.length
              ? 'Tus películas vistas se están actualizando.'
              : 'No hay ninguna que cumpla todo eso.'}
          {cumplen.length > 0 && (
            <button
              onClick={() => {
                const estas = new Set(cumplen.map((x) => x.id))
                descarta(fuera.filter((id) => !estas.has(id)))
              }}
              className="pressable mx-auto mt-4 block h-11 rounded-md bg-brand px-4 font-semibold text-white"
            >
              Volver a proponerlas
            </button>
          )}
          {(cumplen.length > 0 || historial.length > 0) && (
            <button
              onClick={() => (sobra ? filtro(sobra.k, '') : cambia({ f: { en: '' }, actual: undefined }))}
              className="pressable mx-auto mt-4 block h-11 rounded-md bg-surface-2 px-4 font-semibold text-white"
            >
              {sobra ? `Quitar «${NOMBRES[sobra.k]}»: hay ${sobra.n}` : 'Quitar filtros'}
            </button>
          )}
        </div>
      )}
      {anterior && (
        <button
          onClick={() => {
            descarta(fuera.slice(0, -1))
            cambia({ actual: anterior.id })
          }}
          className="pressable mx-auto mt-1 block h-11 px-4 text-sm font-semibold text-neutral-300"
        >
          ↶ Volver a la anterior
        </button>
      )}
    </section>
  )
}

function Propuesta({ m, siguiente, nueva, onOtra, onVista }: {
  m: Recomendada
  siguiente?: Recomendada
  nueva: boolean
  onOtra: () => void
  onVista: () => void
}) {
  const guardada = useIsFavorite(m.id)
  const donde = dondeEsta(m)
  const ficha = useAsync(() => api.details(m.id), [m.id])
  const argumento = ficha.data?.id === m.id ? sinopsisES(ficha.data) : undefined
  const [abierto, setAbierto] = useState<number>()
  // La siguiente se va preparando: al pedir otra, sale al momento
  useEffect(() => {
    if (siguiente && ficha.data?.id === m.id) api.details(siguiente.id).catch(() => {})
  }, [siguiente, ficha.data, m.id])

  const boton = 'pressable flex h-12 items-center justify-center gap-1.5 rounded-md font-semibold'
  return (
    <div className="relative overflow-clip rounded-2xl bg-surface ring-1 ring-white/10">
      <img src={posterSrc(m.poster_path, 'w342')?.src} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-2xl" />
      <div key={m.id} className="animate-fade-in relative flex gap-3.5 p-3.5 pb-2">
        <Link to={`/pelicula/${m.id}`} className="pressable w-[42%] max-w-[190px] shrink-0 self-start">
          <Poster path={m.poster_path} title={m.title} sizes="(max-width: 480px) 40vw, 190px" eager />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-3 text-lg leading-tight font-extrabold">{m.title}</h2>
          <p className="mt-1.5 text-sm text-neutral-200">
            <span className="font-semibold text-gold">★ {nota(m.vote_average)}</span> · {year(m.release_date)}
            {m.min ? ` · ${runtimeText(m.min)}` : ''}
          </p>
          <p className="mt-1 line-clamp-1 text-[13px] text-neutral-300">{(m.genre_ids ?? []).slice(0, 3).map(genreName).filter(Boolean).join(' · ')}</p>
          <p className={`mt-2 text-sm font-semibold ${donde.mia ? 'text-green-400' : 'text-neutral-300'}`}>{donde.texto}</p>
          <p className="mt-1.5 line-clamp-3 text-sm text-neutral-200">
            {nueva ? m.motivo : m.ult ? `La viste ${haceTexto(m.ult)}${(m.veces ?? 1) > 1 ? ` y ya van ${m.veces} veces` : ''}` : 'Ya la has visto'}
          </p>
        </div>
      </div>
      {/* Hueco fijo de tres líneas: los botones no se mueven al pasar de una a otra */}
      <button
        onClick={() => setAbierto(abierto === m.id ? undefined : m.id)}
        aria-expanded={abierto === m.id}
        disabled={!argumento}
        className="relative block min-h-[63px] w-full px-3.5 text-left"
      >
        <span className={`text-sm leading-[21px] text-neutral-200 ${abierto === m.id ? 'block' : 'line-clamp-3'}`}>{argumento}</span>
      </button>
      <div className="relative grid grid-cols-2 gap-2 p-3.5 pt-3">
        <Link to={`/pelicula/${m.id}`} className={`${boton} bg-white/15`}>
          <InfoIcon width={18} height={18} /> Ver ficha
        </Link>
        <button onClick={onOtra} className={`${boton} bg-brand font-bold`}>
          Dame otra
        </button>
        <button onClick={() => toggleFavorite(m)} aria-pressed={guardada} className={`${boton} bg-white/15 ${nueva ? '' : 'col-span-2'}`}>
          {guardada ? <CheckIcon width={18} height={18} /> : <PlusIcon width={18} height={18} />} {guardada ? 'Guardada' : 'Guardar'}
        </button>
        {nueva && (
          <button onClick={onVista} className={`${boton} bg-white/15`}>
            Ya la he visto
          </button>
        )}
      </div>
      {siguiente && (
        <img {...posterSrc(siguiente.poster_path)} sizes="(max-width: 480px) 40vw, 190px" alt="" className="pointer-events-none absolute h-px w-px opacity-0" />
      )}
    </div>
  )
}
