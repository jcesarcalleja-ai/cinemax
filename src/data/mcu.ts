// Universo Cinematográfico Marvel (solo películas).
// - id: identificador en TMDB (de ahí salen cartel, sinopsis y título oficial en España).
// - date: fecha de estreno en cines (EE. UU.).
// - chrono: posición en el orden cronológico de la historia.
// - era: cuándo transcurre la historia.

export interface McuEntry {
  id: number
  title: string
  date: string
  phase: 1 | 2 | 3 | 4 | 5 | 6
  chrono: number
  era: string
}

export const SAGAS = [
  { name: 'Saga del Infinito', phases: [1, 2, 3] },
  { name: 'Saga del Multiverso', phases: [4, 5, 6] },
] as const

export const PHASE_INFO: Record<number, { title: string; years: string }> = {
  1: { title: 'Fase 1', years: '2008 – 2012' },
  2: { title: 'Fase 2', years: '2013 – 2015' },
  3: { title: 'Fase 3', years: '2016 – 2019' },
  4: { title: 'Fase 4', years: '2021 – 2022' },
  5: { title: 'Fase 5', years: '2023 – 2025' },
  6: { title: 'Fase 6', years: '2025 – 2027' },
}

export const MCU: McuEntry[] = [
  { id: 1726, title: 'Iron Man', date: '2008-05-02', phase: 1, chrono: 3, era: '2008' },
  { id: 1724, title: 'El increíble Hulk', date: '2008-06-13', phase: 1, chrono: 5, era: '2010' },
  { id: 10138, title: 'Iron Man 2', date: '2010-05-07', phase: 1, chrono: 4, era: '2010' },
  { id: 10195, title: 'Thor', date: '2011-05-06', phase: 1, chrono: 6, era: '2010' },
  { id: 1771, title: 'Capitán América: El primer vengador', date: '2011-07-22', phase: 1, chrono: 1, era: '1942 – 1945' },
  { id: 24428, title: 'Los Vengadores', date: '2012-05-04', phase: 1, chrono: 7, era: '2012' },

  { id: 68721, title: 'Iron Man 3', date: '2013-05-03', phase: 2, chrono: 8, era: '2012' },
  { id: 76338, title: 'Thor: El mundo oscuro', date: '2013-11-08', phase: 2, chrono: 9, era: '2013' },
  { id: 100402, title: 'Capitán América: El soldado de invierno', date: '2014-04-04', phase: 2, chrono: 10, era: '2014' },
  { id: 118340, title: 'Guardianes de la galaxia', date: '2014-08-01', phase: 2, chrono: 11, era: '2014' },
  { id: 99861, title: 'Vengadores: La era de Ultrón', date: '2015-05-01', phase: 2, chrono: 13, era: '2015' },
  { id: 102899, title: 'Ant-Man', date: '2015-07-17', phase: 2, chrono: 14, era: '2015' },

  { id: 271110, title: 'Capitán América: Civil War', date: '2016-05-06', phase: 3, chrono: 15, era: '2016' },
  { id: 284052, title: 'Doctor Strange (Doctor Extraño)', date: '2016-11-04', phase: 3, chrono: 19, era: '2016 – 2017' },
  { id: 283995, title: 'Guardianes de la galaxia Vol. 2', date: '2017-05-05', phase: 3, chrono: 12, era: '2014' },
  { id: 315635, title: 'Spider-Man: Homecoming', date: '2017-07-07', phase: 3, chrono: 18, era: '2016' },
  { id: 284053, title: 'Thor: Ragnarok', date: '2017-11-03', phase: 3, chrono: 20, era: '2017' },
  { id: 284054, title: 'Black Panther', date: '2018-02-16', phase: 3, chrono: 17, era: '2016' },
  { id: 299536, title: 'Vengadores: Infinity War', date: '2018-04-27', phase: 3, chrono: 22, era: '2018' },
  { id: 363088, title: 'Ant-Man y la Avispa', date: '2018-07-06', phase: 3, chrono: 21, era: '2018' },
  { id: 299537, title: 'Capitana Marvel', date: '2019-03-08', phase: 3, chrono: 2, era: '1995' },
  { id: 299534, title: 'Vengadores: Endgame', date: '2019-04-26', phase: 3, chrono: 23, era: '2018 – 2023' },
  { id: 429617, title: 'Spider-Man: Lejos de casa', date: '2019-07-02', phase: 3, chrono: 26, era: '2024' },

  { id: 497698, title: 'Viuda Negra', date: '2021-07-09', phase: 4, chrono: 16, era: '2016' },
  { id: 566525, title: 'Shang-Chi y la leyenda de los Diez Anillos', date: '2021-09-03', phase: 4, chrono: 24, era: '2024' },
  { id: 524434, title: 'Eternals', date: '2021-11-05', phase: 4, chrono: 25, era: '2024' },
  { id: 634649, title: 'Spider-Man: No Way Home', date: '2021-12-17', phase: 4, chrono: 27, era: '2024' },
  { id: 453395, title: 'Doctor Strange en el multiverso de la locura', date: '2022-05-06', phase: 4, chrono: 28, era: '2024' },
  { id: 616037, title: 'Thor: Love and Thunder', date: '2022-07-08', phase: 4, chrono: 30, era: '2025' },
  { id: 505642, title: 'Black Panther: Wakanda Forever', date: '2022-11-11', phase: 4, chrono: 29, era: '2024 – 2025' },

  { id: 640146, title: 'Ant-Man y la Avispa: Quantumanía', date: '2023-02-17', phase: 5, chrono: 31, era: '2025' },
  { id: 447365, title: 'Guardianes de la Galaxia: Volumen 3', date: '2023-05-05', phase: 5, chrono: 32, era: '2025' },
  { id: 609681, title: 'The Marvels', date: '2023-11-10', phase: 5, chrono: 33, era: '2026' },
  { id: 533535, title: 'Deadpool y Lobezno', date: '2024-07-26', phase: 5, chrono: 34, era: '2024' },
  { id: 822119, title: 'Capitán América: Brave New World', date: '2025-02-14', phase: 5, chrono: 35, era: '2027' },
  { id: 986056, title: 'Thunderbolts*', date: '2025-05-02', phase: 5, chrono: 36, era: '2027' },

  { id: 617126, title: 'Los 4 Fantásticos: Primeros pasos', date: '2025-07-25', phase: 6, chrono: 38, era: 'Tierra-828' },
  { id: 969681, title: 'Spider-Man: Brand New Day', date: '2026-07-31', phase: 6, chrono: 37, era: 'Por confirmar' },
  { id: 1003596, title: 'Vengadores: Doomsday', date: '2026-12-18', phase: 6, chrono: 39, era: 'Por confirmar' },
]

