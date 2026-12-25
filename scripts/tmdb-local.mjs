// TMDB desde el PC, con la clave de .env.local (no se publica). Reintenta solo fallos temporales.
import { readFileSync } from 'node:fs'
const KEY = readFileSync(new URL('../.env.local', import.meta.url), 'utf8').match(/TMDB_API_KEY=(.+)/)[1].trim()
const bearer = KEY.startsWith('eyJ')

export async function tmdb(path, params = {}) {
  const qs = new URLSearchParams(params)
  if (!bearer) qs.set('api_key', KEY)
  for (let i = 0; ; i++) {
    let r
    try {
      r = await fetch(`https://api.themoviedb.org/3/${path}?${qs}`, bearer ? { headers: { Authorization: `Bearer ${KEY}` } } : undefined)
    } catch (e) {
      if (i >= 4) throw e
    }
    if (r?.ok) return r.json()
    if (r && r.status !== 429 && r.status < 500) throw new Error(`TMDB ${r.status} en ${path}`)
    if (i >= 4) throw new Error(`TMDB no responde (${r?.status}) en ${path}`)
    await new Promise((s) => setTimeout(s, 800 * 2 ** i))
  }
}

/** Ejecuta fn sobre cada elemento con un máximo de n a la vez */
export async function pool(items, n, fn) {
  const out = Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k) } }))
  return out
}
