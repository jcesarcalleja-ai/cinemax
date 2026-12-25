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

/** Recomendaciones personales: el código llega en el cuerpo y solo se busca su hash. Nunca se guarda en caché. */
async function perfil(req, env, headers) {
  const codigo = (await req.text()).slice(0, 40).trim()
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codigo))
  const hash = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
  const datos = /^[A-Z0-9]{12}$/.test(codigo) ? await env.PERFILES.get(hash) : null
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
