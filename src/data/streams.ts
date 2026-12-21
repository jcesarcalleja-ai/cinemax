/**
 * Películas que se pueden ver DENTRO de CINEMAX.
 *
 * Solo entran obras con licencia abierta (Creative Commons de la Fundación Blender) o en dominio
 * público EN ESPAÑA. Ojo: en España, los autores fallecidos antes de 1987 tienen 80 años de protección
 * tras su muerte, así que no basta con que una película sea de dominio público en EE. UU.
 * (por eso no están Nosferatu, Caligari ni Nanuk).
 *
 * Cada archivo se ha comprobado con ffprobe: vídeo H.264 + audio AAC (lo que reproduce Safari en
 * iPhone), resolución real y duración. Las calidades indicadas son las del archivo, no estimadas.
 */

export interface StreamSource {
  url: string
  /** Resolución máxima real (en HLS, la de la mejor calidad de la lista) */
  width: number
  height: number
  /** Emisión HLS (.m3u8) con calidad adaptativa: el reproductor elige la calidad según la conexión */
  hls?: boolean
}

export interface StreamVersion {
  id: string
  /** Nombre en el selector de versión/audio */
  label: string
  /** Idioma del audio tal cual es */
  audio: string
  /** Subtítulos que vienen grabados en la imagen (no se pueden quitar) */
  burnedSubs?: string
  /** De mayor a menor calidad */
  sources: StreamSource[]
}

export interface SubtitleTrack {
  lang: 'es' | 'en'
  label: string
  file: string
}

export interface Stream {
  id: number
  versions: StreamVersion[]
  subtitles: SubtitleTrack[]
  license: string
  licenseUrl?: string
  /** Por qué se puede reproducir legalmente */
  legal: string
  credit: string
  /** Página pública de la fuente */
  origin: string
  /** Sinopsis en castellano cuando TMDB no tiene una en español */
  sinopsis?: string
}

const ia = (item: string, file: string, width: number, height: number): StreamSource => ({
  url: `https://archive.org/download/${item}/${file.split('/').map(encodeURIComponent).join('/')}`,
  width,
  height,
})
const blender = (path: string, width: number, height: number): StreamSource => ({
  url: `https://download.blender.org/${path}`,
  width,
  height,
})

const CC_BY_3 = { license: 'Creative Commons BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/deed.es' }
const CC_BY_4 = { license: 'Creative Commons BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.es' }
const OPEN_MOVIE = 'Película abierta de la Fundación Blender: su licencia permite verla y compartirla citando la autoría.'
const SIN_DIALOGOS = 'Sin diálogos'

