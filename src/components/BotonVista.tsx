import { marcarVista, useVistas, type Recomendada } from '../store/gustos'

/** Etiqueta sobre un cartel para decir si la has visto. Va al lado del enlace, no dentro, para no abrir la ficha. */
export function BotonVista({ m }: { m: Recomendada }) {
  const vista = useVistas().has(m.id)
  return (
    <button
      onClick={() => marcarVista(m, !vista)}
      aria-pressed={vista}
      aria-label={`Vista: ${m.title}`}
      className="absolute top-0 right-0 z-10 flex h-11 min-w-11 items-start justify-end p-1.5"
    >
      <EtiquetaVista vista={vista} />
    </button>
  )
}

export function EtiquetaVista({ vista }: { vista: boolean }) {
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs font-bold text-white shadow ring-1 ${vista ? 'bg-[#008236] ring-transparent' : 'bg-black/80 ring-white/70'}`}>
      {vista ? '✓ Vista' : '¿Vista?'}
    </span>
  )
}
