export interface Movie {
  id: number
  title: string
  original_title?: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  vote_count?: number
  genre_ids?: number[]
  popularity?: number
}

export interface Paged<T> {
  page: number
  results: T[]
  total_pages: number
  total_results: number
}

export interface Genre {
  id: number
  name: string
}

export interface CastMember {
  id: number
  name: string
  character: string
  profile_path: string | null
  order: number
}

export interface Video {
  key: string
  site: string
  type: string
  name: string
  official: boolean
  iso_639_1: string
  published_at: string
}

export interface MovieDetails extends Movie {
  runtime: number | null
  genres: Genre[]
  tagline: string
  status: string
  credits?: { cast: CastMember[]; crew: { job: string; name: string }[] }
  videos?: { results: Video[] }
  recommendations?: Paged<Movie>
  belongs_to_collection?: { id: number; name: string } | null
}

/** Lo mínimo que guardamos de cada favorito en el móvil */
export interface FavoriteMovie {
  id: number
  title: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  genre_ids?: number[]
  addedAt: number
}
