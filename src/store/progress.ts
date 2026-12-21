import { useSyncExternalStore } from 'react'

// Progreso de reproducción guardado en el propio iPhone (localStorage). Sin cuentas ni servidores.
const KEY = 'cinemax:progreso:v1'
const PREFS = 'cinemax:reproductor:v1'

export interface Progress {
  id: number
  title: string
  poster_path: string | null
  backdrop_path: string | null
  /** segundos vistos */
  t: number
  /** duración total en segundos */
  d: number
  version?: string
  updated: number
}

/** A partir de qué punto se considera vista entera (y se vuelve a empezar desde 0). */
export const isFinished = (p: Pick<Progress, 't' | 'd'>) => p.d > 0 && (p.t >= p.d - 20 || p.t / p.d > 0.95)
/** Merece la pena ofrecer "Continuar" */
export const isResumable = (p?: Progress): p is Progress => !!p && p.t > 10 && !isFinished(p)

type State = Record<number, Progress>
const listeners = new Set<() => void>()

function read(): State {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as State
  } catch {
    return {}
  }
}
let state: State = read()
let list: Progress[] = []
const rebuild = () => {
  list = Object.values(state)
    .sort((a, b) => b.updated - a.updated)
    .filter(isResumable)
}
rebuild()

function write(next: State) {
  state = next
  rebuild()
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* almacenamiento lleno o bloqueado: se mantiene en memoria */
  }
  listeners.forEach((l) => l())
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = read()
    rebuild()
    listeners.forEach((l) => l())
  }
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}


export function getProgress(id: number) {
  return state[id]
}

export function useProgress(id: number) {
  return useSyncExternalStore(subscribe, () => state[id])
}

/** Películas empezadas y sin terminar, de la más reciente a la más antigua. */
export function useContinueWatching() {
  return useSyncExternalStore(subscribe, () => list)
}

export function saveProgress(p: Omit<Progress, 'updated'>) {
  if (!p.d || !Number.isFinite(p.d)) return
  // Se relee lo guardado: así no se pisa lo que haya escrito otra pestaña o ventana
  write({ ...read(), [p.id]: { ...p, t: isFinished(p) ? 0 : Math.floor(p.t), updated: Date.now() } })
}

export function removeProgress(id: number) {
  const next = { ...read() }
  delete next[id]
  write(next)
}

export function clearProgress() {
  write({})
}

/* Preferencias del reproductor (idioma de subtítulos y calidad preferida) */
export interface PlayerPrefs {
  subs: 'es' | 'en' | 'off'
  quality: 'max' | 'min'
}
export function getPrefs(): PlayerPrefs {
  try {
    return { subs: 'es', quality: 'max', ...JSON.parse(localStorage.getItem(PREFS) || '{}') }
  } catch {
    return { subs: 'es', quality: 'max' }
  }
}
export function setPrefs(p: Partial<PlayerPrefs>) {
  try {
    localStorage.setItem(PREFS, JSON.stringify({ ...getPrefs(), ...p }))
  } catch {
    /* sin almacenamiento */
  }
}

export function formatTime(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = Math.floor(s % 60)
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`
}
