// Paso 2: calcula las recomendaciones a partir de privado/vistas.json y escribe privado/perfil.json.
// Uso (en el PC): node scripts/recomendar.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmdb, pool } from './tmdb-local.mjs'

const HOY = new Date().toISOString().slice(0, 10)
const vistas = JSON.parse(readFileSync('privado/vistas.json', 'utf8')).filter((v) => v.id)
// Marcadas en la app con el botón «Ya la he visto»: mandan sobre el historial
const noVistas = new Set()
{
  const r = await fetch('https://cinemax-api.cinemax-pwa.workers.dev/marcas', { method: 'POST', body: JSON.stringify({ codigo: readFileSync('privado/codigo.txt', 'utf8').trim() }) })
  if (!r.ok) throw new Error(`No se han podido leer las marcas de la app (${r.status})`)
  const marcas = Object.entries(await r.json())
  for (const [id, m] of marcas) {
    if (!m.v) noVistas.add(Number(id))
    if (!m.v) for (let i = vistas.length - 1; i >= 0; i--) if (vistas[i].tipo === 'peli' && vistas[i].id === Number(id)) vistas.splice(i, 1)
    if (m.v && !vistas.some((v) => v.tipo === 'peli' && v.id === Number(id))) vistas.push({ id: Number(id), tipo: 'peli', fecha: new Date(Date.now() - 3 * 31557600000).toISOString().slice(0, 10), veces: 1 })
  }
  console.log(`Marcas de la app: ${marcas.length}`)
}
// Repetidas: fechas distintas entre Netflix, Prime y el registro completo de Prime (privado/prime-crudo.csv: t,k,d).
// Dos fechas a menos de dos semanas cuentan como la misma vez (verla a ratos).
const fechas = new Map()
const apunta = (id, f) => fechas.set(id, [...(fechas.get(id) ?? []), f])
for (const v of vistas) if (v.tipo === 'peli') apunta(v.id, v.fecha)
if (existsSync('privado/prime-crudo.csv')) {
  const ids = new Map(vistas.filter((v) => v.fuente === 'prime' && v.tipo === 'peli').map((v) => [v.titulo, v.id]))
  for (const l of readFileSync('privado/prime-crudo.csv', 'utf8').split(/\r?\n/)) {
    const [t, , f] = [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'))
    if (ids.has(t)) apunta(ids.get(t), f)
  }
}
for (const [id, fs] of fechas) {
  const veces = []
  for (const f of [...new Set(fs)].sort()) if (!veces.length || Date.parse(f) - Date.parse(veces.at(-1)) > 14 * 864e5) veces.push(f)
  fechas.set(id, veces)
}
// Vistas fuera de Netflix y Prime (cine, Disney+…), dichas a mano: { "id de TMDB": "título" }. Sin fecha: peso medio.
if (existsSync('privado/vistas-extra.json'))
  for (const id of Object.keys(JSON.parse(readFileSync('privado/vistas-extra.json', 'utf8'))))
    if (!noVistas.has(Number(id))) vistas.push({ id: Number(id), tipo: 'peli', fecha: new Date(Date.now() - 3 * 31557600000).toISOString().slice(0, 10), veces: 1 })
// Preferencias opcionales: { "desde": 2000 } no recomienda películas anteriores a ese año, y las de la década siguiente pesan algo menos
const { desde = 0 } = existsSync('privado/preferencias.json') ? JSON.parse(readFileSync('privado/preferencias.json', 'utf8')) : {}
const anio = (d) => Number(d.release_date?.slice(0, 4)) || 0
const junta = (tipo) => {
  const m = new Map()
  for (const v of vistas.filter((x) => x.tipo === tipo)) {
    const e = m.get(v.id) ?? { id: v.id, fecha: v.fecha, veces: 0 }
    e.veces += v.veces
    if (v.fecha > e.fecha) e.fecha = v.fecha
    m.set(v.id, e)
  }
  return [...m.values()]
}
const pelis = junta('peli'), series = junta('serie')
const visto = new Set(pelis.map((p) => p.id))
const antig = (f) => (Date.parse(HOY) - Date.parse(f)) / 31557600000
const recencia = (f) => 0.3 + 0.7 * 0.5 ** (antig(f) / 2.5) // lo reciente cuenta más, lo antiguo nunca llega a cero

const kw = (d) => (d.keywords?.keywords ?? d.keywords?.results ?? []).map((k) => k.id)
const full = (id) => tmdb(`movie/${id}`, { language: 'es-ES', append_to_response: 'recommendations,keywords,watch/providers' })
const sinError = (p) => p.catch((e) => (console.error(e.message), null))

const datos = new Map((await pool(pelis, 12, (p) => sinError(full(p.id)))).filter(Boolean).map((d) => [d.id, d]))
const tv = (await pool(series, 12, (s) => sinError(tmdb(`tv/${s.id}`, { language: 'es-ES', append_to_response: 'keywords' })))).filter(Boolean)

// Gustos: temas (palabras clave) y géneros, ponderados. De las series cuenta cuántos episodios se han visto.
const temas = new Map(), generos = new Map()
const suma = (m, k, n) => m.set(k, (m.get(k) ?? 0) + n)
const TVG = { 10759: [28, 12], 10765: [878, 14], 10768: [10752], 80: [80], 35: [35], 18: [18], 9648: [9648], 16: [16] }
for (const p of pelis) {
  const d = datos.get(p.id); if (!d) continue
  p.peso = recencia(p.fecha) * (1 + 0.5 * Math.min((fechas.get(p.id)?.length ?? 1) - 1, 2)) // repetirla es señal de que gustó
  kw(d).forEach((k) => suma(temas, k, p.peso)); d.genres.forEach((g) => suma(generos, g.id, p.peso))
}
for (const s of series) {
  const d = tv.find((x) => x.id === s.id); if (!d) continue
  const w = recencia(s.fecha) * Math.log2(1 + s.veces) / 2
  kw(d).forEach((k) => suma(temas, k, w)); d.genres.forEach((g) => (TVG[g.id] ?? []).forEach((x) => suma(generos, x, w)))
}

// Candidatas: lo que TMDB recomienda a partir de cada película vista
const cand = new Map()
for (const p of pelis) {
  const recs = datos.get(p.id)?.recommendations?.results ?? []
  recs.forEach((r, i) => {
    if (visto.has(r.id) || !r.poster_path || !r.release_date || r.release_date > HOY || r.vote_count < 300 || anio(r) < desde) return
    const c = cand.get(r.id) ?? { id: r.id, puntos: 0, por: [] }
    const pt = p.peso / (1 + i * 0.12)
    c.puntos += pt; c.por.push([pt, p.id]); cand.set(r.id, c)
  })
}
const pre = [...cand.values()].sort((a, b) => b.puntos - a.puntos).slice(0, 700)
// Sagas empezadas
const cols = new Map()
for (const p of pelis) { const c = datos.get(p.id)?.belongs_to_collection; if (c) { const e = cols.get(c.id) ?? { id: c.id, peso: 0, n: 0 }; e.peso += p.peso; e.n++; cols.set(c.id, e) } }
const sagas = (await pool([...cols.values()], 12, async (c) => ({ ...c, d: await sinError(tmdb(`collection/${c.id}`, { language: 'es-ES' })) })))
  .filter((c) => c.d).map((c) => {
    const ok = c.d.parts.filter((x) => anio(x) >= desde && x.release_date && x.release_date <= HOY && x.poster_path && x.vote_count >= 400)
    return { ...c, faltan: ok.filter((x) => !visto.has(x.id)).sort((a, b) => a.release_date.localeCompare(b.release_date)), total: ok.length }
  }).filter((c) => c.faltan.length && c.total > 1)
  .sort((a, b) => b.peso * (b.n / b.total) - a.peso * (a.n / a.total))
for (const s of sagas) for (const f of s.faltan) if (!pre.some((p) => p.id === f.id)) pre.push({ id: f.id, puntos: 0, por: [], soloSaga: true })

for (const [i, d] of (await pool(pre, 12, (c) => sinError(full(c.id)))).entries()) pre[i].d = d
// Si se recomienda una secuela de una saga sin empezar, mejor la primera (si es buena)
await pool(pre, 12, async (c) => {
  const col = c.d?.belongs_to_collection
  if (!col || cols.has(col.id)) return
  const partes = (await sinError(tmdb(`collection/${col.id}`, { language: 'es-ES' })))?.parts ?? []
  const primera = partes.filter((x) => x.release_date && x.poster_path).sort((a, b) => a.release_date.localeCompare(b.release_date))[0]
  if (!primera || primera.id === c.id || primera.vote_average < 6.5 || primera.vote_count < 300 || anio(primera) < desde) return
  const d = await sinError(full(primera.id))
  if (d) { c.id = d.id; c.d = d }
})
{
  const unicas = new Map()
  for (const c of pre) {
    const e = unicas.get(c.id)
    if (e) { e.puntos = Math.max(e.puntos, c.puntos); if (!e.por.length) e.por = c.por; e.soloSaga &&= c.soloSaga } else unicas.set(c.id, c)
  }
  pre.splice(0, pre.length, ...unicas.values())
}
const max = (m) => Math.max(...m.values())
const mt = max(temas), mg = max(generos)
const lista = pre.filter((c) => c.d && c.d.runtime >= 60 && !c.d.adult)
for (const c of lista) {
  const ks = kw(c.d).map((k) => (temas.get(k) ?? 0) / mt).sort((a, b) => b - a).slice(0, 6)
  const gs = c.d.genres.map((g) => (generos.get(g.id) ?? 0) / mg)
  const nota = (c.d.vote_average * c.d.vote_count + 6.4 * 800) / (c.d.vote_count + 800)
  c.temas = ks.reduce((a, b) => a + b, 0) / 2
  c.gen = gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : 0
  c.score = (Math.log2(1 + c.puntos * 2) + c.temas + c.gen) * Math.max(0.1, (nota - 5) / 2) * (desde && anio(c.d) < desde + 10 ? 0.75 : 1) // la nota evita recomendar lo malo
  c.por = c.por.sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, id]) => datos.get(id).title)
}
lista.sort((a, b) => b.score - a.score)

