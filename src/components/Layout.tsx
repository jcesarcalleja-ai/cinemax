import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useOnline } from '../hooks/useAsync'
import { deshacerAviso, useAviso } from '../store/aviso'
import { useRecordarPagina } from '../hooks/usePosicion'
import { HeartIcon, HistoryIcon, HomeIcon, SearchIcon, SparkIcon, UserIcon, WifiOffIcon } from './Icons'

const TABS = [
  { to: '/', label: 'Inicio', Icon: HomeIcon },
  { to: '/para-ti', label: 'Para ti', Icon: SparkIcon },
  { to: '/vistas', label: 'Ya vistas', Icon: HistoryIcon },
  { to: '/favoritos', label: 'Mi lista', Icon: HeartIcon },
  { to: '/buscar', label: 'Buscar', Icon: SearchIcon },
]

export function Layout() {
  const online = useOnline()
  const { pathname } = useLocation()

  // Pantalla nueva: arriba del todo. Al volver atrás: donde estabas, también dentro de cada fila.
  useRecordarPagina()

  return (
    <div className="mx-auto min-h-dvh max-w-[640px]">
      {!online && (
        <div className="pt-safe fixed inset-x-0 top-0 z-50 bg-amber-600/95 text-black backdrop-blur">
          <p className="flex items-center justify-center gap-2 py-1.5 text-xs font-semibold">
            <WifiOffIcon width={14} height={14} /> Sin conexión · mostrando contenido guardado
          </p>
        </div>
      )}
      <main key={pathname} className="animate-fade-in pb-nav">
        <Outlet />
      </main>
      <Aviso />
      <BottomNav />
    </div>
  )
}

function Aviso() {
  const a = useAviso()
  // En Inicio va arriba: abajo taparía «Dame otra»
  const arriba = useLocation().pathname === '/'
  return (
    <div role="status" className={`pointer-events-none fixed inset-x-0 z-50 px-3 ${arriba ? 'top-[calc(var(--safe-top)+6px)]' : 'bottom-[calc(var(--nav-h)+var(--safe-bottom)+8px)]'}`}>
      {a && (
        <div className="animate-fade-in pointer-events-auto mx-auto flex max-w-[600px] items-center gap-2 rounded-xl bg-white pl-4 text-[15px] text-black shadow-2xl">
          <span className="min-w-0 flex-1 truncate">{a.texto}</span>
          <button onClick={deshacerAviso} className="h-11 shrink-0 px-4 font-bold text-brand-dark">
            Deshacer
          </button>
        </div>
      )}
    </div>
  )
}

function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-bg"
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <ul className="mx-auto grid h-[var(--nav-h)] max-w-[640px] grid-cols-5">
        {TABS.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink to={to} end={to === '/'} className="flex h-full flex-col items-center justify-center gap-0.5">
              {({ isActive }) => (
                <>
                  <Icon
                    filled={isActive}
                    width={24}
                    height={24}
                    className={`transition-all duration-200 ${isActive ? 'scale-110 text-white' : 'text-neutral-400'}`}
                  />
                  <span className={`text-xs font-medium ${isActive ? 'text-white' : 'text-neutral-400'}`}>{label}</span>
                  <span
                    className={`h-[3px] w-5 rounded-full bg-brand transition-opacity ${isActive ? 'opacity-100' : 'opacity-0'}`}
                  />
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Cabecera superior: transparente arriba y oscura al desplazarse. */
export function TopBar({ title, children }: { title?: string; children?: ReactNode }) {
  const [solid, setSolid] = useState(false)
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header
      className={`pt-safe fixed inset-x-0 top-0 z-30 transition-colors duration-300 ${solid ? 'border-b border-white/10 bg-bg' : 'bg-gradient-to-b from-black/80 to-transparent'}`}
    >
      <div className="mx-auto flex h-14 max-w-[640px] items-center justify-between px-4">
        {title ? <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1> : <Logo />}
        {children}
        {!title && (
          <Link to="/perfil" aria-label="Perfil" className="pressable -mr-2 flex h-11 w-11 items-center justify-center">
            <UserIcon width={26} height={26} />
          </Link>
        )}
      </div>
    </header>
  )
}

export function Logo() {
  return (
    <span className="text-[26px] font-black tracking-tighter text-brand" style={{ fontStretch: 'condensed' }}>
      CINEMAX
    </span>
  )
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-4 my-8 rounded-xl border border-line bg-surface p-5 text-center">
      <p className="text-sm text-muted">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="pressable mt-4 rounded-md bg-brand px-5 py-2 text-sm font-semibold">
          Reintentar
        </button>
      )}
    </div>
  )
}
