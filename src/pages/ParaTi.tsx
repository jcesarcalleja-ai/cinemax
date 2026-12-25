import { Link } from 'react-router'
import { MovieRow } from '../components/MovieRow'
import { usePerfil } from '../store/gustos'

export default function ParaTi() {
  const perfil = usePerfil()
  return (
    <div className="pt-safe">
      <div className="px-4 pt-6 pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Para ti</h1>
        {perfil ? (
          <p className="mt-1 text-xs text-muted">
            A partir de {perfil.vistas.length} películas y las series que has visto en Netflix y Prime Video. Lo que ya
            has visto no se recomienda.
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-300">
            Todavía no has activado tus recomendaciones en este dispositivo.{' '}
            <Link to="/perfil" className="font-semibold text-red-300 underline">
              Activarlas en Perfil
            </Link>
          </p>
        )}
      </div>
      {perfil?.filas.map((f) => (
        <MovieRow key={f.id} title={f.titulo} subtitle={f.sub} movies={f.pelis} size={f.id === 'top' ? 'lg' : 'md'} />
      ))}
    </div>
  )
}