export const STREAMS: Stream[] = [
  {
    id: 45745, // Sintel
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Inglés (pocos diálogos)',
        sources: [ia('Sintel', 'sintel-2048-stereo.mp4', 2048, 872), ia('Sintel', 'sintel-2048-stereo_512kb.mp4', 564, 240)],
      },
    ],
    subtitles: [{ lang: 'es', label: 'Español', file: 'sintel-es.vtt' }],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · durian.blender.org',
    origin: 'https://archive.org/details/Sintel',
  },
  {
    id: 133701, // Tears of Steel
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Inglés',
        sources: [
          ia('TearsOfSteel_esp', 'Tears_of_steel.mov', 1920, 800),
          ia('Tears-of-Steel', 'tears_of_steel_720p.mp4', 862, 360),
        ],
      },
    ],
    subtitles: [
      { lang: 'es', label: 'Español', file: 'tears-of-steel-es.vtt' },
      { lang: 'en', label: 'Inglés', file: 'tears-of-steel-en.vtt' },
    ],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · mango.blender.org',
    origin: 'https://archive.org/details/TearsOfSteel_esp',
  },
  {
    id: 9761, // Elephants Dream
    versions: [
      {
        id: 'vos-es',
        label: 'V.O. subtitulada en castellano',
        audio: 'Inglés',
        burnedSubs: 'Subtítulos en castellano grabados en la imagen',
        sources: [ia('elephants_dream_voscastellano', 'Elephants_Dream_VOSCast.mp4', 640, 360)],
      },
      {
        id: 'vo',
        label: 'Versión original sin subtítulos',
        audio: 'Inglés',
        sources: [
          blender('ED/elephantsdream-1024-h264-st-aac.mov', 1024, 576),
          blender('ED/elephantsdream-720-h264-st-aac.mov', 720, 405),
          ia('ElephantsDream', 'ed_hd_512kb.mp4', 426, 240),
        ],
      },
    ],
    subtitles: [],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · orange.blender.org',
    origin: 'https://archive.org/details/elephants_dream_voscastellano',
  },
  {
    id: 358332, // Cosmos Laundromat
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Inglés',
        sources: [ia('CosmosLaundromatFirstCycle', 'Cosmos Laundromat - First Cycle (1080p).mp4', 1920, 804)],
      },
    ],
    subtitles: [
      { lang: 'es', label: 'Español', file: 'cosmos-laundromat-es.vtt' },
      { lang: 'en', label: 'Inglés', file: 'cosmos-laundromat-en.vtt' },
    ],
    ...CC_BY_4,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · gooseberry.blender.org',
    origin: 'https://archive.org/details/CosmosLaundromatFirstCycle',
    sinopsis:
      'En una isla desolada, Franck, una oveja con ganas de acabar con todo, conoce a Victor, un extraño vendedor que le ofrece el regalo de una vida… y luego otra, y otra.',
  },
  {
    id: 10378, // Big Buck Bunny
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: SIN_DIALOGOS,
        sources: [
          // HLS adaptativo de 320×184 a 1920×1080 (comprobado con ffprobe), servido por el CDN público de pruebas de Mux
          { url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', width: 1920, height: 1080, hls: true },
          ia('BigBuckBunny_124', 'Content/big_buck_bunny_720p_surround.mp4', 640, 360),
        ],
      },
    ],
    subtitles: [],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · peach.blender.org',
    origin: 'https://archive.org/details/BigBuckBunny_124',
  },
  {
    id: 593048, // Spring
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: SIN_DIALOGOS,
        sources: [ia('springopenmovie', 'springopenmovie.ia.mp4', 1920, 804)],
      },
    ],
    subtitles: [],
    ...CC_BY_4,
    legal: OPEN_MOVIE,
    credit: '© Blender Animation Studio · studio.blender.org',
    origin: 'https://archive.org/details/springopenmovie',
    sinopsis:
      'Una joven pastora y su fiel perro se enfrentan a antiguos espíritus para que el ciclo de la vida continúe y la primavera vuelva a las montañas.',
  },
  {
    id: 457784, // Agent 327
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Casi sin diálogos',
        sources: [
          ia('agent327operationbarbershop', 'agent327-1080.mp4', 1920, 806),
          ia('agent327operationbarbershop', 'agent327.mp4', 1144, 480),
        ],
      },
    ],
    subtitles: [],
    ...CC_BY_4,
    legal: OPEN_MOVIE,
    credit: '© Blender Animation Studio · basado en el cómic de Martin Lodewijk',
    origin: 'https://archive.org/details/agent327operationbarbershop',
    sinopsis:
      'El agente secreto 327 se infiltra en una barbería que esconde una guarida secreta y acaba enfrentándose a un peligroso enemigo y a su ejército de esbirros.',
  },
  {
    id: 1177628, // Wing It!
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Inglés (muy pocos diálogos)',
        sources: [ia('wing_it', 'wing_it.mp4', 1920, 1080)],
      },
    ],
    subtitles: [],
    ...CC_BY_4,
    legal: OPEN_MOVIE,
    credit: '© Blender Studio · studio.blender.org',
    origin: 'https://archive.org/details/wing_it',
    sinopsis:
      'Un gato y un perro construyen un cohete con lo que encuentran en una granja para intentar llegar al espacio. ¿Qué podría salir mal?',
  },
  {
    id: 717986, // Coffee Run
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: SIN_DIALOGOS,
        sources: [ia('coffee-run', 'Coffee Run.mp4', 1280, 536)],
      },
    ],
    subtitles: [],
    ...CC_BY_4,
    legal: OPEN_MOVIE,
    credit: '© Blender Studio · studio.blender.org',
    origin: 'https://archive.org/details/coffee-run',
    sinopsis:
      'Impulsada por la cafeína, una joven recorre a toda velocidad los recuerdos de una relación que se ha terminado.',
  },
  {
    id: 406956, // Caminandes: Llamigos
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: SIN_DIALOGOS,
        sources: [ia('CaminandesLlamigos', 'Caminandes_ Llamigos-1080p.mp4', 1920, 1080)],
      },
    ],
    subtitles: [],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · caminandes.com',
    origin: 'https://archive.org/details/CaminandesLlamigos',
  },
  {
    id: 253774, // Caminandes: Gran Dillama
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: SIN_DIALOGOS,
        sources: [ia('Caminandes2GranDillama', '02_gran_dillama_1080p.mp4', 1920, 1080)],
      },
    ],
    subtitles: [],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · caminandes.com',
    origin: 'https://archive.org/details/Caminandes2GranDillama',
    sinopsis:
      'Koro, la llama de la Patagonia, está empeñada en alcanzar las bayas del otro lado de una valla… y no piensa rendirse.',
  },
  {
    id: 775, // El viaje a la Luna
    versions: [
      {
        id: 'larga',
        label: 'Versión de 15 min',
        audio: 'Muda con acompañamiento musical',
        sources: [ia('le-voyage-dans-la-lune-1902-georges-melies', 'Le Voyage Dans La Lune - (1902) - Georges Méliès.ia.mp4', 720, 480)],
      },
      {
        id: 'corta',
        label: 'Versión de 13 min',
        audio: 'Muda con acompañamiento musical',
        sources: [
          ia('a-trip-to-the-moon-le-voyage-dans-la-lune-1902', 'A Trip to the moon (Le voyage dans la lune) (1902).mp4', 480, 360),
        ],
      },
    ],
    subtitles: [],
    license: 'Dominio público',
    legal: 'Georges Méliès murió en 1938: la obra es de dominio público en España desde 2019.',
    credit: 'Georges Méliès · Star Film (1902)',
    origin: 'https://archive.org/details/le-voyage-dans-la-lune-1902-georges-melies',
  },
  {
    id: 5698, // Asalto y robo de un tren
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Muda',
        sources: [ia('TheGreatTrainRobbery1903_201307', 'The Great Train Robbery (1903).mp4', 320, 240)],
      },
    ],
    subtitles: [],
    license: 'Dominio público',
    legal: 'Edwin S. Porter murió en 1941: la obra es de dominio público en España desde 2022.',
    credit: 'Edwin S. Porter · Edison Manufacturing Company (1903)',
    origin: 'https://archive.org/details/TheGreatTrainRobbery1903_201307',
  },
  {
    id: 891761, // Sprite Fright (Susto de duendes)
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: 'Inglés',
        sources: [ia('sprite-fright-blender-open-movie_202406', 'Sprite Fright - Blender Open Movie.ia.mp4', 1146, 480)],
      },
    ],
    subtitles: [],
    ...CC_BY_4,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · studio.blender.org',
    origin: 'https://archive.org/details/sprite-fright-blender-open-movie_202406',
  },
  {
    id: 253777, // Caminandes: Llama Drama
    versions: [
      {
        id: 'vo',
        label: 'Versión original',
        audio: SIN_DIALOGOS,
        sources: [ia('Caminandes1LlamaDrama', '01_llama_drama_1080p.mp4', 1920, 1080)],
      },
    ],
    subtitles: [],
    ...CC_BY_3,
    legal: OPEN_MOVIE,
    credit: '© Blender Foundation · caminandes.com',
    origin: 'https://archive.org/details/Caminandes1LlamaDrama',
  },
]

const byId = new Map(STREAMS.map((s) => [s.id, s]))
export const getStream = (id: number) => byId.get(id)
export const isPlayable = (id: number) => byId.has(id)

/** Etiqueta de calidad según la resolución REAL del archivo. */
export function qualityName(s: StreamSource) {
  if (s.width >= 3800) return '4K'
  if (s.width >= 1900) return 'Full HD'
  if (s.width >= 1200 || s.height >= 720) return 'HD'
  return 'SD'
}

/** Texto de calidad para mostrar: «Full HD · 1920×1080», y «adaptativa» en HLS */
export function qualityText(s: StreamSource) {
  return `${qualityName(s)} · ${s.hls ? `adaptativa, hasta ${s.width}×${s.height}` : `${s.width}×${s.height}`}`
}

export function subtitleUrl(file: string) {
  return `${import.meta.env.BASE_URL}subtitulos/${file}`
}
