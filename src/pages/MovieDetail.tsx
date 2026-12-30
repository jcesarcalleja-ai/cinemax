import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { BackIcon, CheckIcon, PlayIcon, PlusIcon, ShareIcon, StarIcon } from '../components/Icons'
import { ErrorBox } from '../components/Layout'
import { Fila } from '../components/Fila'
import { MovieRow } from '../components/MovieRow'
import { Poster } from '../components/Poster'
import { TrailerModal } from '../components/TrailerModal'
import { useAsync } from '../hooks/useAsync'
import {
  api,
  backdropSrc,
  bestOverview,
  esCanal,
  esMiPlataforma,
  tieneBuscador,
  nota,
  logoSrc,
  pickTrailers,
  profileSrc,
  providerName,
  providersES,
  runtimeText,
  year,
  uniqueProviders,
  watchUrl,
  type Provider,
  type TrailerInfo,
  type WatchProviders,
} from '../lib/tmdb'
import { toggleFavorite, useIsFavorite } from '../store/favorites'
import { haceTexto } from '../lib/filtros'
import { marcarVista, useHistorial, useVistas } from '../store/gustos'
import { formatTime, isResumable, useProgress } from '../store/progress'
import { getStream, qualityName } from '../data/streams'

export default function MovieDetail() {
  const { id } = useParams()
  const movieId = Number(id)
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data: m, error, loading, retry } = useAsync(() => api.details(movieId), [movieId])
  const fav = useIsFavorite(movieId)
  const progress = useProgress(movieId)
  const yaVista = useVistas().has(movieId)
  const visionado = useHistorial().find((x) => x.id === movieId)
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
  const providers = providersES(m)
  // Disponibilidad en España (JustWatch vía TMDB), separada por tipo de acceso
  const freeList = uniqueProviders(providers?.free)
  const adsList = uniqueProviders(providers?.ads).filter((p) => !freeList.some((f) => f.provider_id === p.provider_id))
  // Los canales que se pagan aparte se separan antes de agrupar nombres: si no, se confunden con la suscripción
  const planas = providers?.flatrate ?? []
  const mias = uniqueProviders(planas.filter(esMiPlataforma))
  const canales = planas.filter(esCanal)
  const otras = uniqueProviders(planas.filter((p) => !esMiPlataforma(p) && !esCanal(p)))
  // Reproducción dentro de CINEMAX (solo fuentes autorizadas)
  const stream = getStream(m.id)
  const resume = isResumable(progress) ? progress : undefined
  const bestSource = stream?.versions[0].sources[0]
  const synopsis = stream?.sinopsis && (overview.note || !overview.text) ? { text: stream.sinopsis, note: undefined } : overview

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
                {nota(m.vote_average)}
              </span>
            )}
            <span>{year(m.release_date)}</span>
            {m.runtime ? <span>{runtimeText(m.runtime)}</span> : null}
          </div>
        </div>
      </div>

      <div className="px-4">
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

        {/* Reproducir dentro de CINEMAX */}
        {stream && bestSource ? (
          <>
            <Link
              to={`/ver/${m.id}`}
              className="pressable mt-4 flex items-center justify-center gap-2 rounded-md bg-brand py-3 text-[17px] font-bold"
            >
              <PlayIcon width={22} height={22} />
              {resume ? `Continuar · ${formatTime(resume.t)}` : 'Reproducir'}
            </Link>
            {resume && (
              <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-brand" style={{ width: `${(resume.t / resume.d) * 100}%` }} />
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px] text-neutral-300">
              <Badge strong>{qualityName(bestSource)}</Badge>
              <span>{bestSource.hls ? `adaptativa, hasta ${bestSource.width}×${bestSource.height}` : `${bestSource.width}×${bestSource.height}`}</span>
              <span>· Audio: {stream.versions[0].audio}</span>
              {(stream.versions.some((v) => v.burnedSubs) || stream.subtitles.some((s) => s.lang === 'es')) && (
                <span>· Subtítulos en español</span>
              )}
              <span className="text-muted">· {stream.license}</span>
            </div>
          </>
        ) : (
          <DondeVerla providers={providers} title={m.title} estrenada={!m.release_date || m.release_date <= new Date().toISOString().slice(0, 10)} />
        )}

        {/* Acciones */}
        <div className="mt-2 grid grid-cols-[1fr_1fr_auto] gap-2">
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

        {/* Vista o no vista: lo marcado aquí manda sobre el historial y quita la película de las recomendaciones */}
        <button
          onClick={() => marcarVista(m, !yaVista)}
          aria-pressed={yaVista}
          className={`pressable mt-2 flex w-full items-center justify-center gap-1.5 rounded-md py-2.5 font-semibold transition-colors ${yaVista ? 'bg-[#008236]' : 'bg-surface-2'}`}
        >
          {yaVista ? '✓ Vista' : 'Ya la he visto'}
          {yaVista && (
            <span className="text-sm font-normal text-white">
              {visionado?.ult ? `${haceTexto(visionado.ult)}${(visionado.veces ?? 1) > 1 ? ` · ${visionado.veces} veces` : ''}` : '· toca si no la has visto'}
            </span>
          )}
        </button>

        {/* Sinopsis */}
        {m.tagline && <p className="mt-5 text-[15px] font-semibold text-neutral-200 italic">«{m.tagline}»</p>}
        <p className="mt-2 text-[15px] leading-relaxed text-neutral-300">{synopsis.text}</p>
        {synopsis.note && <p className="mt-1 text-xs text-muted">{synopsis.note}</p>}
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
          <Fila id="trailers" className="snap-x snap-mandatory scroll-px-4 gap-3 px-4">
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
          </Fila>
          <p className="mt-2 px-4 text-[13px] text-muted">
            Vídeos de los canales oficiales en YouTube. La calidad indicada es la máxima declarada en TMDB; si no
            aparece, no está verificada.
          </p>
        </section>
      )}

      {/* Dónde verla legalmente en España */}
      <section id="donde-verla" className="mt-7 scroll-mt-16 px-4">
        <h2 className="text-[17px] font-bold">Dónde verla en España</h2>
        <p className="mb-2.5 text-[13px] text-neutral-400">Primero, lo que ya tienes. Solo plataformas legales.</p>
        {stream && (
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-surface p-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-[13px] font-black">CX</span>
            <div className="text-sm">
              <p className="font-semibold">En CINEMAX · gratis y sin anuncios</p>
              <p className="text-xs text-muted">
                Película completa dentro de la app · {stream.license}
              </p>
            </div>
          </div>
        )}
        {providers && (providers.flatrate || providers.rent || providers.buy || providers.free || providers.ads) ? (
          <div className="space-y-4 rounded-xl bg-surface p-3.5">
            <ProviderGroup label="Incluida en tus plataformas" list={mias} title={m.title} link={providers.link} />
            <ProviderGroup label="Gratis sin anuncios" list={freeList} title={m.title} link={providers.link} />
            <ProviderGroup label="Gratis con anuncios" list={adsList} title={m.title} link={providers.link} />
            <ProviderGroup label="Con otra suscripción" list={otras} title={m.title} link={providers.link} />
            <ProviderGroup label="Canales que se pagan aparte" list={canales} title={m.title} link={providers.link} />
            <ProviderGroup label="Alquiler" list={uniqueProviders(providers.rent)} title={m.title} link={providers.link} />
            <ProviderGroup label="Compra" list={uniqueProviders(providers.buy)} title={m.title} link={providers.link} />
            {providers.link && (
              <a href={providers.link} target="_blank" rel="noreferrer" className="block text-xs text-red-300 underline">
                Ver enlaces directos a cada plataforma
              </a>
            )}
            <p className="text-[13px] text-muted">
              Se abre la app o la web de la plataforma. Audio en castellano y subtítulos: los indica cada una.
              Disponibilidad según JustWatch a través de TMDB; puede variar.
            </p>
          </div>
        ) : (
          <p className="rounded-xl bg-surface p-3.5 text-sm text-muted">
            {stream ? 'No consta en otras plataformas en España.' : 'Ahora mismo no consta en ninguna plataforma legal en España.'}
          </p>
        )}
      </section>

      {/* Reparto */}
      {cast.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2.5 px-4 text-[17px] font-bold">Reparto</h2>
          <Fila id="reparto" className="gap-3 px-4">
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
                <p className="line-clamp-2 text-[13px] leading-tight text-muted">{c.character}</p>
              </div>
            ))}
          </Fila>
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
      className="pressable fixed top-[calc(var(--safe-top)+10px)] left-3 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-bg"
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

