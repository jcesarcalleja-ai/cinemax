import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Recuerda por dónde ibas en cada pantalla: la altura de la página y cuánto habías deslizado cada fila.
 * Al volver atrás se recupera; al entrar de nuevas en una pantalla se empieza arriba.
 * Cada visita del historial tiene su propio registro (location.key), así que dos fichas seguidas no se mezclan.
 */
interface Registro {
  ruta: string
  y: number
  filas: Record<string, number>
}
const GESTOS = ['touchstart', 'pointerdown', 'wheel', 'keydown']
const KEY = 'cinemax:posiciones'

function leer(): Map<string, Registro> {
  try {
    return new Map(JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as [string, Registro][])
  } catch {
    return new Map()
  }
}
const registros = leer()
let actual: Registro = { ruta: '', y: 0, filas: {} }

// iOS puede cerrar la app en segundo plano: se guarda para que al recargar siga donde estaba
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...registros].slice(-40)))
  } catch {
    /* almacenamiento bloqueado: se sigue recordando en memoria */
  }
})
if ('scrollRestoration' in history) history.scrollRestoration = 'manual' // lo hacemos nosotros

/** ¿Estamos volviendo a una pantalla en la que ya habíamos bajado? */
export const hayPosicion = () => actual.y > 0

/** Se usa una sola vez, en el armazón de la app. */
export function useRecordarPagina() {
  const { key, pathname } = useLocation()
  const tipo = useNavigationType()

  // Durante el dibujado, para que las filas de la pantalla ya encuentren su registro al montarse
  let registro = registros.get(key)
  if (!registro || registro.ruta !== pathname) {
    // Cambiar un filtro o la búsqueda crea otra entrada sin salir de la pantalla: conserva la posición
    const misma = actual.ruta === pathname && tipo !== 'POP'
    registro = misma ? { ...actual, filas: { ...actual.filas } } : { ruta: pathname, y: 0, filas: {} }
    registros.set(key, registro)
  }
  actual = registro

  const restaurando = useRef(false)
  useEffect(() => {
    const guardar = () => {
      if (!restaurando.current) actual.y = window.scrollY
    }
    window.addEventListener('scroll', guardar, { passive: true })
    return () => window.removeEventListener('scroll', guardar)
  }, [])

  useLayoutEffect(() => {
    const y = tipo === 'POP' ? actual.y : 0
    if (!y) {
      actual.y = 0
      window.scrollTo(0, 0)
      return
    }
    // El contenido puede tardar en cargar: se insiste hasta llegar y quedarse quieto, o hasta que el usuario toque
    restaurando.current = true
    const inicio = performance.now()
    let quietoDesde = inicio
    let raf = 0
    const fin = () => {
      cancelAnimationFrame(raf)
      restaurando.current = false
      for (const e of GESTOS) window.removeEventListener(e, fin)
    }
    const paso = () => {
      const ahora = performance.now()
      if (Math.abs(window.scrollY - y) > 1) {
        window.scrollTo(0, y)
        quietoDesde = ahora
      }
      if (ahora - quietoDesde > 500 || ahora - inicio > 6000) return fin()
      raf = requestAnimationFrame(paso)
    }
    paso()
    for (const e of GESTOS) window.addEventListener(e, fin, { passive: true })
    return fin
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Recuerda el desplazamiento horizontal de una fila. `listo`: ya tiene su contenido (no el esqueleto de carga). */
export function useRecordarFila(id: string, listo: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !listo) return
    const x = actual.filas[id]
    if (x) el.scrollLeft = x
    const guardar = () => {
      actual.filas[id] = el.scrollLeft
    }
    el.addEventListener('scroll', guardar, { passive: true })
    return () => el.removeEventListener('scroll', guardar)
  }, [id, listo])
  return ref
}
