// Calcula las recomendaciones de «Para ti» y las publica. Se ejecuta solo cada día (.github/workflows/recomendar.yml).
// En el PC: node scripts/recomendar.mjs --ver   (muestra las filas; con --sin-publicar no las sube)
// OJO: los registros de GitHub Actions son públicos. Sin --ver solo se escriben cantidades, nunca títulos.
import { writeFileSync } from 'node:fs'
import { API, admin, pide } from './admin.mjs'

const VER = process.argv.includes('--ver')
const HOY = new Date().toISOString().slice(0, 10)
const hace = (dias) => new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10)

let fallos = 0
async function tmdb(ruta, params = {}) {
  try {
    const r = await pide(`${API}/3/${ruta}?${new URLSearchParams({ language: 'es-ES', ...params })}`)
    return r.ok ? await r.json() : null
  } catch {
    fallos++
    return null
  }
}
async function pool(items, fn, n = 16) {
  const out = Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k) } }))
  return out
}
const full = (id) => tmdb(`movie/${id}`, { append_to_response: 'recommendations,keywords,watch/providers,release_dates' })

/* ---------- Lo que has visto ---------- */
const { entrada, marcas } = await admin('leer')
const desde = entrada.preferencias.desde ?? 0
const anio = (d) => Number(d.release_date?.slice(0, 4)) || 0
const mapa = new Map(entrada.pelis.map((p) => [p.id, { ...p }]))
const sinFecha = hace(3 * 365) // las marcadas a mano no dicen cuándo se vieron: peso medio
const anade = (id) => mapa.has(id) || mapa.set(id, { id, fechas: [sinFecha] })
entrada.extras.forEach(anade)
for (const [id, m] of Object.entries(marcas)) m.v ? anade(Number(id)) : mapa.delete(Number(id)) // lo marcado en la app manda
const pelis = [...mapa.values()].map((p) => ({ ...p, fecha: p.fechas.at(-1) }))
const visto = new Set(pelis.map((p) => p.id))
const recencia = (f) => 0.3 + 0.7 * 0.5 ** ((Date.parse(HOY) - Date.parse(f)) / 31557600000 / 2.5) // lo reciente cuenta más
const datos = new Map((await pool(pelis, (p) => full(p.id))).filter(Boolean).map((d) => [d.id, d]))

/* ---------- Gustos: géneros y temas ---------- */
// Superhéroes es un solo tema (si no, sus etiquetas suman varias veces) y las escenas tras los créditos no son un gusto
const HEROES = /^(superhero.*|marvel cinematic universe.*|marvel comics?|dc (comics?|extended universe|universe).*|super ?power.*|supervillain|superhuman)$/i
const RUIDO = /^(aftercreditsstinger|duringcreditsstinger|sequel)$/i
const palabras = (d) => d.keywords?.keywords ?? []
const esHeroes = (d) => palabras(d).some((k) => /^(superhero.*|marvel cinematic universe.*|dc (comics?|extended universe|universe).*)$/i.test(k.name))
// Las series solo traen los números de sus temas: se traducen con los nombres vistos en las películas
const idHeroes = new Set(), idRuido = new Set()
const aprende = (d) => palabras(d).forEach((k) => (HEROES.test(k.name) ? idHeroes.add(k.id) : RUIDO.test(k.name) && idRuido.add(k.id)))
const limpia = (ids) => [...new Set(ids.filter((k) => !idRuido.has(k)).map((k) => (idHeroes.has(k) ? 'heroes' : k)))]
const kw = (d) => limpia(palabras(d).map((k) => k.id))
datos.forEach(aprende)
// Los avances, combates y programas cuentan como vistos, pero no dicen qué películas gustan
const esPeli = (d) => d.runtime >= 60 && d.genres.length > 0
const temas = new Map(), generos = new Map()
const suma = (m, k, n) => m.set(k, (m.get(k) ?? 0) + n)
const TVG = { 10759: [28, 12], 10765: [878, 14], 10768: [10752], 80: [80], 35: [35], 18: [18], 9648: [9648], 16: [16] }
for (const p of pelis) {
  const d = datos.get(p.id)
  if (!d) continue
  p.vale = esPeli(d)
  p.peso = recencia(p.fecha) * (1 + 0.5 * Math.min(p.fechas.length - 1, 2)) // repetirla es señal de que gustó
  if (!p.vale) continue
  kw(d).forEach((k) => suma(temas, k, p.peso))
  d.genres.forEach((g) => suma(generos, g.id, p.peso))
}
for (const s of entrada.series) {
  const w = (recencia(s.fecha) * Math.log2(1 + s.veces)) / 2
  limpia(s.temas).forEach((k) => suma(temas, k, w))
  s.generos.forEach((g) => (TVG[g] ?? []).forEach((x) => suma(generos, x, w)))
}