/** Lo primero de la ficha: dónde verla, empezando por lo que ya paga */
function DondeVerla({ providers, title, estrenada }: { providers?: WatchProviders; title: string; estrenada: boolean }) {
  const planas = providers?.flatrate ?? []
  // Una por plataforma: a veces viene repetida (con y sin anuncios)
  const mias = planas.filter(esMiPlataforma).filter((p, i, a) => a.findIndex((x) => providerName(x) === providerName(p)) === i)
  const libre = providers?.free?.[0]
  const anuncios = providers?.ads?.[0]
  const gratis = libre ?? anuncios
  const boton = 'pressable flex min-h-12 items-center justify-center gap-2 rounded-md px-3 text-[17px] font-bold'
  const abrir = (p: Provider, texto: string) => (
    <a key={p.provider_id} href={watchUrl(p, title, providers?.link)} target="_blank" rel="noreferrer" className={`${boton} bg-brand`}>
      <img src={logoSrc(p.logo_path)} alt="" className="h-7 w-7 rounded" /> {texto}
    </a>
  )
  if (mias.length)
    return (
      <div className="mt-4 space-y-2">
        {mias.map((p) => abrir(p, `Ver en ${providerName(p)}`))}
        <p className="text-center text-[13px] text-neutral-300">
          Incluida en tu suscripción.{' '}
          {mias.some(tieneBuscador) && 'Se abre la búsqueda: toca la película.'}
          {mias.filter((p) => !tieneBuscador(p)).map((p) => ` En ${providerName(p)} se abre una página con el enlace: baja y toca su icono.`)}
          {gratis && ` También gratis en ${providerName(gratis)}.`}
        </p>
      </div>
    )
  if (gratis)
    return (
      <div className="mt-4 space-y-2">
        {abrir(gratis, `Ver gratis en ${providerName(gratis)}`)}
        <p className="text-center text-[13px] text-neutral-300">{libre ? 'Gratis' : 'Gratis con anuncios'}</p>
      </div>
    )
  const otra = planas.find((p) => !esCanal(p))
  const canal = planas.find(esCanal)
  const alquiler = !!providers?.rent?.length
  const [titular, detalle, accion] = otra
    ? ['No está en tus plataformas', /ficción total/i.test(otra.provider_name) ? 'Está en Movistar Plus+, en el paquete Ficción Total' : `Está en ${providerName(otra)}, con otra suscripción`, 'Ver opciones']
    : canal
      ? ['No está incluida en tus plataformas', `Está en ${providerName(canal)}. Es un canal que se paga aparte`, 'Ver opciones']
      : alquiler || providers?.buy?.length
        ? ['Solo de pago: se alquila o se compra', '', alquiler ? 'Ver dónde alquilarla' : 'Ver dónde comprarla']
        : [estrenada ? 'Ahora mismo no se puede ver online en España' : 'Todavía no se ha estrenado', '', '']
  return (
    <div className="mt-4 rounded-md bg-surface-2 p-3 text-center">
      <p className="text-[15px] font-semibold">{titular}</p>
      {detalle && <p className="mt-0.5 text-sm text-neutral-300">{detalle}</p>}
      {accion && (
        <button
          onClick={() => document.getElementById('donde-verla')?.scrollIntoView({ behavior: 'smooth' })}
          className={`${boton} mx-auto mt-2 bg-white/15 text-[15px]`}
        >
          {accion}
        </button>
      )}
    </div>
  )
}

function ProviderGroup({ label, list, title, link }: { label: string; list: Provider[]; title: string; link?: string }) {
  if (!list.length) return null
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-neutral-300">{label}</p>
      <Fila id={label} className="-mx-3.5 gap-3 px-3.5">
        {list.map((p) => (
          <a
            key={p.provider_id}
            href={watchUrl(p, title, link)}
            target="_blank"
            rel="noreferrer"
            className="pressable w-[76px] shrink-0 text-center"
          >
            <img src={logoSrc(p.logo_path)} alt="" className="mx-auto h-12 w-12 rounded-xl" loading="lazy" />
            <span className="mt-1 line-clamp-3 block text-xs leading-tight text-neutral-300">
              {providerName(p)}
            </span>
          </a>
        ))}
      </Fila>
    </div>
  )
}
