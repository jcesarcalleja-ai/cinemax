import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Logo } from '../components/Layout'
import { ShareIcon } from '../components/Icons'
import { nota } from '../lib/tmdb'
import { GENRES, genreName } from '../lib/genres'
import { alternarApagado, useApagados } from '../store/apagados'
import { clearFavorites, useFavorites } from '../store/favorites'
import { activarGustos, borrarGustos, usePerfil, useVistas } from '../store/gustos'
import { clearProgress, useContinueWatching } from '../store/progress'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export default function Profile() {
  const watching = useContinueWatching()
  const favs = useFavorites()
  const [cacheMB, setCacheMB] = useState<number>()
  const [msg, setMsg] = useState<string>()

  const topGenres = useMemo(() => {
    const count = new Map<number, number>()
    favs.forEach((f) => f.genre_ids?.forEach((g) => count.set(g, (count.get(g) ?? 0) + 1)))
    return [...count.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id]) => genreName(id))
      .filter(Boolean)
  }, [favs])

  const avg = favs.length ? favs.reduce((s, f) => s + f.vote_average, 0) / favs.length : 0

  const measure = () =>
    navigator.storage?.estimate?.().then((e) => setCacheMB(Math.round(((e.usage ?? 0) / 1024 / 1024) * 10) / 10))
  useEffect(() => {
    measure()
  }, [])

  const clearCache = async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k.startsWith('tmdb-')).map((k) => caches.delete(k)))
    setMsg('Listo. No se ha borrado ni tu lista ni lo que has visto.')
    measure()
  }

  return (
    <div className="pt-safe px-4">
      <div className="flex flex-col items-center pt-8 pb-6">
        <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-4xl font-black shadow-lg shadow-brand/30">
          C
        </div>
        <h1 className="mt-4 text-xl font-bold">Mi perfil</h1>
        <p className="mt-1 text-center text-sm text-neutral-400">Mi lista se guarda solo en este iPhone. Lo que has visto y tus recomendaciones también se guardan en internet, protegidos con tu clave.</p>
      </div>

      <Apagados />

      <div className="mt-5 grid grid-cols-3 gap-2">
        <Stat value={String(favs.length)} label="En mi lista" />
        <Stat value={avg ? nota(avg) : '–'} label="Nota media" />
        <Stat value={topGenres[0] ?? '–'} label="Lo que más guardas" small />
      </div>
      {topGenres.length > 1 && (
        <p className="mt-3 text-center text-xs text-muted">En tu lista hay sobre todo: {topGenres.join(', ')}</p>
      )}

      {!isStandalone() && (
        <Card title="Instalar en tu iPhone">
          <ol className="space-y-2 text-sm text-neutral-300">
            <li>
              1. En Safari, pulsa el botón <b>Compartir</b>{' '}
              <ShareIcon width={16} height={16} className="inline -translate-y-0.5" /> de la barra inferior.
            </li>
            <li>
              2. Baja y pulsa <b>«Añadir a pantalla de inicio»</b>.
            </li>
            <li>
              3. Pulsa <b>«Añadir»</b>. Aparecerá el icono de CINEMAX y se abrirá a pantalla completa.
            </li>
          </ol>
        </Card>
      )}

      <Gustos />

      <Card title="Espacio en el iPhone">
        <p className="text-sm text-neutral-300">
          CINEMAX ocupa <b>{cacheMB ?? '…'} MB</b>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={clearCache} className="pressable rounded-md bg-surface-2 px-3.5 py-2 text-sm font-semibold">
            Liberar espacio
          </button>
          {favs.length > 0 && (
            <button
              onClick={() => confirm('¿Quitar todas las películas de Mi lista? No se puede deshacer.') && clearFavorites()}
              className="pressable rounded-md bg-surface-2 px-3.5 py-2 text-sm font-semibold text-red-400"
            >
              Vaciar mi lista
            </button>
          )}
          {watching.length > 0 && (
            <button
              onClick={() => confirm('Las películas a medias empezarán desde el principio. ¿Borrar?') && clearProgress()}
              className="pressable rounded-md bg-surface-2 px-3.5 py-2 text-sm font-semibold text-red-400"
            >
              Borrar «Seguir viendo»
            </button>
          )}
        </div>
        {msg && <p className="mt-2 text-xs text-green-400">{msg}</p>}
      </Card>

      <Card title="Sobre CINEMAX">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-xs text-muted">versión 1.0</span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          App personal para elegir película. Las que se ven dentro de CINEMAX son gratuitas y legales. Los tráileres son de
          los canales oficiales de YouTube. Dónde ver cada película: datos de JustWatch.
        </p>
        <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="mt-4 flex items-center gap-3">
          <img
            src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg"
            alt="TMDB"
            className="h-4"
          />
          <span className="text-xs text-muted">
            Este producto usa la API de TMDB, pero TMDB no lo respalda ni lo certifica.
          </span>
        </a>
      </Card>
    </div>
  )
}

