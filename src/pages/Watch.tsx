import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  FullscreenIcon,
  PauseIcon,
  PlayIcon,
  SettingsIcon,
  SkipIcon,
  SubtitlesIcon,
  VolumeIcon,
} from '../components/Icons'
import { getStream, qualityName, qualityText, STREAMS, subtitleUrl, type Stream } from '../data/streams'
import { useAsync } from '../hooks/useAsync'
import { api, backdropSrc, posterSrc } from '../lib/tmdb'
import type { MovieDetails } from '../lib/types'
import { formatTime, getPrefs, getProgress, isResumable, saveProgress, setPrefs, type PlayerPrefs } from '../store/progress'

type SubLang = PlayerPrefs['subs']

// Propiedades de Safari que no están en los tipos estándar
type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitDisplayingFullscreen?: boolean }
type WebkitDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void }
type WebkitEl = HTMLElement & { webkitRequestFullscreen?: () => void }

/** En iPhone el volumen solo se cambia con los botones físicos: Safari ignora video.volume. */
const VOLUME_ADJUSTABLE = (() => {
  try {
    const v = document.createElement('video')
    v.volume = 0.5
    return v.volume === 0.5
  } catch {
    return false
  }
})()

/** Safari (iPhone, iPad, Mac) reproduce HLS por sí mismo; en el resto se usa hls.js, que se descarga solo si hace falta. */
const NATIVE_HLS = (() => {
  try {
    return document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== ''
  } catch {
    return false
  }
})()

export default function Watch() {
  const { id } = useParams()
  const movieId = Number(id)
  const stream = getStream(movieId)
  const { data: movie } = useAsync(() => api.details(movieId), [movieId])

  if (!stream) return <NotAvailable movie={movie} id={movieId} />
  return <Player key={movieId} stream={stream} movie={movie} />
}

/* ----------------------------- Sin fuente autorizada ----------------------------- */

function NotAvailable({ movie, id }: { movie?: MovieDetails; id: number }) {
  const nav = useNavigate()
  const bd = backdropSrc(movie?.backdrop_path ?? null)
  const others = STREAMS.filter((s) => s.id !== id).slice(0, 6)
  return (
    <div className="relative min-h-dvh bg-bg">
      {bd && <img src={bd.src} srcSet={bd.srcSet} sizes="100vw" alt="" className="absolute inset-x-0 top-0 h-[45vh] w-full object-cover opacity-40" />}
      <div className="absolute inset-x-0 top-0 h-[45vh] bg-gradient-to-t from-bg to-black/40" />
      <button
        onClick={() => (window.history.length > 1 ? nav(-1) : nav(`/pelicula/${id}`))}
        aria-label="Volver"
        className="pressable fixed top-[calc(var(--safe-top)+10px)] left-3 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 backdrop-blur-md"
      >
        <BackIcon width={22} height={22} />
      </button>
      <div className="relative px-6 pt-[calc(var(--safe-top)+30vh)] text-center">
        <h1 className="text-2xl font-extrabold">{movie?.title ?? ' '}</h1>
        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-neutral-300">
          Esta película todavía no está disponible gratuitamente en CINEMAX.
        </p>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-muted">
          Solo reproducimos películas de dominio público en España, con licencia abierta o cuya reproducción esté
          autorizada. Cuando haya una fuente legal, aparecerá aquí.
        </p>
        <Link to={`/pelicula/${id}`} className="pressable mt-6 inline-block rounded-md bg-surface-2 px-5 py-2.5 text-sm font-semibold">
          Ver la ficha y el tráiler
        </Link>
      </div>
      <p className="mt-10 px-6 text-sm font-bold">Películas que sí puedes ver ahora</p>
      <MiniPosters ids={others.map((s) => s.id)} />
    </div>
  )
}

function MiniPosters({ ids }: { ids: number[] }) {
  const { data } = useAsync(() => Promise.all(ids.map((i) => api.movie(i))), [ids.join()])
  return (
    <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-6 pt-3 pb-[calc(var(--safe-bottom)+24px)]">
      {(data ?? ids.map(() => undefined)).map((m, i) => (
        <Link key={ids[i]} to={`/ver/${ids[i]}`} replace className="pressable w-[28vw] max-w-[140px] shrink-0">
          {m?.poster_path ? (
            <img src={posterSrc(m.poster_path)?.src} alt={m.title} className="aspect-[2/3] w-full rounded-md object-cover" />
          ) : (
            <div className="skeleton aspect-[2/3] rounded-md" />
          )}
        </Link>
      ))}
    </div>
  )
}

