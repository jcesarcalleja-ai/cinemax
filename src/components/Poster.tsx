import { useState } from 'react'
import { posterSrc } from '../lib/tmdb'

interface Props {
  path: string | null
  title: string
  /** ancho con el que se pinta en pantalla, para que el iPhone elija la imagen justa (pantalla x3) */
  sizes?: string
  eager?: boolean
  className?: string
}

/** Cartel con proporción original 2:3, carga progresiva y sin deformar. */
export function Poster({ path, title, sizes = '130px', eager, className = '' }: Props) {
  const [loaded, setLoaded] = useState(false)
  const img = posterSrc(path)
  return (
    <div className={`relative aspect-[2/3] overflow-hidden rounded-md bg-surface-2 ${className}`}>
      {!loaded && <div className="skeleton absolute inset-0" />}
      {img ? (
        <img
          src={img.src}
          srcSet={img.srcSet}
          sizes={sizes}
          alt={title}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-3 text-center text-sm font-semibold text-muted">
          {title}
        </div>
      )}
    </div>
  )
}