/** Géneros que no se proponen, salvo que se pidan a propósito */
function Apagados() {
  const perfil = usePerfil()
  const apagados = useApagados()
  if (!perfil) return null
  return (
    <Card title="Lo que casi nunca me apetece">
      <p className="text-sm text-neutral-300">
        Toca un género para que no te lo proponga. Si un día te apetece, elige ese género en Inicio o en Para ti y saldrá.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {GENRES.map((g) => {
          const no = apagados.includes(g.id)
          return (
            <button
              key={g.id}
              onClick={() => alternarApagado(g.id)}
              aria-pressed={no}
              className={`pressable h-11 rounded-full border px-4 text-[15px] font-medium ${no ? 'border-brand bg-brand' : 'border-line bg-surface-2'}`}
            >
              {no && '✕ '}
              {g.id === 16 ? 'Dibujos y anime' : g.name}
            </button>
          )
        })}
      </div>
    </Card>
  )
}

/** Activar las recomendaciones con el código (o con el enlace …/perfil#codigo=XXXX) */
function Gustos() {
  const perfil = usePerfil()
  const vistas = useVistas()
  const nav = useNavigate()
  const [codigo, setCodigo] = useState('')
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({})

  const activar = async (c: string) => {
    setEstado({ cargando: true })
    try {
      await activarGustos(c)
      setEstado({})
      nav('/para-ti', { replace: true })
    } catch (e) {
      setEstado({ error: (e as Error).message })
    }
  }
  useEffect(() => {
    const c = new URLSearchParams(location.hash.slice(1)).get('codigo')
    if (c) activar(c)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card title="Mis recomendaciones">
      {perfil ? (
        <>
          <p className="text-sm text-neutral-300">
            Están activadas. Se basan en las {vistas.size} películas que has visto.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/para-ti" className="pressable rounded-md bg-brand px-3.5 py-2 text-sm font-semibold">
              Ver «Para ti»
            </Link>
            <button
              onClick={() => confirm('Dejarás de ver Para ti y Ya vistas en este iPhone. Para recuperarlas necesitarás tu clave de 12 letras y números. ¿Desactivar?') && borrarGustos()}
              className="pressable rounded-md bg-surface-2 px-3.5 py-2 text-sm font-semibold text-red-400"
            >
              Desactivar
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            activar(codigo)
          }}
        >
          <p className="text-sm text-neutral-300">Escribe tu clave para ver películas elegidas para ti.</p>
          <div className="mt-3 flex gap-2">
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              aria-label="Código de recomendaciones"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-md bg-surface-2 px-3 py-2 text-base uppercase outline-none focus:ring-2 focus:ring-brand"
            />
            <button
              disabled={estado.cargando}
              className="pressable shrink-0 rounded-md bg-brand px-3.5 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {estado.cargando ? 'Activando…' : 'Activar'}
            </button>
          </div>
          {estado.error && <p className="mt-2 text-xs text-red-400">{estado.error}</p>}
        </form>
      )}
    </Card>
  )
}

function Stat({ value, label, small }: { value: string; label: string; small?: boolean }) {
  return (
    <div className="rounded-xl bg-surface p-3 text-center">
      <p className={`truncate font-extrabold ${small ? 'pt-1 text-[15px]' : 'text-2xl'}`}>{value}</p>
      <p className="mt-0.5 text-xs text-muted">{label}</p>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 rounded-xl bg-surface p-4">
      <h2 className="mb-3 text-[15px] font-bold">{title}</h2>
      {children}
    </section>
  )
}
