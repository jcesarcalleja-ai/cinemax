// Paso 2 (en el PC, solo cuando hay historiales nuevos): resume lo visto y lo guarda en el almacén privado.
// A partir de ahí, las recomendaciones se calculan solas cada día (scripts/recomendar.mjs en GitHub Actions).
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { admin } from './admin.mjs'
import { pool, tmdb } from './tmdb-local.mjs'

const lee = (f, si_no) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : si_no)
const vistas = lee('privado/vistas.json').filter((v) => v.id)

const pelis = new Map()
const apunta = (id, f) => pelis.set(id, [...(pelis.get(id) ?? []), f])
for (const v of vistas) if (v.tipo === 'peli') apunta(v.id, v.fecha)
// Registro completo de Prime (t,k,d): incluye las veces que se repite cada película
if (existsSync('privado/prime-crudo.csv')) {
  const ids = new Map(vistas.filter((v) => v.fuente === 'prime' && v.tipo === 'peli').map((v) => [v.titulo, v.id]))
  for (const l of readFileSync('privado/prime-crudo.csv', 'utf8').split(/\r?\n/)) {
    const [t, , f] = [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'))
    if (ids.has(t)) apunta(ids.get(t), f)
  }
}
// Dos fechas a menos de dos semanas cuentan como la misma vez (verla a ratos)
const veces = (fs) => [...new Set(fs)].sort().reduce((o, f) => (!o.length || Date.parse(f) - Date.parse(o.at(-1)) > 14 * 864e5 ? [...o, f] : [...o.slice(0, -1), f]), [])

const series = new Map()
for (const v of vistas) if (v.tipo === 'serie') {
  const e = series.get(v.id) ?? { id: v.id, fecha: v.fecha, veces: 0 }
  e.veces += v.veces
  if (v.fecha > e.fecha) e.fecha = v.fecha
  series.set(v.id, e)
}
const conDatos = (await pool([...series.values()], 10, async (s) => {
  const d = await tmdb(`tv/${s.id}`, { language: 'es-ES', append_to_response: 'keywords' }).catch(() => null)
  return d && { ...s, generos: d.genres.map((g) => g.id), temas: (d.keywords?.results ?? []).map((k) => k.id) }
})).filter(Boolean)

const entrada = {
  pelis: [...pelis].map(([id, f]) => ({ id, fechas: veces(f) })),
  extras: Object.keys(lee('privado/vistas-extra.json', {})).map(Number), // vistas en el cine, Disney+…, dichas a mano
  series: conDatos,
  preferencias: lee('privado/preferencias.json', {}),
}
const hash = createHash('sha256').update(readFileSync('privado/codigo.txt', 'utf8').trim()).digest('hex')
await admin('entrada', { hash, entrada })
console.log(`Guardado: ${entrada.pelis.length} películas, ${entrada.extras.length} dichas a mano y ${conDatos.length} series`)
