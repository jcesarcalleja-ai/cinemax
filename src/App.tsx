import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { Layout } from './components/Layout'
import Home from './pages/Home'

// Las pantallas secundarias se cargan al abrirlas: la portada arranca más rápido.
const Search = lazy(() => import('./pages/Search'))
const Marvel = lazy(() => import('./pages/Marvel'))
const Favorites = lazy(() => import('./pages/Favorites'))
const Profile = lazy(() => import('./pages/Profile'))
const MovieDetail = lazy(() => import('./pages/MovieDetail'))
const ParaTi = lazy(() => import('./pages/ParaTi'))
const Vistas = lazy(() => import('./pages/Vistas'))
const Watch = lazy(() => import('./pages/Watch'))

const page = (el: ReactNode) => <Suspense fallback={<div className="min-h-dvh" />}>{el}</Suspense>

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/buscar', element: page(<Search />) },
      { path: '/marvel', element: page(<Marvel />) },
      { path: '/favoritos', element: page(<Favorites />) },
      { path: '/para-ti', element: page(<ParaTi />) },
      { path: '/vistas', element: page(<Vistas />) },
      { path: '/perfil', element: page(<Profile />) },
      { path: '/pelicula/:id', element: page(<MovieDetail />) },
      { path: '*', element: <Home /> },
    ],
  },
  // Reproductor: pantalla completa, sin barra de navegación inferior
  { path: '/ver/:id', element: <Suspense fallback={<div className="fixed inset-0 bg-black" />}><Watch /></Suspense> },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })

export default function App() {
  return <RouterProvider router={router} />
}