// Productoras en TMDB
export const MARVEL_STUDIOS = 420
export const MARVEL_ENTERTAINMENT = 7505

/**
 * Marvel por personaje: sagas de TMDB (incluye las de Sony y Fox: Spider-Man, X-Men, Deadpool, 4 Fantásticos).
 * collections: ids de colección en TMDB; extra: películas sueltas que TMDB no mete en la colección.
 */
export interface Franchise {
  slug: string
  name: string
  collections: number[]
  extra?: number[]
}

export const FRANCHISES: Franchise[] = [
  { slug: 'iron-man', name: 'Iron Man', collections: [131292] },
  { slug: 'capitan-america', name: 'Capitán América', collections: [131295] },
  { slug: 'thor', name: 'Thor', collections: [131296] },
  { slug: 'vengadores', name: 'Los Vengadores', collections: [86311] },
  { slug: 'guardianes', name: 'Guardianes de la Galaxia', collections: [284433] },
  { slug: 'spider-man', name: 'Spider-Man', collections: [556, 125574, 531241, 573436] },
  { slug: 'doctor-strange', name: 'Doctor Strange', collections: [618529] },
  { slug: 'black-panther', name: 'Black Panther', collections: [529892] },
  { slug: 'ant-man', name: 'Ant-Man', collections: [422834] },
  { slug: 'x-men', name: 'X-Men y Lobezno', collections: [748, 453993] },
  { slug: 'deadpool', name: 'Deadpool', collections: [448150] },
  { slug: '4-fantasticos', name: 'Los 4 Fantásticos', collections: [9744], extra: [166424, 617126] },
]
