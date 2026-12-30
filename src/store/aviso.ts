import { useSyncExternalStore } from 'react'

/** Aviso breve sobre la barra de abajo, con «Deshacer». Solo hay uno a la vez. */
interface Aviso {
  texto: string
  deshacer: () => void
}
let aviso: Aviso | null = null
let reloj: number | undefined
const oyentes = new Set<() => void>()
const pon = (a: Aviso | null) => {
  aviso = a
  oyentes.forEach((l) => l())
}
export function avisar(texto: string, deshacer: () => void) {
  clearTimeout(reloj)
  pon({ texto, deshacer })
  reloj = window.setTimeout(() => pon(null), 7000)
}
export function deshacerAviso() {
  const a = aviso
  clearTimeout(reloj)
  pon(null)
  a?.deshacer()
}
export const useAviso = () =>
  useSyncExternalStore(
    (l) => {
      oyentes.add(l)
      return () => oyentes.delete(l)
    },
    () => aviso,
  )
