import { useSyncExternalStore } from 'react'
import type { Movie } from '../lib/types'

/**
 * Géneros que casi nunca apetecen: no salen en las propuestas, salvo que se elija ese género a propósito.
 * No afecta a Buscar, Mi lista ni a la lista completa de Ya vistas. De serie, la animación (dibujos y anime).
 */
const KEY = 'cinemax:apagados:v1'
let apagados: number[] = (() => {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return Array.isArray(x) ? (x as number[]) : [16]
  } catch {
    return [16]
  }
})()
const oyentes = new Set<() => void>()

export function alternarApagado(id: number) {
  apagados = apagados.includes(id) ? apagados.filter((x) => x !== id) : [...apagados, id]
  try {
    localStorage.setItem(KEY, JSON.stringify(apagados))
  } catch {
    /* almacenamiento bloqueado: se recuerda mientras la app esté abierta */
  }
  oyentes.forEach((l) => l())
}
export const useApagados = () =>
  useSyncExternalStore(
    (l) => {
      oyentes.add(l)
      return () => oyentes.delete(l)
    },
    () => apagados,
  )

/** ¿Se propone? Si se pide un género apagado, ese día no se oculta nada: se ha elegido a propósito. */
export const apetece = (m: Movie, off: number[], genero?: string) =>
  (!!genero && off.includes(Number(genero))) || !m.genre_ids?.some((g) => off.includes(g))
