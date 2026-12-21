import { useEffect } from 'react'
import type { TrailerInfo } from '../lib/tmdb'
import { CloseIcon } from './Icons'

/**
 * Reproductor del tráiler oficial (YouTube, modo de privacidad mejorada).
 * - playsinline: se reproduce dentro de la app en el iPhone.
 * - hl=es: menús del reproductor en español.
 * - En versión original pedimos subtítulos en español (YouTube los muestra solo si existen).
 */
export function TrailerModal({ trailer, onClose }: { trailer: TrailerInfo; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const p = new URLSearchParams({
    autoplay: '1',
    playsinline: '1',
    rel: '0',
    hl: 'es',
    cc_lang_pref: 'es',
  })
  if (trailer.subtitlesHint) p.set('cc_load_policy', '1')
  const src = `https://www.youtube-nocookie.com/embed/${trailer.video.key}?${p}`

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[60] flex flex-col justify-center bg-black/95 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <button
        onClick={onClose}
        aria-label="Cerrar"
        className="pressable absolute top-[calc(var(--safe-top)+10px)] right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/15"
      >
        <CloseIcon width={22} height={22} />
      </button>

      <div className="animate-slide-up w-full" onClick={(e) => e.stopPropagation()}>
        <div className="aspect-video w-full bg-black">
          <iframe
            src={src}
            title={trailer.video.name}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full"
          />
        </div>
        <div className="px-4 pt-3">
          <p className="text-sm font-semibold">{trailer.video.name}</p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
            <span className="rounded bg-white/10 px-2 py-0.5">Audio: {trailer.audio}</span>
            {trailer.subtitlesHint && (
              <span className="rounded bg-white/10 px-2 py-0.5">Subtítulos en español si YouTube los ofrece</span>
            )}
            {trailer.quality ? (
              <span className="rounded bg-white px-2 py-0.5 font-bold text-black">
                {trailer.quality} (dato de TMDB)
              </span>
            ) : (
              <span className="rounded bg-white/10 px-2 py-0.5">Calidad no verificada</span>
            )}
          </div>
          <p className="mt-3 text-[11px] text-muted">Fuente: canal oficial en YouTube.</p>
        </div>
      </div>
    </div>
  )
}