const usadas = new Map()
const coge = (arr, n, { repite = 1 } = {}) => {
  const out = [], sagasFila = new Set()
  for (const c of arr) {
    const s = c.d.belongs_to_collection?.id
    if (out.length >= n) break
    if ((usadas.get(c.id) ?? 0) >= repite || (s && sagasFila.has(s))) continue
    if (s) sagasFila.add(s)
    out.push(c); suma(usadas, c.id, 1)
  }
  return out
}
const mini = (d, motivo) => ({ id: d.id, title: d.title, poster_path: d.poster_path, backdrop_path: d.backdrop_path, release_date: d.release_date, vote_average: Math.round(d.vote_average * 10) / 10, genre_ids: (d.genres ?? []).map((g) => g.id), ...(motivo ? { motivo } : {}) })
const fila = (id, titulo, sub, cs, conMotivo) => ({ id, titulo, sub, pelis: cs.map((c) => mini(c.d, conMotivo && c.por.length ? `Porque viste ${c.por.join(' y ')}` : undefined)) })
const tieneSaga = (c) => c.d.belongs_to_collection && cols.has(c.d.belongs_to_collection.id)
const nuevas = lista.filter((c) => !c.soloSaga && !tieneSaga(c)) // las sagas van en su propia fila
const g = (c, ...ids) => c.d.genres.some((x) => ids.includes(x.id))
const k = (c, re) => (c.d.keywords?.keywords ?? []).some((x) => re.test(x.name))
const en = (c, ...ids) => (c.d['watch/providers']?.results?.ES?.flatrate ?? []).some((p) => ids.includes(p.provider_id))

