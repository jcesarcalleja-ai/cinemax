import { useMemo, useSyncExternalStore } from 'react'
import type { Movie } from '../lib/types'

/**
 * Recomendaciones personales, calculadas en el PC a partir del historial de Netflix y Prime Video.
 * Son privadas: no están en la web publicada. Se descargan con un código secreto y se guardan en el iPhone.
 */
declare const __TMDB_API__: string
const KEY = 'cinemax:gustos:v1'
const CADA = 6 * 60 * 60 * 1000 // se recalculan solas cada madrugada; se mira si hay nuevas cada 6 horas

export type Plataforma = 'netflix' | 'prime' | 'disney' | 'hbo' | 'gratis'
/** min: duración; en: plataformas en España donde está incluida; ult y veces: cuándo la viste por última vez y cuántas; n: nota corregida por número de votos */
export type Recomendada = Movie & { motivo?: string; min?: number; en?: Plataforma[]; ult?: string; veces?: number; n?: number }
export interface Fila {
  id: string
  titulo: string
  sub?: string
  pelis: Recomendada[]
}
interface Perfil {
  v: number
  creado: string
  vistas: number[]
  /** Lista larga para filtrar, de más a menos afín */
  todas?: Recomendada[]
  /** Todo lo que has visto, y filas para volver a ver */
  historial?: Recomendada[]
  filasVistas?: Fila[]
  filas: Fila[]
}
interface Guardado {
  codigo: string
  bajado: number
  perfil: Perfil
}

function read(): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Guardado | null
    return g?.perfil?.filas ? g : null
  } catch {
    return null
  }
}

let state = read()

/* ---------- Marcadas a mano: vista (1) o no vista (0). Mandan sobre el historial. ---------- */
const KEY_MARCAS = 'cinemax:marcas:v1'
type Marcas = Record<string, { v: 0 | 1; t: number }>
function leerMarcas(): Marcas {
  try {
    return (JSON.parse(localStorage.getItem(KEY_MARCAS) ?? 'null') as Marcas | null) ?? {}
  } catch {
    return {}
  }
}
let marcas = leerMarcas()

function calcularVistas() {
  const s = new Set(state?.perfil.vistas)
  for (const [id, m] of Object.entries(marcas)) {
    if (m.v) s.add(Number(id))
    else s.delete(Number(id))
  }
  return s
}
let vistas = calcularVistas()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function write(next: Guardado | null) {
  state = next
  vistas = calcularVistas()
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    /* almacenamiento lleno o bloqueado: se mantiene en memoria */
  }
  listeners.forEach((l) => l())
}

export const usePerfil = () => useSyncExternalStore(subscribe, () => state?.perfil)
export const useVistas = () => useSyncExternalStore(subscribe, () => vistas)
/** Películas vistas con sus datos, incluidas las que acabas de marcar (y sin las que has desmarcado, salvo `tambien`) */
export function useHistorial(tambien?: Set<number>): Recomendada[] {
  const perfil = usePerfil()
  const v = useVistas()
  return useMemo(() => {
    const h = (perfil?.historial ?? []).filter((m) => v.has(m.id) || tambien?.has(m.id))
    const ya = new Set(h.map((m) => m.id))
    return [...h, ...(perfil?.todas ?? []).filter((m) => v.has(m.id) && !ya.has(m.id))]
  }, [perfil, v, tambien])
}
/** Las vistas en este momento, sin suscribirse: para que un cartel recién marcado no desaparezca bajo el dedo */
export const vistasAhora = () => vistas
export const borrarGustos = () => write(null)

/** Descarga las recomendaciones. Va por POST para que el código no quede en ninguna dirección ni caché. */
export async function activarGustos(texto: string) {
  const codigo = texto.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (codigo.length !== 12) throw new Error('El código tiene 12 letras y números.')
  let r: Response
  try {
    r = await fetch(`${__TMDB_API__.replace(/\/$/, '')}/perfil`, { method: 'POST', body: codigo })
  } catch {
    throw new Error('Sin conexión. Inténtalo de nuevo.')
  }
  if (r.status === 404) throw new Error('Ese código no es correcto.')
  if (!r.ok) throw new Error('El servidor no responde. Inténtalo dentro de un momento.')
  write({ codigo, bajado: Date.now(), perfil: (await r.json()) as Perfil })
  sincronizar()
}

function guardarMarcas(next: Marcas) {
  marcas = next
  vistas = calcularVistas()
  try {
    localStorage.setItem(KEY_MARCAS, JSON.stringify(marcas))
  } catch {
    /* almacenamiento lleno o bloqueado: se mantiene en memoria */
  }
  listeners.forEach((l) => l())
}

export function marcarVista(id: number, vista: boolean) {
  guardarMarcas({ ...marcas, [id]: { v: vista ? 1 : 0, t: Date.now() } })
  clearTimeout(espera)
  espera = window.setTimeout(sincronizar, 1500) // si marcas varias seguidas, se envían juntas
}

let espera: number | undefined
/** Envía las marcas junto a las recomendaciones, para que cuenten al recalcularlas. Si falla, se repite al abrir la app. */
async function sincronizar() {
  clearTimeout(espera)
  espera = undefined
  if (!state) return
  try {
    const r = await fetch(`${__TMDB_API__.replace(/\/$/, '')}/marcas`, {
      method: 'POST',
      body: JSON.stringify({ codigo: state.codigo, marcas }),
      keepalive: true,
    })
    if (!r.ok) return
    const remotas = (await r.json()) as Marcas
    // Lo marcado mientras tanto en este iPhone es más reciente y se respeta
    const next = { ...remotas }
    for (const [id, m] of Object.entries(marcas)) if (!next[id] || m.t > next[id].t) next[id] = m
    if (JSON.stringify(next) !== JSON.stringify(marcas)) guardarMarcas(next)
  } catch {
    /* sin conexión */
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && espera) sincronizar()
})
sincronizar()

// Al abrir la app o volver a ella se buscan recomendaciones nuevas; si falla, se siguen usando las guardadas
function actualizar() {
  if (state && (Date.now() - state.bajado > CADA || !state.perfil.historial)) activarGustos(state.codigo).catch(() => {})
}
actualizar()
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') actualizar()
})
