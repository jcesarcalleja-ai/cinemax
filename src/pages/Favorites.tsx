import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CloseIcon, HeartIcon } from '../components/Icons'
import { Poster } from '../components/Poster'
import { year } from '../lib/tmdb'
import { toggleFavorite, useFavorites } from '../store/favorites'
import type { Movie } from '../lib/types'

type Sort = 'recientes' | 'titulo' | 'anio' | 'nota'
const SORTS: { id: Sort; label: string }[] = [
  { id: 'recientes', label: 'Últimas guardadas' },
  { id: 'titulo', label: 'Título' },
  { id: 'anio', label: 'Año' },
  { id: 'nota', label: 'Mejor nota' },
]

// Se recuerda mientras la app está abierta: al volver de una ficha, la lista sigue en el mismo orden
let ultimoOrden: Sort = 'recientes'

export default function Favorites() {
  const favs = useFavorites()
  const [sort, setSort] = useState<Sort>(ultimoOrden)
  const [editing, setEditing] = useState(false)

  const list = useMemo(() => {
    const a = [...favs]
    if (sort === 'titulo') a.sort((x, y) => x.title.localeCompare(y.title, 'es'))
    if (sort === 'anio') a.sort((x, y) => y.release_date.localeCompare(x.release_date))
    if (sort === 'nota') a.sort((x, y) => y.vote_average - x.vote_average)
    return a
  }, [favs, sort])

  return (
    <div className="pt-safe">
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <h1 className="text-2xl font-extrabold tracking-tight">Mi lista</h1>
        {favs.length > 0 && (
          <button onClick={() => setEditing(!editing)} className="text-sm font-semibold text-brand">
            {editing ? 'Listo' : 'Editar'}
          </button>
        )}
      </div>

      {favs.length === 0 ? (
        <div className="flex flex-col items-center px-8 pt-24 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-2">
            <HeartIcon width={36} height={36} className="text-brand" />
          </div>
          <h2 className="mt-5 text-lg font-bold">Aún no has guardado ninguna película</h2>
          <p className="mt-2 text-sm text-muted">
            Cuando veas una que te apetezca, toca «Guardar» o «+ Mi lista» y la tendrás aquí.
          </p>
          <Link to="/" className="pressable mt-6 rounded-md bg-brand px-6 py-2.5 font-semibold">
            Buscar una peli
          </Link>
        </div>
      ) : (
        <>
          <p className="px-4 text-sm text-muted">
            {favs.length} {favs.length === 1 ? 'película guardada' : 'películas guardadas'}
          </p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
            {SORTS.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  ultimoOrden = s.id
                  setSort(s.id)
                }}
                className={`h-11 shrink-0 rounded-full border px-4 text-[15px] font-medium ${sort === s.id ? 'border-white bg-white text-black' : 'border-line text-neutral-300'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-x-2 gap-y-4 px-4">
            {list.map((m) => (
              <div key={m.id} className="animate-fade-in relative">
                <Link to={`/pelicula/${m.id}`} className={`pressable block ${editing ? 'pointer-events-none' : ''}`}>
                  <Poster path={m.poster_path} title={m.title} sizes="(max-width: 640px) 32vw, 210px" />
                  <p className="mt-1.5 line-clamp-2 text-[13px] leading-tight font-medium">{m.title}</p>
                  <p className="text-[13px] text-neutral-400">{year(m.release_date)}</p>
                </Link>
                {editing && (
                  <button
                    onClick={() => toggleFavorite(m as unknown as Movie)}
                    aria-label={`Quitar ${m.title}`}
                    className="animate-fade-in absolute -top-2 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-brand shadow-lg"
                  >
                    <CloseIcon width={16} height={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
