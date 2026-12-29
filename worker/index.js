// CINEMAX · intermediario de TMDB.
// El navegador llama a https://cinemax-api.<cuenta>.workers.dev/3/<ruta>?<parámetros>
// y este Worker añade la clave (secreto TMDB_API_KEY), consulta TMDB y guarda la respuesta en caché.

const TMDB = 'https://api.themoviedb.org/3/'
// Solo se permiten consultas de lectura de películas (nada de cuentas ni escritura).
const ALLOWED = /^(movie|trending|discover|search|collection|genre|watch\/providers)(\/|$)/
const ORIGINS = [
  /^https:\/\/jcesarcalleja-ai\.github\.io$/,
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
  /^http:\/\/(192\.168|10)\.\d+\.\d+(:\d+)?$/, // el iPhone en la misma Wi-Fi durante el desarrollo
]

const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin && ORIGINS.some((r) => r.test(origin)) ? origin : 'https://jcesarcalleja-ai.github.io',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
})

async function clave(codigo) {
  if (!/^[A-Z0-9]{12}$/.test(codigo)) return null
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codigo))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Películas marcadas a mano como vistas o no vistas: { id: { v: 1|0, t: cuándo } }.
 * Recibe { codigo, marcas } y devuelve el conjunto unido; si dos dispositivos difieren, gana la marca más reciente.
 */
async function marcas(req, env, headers) {
  const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...headers, 'Cache-Control': 'no-store', 'Content-Type': 'application/json;charset=utf-8' } })
  const texto = await req.text()
  let cuerpo
  try {
    if (texto.length > 300000) throw 0
    cuerpo = JSON.parse(texto)
  } catch {
    return json({ error: 'Petición no válida' }, 400)
  }
  const hash = await clave(String(cuerpo?.codigo ?? ''))
  if (!hash || !(await env.PERFILES.get(hash))) return json({ error: 'Código incorrecto' }, 404)
  const antes = (await env.PERFILES.get(`${hash}:marcas`)) ?? '{}'
  const todas = JSON.parse(antes)
  for (const [id, m] of Object.entries(cuerpo.marcas ?? {})) {
    if (!/^\d{1,9}$/.test(id) || !Number.isFinite(m?.t)) continue
    if (!todas[id] || m.t > todas[id].t) todas[id] = { v: m.v ? 1 : 0, t: m.t }
  }
  const ahora = JSON.stringify(todas)
  try {
    if (ahora !== antes) await env.PERFILES.put(`${hash}:marcas`, ahora)
  } catch {
    return json({ error: 'Inténtalo más tarde' }, 503)
  }
  return json(todas)
}

/**
 * Solo para el cálculo diario (GitHub Actions) y el PC, con el secreto ADMIN. Nunca lo usa la web.
 * leer → { entrada, marcas } · entrada → guarda el historial resumido · perfil → publica las recomendaciones.
 */
async function admin(req, env) {
  const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json;charset=utf-8' } })
  const huella = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].join()
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
  if (!env.ADMIN || (await huella(token)) !== (await huella(env.ADMIN))) return json({ error: 'No autorizado' }, 401)
  const { accion, hash, entrada, perfil } = await req.json()
  if (accion === 'entrada') {
    if (!/^[0-9a-f]{64}$/.test(hash) || !(entrada?.pelis?.length > 100)) return json({ error: 'Historial no válido' }, 422)
    await env.PERFILES.put('entrada', JSON.stringify({ hash, entrada }))
    return json({ ok: true })
  }
  const guardado = JSON.parse((await env.PERFILES.get('entrada')) ?? 'null')
  if (!guardado) return json({ error: 'Falta el historial' }, 409)
  if (accion === 'leer') return json({ entrada: guardado.entrada, marcas: JSON.parse((await env.PERFILES.get(`${guardado.hash}:marcas`)) ?? '{}') })
  if (accion === 'perfil') {
    // Un cálculo a medias nunca sustituye a unas recomendaciones buenas
    if (!(perfil?.filas?.length >= 8 && perfil.todas?.length >= 500 && perfil.vistas?.length > 100)) return json({ error: 'Recomendaciones incompletas' }, 422)
    await env.PERFILES.put(guardado.hash, JSON.stringify(perfil))
    return json({ ok: true })
  }
  return json({ error: 'Acción desconocida' }, 400)
}

/** Recomendaciones personales: el código llega en el cuerpo y solo se busca su hash. Nunca se guarda en caché. */
async function perfil(req, env, headers) {
  const hash = await clave((await req.text()).slice(0, 40).trim())
  const datos = hash && (await env.PERFILES.get(hash))
  return new Response(datos ?? 'Código incorrecto', {
    status: datos ? 200 : 404,
    headers: { ...headers, 'Cache-Control': 'no-store', 'Content-Type': datos ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8' },
  })
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin')
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
    if (req.method === 'POST' && new URL(req.url).pathname === '/perfil') return perfil(req, env, cors(origin))
    if (req.method === 'POST' && new URL(req.url).pathname === '/admin') return admin(req, env)
    if (req.method === 'POST' && new URL(req.url).pathname === '/marcas') return marcas(req, env, cors(origin))
    if (req.method !== 'GET') return new Response('Método no permitido', { status: 405, headers: cors(origin) })

    const url = new URL(req.url)
    const path = url.pathname.replace(/^\/3\//, '')
    if (!ALLOWED.test(path)) return new Response('Ruta no permitida', { status: 404, headers: cors(origin) })

    // Clave de caché sin el origen: la respuesta es la misma para todos
    const cacheKey = new Request(`https://cache.cinemax/${path}?${url.searchParams}`)
    const cache = caches.default
    let res = await cache.match(cacheKey)
    if (!res) {
      const key = (env.TMDB_API_KEY || '').trim()
      const bearer = key.startsWith('eyJ')
      const target = new URL(TMDB + path)
      url.searchParams.forEach((v, k) => k !== 'api_key' && target.searchParams.set(k, v))
      if (!bearer) target.searchParams.set('api_key', key)
      const upstream = await fetch(target, {
        headers: { Accept: 'application/json', ...(bearer ? { Authorization: `Bearer ${key}` } : {}) },
      })
      // Búsquedas: 1 hora; el resto (fichas, listas): 6 horas
      const ttl = path.startsWith('search/') ? 3600 : 21600
      res = new Response(upstream.body, {
        status: upstream.status,
        headers: {
          'Content-Type': 'application/json;charset=utf-8',
          'Cache-Control': upstream.ok ? `public, max-age=${ttl}` : 'no-store',
        },
      })
      if (upstream.ok) ctx.waitUntil(cache.put(cacheKey, res.clone()))
    }
    const out = new Response(res.body, res)
    for (const [k, v] of Object.entries(cors(origin))) out.headers.set(k, v)
    return out
  },
}
