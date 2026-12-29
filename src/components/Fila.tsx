import type { ComponentProps } from 'react'
import { useRecordarFila } from '../hooks/usePosicion'

/** Tira que se desliza en horizontal y recuerda por dónde ibas al volver atrás. `id` único dentro de la pantalla. */
export function Fila({ id, listo = true, className = '', ...props }: ComponentProps<'div'> & { id: string; listo?: boolean }) {
  const ref = useRecordarFila(id, listo)
  return <div ref={ref} className={`no-scrollbar flex overflow-x-auto ${className}`} {...props} />
}