/* ---------- Candidatas ---------- */
const cand = new Map()
const vale = (r, votos) => !visto.has(r.id) && r.poster_path && r.release_date && r.release_date <= HOY && r.vote_count >= votos && anio(r) >= desde
const nueva = (id) => cand.get(id) ?? cand.set(id, { id, puntos: 0, por: [] }).get(id)
// 1) Lo que se recomienda a partir de cada película vista
for (const p of pelis.filter((x) => x.vale))
  (datos.get(p.id)?.recommendations?.results ?? []).forEach((r, i) => {
    if (!vale(r, 150)) return
    const c = nueva(r.id), pt = p.peso / (1 + i * 0.12)
    c.puntos += pt
    c.por.push([pt, p.id, i])
  })
// 2) Estrenos recientes, lo popular de cada plataforma en España y lo mejor de tus géneros
const PLATAFORMAS = { netflix: [8, 1796], prime: [9, 119, 2100], disney: [337], hbo: [384, 1899] }
const busca = (n, votos, params) => Array.from({ length: n }, (_, i) => ({ votos, params: { sort_by: 'popularity.desc', include_adult: 'false', 'vote_count.gte': votos, 'primary_release_date.gte': `${desde || 1950}-01-01`, 'primary_release_date.lte': HOY, ...params, page: i + 1 } }))
const top = [...generos].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([id]) => id)
const listas = [
  ...busca(12, 40, { 'primary_release_date.gte': hace(270) }),
  ...Object.values(PLATAFORMAS).flatMap((p) => busca(12, 150, { watch_region: 'ES', with_watch_monetization_types: 'flatrate', with_watch_providers: p.join('|') })),
  ...busca(6, 100, { watch_region: 'ES', with_watch_monetization_types: 'free|ads' }),
  ...top.flatMap((id) => [...busca(8, 400, { with_genres: id }), ...busca(5, 1500, { with_genres: id, sort_by: 'vote_average.desc' })]),
]
for (const [i, r] of (await pool(listas, (l) => tmdb('discover/movie', l.params))).entries()) for (const m of r?.results ?? []) if (vale(m, listas[i].votos)) nueva(m.id)
// 3) Lo que falta de las sagas empezadas
const cols = new Map()
for (const p of pelis) {
  const c = datos.get(p.id)?.belongs_to_collection
  if (!c) continue
  const e = cols.get(c.id) ?? { id: c.id, peso: 0, n: 0 }
  e.peso += p.peso
  e.n++
  cols.set(c.id, e)
}
const sagas = (await pool([...cols.values()], async (c) => ({ ...c, d: await tmdb(`collection/${c.id}`) })))
  .filter((c) => c.d)
  .map((c) => {
    const ok = c.d.parts.filter((x) => anio(x) >= desde && x.release_date && x.release_date <= HOY && x.poster_path && x.vote_count >= 300)
    return { ...c, faltan: ok.filter((x) => !visto.has(x.id)).sort((a, b) => a.release_date.localeCompare(b.release_date)), total: ok.length }
  })
  .filter((c) => c.faltan.length && c.total > 1)
  .sort((a, b) => b.peso * (b.n / b.total) - a.peso * (a.n / a.total))
sagas.forEach((s) => s.faltan.forEach((f) => nueva(f.id)))

const pre = [...cand.values()].sort((a, b) => b.puntos - a.puntos).slice(0, 4500)
for (const [i, d] of (await pool(pre, (c) => full(c.id))).entries()) pre[i].d = d

