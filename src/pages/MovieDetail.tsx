import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { BackIcon, CheckIcon, PlayIcon, PlusIcon, ShareIcon, StarIcon } from '../components/Icons'
import { ErrorBox } from '../components/Layout'
import { MovieRow } from '../components/MovieRow'
import { Poster } from '../components/Poster'
import { TrailerModal } from '../components/TrailerModal'
import { MCU, PHASE_INFO } from '../data/mcu'
import { useAsync } from '../hooks/useAsync'
import {
  api,
  backdropSrc,
  bestOverview,
  logoSrc,
  pickTrailers,
  profileSrc,
  providersES,
  runtimeText,
  year,
  type Provider,
  type TrailerInfo,
} from '../lib/tmdb'
import { toggleFavorite, useIsFavorite } from '../store/favorites'

export default function MovieDetail() {
  const { id } = useParams()
  const movieId = Number(id)
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data: m, error, loading, retry } = useAsync(() => api.details(movieId), [movieId])
  const fav = useIsFavorite(movieId)
  const [playing, setPlaying] = useState<TrailerInfo>()
  const [bdLoaded, setBdLoaded] = useState(false)

  const trailers = pickTrailers(m?.videos?.results)

  // Si venimos del botón "Tráiler" de la portada, abrir el tráiler directamente
  useEffect(() => {
    if (params.get('trailer') && trailers[0]) {
      setPlaying(trailers[0])
      setParams({}, { replace: true })
    }
  }, [m]) // eslint-disable-line react-hooks/exhaustive-deps

  const back = () => (window.history.length > 1 ? nav(-1) : nav('/'))

  if (error) {
    return (
      <div className="pt-[calc(var(--safe-top)+56px)]">
        <BackButton onClick={back} />
        <ErrorBox message={error.message} onRetry={retry} />
      </div>
    )
  }

  if (loading || !m) {
    return (
      <div>
        <BackButton onClick={back} />
        <div className="skeleton aspect-video w-full" />
        <div className="-mt-16 flex gap-4 px-4">
          <div className="skeleton aspect-[2/3] w-[120px] rounded-md" />
          <div className="flex-1 space-y-2 pt-20">
            <div className="skeleton h-5 w-3/4 rounded" />
            <div className="skeleton h-4 w-1/2 rounded" />
          </div>
        </div>
      </div>
    )
  }

  const bd = backdropSrc(m.backdrop_path)
  const overview = bestOverview(m)
  const cast = m.credits?.cast.slice(0, 15) ?? []
  const directors = m.credits?.crew.filter((c) => c.job === 'Director').map((c) => c.name) ?? []
  const mcu = MCU.find((x) => x.id === m.id)
  const providers = providersES(m)

  const share = async () => {
    const data = { title: m.title, text: `${m.title} (${year(m.release_date)}) en CINEMAX`, url: location.href }
    try {
      if (navigator.share) await navigator.share(data)
      else await navigator.clipboard.writeText(data.url)
    } catch {
      /* el usuario canceló */
    }
  }

  return (
    <div>
      <BackButton onClick={back} />

      {/* Imagen promocional panorámica */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface">
        {bd && (
          <img
            src={bd.src}
            srcSet={bd.srcSet}
            sizes="100vw"
            alt=""
            fetchPriority="high"
            onLoad={() => setBdLoaded(true)}
            className={`h-full w-full object-cover transition-opacity duration-700 ${bdLoaded ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-black/40" />
        {trailers[0] && (
          <button
            onClick={() => setPlaying(trailers[0])}
            aria-label="Ver tráiler"
            className="pressable absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 ring-2 ring-white/80 backdrop-blur"
          >
            <PlayIcon width={28} height={28} className="ml-1" />
          </button>
        )}
      </div>

      {/* Cabecera: cartel + datos */}
      <div className="relative -mt-20 flex gap-4 px-4">
        <div className="w-[118px] shrink-0 shadow-2xl">
          <Poster path={m.poster_path} title={m.title} sizes="118px" eager className="ring-1 ring-white/10" />
        </div>
        <div className="min-w-0 flex-1 self-end pb-1">
          <h1 className="text-[22px] leading-tight font-extrabold tracking-tight">{m.title}</h1>
          {m.original_title && m.original_title !== m.title && (
            <p className="mt-0.5 text-xs text-muted italic">{m.original_title}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-neutral-300">
            {m.vote_average > 0 && (
              <span className="flex items-center gap-1 font-semibold text-gold">
                <StarIcon width={14} height={14} />
                {m.vote_average.toFixed(1)}
              </span>
            )}
            <span>{year(m.release_date)}</span>
            {m.runtime ? <span>{runtimeText(m.runtime)}</span> : null}
          </div>
        </div>
      </div>

      <div className="px-4">
        {mcu && (
          <Link
            to="/marvel"
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-brand/15 px-2.5 py-1 text-xs font-semibold text-red-300"
          >
            UCM · {PHASE_INFO[mcu.phase].title} ·{' '}
            {mcu.era === 'Por confirmar' ? 'Época por confirmar' : `Transcurre en ${mcu.era}`}
          </Link>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {m.genres.map((g) => (
            <Link
              key={g.id}
              to={`/buscar?genero=${g.id}`}
              className="rounded-full border border-line px-2.5 py-0.5 text-xs text-neutral-300"
            >
              {g.name}
            </Link>
          ))}
        </div>

        {/* Acciones */}
        <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
          <button
            disabled={!trailers.length}
            onClick={() => trailers[0] && setPlaying(trailers[0])}
            className="pressable flex items-center justify-center gap-1.5 rounded-md bg-white py-2.5 font-semibold text-black disabled:opacity-40"
          >
            <PlayIcon width={20} height={20} /> {trailers.length ? 'Tráiler' : 'Sin tráiler'}
          </button>
          <button
            onClick={() => toggleFavorite(m)}
            className={`pressable flex items-center justify-center gap-1.5 rounded-md py-2.5 font-semibold transition-colors ${fav ? 'bg-brand' : 'bg-surface-2'}`}
          >
            {fav ? <CheckIcon width={20} height={20} /> : <PlusIcon width={20} height={20} />}
            {fav ? 'En mi lista' : 'Mi lista'}
          </button>
          <button onClick={share} aria-label="Compartir" className="pressable rounded-md bg-surface-2 px-3.5">
            <ShareIcon width={20} height={20} />
          </button>
        </div>

        {/* Sinopsis */}
        {m.tagline && <p className="mt-5 text-[15px] font-semibold text-neutral-200 italic">«{m.tagline}»</p>}
        <p className="mt-2 text-[15px] leading-relaxed text-neutral-300">{overview.text}</p>
        {overview.note && <p className="mt-1 text-xs text-muted">{overview.note}</p>}
        {directors.length > 0 && (
          <p className="mt-3 text-sm text-muted">
            Dirección: <span className="text-neutral-200">{directors.join(', ')}</span>
          </p>
        )}
      </div>

      {/* Tráileres oficiales */}
      {trailers.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2.5 px-4 text-[17px] font-bold">Tráileres oficiales</h2>
          <div className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4">
            {trailers.map((t) => (
              <button
                key={t.video.key}
                onClick={() => setPlaying(t)}
                className="pressable w-[70vw] max-w-[300px] shrink-0 snap-start text-left"
              >
                <div className="relative aspect-video overflow-hidden rounded-md bg-surface-2">
                  <img
                    src={`https://i.ytimg.com/vi/${t.video.key}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <PlayIcon width={34} height={34} />
                  </div>
                  <div className="absolute bottom-1.5 left-1.5 flex gap-1">
                    <Badge>{t.audio}</Badge>
                    {t.quality && <Badge strong>{t.quality}</Badge>}
                  </div>
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs font-medium text-neutral-200">{t.video.name}</p>
              </button>
            ))}
          </div>
          <p className="mt-2 px-4 text-[11px] text-muted">
            Vídeos de los canales oficiales en YouTube. La calidad indicada es la máxima declarada en TMDB; si no
            aparece, no está verificada.
          </p>
        </section>
      )}

      {/* Dónde verla legalmente en España */}
      <section className="mt-7 px-4">
        <h2 className="mb-2.5 text-[17px] font-bold">Dónde verla en España</h2>
        {providers && (providers.flatrate || providers.rent || providers.buy || providers.free || providers.ads) ? (
          <div className="space-y-3 rounded-xl bg-surface p-3.5">
            <ProviderGroup label="Incluida en suscripción" list={providers.flatrate} />
            <ProviderGroup label="Gratis" list={[...(providers.free ?? []), ...(providers.ads ?? [])]} />
            <ProviderGroup label="Alquiler" list={providers.rent} />
            <ProviderGroup label="Compra" list={providers.buy} />
            {providers.link && (
              <a href={providers.link} target="_blank" rel="noreferrer" className="block text-xs text-red-300 underline">
                Ver enlaces a cada plataforma
              </a>
            )}
            <p className="text-[11px] text-muted">Datos de disponibilidad de JustWatch a través de TMDB.</p>
          </div>
        ) : (
          <p className="rounded-xl bg-surface p-3.5 text-sm text-muted">
            Ahora mismo no consta en ninguna plataforma legal en España.
          </p>
        )}
      </section>

      {/* Reparto */}
      {cast.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2.5 px-4 text-[17px] font-bold">Reparto</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4">
            {cast.map((c) => (
              <div key={c.id + c.character} className="w-[84px] shrink-0 text-center">
                <div className="mx-auto h-[84px] w-[84px] overflow-hidden rounded-full bg-surface-2">
                  {c.profile_path ? (
                    <img src={profileSrc(c.profile_path)} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xl font-bold text-muted">
                      {c.name.charAt(0)}
                    </div>
                  )}
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs leading-tight font-semibold">{c.name}</p>
                <p className="line-clamp-2 text-[11px] leading-tight text-muted">{c.character}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8">
        <MovieRow title="Más títulos como este" movies={m.recommendations?.results.filter((r) => r.poster_path)} />
      </div>

      {playing && <TrailerModal trailer={playing} onClose={() => setPlaying(undefined)} />}
    </div>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Volver"
      className="pressable fixed top-[calc(var(--safe-top)+10px)] left-3 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 backdrop-blur-md"
    >
      <BackIcon width={22} height={22} />
    </button>
  )
}

function Badge({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${strong ? 'bg-white text-black' : 'bg-black/75 text-white'}`}
    >
      {children}
    </span>
  )
}

function ProviderGroup({ label, list }: { label: string; list?: Provider[] }) {
  if (!list?.length) return null
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-neutral-400">{label}</p>
      <div className="flex flex-wrap gap-2">
        {list.map((p) => (
          <img
            key={p.provider_id}
            src={logoSrc(p.logo_path)}
            alt={p.provider_name}
            title={p.provider_name}
            className="h-10 w-10 rounded-lg"
            loading="lazy"
          />
        ))}
      </div>
    </div>
  )
}
