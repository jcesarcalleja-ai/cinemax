// Acceso al almacén privado (Cloudflare KV) a través del Worker. El secreto está en privado/admin.txt o en CINEMAX_ADMIN.
import { existsSync, readFileSync } from 'node:fs'
export const API = 'https://cinemax-api.cinemax-pwa.workers.dev'
const token = process.env.CINEMAX_ADMIN?.trim() || (existsSync('privado/admin.txt') ? readFileSync('privado/admin.txt', 'utf8').trim() : '')

/** fetch que reintenta solo los fallos temporales (red, límite de peticiones, servidor) */
export async function pide(url, opciones) {
  for (let i = 0; ; i++) {
    let r, fallo
    try {
      r = await fetch(url, { ...opciones, signal: AbortSignal.timeout(30000) })
    } catch (e) {
      fallo = e
    }
    if (r && r.status !== 429 && r.status < 500) return r
    if (i >= 5) throw fallo ?? new Error(`El servidor responde ${r.status}`)
    await new Promise((s) => setTimeout(s, 1000 * 2 ** i))
  }
}

export async function admin(accion, datos = {}) {
  const r = await pide(`${API}/admin`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ accion, ...datos }) })
  if (!r.ok) throw new Error(`${accion}: ${r.status} ${await r.text()}`)
  return r.json()
}
