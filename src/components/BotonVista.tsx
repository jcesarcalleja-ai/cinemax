import { marcarVista, useVistas } from '../store/gustos'
import { CheckIcon } from './Icons'

/** ✓ sobre un cartel: marca la película como vista (o no vista) sin entrar en la ficha. */
export function BotonVista({ id, title }: { id: number; title: string }) {
  const vista = useVistas().has(id)
  return (
    <button
      onClick={(e) => {
        e.preventDefault() // el cartel entero es un enlace
        e.stopPropagation()
        marcarVista(id, !vista)
      }}
      aria-pressed={vista}
      aria-label={`${vista ? 'No he visto' : 'Ya he visto'} ${title}`}
      className="absolute top-0 right-0 z-10 flex h-11 w-11 items-start justify-end p-1.5"
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full shadow ring-1 transition-colors ${vista ? 'bg-green-600 ring-white' : 'bg-black/60 ring-white/60'}`}
      >
        <CheckIcon width={16} height={16} strokeWidth={3} />
      </span>
    </button>
  )
}
