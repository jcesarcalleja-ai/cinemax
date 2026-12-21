import { useSyncExternalStore } from 'react'
import type { FavoriteMovie, Movie } from '../lib/types'

// Favoritos guardados en el propio iPhone (localStorage). Sin cuentas ni servidores.
const KEY = 'cinemax:favoritos:v1'
const listeners = new Set<() => void>()

function read(): FavoriteMovie[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as FavoriteMovie[]) : []
  } catch {
    return []
  }
}

let state: FavoriteMovie[] = read()

function write(next: FavoriteMovie[]) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* almacenamiento lleno o bloqueado: se mantiene en memoria */
  }
  listeners.forEach((l) => l())
}

// Si se cambia en otra pestaña, se sincroniza
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = read()
    listeners.forEach((l) => l())
  }
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useFavorites() {
  return useSyncExternalStore(subscribe, () => state)
}

export function useIsFavorite(id: number) {
  return useSyncExternalStore(subscribe, () => state.some((f) => f.id === id))
}

export function toggleFavorite(m: Movie & { genres?: { id: number }[] }) {
  if (state.some((f) => f.id === m.id)) {
    write(state.filter((f) => f.id !== m.id))
    return false
  }
  write([
    {
      id: m.id,
      title: m.title,
      poster_path: m.poster_path,
      backdrop_path: m.backdrop_path,
      release_date: m.release_date,
      vote_average: m.vote_average,
      genre_ids: m.genre_ids ?? m.genres?.map((g) => g.id),
      addedAt: Date.now(),
    },
    ...state,
  ])
  return true
}

export function clearFavorites() {
  write([])
}