const filas = []
filas.push(fila('top', 'Elegidas para ti', 'Según lo que has visto en Netflix y Prime Video', coge(nuevas, 24), true))
const dia = new Date(HOY + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
filas.push(fila('netflix', 'Para ti, en Netflix', `Incluidas en Netflix España a ${dia}`, coge(nuevas.filter((c) => en(c, 8, 1796)), 18, { repite: 2 }), true))
filas.push(fila('prime', 'Para ti, en Prime Video', `Incluidas en Prime Video España a ${dia}`, coge(nuevas.filter((c) => en(c, 9, 119, 2100)), 18, { repite: 2 }), true))
filas.push({ id: 'sagas', titulo: 'Te faltan de tus sagas', sub: 'No me consta que las hayas visto', pelis: sagas.map((s) => s.faltan[0]).filter((f) => lista.some((c) => c.id === f.id)).slice(0, 24).map((f) => mini(lista.find((c) => c.id === f.id).d)) })
filas.push(fila('militar', 'Operaciones especiales y guerra', undefined, coge(nuevas.filter((c) => (g(c, 10752) || k(c, /^(special forces|navy seal.*|sniper|mercenary|u\.s\. (army|marine|navy).*|black ops|hostage rescue|cia|commando|elite unit)$/i) && g(c, 28)) && !g(c, 878, 14, 16, 35)), 18, { repite: 2 })))
filas.push(fila('crimen', 'Crímenes, mentes y detectives', undefined, coge(nuevas.filter((c) => g(c, 80, 9648) && g(c, 53, 18) && !g(c, 35, 16, 878, 14)), 18, { repite: 2 })))
filas.push(fila('comedia', 'Comedias para reírte', undefined, coge(nuevas.filter((c) => g(c, 35) && !g(c, 16, 10751, 28, 53, 80, 18, 878, 14, 27, 99)), 18, { repite: 2 })))
filas.push(fila('scifi', 'Fin del mundo y otros mundos', undefined, coge(nuevas.filter((c) => g(c, 878) && !g(c, 16, 10751)), 18, { repite: 2 })))
// «Porque viste…»: de lo último que has visto, títulos con buenas recomendaciones y géneros distintos entre sí
const vistosGen = new Set()
let n = 0
for (const p of [...pelis].sort((a, b) => b.fecha.localeCompare(a.fecha))) {
  const d = datos.get(p.id); if (!d || n >= 4 || d.vote_average < 6.5) continue
  const key = d.genres[0]?.id; if (vistosGen.has(key)) continue
  const ids = new Set(d.recommendations.results.map((r) => r.id))
  const cs = nuevas.filter((c) => ids.has(c.id) && (usadas.get(c.id) ?? 0) < 2)
  if (cs.length < 7) continue
  vistosGen.add(key); n++
  filas.push(fila(`por-${d.id}`, `Porque viste «${d.title}»`, undefined, coge(cs, 14, { repite: 2 })))
}
const repetidas = [...fechas].filter(([id, f]) => f.length > 1 && datos.has(id))
  .sort((a, b) => b[1].length - a[1].length || b[1].at(-1).localeCompare(a[1].at(-1)))
if (repetidas.length) filas.splice(4, 0, {
  id: 'repetidas', titulo: `Las has visto más de una vez · ${repetidas.length}`, sub: 'Según las fechas de Netflix y Prime Video',
  pelis: repetidas.map(([id, f]) => ({ ...mini(datos.get(id)), motivo: `${f.length} veces · ${[...new Set(f.map((x) => x.slice(0, 4)))].join(', ')}` })),
})
// Lista larga para los filtros de «Para ti», de más a menos afín
const PLATAFORMAS = { netflix: [8, 1796], prime: [9, 119, 2100], disney: [337], hbo: [384, 1899] }
const todas = lista.filter((c) => c.score > 0).slice(0, 500).map((c) => {
  const { backdrop_path: _, ...m } = mini(c.d, c.por.length ? `Porque viste ${c.por.join(' y ')}` : undefined)
  const es = c.d['watch/providers']?.results?.ES
  const en_ = Object.keys(PLATAFORMAS).filter((k) => en(c, ...PLATAFORMAS[k]))
  if (es?.free?.length || es?.ads?.length) en_.push('gratis')
  return { ...m, min: c.d.runtime, en: en_ }
})
const perfil = { v: 1, creado: HOY, todas, vistas: [...visto], filas: filas.filter((f) => f.pelis.length >= 5) }
writeFileSync('privado/perfil.json', JSON.stringify(perfil))
const nombres = (m, src) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([i]) => src.get(i)).join(', ')
const kn = new Map([...datos.values(), ...tv].flatMap((d) => (d.keywords?.keywords ?? d.keywords?.results ?? []).map((x) => [x.id, x.name])))
const gn = new Map([...datos.values()].flatMap((d) => d.genres.map((x) => [x.id, x.name])))
console.log(`Lista larga: ${todas.length}`, Object.fromEntries([...Object.keys(PLATAFORMAS), 'gratis'].map((k) => [k, todas.filter((t) => t.en.includes(k)).length])))
console.log('Géneros:', nombres(generos, gn), '\nTemas:', nombres(temas, kn), `\n${JSON.stringify(perfil).length} bytes, ${visto.size} vistas`)
for (const f of perfil.filas) console.log(`\n## ${f.titulo} (${f.pelis.length})\n` + f.pelis.map((p) => `${p.title} ${p.release_date.slice(0, 4)} ${p.vote_average}${['top', 'repetidas'].includes(f.id) ? ` [${p.motivo}]` : ''}`).join(' | '))