/* ----------------------------- Reproductor ----------------------------- */

function Player({ stream, movie }: { stream: Stream; movie?: MovieDetails }) {
  const nav = useNavigate()
  const videoRef = useRef<WebkitVideo>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  const saved = useMemo(() => getProgress(stream.id), [stream.id])
  const [prefs] = useState(getPrefs)

  const [versionId, setVersionId] = useState(
    () => stream.versions.find((v) => v.id === saved?.version)?.id ?? stream.versions[0].id,
  )
  const version = stream.versions.find((v) => v.id === versionId) ?? stream.versions[0]
  const [qIdx, setQIdx] = useState(() => (prefs.quality === 'min' ? version.sources.length - 1 : 0))
  const source = version.sources[Math.min(qIdx, version.sources.length - 1)]

  const [subs, setSubs] = useState<SubLang>(() =>
    version.burnedSubs ? 'off' : stream.subtitles.some((s) => s.lang === prefs.subs) ? prefs.subs : 'off',
  )

  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [visible, setVisible] = useState(true)
  const [sheet, setSheet] = useState<'ajustes' | 'subs' | null>(null)
  const [error, setError] = useState<string>()
  const [toast, setToast] = useState<ReactNode>()
  const [ended, setEnded] = useState(false)
  const [scrub, setScrub] = useState<number | null>(null)

  /** Al cambiar de calidad o versión se recuerda dónde íbamos */
  const pending = useRef<{ t: number; play: boolean } | null>(
    isResumable(saved) ? { t: saved.t, play: false } : null,
  )
  const resumedFrom = useRef(isResumable(saved) ? saved.t : 0)
  const failed = useRef(new Set<string>())
  /** Reintentos por fuente: Internet Archive a veces da un error momentáneo (502) */
  const tries = useRef(new Map<string, number>())
  const lastTime = useRef(isResumable(saved) ? saved.t : 0)

  /* ---------- Guardar progreso ---------- */
  const movieRef = useRef(movie)
  const versionRef = useRef(versionId)
  useEffect(() => {
    movieRef.current = movie
    versionRef.current = versionId
  }, [movie, versionId])
  const persist = useCallback(() => {
    const v = videoRef.current
    const m = movieRef.current
    if (!v || !m || !v.duration || v.currentTime < 1) return
    saveProgress({
      id: stream.id,
      title: m.title,
      poster_path: m.poster_path,
      backdrop_path: m.backdrop_path,
      t: v.currentTime,
      d: v.duration,
      version: versionRef.current,
    })
  }, [stream.id])

  useEffect(() => {
    const iv = setInterval(() => {
      if (videoRef.current && !videoRef.current.paused) persist()
    }, 5000)
    const onHide = () => persist()
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(iv)
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onHide)
      persist()
    }
  }, [persist])

  /* ---------- Controles que se ocultan solos ---------- */
  const hideTimer = useRef<number>(undefined)
  const poke = useCallback(() => {
    setVisible(true)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setVisible(false)
    }, 3200)
  }, [])
  useEffect(() => () => window.clearTimeout(hideTimer.current), [])
  const showControls = visible || !playing || !!sheet || ended || !!error

  /* ---------- HLS fuera de Safari: hls.js (se carga solo si hace falta) ---------- */
  const useHlsJs = !!source.hls && !NATIVE_HLS
  const [hlsNonce, setHlsNonce] = useState(0)
  const hlsFailRef = useRef<() => void>(() => {})
  useEffect(() => {
    if (!useHlsJs) return
    const v = videoRef.current
    if (!v) return
    let dead = false
    let hls: { destroy: () => void } | undefined
    import('hls.js').then(({ default: Hls }) => {
      if (dead) return
      if (!Hls.isSupported()) return hlsFailRef.current()
      const h = new Hls({ capLevelToPlayerSize: true })
      hls = h
      let recovered = false
      h.on(Hls.Events.ERROR, (_e, d) => {
        if (!d.fatal) return
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
          recovered = true
          h.recoverMediaError()
        } else hlsFailRef.current()
      })
      h.loadSource(source.url)
      h.attachMedia(v)
    }, () => hlsFailRef.current())
    return () => {
      dead = true
      hls?.destroy()
    }
  }, [useHlsJs, source.url, hlsNonce])

  /* ---------- Subtítulos: solo se muestra la pista elegida ---------- */
  const applySubs = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    for (const t of Array.from(v.textTracks)) t.mode = t.language === subs ? 'showing' : 'disabled'
  }, [subs])
  useEffect(() => {
    applySubs()
    const tt = videoRef.current?.textTracks
    tt?.addEventListener('addtrack', applySubs)
    return () => tt?.removeEventListener('addtrack', applySubs)
  }, [applySubs, source.url])

  /* ---------- Acciones ---------- */
  const play = useCallback(async () => {
    const v = videoRef.current
    if (!v) return
    setEnded(false)
    try {
      await v.play()
      setStarted(true)
    } catch {
      /* Safari exige un toque del usuario: se queda el botón grande de reproducir */
    }
  }, [])
  const toggle = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) play()
    else v.pause()
    poke()
  }, [play, poke])
  const seekBy = useCallback(
    (s: number) => {
      const v = videoRef.current
      if (!v || !v.duration) return
      v.currentTime = Math.max(0, Math.min(v.duration - 0.5, v.currentTime + s))
      poke()
    },
    [poke],
  )
  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    if (!v.muted && v.volume === 0) v.volume = 1
    poke()
  }
  const changeVolume = (val: number) => {
    const v = videoRef.current
    if (!v) return
    v.volume = val
    v.muted = val === 0
  }
  const fullscreen = () => {
    const v = videoRef.current
    const box = boxRef.current as WebkitEl | null
    const doc = document as WebkitDoc
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {})
      else doc.webkitExitFullscreen?.()
      return
    }
    if (box?.requestFullscreen) {
      box.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.())
    } else if (box?.webkitRequestFullscreen) {
      box.webkitRequestFullscreen()
    } else {
      // iPhone: pantalla completa nativa de iOS (gira el vídeo y mantiene los subtítulos)
      v?.webkitEnterFullscreen?.()
    }
  }

  const switchSource = (fn: () => void) => {
    const v = videoRef.current
    if (v) pending.current = { t: v.currentTime, play: !v.paused || !started }
    setWaiting(true)
    setError(undefined)
    fn()
  }
  const chooseQuality = (i: number) => {
    if (i === qIdx) return setSheet(null)
    setPrefs({ quality: i === version.sources.length - 1 && i > 0 ? 'min' : 'max' })
    switchSource(() => setQIdx(i))
    setSheet(null)
    setToast(`Calidad: ${qualityText(version.sources[i])}`)
  }
  const chooseVersion = (vid: string) => {
    if (vid === versionId) return setSheet(null)
    const next = stream.versions.find((v) => v.id === vid)!
    switchSource(() => {
      setVersionId(vid)
      setQIdx(0)
      if (next.burnedSubs) setSubs('off')
    })
    setSheet(null)
    setToast(next.label)
  }
  const chooseSubs = (s: SubLang) => {
    setSubs(s)
    setPrefs({ subs: s })
    setSheet(null)
    poke()
  }

  /* ---------- Eventos del vídeo ---------- */
  const onLoadedMetadata = () => {
    const v = videoRef.current!
    setDuration(v.duration)
    applySubs()
    const p = pending.current
    pending.current = null
    if (p && p.t > 0 && p.t < v.duration - 1) v.currentTime = p.t
    if (resumedFrom.current) {
      setToast(
        <span>
          Continuando desde {formatTime(resumedFrom.current)} ·{' '}
          <button
            className="font-bold underline"
            onClick={() => {
              if (videoRef.current) videoRef.current.currentTime = 0
              setToast(undefined)
            }}
          >
            Empezar de nuevo
          </button>
        </span>,
      )
      resumedFrom.current = 0
    }
    if (!p || p.play) play()
  }
  const onError = () => {
    const v = videoRef.current
    const n = (tries.current.get(source.url) ?? 0) + 1
    tries.current.set(source.url, n)
    if (n <= 2 && v && !useHlsJs) {
      // Antes de bajar la calidad, se reintenta la misma fuente
      pending.current = { t: lastTime.current, play: started }
      setWaiting(true)
      setTimeout(() => v.load(), 1200 * n)
      return
    }
    failed.current.add(source.url)
    const next = version.sources.findIndex((s, i) => i > qIdx && !failed.current.has(s.url))
    if (next >= 0) {
      switchSource(() => setQIdx(next))
      setToast(`La fuente falló; cambiado a ${qualityName(version.sources[next])}`)
    } else {
      setWaiting(false)
      setError('No se ha podido cargar el vídeo. Puede ser un fallo momentáneo de la fuente o de tu conexión.')
    }
  }
  useEffect(() => {
    hlsFailRef.current = onError
  })
  const retry = () => {
    failed.current.clear()
    tries.current.clear()
    setError(undefined)
    setWaiting(true)
    const v = videoRef.current
    if (v) {
      pending.current = { t: time, play: true }
      if (useHlsJs) setHlsNonce((n) => n + 1)
      else v.load()
    }
  }
  const updateBuffered = () => {
    const v = videoRef.current
    if (!v || !v.duration) return
    const b = v.buffered
    for (let i = 0; i < b.length; i++) {
      if (b.start(i) <= v.currentTime + 0.5 && b.end(i) >= v.currentTime) return setBuffered(b.end(i) / v.duration)
    }
    setBuffered(v.currentTime / v.duration)
  }

  // Si la fuente tarda mucho en responder, se ofrece una calidad más ligera
  const [slowUrl, setSlowUrl] = useState<string>()
  const isBusy = waiting && !error && !ended && (started || playing)
  useEffect(() => {
    if (!isBusy) return
    const url = source.url
    const t = setTimeout(() => setSlowUrl(url), 12000)
    return () => clearTimeout(t)
  }, [isBusy, source.url])
  const slow = isBusy && slowUrl === source.url
  const lighter = version.sources.findIndex((_, i) => i > Math.min(qIdx, version.sources.length - 1))

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(undefined), 5000)
    return () => clearTimeout(t)
  }, [toast])

  /* ---------- Pantalla de bloqueo / Centro de control de iOS ---------- */
  useEffect(() => {
    if (!('mediaSession' in navigator) || !movie) return
    const ms = navigator.mediaSession
    const art = movie.poster_path ? posterSrc(movie.poster_path)?.src : undefined
    ms.metadata = new MediaMetadata({
      title: movie.title,
      artist: 'CINEMAX',
      artwork: art ? [{ src: art, sizes: '500x750', type: 'image/jpeg' }] : [],
    })
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(a, h)
      } catch {
        /* acción no soportada */
      }
    }
    set('play', () => play())
    set('pause', () => videoRef.current?.pause())
    set('seekbackward', () => seekBy(-10))
    set('seekforward', () => seekBy(10))
    set('seekto', (d) => {
      if (videoRef.current && d.seekTime != null) videoRef.current.currentTime = d.seekTime
    })
    return () => {
      for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto'] as MediaSessionAction[]) set(a, null)
    }
  }, [movie, play, seekBy])

  /* ---------- Teclado (ordenador / iPad con teclado) ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.key !== ' ') return
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault()
        toggle()
      } else if (e.key === 'ArrowRight') seekBy(10)
      else if (e.key === 'ArrowLeft') seekBy(-10)
      else if (e.key === 'f') fullscreen()
      else if (e.key === 'm') toggleMute()
      else if (e.key === 'Escape') setSheet(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const back = () => {
    persist()
    if (window.history.length > 1) nav(-1)
    else nav(`/pelicula/${stream.id}`, { replace: true })
  }

  const shown = scrub ?? time
  const pct = duration ? (shown / duration) * 100 : 0
  const bd = backdropSrc(movie?.backdrop_path ?? null)
  const activeSubLabel = stream.subtitles.find((s) => s.lang === subs)?.label

  return (
    <div ref={boxRef} className="fixed inset-0 z-50 overflow-hidden bg-black select-none" onPointerMove={(e) => e.pointerType === 'mouse' && poke()}>
      <video
        ref={videoRef}
        src={useHlsJs ? undefined : source.url}
        poster={bd?.src}
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full object-contain"
        onLoadedMetadata={onLoadedMetadata}
        onPlay={() => {
          setPlaying(true)
          setStarted(true)
          setEnded(false)
          poke()
        }}
        onPause={() => {
          setPlaying(false)
          persist()
        }}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onPlaying={() => setWaiting(false)}
        onTimeUpdate={(e) => {
          setTime(e.currentTarget.currentTime)
          if (e.currentTarget.currentTime > 0) lastTime.current = e.currentTarget.currentTime
          updateBuffered()
        }}
        onProgress={updateBuffered}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onVolumeChange={(e) => {
          setMuted(e.currentTarget.muted)
          setVolume(e.currentTarget.volume)
        }}
        onEnded={() => {
          setEnded(true)
          persist()
        }}
        onError={onError}
      >
        {stream.subtitles.map((s) => (
          <track key={s.lang} kind="subtitles" srcLang={s.lang} label={s.label} src={subtitleUrl(s.file)} default={s.lang === subs} />
        ))}
      </video>

      {/* Capa táctil: un toque muestra u oculta los controles */}
      <div
        className="absolute inset-0"
        onClick={() => {
          if (sheet) return setSheet(null)
          if (!started) return play()
          if (showControls && playing) {
            window.clearTimeout(hideTimer.current)
            setVisible(false)
          } else poke()
        }}
        onDoubleClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          seekBy(e.clientX - r.left < r.width / 2 ? -10 : 10)
        }}
      />

      {/* Cargando */}
      {waiting && !error && !ended && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="cx-spinner" />
        </div>
      )}
      {slow && (
        <div className="animate-fade-in absolute inset-x-0 top-[62%] z-10 flex flex-col items-center gap-2 px-8 text-center">
          <p className="text-xs text-neutral-300">La fuente está tardando en responder.</p>
          {lighter >= 0 && (
            <button
              onClick={() => chooseQuality(lighter)}
              className="pressable rounded-full bg-white/15 px-4 py-2 text-xs font-semibold backdrop-blur"
            >
              Probar calidad {qualityText(version.sources[lighter])}
            </button>
          )}
          {lighter < 0 && (
            <button
              onClick={retry}
              className="pressable rounded-full bg-white/15 px-4 py-2 text-xs font-semibold backdrop-blur"
            >
              Reintentar la conexión
            </button>
          )}
        </div>
      )}

      {/* Controles */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}
      >
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/90 to-transparent" />

        {/* Arriba: volver y título */}
        <div
          className={`absolute inset-x-0 top-0 flex items-center gap-2 pt-[calc(var(--safe-top)+8px)] pr-[calc(var(--safe-right)+12px)] pl-[calc(var(--safe-left)+8px)] ${showControls ? 'pointer-events-auto' : ''}`}
        >
          <button onClick={back} aria-label="Volver" className="pressable flex h-11 w-11 items-center justify-center rounded-full">
            <BackIcon width={26} height={26} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold">{movie?.title ?? ''}</p>
            <p className="truncate text-[11px] text-neutral-300">
              {version.audio}
              {version.burnedSubs ? ' · Subt. castellano' : activeSubLabel ? ` · Subt. ${activeSubLabel.toLowerCase()}` : ''} ·{' '}
              {qualityName(source)}
            </p>
          </div>
          <button
            onClick={() => setSheet('ajustes')}
            aria-label="Calidad, versión y audio"
            className="pressable flex h-11 w-11 items-center justify-center rounded-full"
          >
            <SettingsIcon width={24} height={24} />
          </button>
        </div>

        {/* Centro: retroceder, reproducir/pausa, avanzar */}
        {!error && !ended && (
          <div className="absolute inset-0 flex items-center justify-center gap-12">
            {started && (
              <button
                onClick={() => seekBy(-10)}
                aria-label="Retroceder 10 segundos"
                className={`pressable flex h-14 w-14 ${showControls ? "pointer-events-auto" : ""} items-center justify-center rounded-full`}
              >
                <SkipIcon back width={36} height={36} />
              </button>
            )}
            <button
              onClick={toggle}
              aria-label={playing ? 'Pausa' : 'Reproducir'}
              className={`pressable ${showControls ? "pointer-events-auto" : ""} flex h-[72px] w-[72px] items-center justify-center rounded-full ${started ? 'bg-black/40' : 'bg-brand shadow-2xl'} ${waiting && started ? 'opacity-0' : ''}`}
            >
              {playing ? <PauseIcon width={36} height={36} /> : <PlayIcon width={36} height={36} className="ml-1" />}
            </button>
            {started && (
              <button
                onClick={() => seekBy(10)}
                aria-label="Avanzar 10 segundos"
                className={`pressable flex h-14 w-14 ${showControls ? "pointer-events-auto" : ""} items-center justify-center rounded-full`}
              >
                <SkipIcon width={36} height={36} />
              </button>
            )}
          </div>
        )}

        {/* Abajo: barra de progreso y botones */}
        <div
          className={`absolute inset-x-0 bottom-0 pr-[calc(var(--safe-right)+16px)] pb-[calc(var(--safe-bottom)+10px)] pl-[calc(var(--safe-left)+16px)] ${showControls ? 'pointer-events-auto' : ''}`}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Posición"
              className="cx-range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={shown}
              style={{ '--p': `${pct}%`, '--b': `${Math.max(pct, buffered * 100)}%` } as CSSProperties}
              onPointerDown={() => window.clearTimeout(hideTimer.current)}
              onChange={(e) => setScrub(Number(e.target.value))}
              onPointerUp={(e) => {
                const v = videoRef.current
                if (v) v.currentTime = Number((e.target as HTMLInputElement).value)
                setScrub(null)
                poke()
              }}
              onKeyUp={(e) => {
                const v = videoRef.current
                if (v) v.currentTime = Number((e.target as HTMLInputElement).value)
                setScrub(null)
              }}
              onTouchEnd={(e) => {
                const v = videoRef.current
                if (v) v.currentTime = Number((e.target as HTMLInputElement).value)
                setScrub(null)
                poke()
              }}
            />
            <span className="w-[86px] shrink-0 text-right text-xs text-neutral-200 tabular-nums">
              {formatTime(shown)} / {formatTime(duration)}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1">
            <CtrlButton label={playing ? 'Pausa' : 'Reproducir'} onClick={toggle}>
              {playing ? <PauseIcon width={24} height={24} /> : <PlayIcon width={24} height={24} />}
            </CtrlButton>
            <CtrlButton label={muted ? 'Activar sonido' : 'Silenciar'} onClick={toggleMute}>
              <VolumeIcon muted={muted || volume === 0} width={24} height={24} />
            </CtrlButton>
            {VOLUME_ADJUSTABLE && (
              <div className="w-24">
              <input
                type="range"
                aria-label="Volumen"
                className="cx-range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                style={{ '--p': `${(muted ? 0 : volume) * 100}%`, '--b': '0%' } as CSSProperties}
                onChange={(e) => changeVolume(Number(e.target.value))}
              />
              </div>
            )}
            <div className="flex-1" />
            {stream.subtitles.length > 0 && (
              <CtrlButton label="Subtítulos" onClick={() => setSheet('subs')}>
                <SubtitlesIcon filled={subs !== 'off'} width={24} height={24} />
              </CtrlButton>
            )}
            <CtrlButton label="Pantalla completa" onClick={fullscreen}>
              <FullscreenIcon width={24} height={24} />
            </CtrlButton>
          </div>
        </div>
      </div>

      {/* Aviso breve */}
      {toast && (
        <div className="animate-fade-in absolute top-[calc(var(--safe-top)+64px)] left-1/2 z-10 max-w-[90vw] -translate-x-1/2 rounded-full bg-black/80 px-4 py-2 text-center text-xs text-white shadow-lg backdrop-blur">
          {toast}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 px-8 text-center">
          <p className="text-[15px] font-semibold">{error}</p>
          <div className="mt-5 flex gap-3">
            <button onClick={retry} className="pressable rounded-md bg-white px-5 py-2.5 font-semibold text-black">
              Reintentar
            </button>
            <button onClick={back} className="pressable rounded-md bg-surface-2 px-5 py-2.5 font-semibold">
              Volver
            </button>
          </div>
        </div>
      )}

      {/* Fin de la película */}
      {ended && (
        <EndScreen
          currentId={stream.id}
          onReplay={() => {
            const v = videoRef.current
            if (v) v.currentTime = 0
            play()
          }}
          onBack={back}
        />
      )}

      {/* Paneles de ajustes */}
      {sheet && (
        <Sheet onClose={() => setSheet(null)} title={sheet === 'subs' ? 'Subtítulos' : 'Ajustes de reproducción'}>
          {sheet === 'subs' ? (
            <SubsOptions stream={stream} subs={subs} burned={version.burnedSubs} onChoose={chooseSubs} />
          ) : (
            <>
              <SheetSection title="Versión y audio">
                {stream.versions.map((v) => (
                  <Option key={v.id} active={v.id === versionId} onClick={() => chooseVersion(v.id)} sub={`Audio: ${v.audio}${v.burnedSubs ? ' · ' + v.burnedSubs : ''}`}>
                    {v.label}
                  </Option>
                ))}
                {!stream.versions.some((v) => /castellano|español/i.test(v.audio)) && (
                  <p className="px-1 pt-1 text-[11px] text-muted">No existe doblaje al castellano autorizado de esta película.</p>
                )}
              </SheetSection>
              <SheetSection title="Calidad">
                {version.sources.map((s, i) => (
                  <Option key={s.url} active={i === Math.min(qIdx, version.sources.length - 1)} onClick={() => chooseQuality(i)} sub={`${s.hls ? `adaptativa, hasta ${s.width}×${s.height}` : `${s.width}×${s.height}`}${i === 0 && version.sources.length > 1 ? ' · máxima' : ''}${i === version.sources.length - 1 && i > 0 ? ' · ahorra datos' : ''}`}>
                    {qualityName(s)}
                  </Option>
                ))}
                {version.sources.length === 1 && (
                  <p className="px-1 pt-1 text-[11px] text-muted">La fuente solo ofrece esta calidad (resolución real del archivo).</p>
                )}
              </SheetSection>
              {stream.subtitles.length > 0 && (
                <SheetSection title="Subtítulos">
                  <SubsOptions stream={stream} subs={subs} burned={version.burnedSubs} onChoose={chooseSubs} />
                </SheetSection>
              )}
              <div className="mt-2 rounded-lg bg-white/5 p-3 text-[11px] leading-relaxed text-neutral-400">
                <p>
                  <span className="text-neutral-200">{stream.license}</span>
                  {' · '}
                  {stream.credit}
                </p>
                <p className="mt-1">{stream.legal}</p>
                <a href={stream.origin} target="_blank" rel="noreferrer" className="mt-1 inline-block text-red-300 underline">
                  Fuente: Internet Archive / Fundación Blender
                </a>
              </div>
            </>
          )}
        </Sheet>
      )}
    </div>
  )
}

function CtrlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="pressable flex h-11 w-11 items-center justify-center rounded-full">
      {children}
    </button>
  )
}

function SubsOptions({
  stream,
  subs,
  burned,
  onChoose,
}: {
  stream: Stream
  subs: SubLang
  burned?: string
  onChoose: (s: SubLang) => void
}) {
  return (
    <>
      {burned && <p className="px-1 pb-1 text-[11px] text-muted">Esta versión ya lleva {burned.toLowerCase()}.</p>}
      <Option active={subs === 'off'} onClick={() => onChoose('off')}>
        Desactivados
      </Option>
      {stream.subtitles.map((s) => (
        <Option key={s.lang} active={subs === s.lang} onClick={() => onChoose(s.lang)}>
          {s.label}
        </Option>
      ))}
    </>
  )
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="animate-slide-up max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-surface px-4 pt-3 pb-[calc(var(--safe-bottom)+16px)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[17px] font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="pressable flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <CloseIcon width={20} height={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-3">
      <p className="mb-1 px-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</p>
      {children}
    </section>
  )
}

function Option({ active, onClick, sub, children }: { active: boolean; onClick: () => void; sub?: string; children: ReactNode }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${active ? 'bg-white/10' : ''}`}>
      <span className="w-5 shrink-0 text-brand">{active && <CheckIcon width={20} height={20} />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{children}</span>
        {sub && <span className="block text-xs text-muted">{sub}</span>}
      </span>
    </button>
  )
}

function EndScreen({ currentId, onReplay, onBack }: { currentId: number; onReplay: () => void; onBack: () => void }) {
  const next = STREAMS.filter((s) => s.id !== currentId).slice(0, 8).map((s) => s.id)
  return (
    <div className="animate-fade-in absolute inset-0 z-10 flex flex-col justify-center bg-black/85 pt-[var(--safe-top)]">
      <p className="px-6 text-center text-lg font-bold">Has terminado la película</p>
      <div className="mt-4 flex justify-center gap-3">
        <button onClick={onReplay} className="pressable rounded-md bg-white px-5 py-2.5 font-semibold text-black">
          Ver de nuevo
        </button>
        <button onClick={onBack} className="pressable rounded-md bg-surface-2 px-5 py-2.5 font-semibold">
          Volver
        </button>
      </div>
      <p className="mt-8 px-6 text-sm font-bold">Sigue viendo en CINEMAX</p>
      <MiniPosters ids={next} />
    </div>
  )
}