/* ---------- Puntuación ---------- */
const max = (m) => Math.max(...m.values())
const mt = max(temas), mg = max(generos)
const es = (c) => c.d['watch/providers']?.results?.ES
const en = (c, p) => (es(c)?.flatrate ?? []).some((x) => PLATAFORMAS[p].includes(x.provider_id))
const gratis = (c) => !!(es(c)?.free?.length || es(c)?.ads?.length)
const mias = (c) => en(c, 'netflix') || en(c, 'prime')
/** ¿Se puede ver ya en casa? Fuera lo que sigue en cines o aún no se ha estrenado en España */
function enCasa(c) {
  if (['flatrate', 'free', 'ads', 'rent', 'buy'].some((k) => es(c)?.[k]?.length)) return true
  const fechas = (c.d.release_dates?.results ?? []).find((x) => x.iso_3166_1 === 'ES')?.release_dates ?? []
  if (fechas.some((f) => [4, 5, 6].includes(f.type) && f.release_date.slice(0, 10) <= HOY)) return true
  const cine = fechas.filter((f) => [2, 3].includes(f.type)).map((f) => f.release_date.slice(0, 10)).sort()[0] ?? c.d.release_date
  return cine <= hace(60)
}
const lista = pre.filter((c) => c.d && c.d.runtime >= 60 && !c.d.adult && c.d.poster_path && enCasa(c))
lista.forEach((c) => aprende(c.d))
const sagaDe = (d) => (palabras(d).some((k) => /^marvel cinematic universe/i.test(k.name)) ? 'ucm' : d.belongs_to_collection?.id)
const genTop = [...generos].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id)
const nombreGen = new Map([...datos.values()].flatMap((d) => d.genres.map((x) => [x.id, x.name.toLowerCase()])))
/** «A y B», o «A e Infiltrados» */
const une = ([a, b]) => (b ? `${a} ${/^h?[ií](?![aeou])/i.test(b) ? 'e' : 'y'} ${b}` : a)
/** Por qué se propone: una o dos películas vistas que de verdad se le parezcan; si no hay, los géneros que más ves */
function motivoDe(c) {
  const g1 = c.d.genres.map((x) => x.id)
  const buenos = c.por.map(([, id, i]) => {
    const d = datos.get(id), g2 = d.genres.map((x) => x.id)
    const parecido = g1.filter((x) => g2.includes(x)).length / new Set([...g1, ...g2]).size
    const saga = c.d.belongs_to_collection && c.d.belongs_to_collection.id === d.belongs_to_collection?.id
    return { d, parecido, v: (parecido / (1 + i * 0.12)) * (saga ? 2 : 1) }
  }).filter((x) => x.parecido >= 0.34).sort((a, b) => b.v - a.v).slice(0, 2)
  if (buenos.length) return `Porque viste ${une(buenos.map((x) => x.d.title))}`
  const gs = genTop.filter((x) => g1.includes(x)).slice(0, 2).map((x) => nombreGen.get(x))
  return gs.length ? `Encaja con lo que más ves: ${gs.join(' y ')}` : undefined
}
for (const c of lista) {
  const ks = kw(c.d).map((k) => (temas.get(k) ?? 0) / mt).sort((a, b) => b - a).slice(0, 6)
  const gs = c.d.genres.map((g) => (generos.get(g.id) ?? 0) / mg)
  c.nota = (c.d.vote_average * c.d.vote_count + 6.4 * 1500) / (c.d.vote_count + 1500)
  const gen = gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : 0
  const ajuste = (desde && anio(c.d) < desde + 10 ? 0.75 : 1) * (mias(c) ? 1.2 : 1) // mejor si ya la tienes en casa
  // La nota evita recomendar lo malo
  c.score = (Math.log2(1 + c.puntos * 2) + ks.reduce((a, b) => a + b, 0) / 2 + gen) * Math.max(0.05, (c.nota - 5) / 2) * ajuste
  c.parecida = c.por.length > 0
  c.motivo = motivoDe(c)
  // Las filas cambian un poco cada día: un empujón distinto para cada película y fecha
  let h = 2166136261
  for (const ch of `${c.id}${HOY}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  c.hoy = c.score * (0.8 + 0.4 * (((h ^ (h >>> 15)) >>> 0) / 4294967295))
}
lista.sort((a, b) => b.hoy - a.hoy)

/* ---------- Filas ---------- */
const usadas = new Map()
const coge = (arr, n, repite = 2, heroes = false) => {
  const out = [], enFila = new Set()
  let nHeroes = 0
  for (const c of arr) {
    const s = c.d.belongs_to_collection?.id
    if (out.length >= n) break
    if ((usadas.get(c.id) ?? 0) >= repite || (s && enFila.has(s))) continue
    if (!heroes && esHeroes(c.d)) {
      if (nHeroes >= Math.ceil((out.length + 1) / 10)) continue // como mucho, una de cada diez
      nHeroes++
    }
    if (s) enFila.add(s)
    out.push(c)
    suma(usadas, c.id, 1)
  }
  return out
}
const mini = (d, motivo) => ({ id: d.id, title: d.title, poster_path: d.poster_path, backdrop_path: d.backdrop_path, release_date: d.release_date, vote_average: Math.round(d.vote_average * 10) / 10, genre_ids: (d.genres ?? []).map((g) => g.id), ...(motivo && { motivo }) })
const porque = (c) => c.motivo
const filas = []
const fila = (id, titulo, sub, cs, conMotivo) => filas.push({ id, titulo, sub, pelis: cs.map((c) => mini(c.d, conMotivo && porque(c))) })
const g = (c, ...ids) => c.d.genres.some((x) => ids.includes(x.id))
const k = (c, re) => (c.d.keywords?.keywords ?? []).some((x) => re.test(x.name))
// Las sagas empezadas van en su propia fila; de una saga sin empezar, se propone la primera que haya en la lista
const primeras = new Map()
for (const c of lista) {
  const s = c.d.belongs_to_collection?.id
  if (s && !cols.has(s) && c.nota >= 6.3 && (!primeras.has(s) || c.d.release_date < primeras.get(s).d.release_date)) primeras.set(s, c)
}
const buenas = lista.filter((c) => {
  const s = c.d.belongs_to_collection?.id
  return c.nota >= 5.8 && (!s || (!cols.has(s) && (!primeras.has(s) || primeras.get(s) === c)))
})
const f = (fn) => buenas.filter(fn)
const dia = new Date(HOY + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })

fila('top', 'Elegidas para ti', 'Según lo que has visto. Cambian cada día.', coge(f((c) => c.parecida && c.nota >= 6.5), 40, 1), true)
fila('novedades', 'Novedades para ti', 'Estrenadas en los últimos meses', coge(lista.filter((c) => c.d.release_date >= hace(270) && c.nota >= 6.2), 40))
fila('netflix', 'Para ti, en Netflix', `Incluidas en Netflix España a ${dia}`, coge(f((c) => en(c, 'netflix')), 40), true)
fila('prime', 'Para ti, en Prime Video', `Incluidas en Prime Video España a ${dia}`, coge(f((c) => en(c, 'prime')), 40), true)
const enLista = new Map(lista.map((c) => [c.id, c]))
filas.push({ id: 'sagas', titulo: 'Sagas que tienes a medias', sub: 'Creemos que estas aún no las has visto', pelis: sagas.map((s) => s.faltan.map((x) => enLista.get(x.id)).find(Boolean)).filter(Boolean).slice(0, 40).map((c) => mini(c.d)) })
const repetidas = pelis.filter((p) => p.fechas.length > 1 && datos.has(p.id)).sort((a, b) => b.fechas.length - a.fechas.length || b.fecha.localeCompare(a.fecha))
const filaRepetidas = ({
  id: 'repetidas', titulo: `Las has visto más de una vez · ${repetidas.length}`, sub: 'Según las fechas de Netflix y Prime Video',
  pelis: repetidas.map((p) => ({ ...mini(datos.get(p.id)), motivo: `${p.fechas.length} veces · ${[...new Set(p.fechas.map((x) => x.slice(0, 4)))].join(', ')}` })),
})
fila('militar', 'Operaciones especiales y guerra', undefined, coge(f((c) => (g(c, 10752) || (k(c, /^(special forces|navy seal.*|sniper|mercenary|u\.s\. (army|marine|navy).*|black ops|hostage rescue|cia|commando|elite unit)$/i) && g(c, 28))) && !g(c, 878, 14, 16, 35)), 30))
fila('crimen', 'Crímenes, mentes y detectives', undefined, coge(f((c) => g(c, 80, 9648) && g(c, 53, 18) && !g(c, 35, 16, 878, 14)), 30))
fila('atracos', 'Atracos, robos y estafas', undefined, coge(f((c) => k(c, /heist|bank robbery|robbery|con artist|con man|thief/i) && !g(c, 16)), 30))
fila('heroes', 'Superhéroes', undefined, coge(f((c) => esHeroes(c.d) && !g(c, 16)), 30, 2, true))
fila('scifi', 'Fin del mundo y otros mundos', undefined, coge(f((c) => g(c, 878) && !g(c, 16, 10751) && !k(c, /superhero/i)), 30))
fila('comedia', 'Comedias para reírte', undefined, coge(f((c) => g(c, 35) && !g(c, 16, 10751, 18, 878, 14, 27, 99)), 30))
fila('hechos', 'Basadas en hechos reales', undefined, coge(f((c) => k(c, /based on (a )?true (story|events)|biography/i) && !g(c, 99)), 30))
fila('terror', 'Terror para pasar miedo', undefined, coge(f((c) => g(c, 27)), 30))
fila('romance', 'Románticas', undefined, coge(f((c) => g(c, 10749) && !g(c, 16, 27, 80)), 30))
fila('fantasia', 'Aventuras y fantasía', undefined, coge(f((c) => g(c, 12, 14) && !g(c, 16, 878, 27, 10749)), 30))
fila('animacion', 'Animación', undefined, coge(f((c) => g(c, 16)), 30))
fila('joyas', 'Joyas poco conocidas', 'Muy buena nota y poca gente las ha visto', coge(f((c) => c.d.vote_count < 1500 && c.d.vote_count >= 200 && c.d.vote_average >= 7.2 && !g(c, 16, 99, 10402)), 30))
fila('cortas', 'Para un rato: menos de 1 h 35', undefined, coge(f((c) => c.d.runtime < 95 && !g(c, 16)), 30))
fila('disney', 'Para ti, en Disney+', `Incluidas en Disney+ España a ${dia}`, coge(f((c) => en(c, 'disney')), 30))
fila('hbo', 'Para ti, en HBO Max', `Incluidas en HBO Max España a ${dia}`, coge(f((c) => en(c, 'hbo')), 30))
fila('gratis', 'Para ti, gratis', `Gratis y legal en España a ${dia}, a veces con anuncios`, coge(f(gratis), 30))
// «Porque viste…»: de lo último que has visto, sin repetir género principal
const vistosGen = new Map()
let n = 0
for (const p of [...pelis].sort((a, b) => b.fecha.localeCompare(a.fecha))) {
  const d = datos.get(p.id)
  if (n >= 8) break
  if (!d || d.vote_average < 6.5 || (vistosGen.get(d.genres[0]?.id) ?? 0) >= 2) continue
  const ids = new Set((d.recommendations?.results ?? []).map((r) => r.id))
  const cs = buenas.filter((c) => ids.has(c.id) && (usadas.get(c.id) ?? 0) < 3)
  if (cs.length < 7) continue
  suma(vistosGen, d.genres[0]?.id, 1)
  n++
  fila(`por-${d.id}`, `Porque viste «${d.title}»`, undefined, coge(cs, 20, 3))
}

/* ---------- Lista larga para los filtros, de más a menos afín ---------- */
// Variedad: en cada diez seguidas, como mucho una de superhéroes y dos de ciencia ficción; una por saga en las 200 primeras.
// No se quita ninguna, solo baja de puesto.
const orden = []
{
  const cola = [...lista].sort((a, b) => b.score - a.score).filter((c) => c.nota >= 5.5)
  const primeraDe = new Map()
  for (const c of cola) {
    const id = c.d.belongs_to_collection?.id
    if (id && (!primeraDe.has(id) || c.d.release_date < primeraDe.get(id).d.release_date)) primeraDe.set(id, c)
  }
  while (cola.length && orden.length < 2500) {
    const v = orden.slice(-9)
    const llenoH = v.some((c) => esHeroes(c.d)), llenoS = v.filter((c) => g(c, 878)).length >= 2
    let x = cola.findIndex((c) => {
      const id = c.d.belongs_to_collection?.id
      return !(llenoH && esHeroes(c.d)) && !(llenoS && g(c, 878)) && !(orden.length < 200 && id && primeraDe.get(id) !== c)
    })
    if (x < 0) x = 0
    orden.push(...cola.splice(x, 1))
  }
}
const todas = orden.map((c) => {
  const { backdrop_path: _, ...m } = mini(c.d, porque(c))
  return { ...m, min: c.d.runtime, en: [...Object.keys(PLATAFORMAS).filter((p) => en(c, p)), ...(gratis(c) ? ['gratis'] : [])] }
})
/* ---------- Lo que ya has visto, para volver a verlo ---------- */
const historial = pelis.filter((p) => datos.get(p.id)?.poster_path).map((p) => {
  const d = datos.get(p.id)
  const { backdrop_path: _, ...m } = mini(d)
  const donde = [...Object.keys(PLATAFORMAS).filter((x) => en({ d }, x)), ...(gratis({ d }) ? ['gratis'] : [])]
  // n: nota corregida, para que un 10 con cuatro votos no gane a nadie
  const n = Math.round(((d.vote_average * d.vote_count + 6.2 * 400) / (d.vote_count + 400)) * 100) / 100
  return { ...m, n, min: d.runtime, en: donde, ...(sagaDe(d) && { s: sagaDe(d) }), ...(p.fecha !== sinFecha && { ult: p.fecha, veces: p.fechas.length }) }
})
const filasVistas = []
const anios = (m) => (Date.parse(HOY) - Date.parse(m.ult)) / 31557600000
const dado = (id) => {
  let h = 2166136261
  for (const ch of `${id}${HOY}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967295
}
const viejas = historial.filter((m) => m.ult && anios(m) >= 3 && anio(m) >= desde)
  // Buenas, vistas hace tiempo y, si ya las repetiste, mejor; con un punto de azar para que cambien cada día
  .map((m) => [m.n + Math.min(anios(m), 8) * 0.25 + (m.veces - 1) * 0.6 + dado(m.id) * 1.5, m])
  .sort((a, b) => b[0] - a[0]).map(([, m]) => m)
const puestas = new Set()
const vista = (id, titulo, sub, cumple, max, repetir) => {
  const cuenta = new Map() // una por saga en cada fila; de Marvel, entre todas, dos
  const x = viejas.filter((m) => {
    if (!cumple(m) || (!repetir && puestas.has(m.id)) || (m.s && (cuenta.get(m.s) ?? 0) >= (m.s === 'ucm' ? 2 : 1))) return false
    if (m.s) suma(cuenta, m.s, 1)
    return true
  }).slice(0, max)
  x.forEach((m) => puestas.add(m.id))
  if (x.length < 5) return
  filasVistas.push({ id, titulo, sub, pelis: x.map((m) => ({ ...m, motivo: `Vista hace ${Math.floor(anios(m))} años${m.veces > 1 ? ` · ${m.veces} veces` : ''}` })) })
}
const de = (m, ...ids) => ids.some((i) => m.genre_ids.includes(i))
vista('volver', 'Para volver a ver', 'Las viste hace tiempo y merecen otra vez', (m) => m.n >= 6.8, 30)
vista('volver-plataformas', 'Vuelve a verlas en Netflix o Prime', `Ya las viste y están incluidas a ${dia}`, (m) => m.en.includes('netflix') || m.en.includes('prime'), 30, true)
vista('volver-reir', 'Para volver a reírte', undefined, (m) => de(m, 35) && !de(m, 16), 25)
vista('volver-accion', 'Acción que viste hace años', undefined, (m) => de(m, 28), 30)
vista('volver-tension', 'Suspense que ya casi no recuerdas', undefined, (m) => de(m, 53, 9648), 25)
vista('volver-fantasia', 'Otros mundos, otra vez', undefined, (m) => de(m, 878, 14), 25)
vista('volver-mucho', 'Vistas hace más de 7 años', undefined, (m) => anios(m) >= 7, 30, true)
filasVistas.push(filaRepetidas)
const perfil = { v: 1, creado: HOY, historial, filasVistas, vistas: [...visto], filas: filas.filter((x) => x.pelis.length >= 5), todas }
const texto = JSON.stringify(perfil)
console.log(`Vistas: ${visto.size} · candidatas: ${lista.length} · para filtrar: ${todas.length} · filas: ${perfil.filas.length} · ${Math.round(texto.length / 1024)} KB · consultas fallidas: ${fallos}`)
if (fallos > 50) throw new Error('Demasiadas consultas fallidas: no se publica')
if (VER) {
  console.log(Object.fromEntries([...Object.keys(PLATAFORMAS), 'gratis'].map((p) => [p, todas.filter((t) => t.en.includes(p)).length])))
  for (const x of [...perfil.filasVistas, ...perfil.filas]) console.log(`\n## ${x.titulo} (${x.pelis.length})\n${x.pelis.slice(0, 12).map((p) => `${p.title} ${p.release_date.slice(0, 4)} ${p.vote_average}${x.id.startsWith('volver') ? ` [${p.motivo}]` : ''}`).join(' | ')}`)
  writeFileSync('privado/perfil.json', texto)
}
if (process.argv.includes('--sin-publicar')) process.exit(0)
await admin('perfil', { perfil })
console.log('Recomendaciones publicadas')
