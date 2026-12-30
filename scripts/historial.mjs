// Paso 1 de las recomendaciones: identifica en TMDB lo visto en Netflix y Prime Video.
// Uso (en el PC): node scripts/historial.mjs   → lee privado/netflix.csv y privado/prime.csv, escribe privado/vistas.json
// La carpeta privado/ no se sube nunca: el repositorio es público.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmdb, pool } from './tmdb-local.mjs'

const csv = (file) =>
  readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/).slice(1).filter(Boolean)
    .map((l) => [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"')))

const SEASON = /: (Season|Limited Series|Part|Volume|Book|Series|Temporada|Miniserie)\b|: (Episode|Chapter|Episodio|Capítulo) \w+$/i
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '')
const fix = existsSync('privado/correcciones.json') ? JSON.parse(readFileSync('privado/correcciones.json', 'utf8')) : {}

const seen = new Map() // clave → { titulo, tipo, fecha, veces, fuentes }
const add = (titulo, tipo, fecha, fuente) => {
  const k = `${fuente}|${tipo}|${titulo}`
  const e = seen.get(k) ?? { titulo, tipo, fecha, veces: 0, fuente }
  e.veces++
  if (fecha > e.fecha) e.fecha = fecha
  seen.set(k, e)
}

const iso = (d) => { const [m, day, y] = d.split('/'); return `20${y}-${m.padStart(2, '0')}-${day.padStart(2, '0')}` }
const nf = csv('privado/netflix.csv').filter(([t]) => t?.trim() && !t.startsWith(' '))
const groups = {}
for (const [t] of nf) { const p = t.split(': ')[0]; groups[p] = (groups[p] ?? 0) + 1 }
for (const [t, d] of nf) {
  const p = t.split(': ')[0]
  // «The Hangover: Part II» es una peli; «Disjointed: Part 1: Omega Strain», una serie
  const parte = /: (Part|Episode) [IVX\d]+(: [^:]+)?$/.test(t) && groups[p] <= 5 && !/: Part \d+: /.test(t) && !/: Episode \d+$/.test(t)
  const serie = (SEASON.test(t) && !parte) || (t.includes(': ') && groups[p] > 5)
  add(serie ? p : t, serie ? 'serie' : 'peli', iso(d), 'netflix')
}
for (const [t, tipo, f] of csv('privado/prime.csv')) add(t, tipo, f, 'prime')

const pick = (results, titulo, fecha, tv) => {
  const n = norm(titulo)
  const date = (r) => (tv ? r.first_air_date : r.release_date) || '9999'
  const ok = results.filter((r) => date(r) <= fecha)
  const names = (r) => [r.title, r.name, r.original_title, r.original_name].filter(Boolean).map(norm)
  const exact = ok.filter((r) => names(r).includes(n)).sort((a, b) => b.vote_count - a.vote_count)
  if (exact[0]) return { r: exact[0], exacto: true, dudas: exact.filter((x) => x.vote_count > 100).length > 1 }
  const near = ok.filter((r) => names(r).some((x) => (x.includes(n) || n.includes(x)) && Math.min(x.length, n.length) > 5)).sort((a, b) => b.vote_count - a.vote_count)
  return near[0] ? { r: near[0], exacto: false } : undefined
}

const out = await pool([...seen.values()], 12, async (e) => {
  const lang = e.fuente === 'prime' ? 'es-ES' : 'en-US'
  if (e.titulo in fix) {
    const f = fix[e.titulo]
    if (!f) return { ...e, id: null, omitida: true }
    const r = await tmdb(`${f.tipo === 'serie' ? 'tv' : 'movie'}/${f.id}`, { language: 'es-ES' })
    return { ...e, tipo: f.tipo, id: f.id, tmdb: r.title ?? r.name, exacto: true }
  }
  const search = async (kind, q) => (await tmdb(`search/${kind}`, { query: q, language: lang })).results
  let tipo = e.tipo
  let hit = pick(await search(tipo === 'serie' ? 'tv' : 'movie', e.titulo), e.titulo, e.fecha, tipo === 'serie')
  if (!hit?.exacto && tipo === 'peli' && e.titulo.includes(': ')) {
    const p = e.titulo.split(': ')[0]
    const tv = pick(await search('tv', p), p, e.fecha, true)
    if (tv?.exacto) { hit = tv; tipo = 'serie' }
  }
  if (!hit) {
    const other = pick(await search(tipo === 'serie' ? 'movie' : 'tv', e.titulo), e.titulo, e.fecha, tipo !== 'serie')
    if (other?.exacto) { hit = other; tipo = tipo === 'serie' ? 'peli' : 'serie' }
  }
  const r = hit?.r
  return { ...e, tipo, id: r?.id ?? null, tmdb: r && (r.title ?? r.name), anio: r && (r.release_date ?? r.first_air_date)?.slice(0, 4), votos: r?.vote_count, exacto: !!hit?.exacto, dudas: hit?.dudas }
})
writeFileSync('privado/vistas.json', JSON.stringify(out, null, 1))
const bad = out.filter((e) => !e.id && !e.omitida)
const line = (e) => `${e.titulo}${e.id ? ` → ${e.tmdb} (${e.anio})` : ''}`
console.log(`Total ${out.length} · identificadas ${out.filter((e) => e.id).length} · pelis únicas ${new Set(out.filter((e) => e.id && e.tipo === 'peli').map((e) => e.id)).size}`)
console.log('\nSIN IDENTIFICAR:', bad.map(line).join(' | '))
console.log('\nAPROXIMADAS:', out.filter((e) => e.id && !e.exacto).map(line).join(' | '))
console.log('\nVARIAS CON EL MISMO TÍTULO:', out.filter((e) => e.dudas).map((e) => line(e) + ' visto ' + e.fecha.slice(0, 4)).join(' | '))
console.log(String.fromCharCode(10) + 'POCO CONOCIDAS, REVISAR (menos de 100 votos):', out.filter((e) => e.tipo === 'peli' && e.votos < 100).map(line).join(' | '))
