import type { Plataforma, Recomendada } from '../store/gustos'
import plataformas from '../data/plataformas.json'
import { GENRES } from './genres'
import { year } from './tmdb'

export const PLATAFORMAS: [Plataforma, string][] = [
  ...plataformas.map((p) => [p.id, p.nombre] as [Plataforma, string]),
  ['gratis', 'Gratis'],
]
export const NOTAS: [string, string][] = [['8', '8 o más'], ['7.5', '7,5 o más'], ['7', '7 o más'], ['6.5', '6,5 o más'], ['6', '6 o más']]
export const DURACIONES: [string, string][] = [['corta', 'Menos de 1 h 40'], ['media', 'De 1 h 40 a 2 h 10'], ['larga', 'Más de 2 h 10']]
export const HACE: [string, string][] = [['0-1', 'Este último año'], ['1-3', 'Hace 1 a 3 años'], ['3-5', 'Hace 3 a 5 años'], ['5-8', 'Hace 5 a 8 años'], ['8-99', 'Hace más de 8 años']]

export type Filtros = Partial<Record<'genero' | 'nota' | 'anio' | 'en' | 'dura' | 'hace' | 'orden', string>>

/** Las que ya paga están marcadas con «mia» en data/plataformas.json */
const MIAS = new Set<string>(plataformas.filter((p) => p.mia).map((p) => p.id))
export const esMia = (m: Recomendada) => !!m.en?.some((x) => MIAS.has(x))
/** Nombres de las plataformas donde está incluida, separadas en las suyas y las demás */
export const dondeIncluida = (m: Recomendada) => {
  const en = plataformas.filter((p) => m.en?.includes(p.id as Plataforma))
  return { mias: en.filter((p) => p.mia).map((p) => p.nombre), otras: en.filter((p) => !p.mia).map((p) => p.nombre) }
}

/** Años (con decimales) desde una fecha */
export const haceAnios = (fecha: string) => (Date.now() - Date.parse(fecha)) / 31557600000

/** «hace 3 meses», «hace 1 año», «hace 7 años» */
export function haceTexto(fecha: string) {
  const a = Math.floor(haceAnios(fecha))
  if (a >= 1) return a === 1 ? 'hace 1 año' : `hace ${a} años`
  const m = Math.floor(haceAnios(fecha) * 12)
  return m < 1 ? 'hace poco' : m === 1 ? 'hace 1 mes' : `hace ${m} meses`
}

/** ¿Pasa la película los filtros elegidos? */
export function pasa(m: Recomendada, f: Filtros) {
  const a = Number(year(m.release_date))
  if (f.genero && !m.genre_ids?.includes(Number(f.genero))) return false
  if (f.nota && m.vote_average < Number(f.nota)) return false
  if (f.anio && !(a >= Number(f.anio) && a < Number(f.anio) + 10)) return false
  if (f.en === 'mias') {
    if (!esMia(m)) return false
  } else if (f.en && !m.en?.includes(f.en as Plataforma)) return false
  if (f.dura && !(m.min && (f.dura === 'corta' ? m.min < 100 : f.dura === 'media' ? m.min >= 100 && m.min <= 130 : m.min > 130))) return false
  if (f.hace) {
    if (!m.ult) return false
    const [desde, hasta] = f.hace.split('-').map(Number)
    const h = haceAnios(m.ult)
    if (h < desde || h >= hasta) return false
  }
  return true
}

/** Solo las opciones que aparecen en la lista, para no ofrecer filtros vacíos */
export const generosDe = (lista: Recomendada[]): [string, string][] =>
  GENRES.filter((g) => lista.some((m) => m.genre_ids?.includes(g.id))).map((g) => [String(g.id), g.name])
export const plataformasDe = (lista: Recomendada[]): [string, string][] => [
  ...(lista.some(esMia) ? ([['mias', 'Mis plataformas']] as [string, string][]) : []),
  ...PLATAFORMAS.filter(([k]) => lista.some((m) => m.en?.includes(k))),
]
