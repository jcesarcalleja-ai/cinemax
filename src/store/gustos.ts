import { useSyncExternalStore } from 'react'
import type { Movie } from '../lib/types'

/**
 * Recomendaciones personales, calculadas en el PC a partir del historial de Netflix y Prime Video.
 * Son privadas: no están en la web publicada. Se descargan con un código secreto y se guardan en el iPhone.
 */
declare const __TMDB_API__: string
const KEY = 'cinemax:gustos:v1'
const UN_DIA = 24 * 60 * 60 * 1000

export type Plataforma = 'netflix' | 'prime' | 'disney' | 'hbo' | 'gratis'
/** min: duración; en: plataformas en España donde está incluida */
export type Recomendada = Movie & { motivo?: string; min?: number; en?: Plataforma[] }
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
let vistas = new Set(state?.perfil.vistas)
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function write(next: Guardado | null) {
  state = next
  vistas = new Set(next?.perfil.vistas)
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
}

// Una vez al día se comprueba si hay recomendaciones nuevas; si falla, se siguen usando las guardadas
if (state && (Date.now() - state.bajado > UN_DIA || !state.perfil.todas)) activarGustos(state.codigo).catch(() => {})
